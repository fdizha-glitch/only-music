/**
 * Download job queue.
 *
 * - In-memory active queue (Map<id, Job>)
 * - Persistent history written to JSON on disk
 * - Configurable concurrency limit
 * - Graceful shutdown: persists pending/running state as "failed"
 */

import { spawn } from 'child_process';
import { createInterface } from 'readline';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { getBin } from './dependency';
import { validateFormat } from '../utils/validation';
import type { Job, JobStatus } from '../../../shared/types';

const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT_DOWNLOADS ?? '2', 10);
const HISTORY_FILE = path.join(os.homedir(), '.only-music-history.json');
const MAX_LOG_LINES = 200;
const MAX_HISTORY = 100;

class JobQueue {
  private active = new Map<string, Job>();
  private history: Job[] = [];
  private running = 0;

  constructor() {
    this.loadHistory();
  }

  // ─── Public API ─────────────────────────────────────────────────────────────

  enqueue(params: { url: string; format?: string; title?: string; outputDir?: string }): Job {
    const id = uuidv4();
    const job: Job = {
      id,
      url: params.url,
      title: params.title,
      format: validateFormat(params.format),
      status: 'queued',
      createdAt: new Date().toISOString(),
      logs: [],
    };
    this.active.set(id, job);
    this.tick();
    return job;
  }

  getActive(): Job[] {
    return [...this.active.values()];
  }

  getHistory(): Job[] {
    return [...this.history];
  }

  getJob(id: string): Job | undefined {
    return this.active.get(id) ?? this.history.find(j => j.id === id);
  }

  async shutdown(): Promise<void> {
    // Mark all non-terminal jobs as failed before exit
    for (const job of this.active.values()) {
      if (job.status === 'queued' || job.status === 'running') {
        this.finalize(job, 'failed', 'Server shutdown');
      }
    }
    this.saveHistory();
  }

  // ─── Internals ───────────────────────────────────────────────────────────────

  private tick(): void {
    if (this.running >= MAX_CONCURRENT) return;

    const next = [...this.active.values()].find(j => j.status === 'queued');
    if (!next) return;

    this.runJob(next);
  }

  private async runJob(job: Job): Promise<void> {
    job.status = 'running';
    job.startedAt = new Date().toISOString();
    this.running++;
    try {
      const directory = path.resolve(this.resolveOutputDir());
      const formats = [
        job.format,
        'bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best',
        'bestaudio/best',
      ];
      this.appendLog(job, '[output] ' + directory);
      for (const [index, format] of formats.entries()) {
        if (!this.active.has(job.id)) return;
        this.appendLog(job, (index ? '[retry] ' : '[format] ') + format);
        const result = await this.download(job, directory, format, index);
        if (!this.active.has(job.id)) return;
        if (result.code === 0) {
          const file = result.file;
          if (!file || path.dirname(file) !== directory || !file.endsWith('.m4a')) {
            throw new Error('No final M4A path reported by yt-dlp');
          }
          const stats = fs.statSync(file);
          if (!stats.isFile() || !stats.size) throw new Error('Empty audio file');
          job.outputPath = file;
          job.fileSizeBytes = stats.size;
          this.finalize(job, 'success');
          return;
        }
        const message = result.error || 'yt-dlp exited with code ' + result.code;
        const retryable = /HTTP Error (403|410|5\d\d)|requested format.*not available|timed out|connection reset/i;
        if (index === formats.length - 1 || !retryable.test(message)) {
          throw new Error(message);
        }
      }
    } catch (error) {
      if (this.active.has(job.id)) this.finalize(job, 'failed', (error as Error).message);
    } finally {
      this.running--;
      this.tick();
    }
  }

  private download(job: Job, directory: string, format: string, index: number) {
    return new Promise<{ code: number | null; file?: string; error?: string }>((resolve, reject) => {
      const args = [
        '--format', format, '--no-playlist', '--no-overwrites',
        '--retries', '2', '--fragment-retries', '2', '--abort-on-unavailable-fragments',
        '--extract-audio', '--audio-format', 'm4a', '--audio-quality', '192K',
        ...(path.isAbsolute(getBin('ffmpeg')) ? ['--ffmpeg-location', getBin('ffmpeg')] : []),
        '--output', path.join(directory.replace(/%/g, '%%'), '%(title).100s [%(id)s].%(ext)s'),
        '--no-simulate', '--print', 'after_move:filepath', '--newline', '--progress',
      ];
      if (index === 2) args.push('--check-formats');
      const child = spawn(getBin('yt-dlp'), [...args, '--', job.url], {
        shell: false, stdio: ['ignore', 'pipe', 'pipe'],
      });
      let file: string | undefined;
      let error: string | undefined;
      createInterface({ input: child.stdout }).on('line', line => {
        if (path.isAbsolute(line)) file = line;
        this.appendLog(job, line);
      });
      createInterface({ input: child.stderr }).on('line', line => {
        if (line.startsWith('ERROR:')) error = line;
        this.appendLog(job, '[err] ' + line);
      });
      child.once('error', reject);
      child.once('close', code => resolve({ code, file, error }));
    });
  }

  private finalize(job: Job, status: JobStatus, error?: string): void {
    job.status = status;
    job.completedAt = new Date().toISOString();
    if (error) job.error = error;
    this.appendLog(job, `[${status}] ${error ?? 'Done'}`);

    this.active.delete(job.id);
    this.history.unshift(job);
    if (this.history.length > MAX_HISTORY) this.history.length = MAX_HISTORY;
    this.saveHistory();
  }

  private appendLog(job: Job, line: string): void {
    job.logs.push(`[${new Date().toISOString().slice(11, 19)}] ${line}`);
    if (job.logs.length > MAX_LOG_LINES) {
      job.logs = job.logs.slice(-MAX_LOG_LINES);
    }
  }

  private resolveOutputDir(): string {
    const raw = process.env.DOWNLOAD_DIR ?? '~/Downloads/only-music';
    const expanded = raw.startsWith('~/') ? path.join(os.homedir(), raw.slice(2)) : raw;
    fs.mkdirSync(expanded, { recursive: true });
    return expanded;
  }

  private loadHistory(): void {
    try {
      if (fs.existsSync(HISTORY_FILE)) {
        const raw = fs.readFileSync(HISTORY_FILE, 'utf8');
        this.history = JSON.parse(raw) as Job[];
      }
    } catch {
      this.history = [];
    }
  }

  private saveHistory(): void {
    try {
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(this.history, null, 2), 'utf8');
    } catch (err) {
      console.error('[jobQueue] Failed to save history:', err);
    }
  }
}

export const jobQueue = new JobQueue();

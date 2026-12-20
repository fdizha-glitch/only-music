/**
 * Download job queue.
 *
 * - In-memory active queue (Map<id, Job>)
 * - Persistent history written to JSON on disk
 * - Configurable concurrency limit
 * - Graceful shutdown: persists pending/running state as "failed"
 */

import { spawn } from 'child_process';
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

  private runJob(job: Job): void {
    job.status = 'running';
    job.startedAt = new Date().toISOString();
    this.running++;

    const outputDir = this.resolveOutputDir();
    const outputTemplate = path.join(outputDir, '%(title).100s.%(ext)s');

    const ytdlp = getBin('yt-dlp');
    // All args in array — no shell interpolation
    const args = [
      job.url,
      '--format', job.format,
      '--output', outputTemplate,
      '--no-playlist',
      '--no-warnings',
      '--newline',           // Force newline on progress lines (easier to parse)
      '--progress',
    ];

    this.appendLog(job, `[start] Downloading: ${job.url}`);
    this.appendLog(job, `[format] ${job.format}`);
    this.appendLog(job, `[output] ${outputDir}`);

    const child = spawn(ytdlp, args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().split('\n')) {
        if (line.trim()) this.appendLog(job, line.trim());
      }
    });
    child.stderr.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().split('\n')) {
        if (line.trim()) this.appendLog(job, `[err] ${line.trim()}`);
      }
    });

    child.on('close', code => {
      this.running = Math.max(0, this.running - 1);

      if (code === 0) {
        // Try to find output filename from logs
        const destLine = job.logs.find(l => l.includes('[download] Destination:'));
        if (destLine) {
          job.outputPath = destLine.slice(destLine.indexOf('[download] Destination:') + '[download] Destination:'.length).trim();
          try {
            const stats = fs.statSync(job.outputPath);
            if (stats.isFile()) {
              job.fileSizeBytes = stats.size;
            }
          } catch {
            // Ignore stat failures; path may not exist yet or may be inaccessible.
          }
        }
        this.finalize(job, 'success');
      } else {
        this.finalize(job, 'failed', `yt-dlp exited with code ${code}`);
      }

      this.tick(); // Schedule next queued job
    });

    child.on('error', err => {
      this.running = Math.max(0, this.running - 1);
      this.finalize(job, 'failed', err.message);
      this.tick();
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

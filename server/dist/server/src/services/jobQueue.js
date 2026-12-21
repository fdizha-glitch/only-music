"use strict";
/**
 * Download job queue.
 *
 * - In-memory active queue (Map<id, Job>)
 * - Persistent history written to JSON on disk
 * - Configurable concurrency limit
 * - Graceful shutdown: persists pending/running state as "failed"
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobQueue = void 0;
const child_process_1 = require("child_process");
const readline_1 = require("readline");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const os_1 = __importDefault(require("os"));
const uuid_1 = require("uuid");
const dependency_1 = require("./dependency");
const validation_1 = require("../utils/validation");
const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT_DOWNLOADS ?? '2', 10);
const HISTORY_FILE = path_1.default.join(os_1.default.homedir(), '.only-music-history.json');
const MAX_LOG_LINES = 200;
const MAX_HISTORY = 100;
class JobQueue {
    constructor() {
        this.active = new Map();
        this.history = [];
        this.running = 0;
        this.loadHistory();
    }
    // ─── Public API ─────────────────────────────────────────────────────────────
    enqueue(params) {
        const id = (0, uuid_1.v4)();
        const job = {
            id,
            url: params.url,
            title: params.title,
            format: (0, validation_1.validateFormat)(params.format),
            status: 'queued',
            createdAt: new Date().toISOString(),
            logs: [],
        };
        this.active.set(id, job);
        this.tick();
        return job;
    }
    getActive() {
        return [...this.active.values()];
    }
    getHistory() {
        return [...this.history];
    }
    getJob(id) {
        return this.active.get(id) ?? this.history.find(j => j.id === id);
    }
    async shutdown() {
        // Mark all non-terminal jobs as failed before exit
        for (const job of this.active.values()) {
            if (job.status === 'queued' || job.status === 'running') {
                this.finalize(job, 'failed', 'Server shutdown');
            }
        }
        this.saveHistory();
    }
    // ─── Internals ───────────────────────────────────────────────────────────────
    tick() {
        if (this.running >= MAX_CONCURRENT)
            return;
        const next = [...this.active.values()].find(j => j.status === 'queued');
        if (!next)
            return;
        this.runJob(next);
    }
    async runJob(job) {
        job.status = 'running';
        job.startedAt = new Date().toISOString();
        this.running++;
        try {
            const directory = path_1.default.resolve(this.resolveOutputDir());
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
                    if (!file || path_1.default.dirname(file) !== directory || !file.endsWith('.m4a')) {
                        throw new Error('No final M4A path reported by yt-dlp');
                    }
                    const stats = fs_1.default.statSync(file);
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
            if (this.active.has(job.id)) this.finalize(job, 'failed', error.message);
        } finally {
            this.running--;
            this.tick();
        }
    }

    download(job, directory, format, index) {
        return new Promise((resolve, reject) => {
            const args = [
                '--format', format, '--no-playlist', '--no-overwrites',
                '--retries', '2', '--fragment-retries', '2', '--abort-on-unavailable-fragments',
                '--extract-audio', '--audio-format', 'm4a', '--audio-quality', '192K',
                ...(path_1.default.isAbsolute((0, dependency_1.getBin)('ffmpeg')) ? ['--ffmpeg-location', (0, dependency_1.getBin)('ffmpeg')] : []),
                '--output', path_1.default.join(directory.replace(/%/g, '%%'), '%(title).100s [%(id)s].%(ext)s'),
                '--no-simulate', '--print', 'after_move:filepath', '--newline', '--progress',
            ];
            if (index === 2) args.push('--check-formats');
            const child = (0, child_process_1.spawn)((0, dependency_1.getBin)('yt-dlp'), [...args, '--', job.url], {
                shell: false, stdio: ['ignore', 'pipe', 'pipe'],
            });
            let file;
            let error;
            (0, readline_1.createInterface)({ input: child.stdout }).on('line', line => {
                if (path_1.default.isAbsolute(line)) file = line;
                this.appendLog(job, line);
            });
            (0, readline_1.createInterface)({ input: child.stderr }).on('line', line => {
                if (line.startsWith('ERROR:')) error = line;
                this.appendLog(job, '[err] ' + line);
            });
            child.once('error', reject);
            child.once('close', code => resolve({ code, file, error }));
        });
    }

    finalize(job, status, error) {
        job.status = status;
        job.completedAt = new Date().toISOString();
        if (error)
            job.error = error;
        this.appendLog(job, `[${status}] ${error ?? 'Done'}`);
        this.active.delete(job.id);
        this.history.unshift(job);
        if (this.history.length > MAX_HISTORY)
            this.history.length = MAX_HISTORY;
        this.saveHistory();
    }
    appendLog(job, line) {
        job.logs.push(`[${new Date().toISOString().slice(11, 19)}] ${line}`);
        if (job.logs.length > MAX_LOG_LINES) {
            job.logs = job.logs.slice(-MAX_LOG_LINES);
        }
    }
    resolveOutputDir() {
        const raw = process.env.DOWNLOAD_DIR ?? '~/Downloads/only-music';
        const expanded = raw.startsWith('~/') ? path_1.default.join(os_1.default.homedir(), raw.slice(2)) : raw;
        fs_1.default.mkdirSync(expanded, { recursive: true });
        return expanded;
    }
    loadHistory() {
        try {
            if (fs_1.default.existsSync(HISTORY_FILE)) {
                const raw = fs_1.default.readFileSync(HISTORY_FILE, 'utf8');
                this.history = JSON.parse(raw);
            }
        }
        catch {
            this.history = [];
        }
    }
    saveHistory() {
        try {
            fs_1.default.writeFileSync(HISTORY_FILE, JSON.stringify(this.history, null, 2), 'utf8');
        }
        catch (err) {
            console.error('[jobQueue] Failed to save history:', err);
        }
    }
}
exports.jobQueue = new JobQueue();

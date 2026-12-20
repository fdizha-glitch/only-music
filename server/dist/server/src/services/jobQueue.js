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
    runJob(job) {
        job.status = 'running';
        job.startedAt = new Date().toISOString();
        this.running++;
        const outputDir = this.resolveOutputDir();
        const outputTemplate = path_1.default.join(outputDir, '%(title).100s.%(ext)s');
        const ytdlp = (0, dependency_1.getBin)('yt-dlp');
        // All args in array — no shell interpolation
        const args = [
            job.url,
            '--format', job.format,
            '--output', outputTemplate,
            '--no-playlist',
            '--no-warnings',
            '--newline', // Force newline on progress lines (easier to parse)
            '--progress',
        ];
        this.appendLog(job, `[start] Downloading: ${job.url}`);
        this.appendLog(job, `[format] ${job.format}`);
        this.appendLog(job, `[output] ${outputDir}`);
        const child = (0, child_process_1.spawn)(ytdlp, args, {
            shell: false,
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        child.stdout.on('data', (chunk) => {
            for (const line of chunk.toString().split('\n')) {
                if (line.trim())
                    this.appendLog(job, line.trim());
            }
        });
        child.stderr.on('data', (chunk) => {
            for (const line of chunk.toString().split('\n')) {
                if (line.trim())
                    this.appendLog(job, `[err] ${line.trim()}`);
            }
        });
        child.on('close', code => {
            this.running = Math.max(0, this.running - 1);
            if (code === 0) {
                // Try to find output filename from logs
                const destLine = job.logs.find(l => l.includes('[download] Destination:'));
                if (destLine) {
                    job.outputPath = destLine.replace('[download] Destination:', '').trim();
                    try {
                        const stats = fs_1.default.statSync(job.outputPath);
                        if (stats.isFile()) {
                            job.fileSizeBytes = stats.size;
                        }
                    }
                    catch {
                        // Ignore stat failures; path may not exist yet or may be inaccessible.
                    }
                }
                this.finalize(job, 'success');
            }
            else {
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

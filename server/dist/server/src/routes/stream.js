"use strict";
/**
 * GET /api/stream?src=<encoded-media-page-url>[&start=<seconds>]
 *
 * Audio-only proxy: pipes bestaudio directly from yt-dlp into ffmpeg
 * and streams 192 kbps MP3 to the browser's <audio> element.
 *
 * Automatically retries with alternate YouTube player clients if an attempt
 * fails (e.g. intermittent HTTP 403 Forbidden) before any bytes are sent.
 *
 * Security: src is validated against URL allowlist; no shell interpolation.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.streamRouter = void 0;
const express_1 = require("express");
const child_process_1 = require("child_process");
const dependency_1 = require("../services/dependency");
const validation_1 = require("../utils/validation");
exports.streamRouter = (0, express_1.Router)();
const ATTEMPTS = [
    {
        label: 'default-webm',
        format: 'bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio/best',
        extraArgs: [],
    },
    {
        label: 'android-fallback',
        format: 'bestaudio/best',
        extraArgs: ['--extractor-args', 'youtube:player_client=android,web'],
    },
    {
        label: 'mweb-fallback',
        format: 'bestaudio/best',
        extraArgs: ['--extractor-args', 'youtube:player_client=mweb,ios'],
    },
];
exports.streamRouter.get('/', (req, res) => {
    const srcParam = req.query['src'];
    const urlResult = (0, validation_1.validateUrl)(srcParam);
    if (!urlResult.valid) {
        res.status(400).json({ error: urlResult.error });
        return;
    }
    const startParam = Number(req.query['start']);
    const startSeconds = Number.isFinite(startParam) && startParam > 0
        ? Math.min(Math.floor(startParam), 86400)
        : 0;
    const isPlaylistUrl = /youtube\.com\/playlist\?list=/i.test(urlResult.value);
    startAttempt(urlResult.value, startSeconds, isPlaylistUrl, 0, res);
});
function startAttempt(targetUrl, startSeconds, isPlaylistUrl, attemptIdx, res) {
    const attempt = ATTEMPTS[attemptIdx];
    const ytdlp = (0, dependency_1.getBin)('yt-dlp');
    const ffmpeg = (0, dependency_1.getBin)('ffmpeg');
    const ytdlpArgs = [
        '--format', attempt.format,
        ...attempt.extraArgs,
        ...(isPlaylistUrl ? ['--playlist-items', '1'] : ['--no-playlist']),
        '--no-warnings',
        '--quiet',
        '--output', '-',
        targetUrl,
    ];
    const ffmpegArgs = [
        '-hide_banner', '-loglevel', 'error',
        '-i', 'pipe:0',
        ...(startSeconds > 0 ? ['-ss', String(startSeconds)] : []),
        '-vn',
        '-c:a', 'libmp3lame',
        '-b:a', '192k',
        '-f', 'mp3',
        'pipe:1',
    ];
    let clientClosed = false;
    let sentBytes = false;
    let retried = false;
    const dl = (0, child_process_1.spawn)(ytdlp, ytdlpArgs, {
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    const ff = (0, child_process_1.spawn)(ffmpeg, ffmpegArgs, {
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
    });
    const cleanup = () => {
        if (!dl.killed)
            dl.kill('SIGTERM');
        if (!ff.killed)
            ff.kill('SIGTERM');
    };
    dl.stdout?.pipe(ff.stdin);
    ff.stdin?.on('error', () => { });
    dl.stdout?.on('error', () => { });
    const dlErrChunks = [];
    const ffErrChunks = [];
    dl.stderr?.on('data', (c) => dlErrChunks.push(c));
    ff.stderr?.on('data', (c) => ffErrChunks.push(c));
    ff.stdout?.on('data', (chunk) => {
        if (clientClosed || res.writableEnded)
            return;
        if (!sentBytes) {
            sentBytes = true;
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Transfer-Encoding', 'chunked');
        }
        res.write(chunk);
    });
    const maybeRetryOrFail = (reason) => {
        if (clientClosed || res.writableEnded || sentBytes || retried)
            return;
        retried = true;
        cleanup();
        if (attemptIdx + 1 < ATTEMPTS.length) {
            console.warn(`[stream] ${attempt.label} failed (${reason.slice(0, 120)}); retrying with ${ATTEMPTS[attemptIdx + 1].label}`);
            startAttempt(targetUrl, startSeconds, isPlaylistUrl, attemptIdx + 1, res);
        }
        else {
            console.error(`[stream] All attempts failed: ${reason}`);
            if (!res.headersSent) {
                res.status(502).json({ error: 'Audio stream unavailable', details: reason });
            }
            else {
                res.end();
            }
        }
    };
    dl.on('close', code => {
        if (code !== 0 && code !== null && !sentBytes && !clientClosed) {
            const msg = Buffer.concat(dlErrChunks).toString().trim().slice(0, 240);
            maybeRetryOrFail(msg || `yt-dlp exited with code ${code}`);
            return;
        }
        try {
            ff.stdin?.end();
        }
        catch { /* ignore */ }
    });
    ff.on('close', code => {
        if (clientClosed)
            return;
        if (!sentBytes) {
            const msg = Buffer.concat(ffErrChunks).toString().trim().slice(0, 240);
            maybeRetryOrFail(msg || `ffmpeg exited with code ${code}`);
            return;
        }
        if (!res.writableEnded) {
            res.end();
        }
    });
    dl.on('error', err => maybeRetryOrFail(err.message));
    ff.on('error', err => maybeRetryOrFail(err.message));
    res.on('close', () => {
        if (!res.writableEnded) {
            clientClosed = true;
            cleanup();
        }
    });
}

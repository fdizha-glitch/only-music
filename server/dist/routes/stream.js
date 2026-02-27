"use strict";
/**
 * GET /api/stream?src=<encoded-video-page-url>
 *
 * Uses ffmpeg to merge DASH video+audio streams and pipes a fragmented MP4
 * directly to the browser's <video> element — no separate window needed.
 *
 * Flow:
 *   yt-dlp -g (video URL) ─┐
 *                           ├─► ffmpeg ─► fMP4 ─► HTTP response ─► <video>
 *   yt-dlp -g (audio URL) ─┘
 *
 * Security: src is validated against URL allowlist; no shell interpolation.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.streamRouter = void 0;
const express_1 = require("express");
const child_process_1 = require("child_process");
const ytfzf_1 = require("../services/ytfzf");
const dependency_1 = require("../services/dependency");
const validation_1 = require("../utils/validation");
exports.streamRouter = (0, express_1.Router)();
// Cache resolved CDN URLs for 4 min (signed URLs typically expire in ~6 min)
const urlCache = new Map();
const CACHE_TTL_MS = 4 * 60 * 1000;
async function resolveUrls(videoPageUrl) {
    const cached = urlCache.get(videoPageUrl);
    if (cached && Date.now() < cached.expiresAt)
        return cached;
    const urls = await (0, ytfzf_1.getVideoAudioUrls)(videoPageUrl);
    urlCache.set(videoPageUrl, { ...urls, expiresAt: Date.now() + CACHE_TTL_MS });
    return urls;
}
exports.streamRouter.get('/', async (req, res) => {
    const srcParam = req.query['src'];
    const urlResult = (0, validation_1.validateUrl)(srcParam);
    if (!urlResult.valid) {
        res.status(400).json({ error: urlResult.error });
        return;
    }
    let videoUrl;
    let audioUrl;
    try {
        ({ videoUrl, audioUrl } = await resolveUrls(urlResult.value));
    }
    catch (err) {
        urlCache.delete(urlResult.value);
        res.status(502).json({ error: 'Could not resolve streams', details: err.message });
        return;
    }
    const ffmpeg = (0, dependency_1.getBin)('ffmpeg');
    // Fragmented MP4: browser can start playing immediately without the full file
    // -c:v copy   = no video re-encode (fast, preserves quality)
    // -c:a aac    = ensure audio is AAC (universally supported in browsers)
    // movflags    = enables streaming output
    const args = [
        '-hide_banner', '-loglevel', 'error',
        '-headers', 'User-Agent: Mozilla/5.0\r\n',
        '-i', videoUrl,
        '-headers', 'User-Agent: Mozilla/5.0\r\n',
        '-i', audioUrl,
        '-map', '0:v:0', // first video stream from first input
        '-map', '1:a:0', // first audio stream from second input
        '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '128k',
        '-f', 'mp4',
        '-movflags', 'frag_keyframe+empty_moov+default_base_mof',
        'pipe:1', // write to stdout
    ];
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Transfer-Encoding', 'chunked');
    const child = (0, child_process_1.spawn)(ffmpeg, args, {
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.pipe(res);
    // Log ffmpeg errors without crashing the server
    const errChunks = [];
    child.stderr.on('data', (chunk) => errChunks.push(chunk));
    child.on('close', code => {
        if (code !== 0 && !res.headersSent) {
            const errMsg = Buffer.concat(errChunks).toString().slice(0, 300);
            console.error('[stream] ffmpeg exited', code, errMsg);
            urlCache.delete(urlResult.value); // force re-resolve next time
        }
    });
    child.on('error', err => {
        console.error('[stream] ffmpeg spawn error:', err.message);
        if (!res.headersSent) {
            res.status(500).json({ error: 'ffmpeg not available', details: err.message });
        }
    });
    // If client disconnects, kill ffmpeg immediately
    req.on('close', () => child.kill('SIGTERM'));
});

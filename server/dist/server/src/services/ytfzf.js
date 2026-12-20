"use strict";
/**
 * ytfzf / yt-dlp integration service.
 *
 * Security: all subprocess calls use spawn() with shell:false and an
 * explicit args array — no user input is ever interpolated into a shell string.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.search = search;
exports.parseYtDlpJsonLines = parseYtDlpJsonLines;
exports.parseYtfzfJson = parseYtfzfJson;
exports.parseYtfzfText = parseYtfzfText;
exports.getStreamUrl = getStreamUrl;
exports.getAudioUrl = getAudioUrl;
exports.launchMpv = launchMpv;
exports.getVideoAudioUrls = getVideoAudioUrls;
const child_process_1 = require("child_process");
const dependency_1 = require("./dependency");
const uuid_1 = require("uuid");
// ─── Search ───────────────────────────────────────────────────────────────────
/**
 * Run ytfzf to collect search results in machine-parseable form.
 * We try JSON mode first, then fall back to text parsing.
 */
async function search(query, maxResults) {
    try {
        return await searchViaYtDlp(query, maxResults);
    }
    catch (err) {
        console.warn('[ytfzf] yt-dlp search failed, trying ytfzf fallback:', err.message);
        return await searchViaYtfzf(query, maxResults);
    }
}
/**
 * Use yt-dlp's built-in search (ytsearch:N) which gives reliable JSON output.
 * ytfzf itself uses yt-dlp under the hood for many scrapers.
 */
async function searchViaYtDlp(query, maxResults) {
    const ytdlp = (0, dependency_1.getBin)('yt-dlp');
    const searchQuery = `ytsearch${maxResults}:${query}`;
    const args = [
        searchQuery,
        '--dump-json',
        '--flat-playlist',
        '--no-playlist',
        '--no-warnings',
        '--ignore-errors',
    ];
    const output = await runProcess(ytdlp, args, { timeoutMs: 30000 });
    return parseYtDlpJsonLines(output);
}
/**
 * Fallback: invoke ytfzf with stdout interface and parse its output.
 * ytfzf output format varies by version/scraper — we handle multiple formats.
 */
async function searchViaYtfzf(query, maxResults) {
    const ytfzf = (0, dependency_1.getBin)('ytfzf');
    // -S = scrape only (skip player), -n = result count, --interface=stdout
    const args = ['-S', `--interface=stdout`, `-n`, String(maxResults), query];
    const output = await runProcess(ytfzf, args, { timeoutMs: 30000 });
    // Try JSON first (some ytfzf versions support -J / --json)
    if (output.trim().startsWith('[') || output.trim().startsWith('{')) {
        return parseYtfzfJson(output);
    }
    return parseYtfzfText(output);
}
// ─── Parsers ──────────────────────────────────────────────────────────────────
/**
 * Parse newline-delimited JSON from yt-dlp --dump-json.
 * Each line is a separate JSON object.
 */
function parseYtDlpJsonLines(raw) {
    const results = [];
    for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed)
            continue;
        try {
            const obj = JSON.parse(trimmed);
            const url = normalizeUrl(obj.url ?? obj.webpage_url ?? '');
            if (!url)
                continue;
            results.push({
                id: obj.id ?? (0, uuid_1.v4)(),
                title: String(obj.title ?? 'Unknown title'),
                url,
                channel: String(obj.channel ?? obj.uploader ?? obj.channel_id ?? 'Unknown'),
                duration: formatDuration(obj.duration),
                views: obj.view_count != null ? formatViews(obj.view_count) : undefined,
                filesizeBytes: parseFileSizeBytes(obj.filesize ?? obj.filesize_approx),
                thumbnail: obj.thumbnail ?? undefined,
                description: obj.description ? String(obj.description).slice(0, 300) : undefined,
            });
        }
        catch {
            // Skip malformed lines
        }
    }
    return results;
}
/**
 * Parse JSON array output from ytfzf -J.
 */
function parseYtfzfJson(raw) {
    try {
        const parsed = JSON.parse(raw);
        const items = Array.isArray(parsed) ? parsed : [parsed];
        return items.flatMap(item => {
            if (typeof item !== 'object' || item === null)
                return [];
            const obj = item;
            const url = normalizeUrl(String(obj.url ?? obj.webpage_url ?? ''));
            if (!url)
                return [];
            return [{
                    id: String(obj.id ?? (0, uuid_1.v4)()),
                    title: String(obj.title ?? 'Unknown title'),
                    url,
                    channel: String(obj.channel ?? obj.uploader ?? 'Unknown'),
                    duration: String(obj.duration ?? ''),
                    views: obj.view_count != null ? formatViews(Number(obj.view_count)) : undefined,
                    filesizeBytes: parseFileSizeBytes(obj.filesize ?? obj.filesize_approx),
                    thumbnail: typeof obj.thumbnail === 'string' ? obj.thumbnail : undefined,
                    description: typeof obj.description === 'string' ? obj.description.slice(0, 300) : undefined,
                }];
        });
    }
    catch {
        return [];
    }
}
/**
 * Parse tab-separated or whitespace-separated text output from ytfzf.
 *
 * Known formats:
 *   url\ttitle
 *   url\ttitle\tchannel\tduration
 *   title\turl\tchannel\tduration\tviews
 */
function parseYtfzfText(raw) {
    const results = [];
    for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#'))
            continue;
        const parts = trimmed.split('\t');
        if (parts.length < 2)
            continue;
        // Determine which field is the URL
        let url = '';
        let title = '';
        let channel = '';
        let duration = '';
        let views;
        for (let i = 0; i < parts.length; i++) {
            if (isUrl(parts[i]) && !url) {
                url = parts[i].trim();
                // Adjacent fields determine context
                if (i === 0) {
                    title = parts[1]?.trim() ?? '';
                    channel = parts[2]?.trim() ?? '';
                    duration = parts[3]?.trim() ?? '';
                    views = parts[4]?.trim();
                }
                else {
                    title = parts[0].trim();
                    channel = parts[i + 1]?.trim() ?? '';
                    duration = parts[i + 2]?.trim() ?? '';
                    views = parts[i + 3]?.trim();
                }
                break;
            }
        }
        const normalizedUrl = normalizeUrl(url);
        if (!normalizedUrl || !title)
            continue;
        results.push({
            id: extractVideoId(normalizedUrl) ?? (0, uuid_1.v4)(),
            title,
            url: normalizedUrl,
            channel: channel || 'Unknown',
            duration,
            views,
        });
    }
    return results;
}
// ─── Stream URL extraction ────────────────────────────────────────────────────
/**
 * Extract a direct stream URL suitable for in-browser playback.
 * Uses yt-dlp -g with a safe format selector.
 */
async function getStreamUrl(videoUrl) {
    return getAudioUrl(videoUrl);
}
/**
 * Extract a direct audio-only stream URL via yt-dlp.
 */
async function getAudioUrl(videoUrl) {
    const ytdlp = (0, dependency_1.getBin)('yt-dlp');
    const args = [
        '-g',
        '--format', 'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
        '--no-playlist',
        '--no-warnings',
        videoUrl,
    ];
    const output = await runProcess(ytdlp, args, { timeoutMs: 20000 });
    const streamUrl = output.split('\n').find(l => l.startsWith('http'))?.trim();
    if (!streamUrl)
        throw new Error('Could not extract audio stream URL');
    return streamUrl;
}
/**
 * Launch mpv in audio-only mode for the given URL. Fire-and-forget (detached).
 */
function launchMpv(videoUrl) {
    const mpv = (0, dependency_1.getBin)('mpv');
    // Explicitly safe: no shell, args array only, audio-only
    const child = (0, child_process_1.spawn)(mpv, ['--no-video', '--no-terminal', videoUrl], {
        shell: false,
        detached: true,
        stdio: 'ignore',
    });
    child.unref();
}
// ─── Helpers ──────────────────────────────────────────────────────────────────
function runProcess(bin, args, opts) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        const errChunks = [];
        const child = (0, child_process_1.spawn)(bin, args, { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
        const timer = setTimeout(() => {
            child.kill('SIGTERM');
            reject(new Error(`Process ${bin} timed out after ${opts.timeoutMs}ms`));
        }, opts.timeoutMs);
        child.stdout.on('data', (chunk) => chunks.push(chunk));
        child.stderr.on('data', (chunk) => errChunks.push(chunk));
        child.on('close', code => {
            clearTimeout(timer);
            const output = Buffer.concat(chunks).toString('utf8');
            if (code !== 0 && output.trim() === '') {
                const errOutput = Buffer.concat(errChunks).toString('utf8').slice(0, 500);
                reject(new Error(`${bin} exited with code ${code}: ${errOutput}`));
                return;
            }
            resolve(output);
        });
        child.on('error', err => {
            clearTimeout(timer);
            reject(err);
        });
    });
}
function isUrl(s) {
    return /^https?:\/\//i.test(s.trim());
}
function normalizeUrl(url) {
    const trimmed = url.trim();
    if (!trimmed.startsWith('http'))
        return '';
    // Strip tracking params that are safe to remove
    try {
        const u = new URL(trimmed);
        if (u.hostname.includes('youtube.com') || u.hostname.includes('youtu.be')) {
            const v = u.searchParams.get('v');
            if (v)
                return `https://www.youtube.com/watch?v=${v}`;
        }
        return trimmed;
    }
    catch {
        return '';
    }
}
function extractVideoId(url) {
    const match = url.match(/[?&]v=([\w-]{11})/) ?? url.match(/youtu\.be\/([\w-]{11})/);
    return match ? match[1] : null;
}
function formatDuration(seconds) {
    const n = Number(seconds);
    if (isNaN(n) || n <= 0)
        return '';
    const h = Math.floor(n / 3600);
    const m = Math.floor((n % 3600) / 60);
    const s = Math.floor(n % 60);
    if (h > 0)
        return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
}
function formatViews(n) {
    if (n >= 1000000)
        return `${(n / 1000000).toFixed(1)}M views`;
    if (n >= 1000)
        return `${(n / 1000).toFixed(1)}K views`;
    return `${n} views`;
}
function parseFileSizeBytes(value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : undefined;
}
// ─── Dual stream URL extraction ───────────────────────────────────────────────
/**
 * Returns separate video and audio direct URLs for ffmpeg to merge.
 * YouTube DASH streams have video and audio in separate manifests;
 * ffmpeg combines them into a single playable stream.
 */
async function getVideoAudioUrls(videoUrl) {
    const ytdlp = (0, dependency_1.getBin)('yt-dlp');
    // Run both URL extractions in parallel
    const [videoStream, audioStream] = await Promise.all([
        runProcess(ytdlp, [
            '-g',
            '--format', 'bestvideo[height<=720][ext=mp4]/bestvideo[height<=720]/bestvideo',
            '--no-playlist', '--no-warnings', videoUrl,
        ], { timeoutMs: 15000 }),
        runProcess(ytdlp, [
            '-g',
            '--format', 'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
            '--no-playlist', '--no-warnings', videoUrl,
        ], { timeoutMs: 15000 }),
    ]);
    const vUrl = videoStream.split('\n').find(l => l.startsWith('http'))?.trim();
    const aUrl = audioStream.split('\n').find(l => l.startsWith('http'))?.trim();
    if (!vUrl)
        throw new Error('Could not extract video stream URL');
    if (!aUrl)
        throw new Error('Could not extract audio stream URL');
    return { videoUrl: vUrl, audioUrl: aUrl };
}

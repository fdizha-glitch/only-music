"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.playRouter = void 0;
const express_1 = require("express");
const ytfzf_1 = require("../services/ytfzf");
const validation_1 = require("../utils/validation");
exports.playRouter = (0, express_1.Router)();
const ALLOWED_MODES = new Set(['browser', 'mpv', 'auto']);
/** Extract YouTube video ID from any YouTube URL variant */
function youtubeEmbedUrl(url) {
    try {
        const u = new URL(url);
        let id = null;
        if (u.hostname.includes('youtube.com')) {
            id = u.searchParams.get('v') ?? u.pathname.split('/').pop() ?? null;
        }
        else if (u.hostname === 'youtu.be') {
            id = u.pathname.slice(1).split('?')[0];
        }
        if (!id || !/^[\w-]{11}$/.test(id))
            return null;
        // Use YouTube's nocookie embed domain to minimise tracking
        return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    }
    catch {
        return null;
    }
}
exports.playRouter.post('/', async (req, res) => {
    const body = req.body;
    const urlResult = (0, validation_1.validateUrl)(body?.url);
    if (!urlResult.valid) {
        res.status(400).json({ error: urlResult.error });
        return;
    }
    const rawMode = typeof body?.mode === 'string' ? body.mode : 'auto';
    if (!ALLOWED_MODES.has(rawMode)) {
        res.status(400).json({ error: 'Invalid mode. Must be browser, mpv, or auto' });
        return;
    }
    const effectiveMode = rawMode === 'auto'
        ? (process.env.PLAYER_MODE ?? 'browser')
        : rawMode;
    if (effectiveMode === 'mpv') {
        try {
            (0, ytfzf_1.launchMpv)(urlResult.value);
            res.json({ mode: 'mpv', launched: true });
        }
        catch (err) {
            res.status(500).json({ error: 'Failed to launch mpv', details: err.message });
        }
        return;
    }
    // ── YouTube: use the iframe embed — no yt-dlp, no CORS ──────────────────
    const embedUrl = youtubeEmbedUrl(urlResult.value);
    if (embedUrl) {
        res.json({ mode: 'browser', embedUrl });
        return;
    }
    // ── Other sources: proxy stream through /api/stream ──────────────────────
    try {
        await (0, ytfzf_1.getStreamUrl)(urlResult.value); // validate resolvability up front
        const proxyUrl = `/api/stream?src=${encodeURIComponent(urlResult.value)}`;
        res.json({ mode: 'browser', streamUrl: proxyUrl });
    }
    catch (err) {
        console.error('[play] Stream extraction failed:', err.message);
        // Fallback: launch mpv
        try {
            (0, ytfzf_1.launchMpv)(urlResult.value);
            res.json({
                mode: 'mpv',
                launched: true,
                error: 'Browser playback unavailable; opened in mpv instead',
            });
        }
        catch {
            res.status(500).json({
                error: 'Playback failed',
                details: 'Could not extract stream and mpv is not available',
            });
        }
    }
});

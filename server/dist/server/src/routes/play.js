"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.playRouter = void 0;
const express_1 = require("express");
const ytfzf_1 = require("../services/ytfzf");
const validation_1 = require("../utils/validation");
exports.playRouter = (0, express_1.Router)();
const ALLOWED_MODES = new Set(['browser', 'mpv', 'auto']);
exports.playRouter.post('/', (req, res) => {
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
    // Return proxy URL immediately — /api/stream pipes yt-dlp directly into ffmpeg
    // (avoids duplicate YouTube requests and 403 Forbidden errors from bare CDN URLs)
    const proxyUrl = `/api/stream?src=${encodeURIComponent(urlResult.value)}`;
    res.json({ mode: 'browser', streamUrl: proxyUrl });
});

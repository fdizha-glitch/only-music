import { Router } from 'express';
import { launchMpv } from '../services/ytfzf';
import { validateUrl } from '../utils/validation';
import type { PlayRequest, PlayResponse } from '../../../shared/types';

export const playRouter = Router();

const ALLOWED_MODES = new Set<string>(['browser', 'mpv', 'auto']);

playRouter.post('/', (req, res) => {
  const body = req.body as Partial<PlayRequest>;

  const urlResult = validateUrl(body?.url);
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
      launchMpv(urlResult.value);
      res.json({ mode: 'mpv', launched: true } satisfies PlayResponse);
    } catch (err) {
      res.status(500).json({ error: 'Failed to launch mpv', details: (err as Error).message });
    }
    return;
  }

  // Return proxy URL immediately — /api/stream pipes yt-dlp directly into ffmpeg
  // (avoids duplicate YouTube requests and 403 Forbidden errors from bare CDN URLs)
  const proxyUrl = `/api/stream?src=${encodeURIComponent(urlResult.value)}`;
  res.json({ mode: 'browser', streamUrl: proxyUrl } satisfies PlayResponse);
});

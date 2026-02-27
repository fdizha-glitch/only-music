import { Router } from 'express';
import { getStreamUrl, launchMpv } from '../services/ytfzf';
import { validateUrl } from '../utils/validation';
import type { PlayRequest, PlayResponse } from '../../../shared/types';

export const playRouter = Router();

const ALLOWED_MODES = new Set<string>(['browser', 'mpv', 'auto']);

/** Extract YouTube video ID from any YouTube URL variant */
function youtubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    let id: string | null = null;
    if (u.hostname.includes('youtube.com')) {
      id = u.searchParams.get('v') ?? u.pathname.split('/').pop() ?? null;
    } else if (u.hostname === 'youtu.be') {
      id = u.pathname.slice(1).split('?')[0];
    }
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    // Use YouTube's nocookie embed domain to minimise tracking
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
  } catch {
    return null;
  }
}

playRouter.post('/', async (req, res) => {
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

  // ── YouTube: use the iframe embed — no yt-dlp, no CORS ──────────────────
  const embedUrl = youtubeEmbedUrl(urlResult.value);
  if (embedUrl) {
    res.json({ mode: 'browser', embedUrl } satisfies PlayResponse);
    return;
  }

  // ── Other sources: proxy stream through /api/stream ──────────────────────
  try {
    await getStreamUrl(urlResult.value); // validate resolvability up front
    const proxyUrl = `/api/stream?src=${encodeURIComponent(urlResult.value)}`;
    res.json({ mode: 'browser', streamUrl: proxyUrl } satisfies PlayResponse);
  } catch (err) {
    console.error('[play] Stream extraction failed:', (err as Error).message);
    // Fallback: launch mpv
    try {
      launchMpv(urlResult.value);
      res.json({
        mode: 'mpv',
        launched: true,
        error: 'Browser playback unavailable; opened in mpv instead',
      } satisfies PlayResponse);
    } catch {
      res.status(500).json({
        error: 'Playback failed',
        details: 'Could not extract stream and mpv is not available',
      });
    }
  }
});

/**
 * Typed API client. All requests go through /api/* (proxied by Vite in dev).
 */

import type {
  SearchResponse,
  PlayResponse,
  DownloadResponse,
  JobsResponse,
  JobLogsResponse,
  HealthResponse,
  AppSettings,
  VideoResult,
} from 'shared/types';

const BASE = '/api';

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json() as T;
  if (!res.ok) {
    const err = data as { error?: string };
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: (): Promise<HealthResponse> =>
    request('GET', '/health'),

  search: (query: string, maxResults: number): Promise<SearchResponse> =>
    request('POST', '/search', { query, maxResults }),

  play: (url: string, mode: 'browser' | 'mpv' | 'auto'): Promise<PlayResponse> =>
    request('POST', '/play', { url, mode }),

  download: (params: {
    url: string;
    format?: string;
    title?: string;
    confirmRights: true;
  }): Promise<DownloadResponse> =>
    request('POST', '/download', params),

  jobs: (): Promise<JobsResponse> =>
    request('GET', '/jobs'),

  jobLogs: (id: string): Promise<JobLogsResponse> =>
    request('GET', `/jobs/${id}/logs`),
};

// ─── Settings (localStorage) ──────────────────────────────────────────────────

const SETTINGS_KEY = 'only-music-settings';

const defaultSettings: AppSettings = {
  downloadDir: '~/Downloads/only-music',
  maxResults: 20,
  playerMode: 'browser',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...defaultSettings, ...JSON.parse(raw) as Partial<AppSettings> };
  } catch { /* ignore */ }
  return { ...defaultSettings };
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// ─── Recents (localStorage) ───────────────────────────────────────────────────

const RECENTS_KEY = 'only-music-recents';
const MAX_RECENTS = 30;

export function loadRecents(): VideoResult[] {
  try {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (raw) return JSON.parse(raw) as VideoResult[];
  } catch { /* ignore */ }
  return [];
}

export function addRecent(track: VideoResult): VideoResult[] {
  const existing = loadRecents().filter(item => item.url !== track.url);
  const next = [track, ...existing].slice(0, MAX_RECENTS);
  try {
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return next;
}

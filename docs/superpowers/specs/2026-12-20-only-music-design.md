# Only Music — Design

## Intent & Why
Transform `ytfzf-web` into **Only Music**: an audio-only music discovery, playback, and download web app modeled after the user's TuneIn-style reference image. Reliable in-browser audio playback with a real, frequency-reactive Winamp-style visualizer.

## Goals
- **Rename to Only Music** across UI branding, `<title>`, package metadata, server log messages, README, default paths (`~/Downloads/only-music`, `.only-music-history.json`), and packaging metadata.
- **TuneIn-inspired visual refresh**:
  - Crisp light canvas (`#f6f7f9` / `#ffffff`) and soft off-white left sidebar (`#f2f3f6`).
  - Two-box **ONLY / MUSIC** logo (outlined white box + solid `#1b2138` dark-navy box).
  - Uppercase tracked-out sidebar nav with thin-stroke icons (`HOME`, `SEARCH`, `RECENTS`, `DOWNLOADS`, `SETTINGS`) plus a dark-navy pill CTA button (`NOW PLAYING`).
  - **Top Music Genres** grid with circular dark-navy medallions (`#2d2e47`) and pastel line-art SVG icons (Country, Top 40 & Pop Music, Indie Music, Classical, Soul, 80's, Adult Hits, Classic Hits, Easy Listening, World Music, Dance & Electronic). Clicking any genre runs an audio search for it.
  - Clean search bar and refined track-list rows (square/rounded thumbnail or music-note icon, title, artist/channel, duration, Play & Download actions).
- **Audio-only scraping, playback, and downloads**:
  - Search appends music/audio context cleanly (keeps user query responsive) via `yt-dlp` (with `ytfzf` fallback).
  - `/api/stream?src=...` extracts **only** `bestaudio` via `yt-dlp -g`, transcodes/remuxes through `ffmpeg` to `audio/mpeg` (MP3, 192k), and streams directly to the browser `<audio>` element. Never fetches or renders video.
  - `/api/play` returns the audio proxy URL (`/api/stream?src=...`) as the default for reliable web playback; keeps an optional **Open in mpv (audio-only)** action (`mpv --no-video`).
  - Downloads default to `audio` format (`bestaudio`).
- **Winamp-style sound animation**:
  - Persistent bottom **Now Playing** bar + expandable/featured audio player panel with a classic Winamp-inspired LED spectrum analyzer (green → yellow → red segmented bars with falling peak caps) driven in real time by Web Audio API `AnalyserNode` connected to the `<audio>` element.
  - Clean graceful fallback animation if audio context is suspended before user interaction.
- **Local Recents list** stored in `localStorage` so the `RECENTS` sidebar view works out of the box.
- **Install, build, and verify** locally (unit tests, production build, live server + API + browser playback check).

## Non-Goals
- No video playback, video embeds, or video downloads.
- No accounts, cloud sync, or external databases.
- No DRM circumvention.

## Constraints
- Keep `spawn(..., { shell: false })`, URL allowlisting, path sanitization, and rights confirmation before downloads.
- Bind server to `127.0.0.1` only.
- Existing installed toolchain: Node `v24`, `yt-dlp`, `ytfzf`, `ffmpeg`, `mpv`.

## Approaches Considered
1. **In-app audio stream (`<audio>` + `/api/stream` audio-only) + Web Audio API Winamp visualizer** *(chosen)* — Most reliable web playback; zero separate windows; zero video transferred; real-time frequency-reactive Winamp bars. Optional `mpv --no-video` button available if desired.
2. **Headless `mpv --no-video` controlled via IPC** — Uses `mpv` natively, but browser can't read `mpv`'s audio output directly for a true reactive visualizer.
3. **Hybrid default `<audio>` + headless `mpv` toggle** — Extra IPC complexity without improving reliability for web playback.

## Builder Details
- Update `shared/types.ts` as needed (keep backward compatible with existing API tests).
- Keep existing Jest unit tests green and add/update tests for audio-only helpers.
- Install dependencies (`npm run install:all`), run `npm test`, `npm run build`, and verify live in the browser against `http://localhost:3001`.

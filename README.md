# Only Music

A local-only, **audio-only** music web player wrapper around [`ytfzf`](https://github.com/pystardust/ytfzf) and `yt-dlp`, featuring a TuneIn-inspired interface and a live Winamp-style LED spectrum analyzer.

> **Legal notice:** This tool is designed for personal use. Download only content you own or have explicit rights/permission to download. No DRM circumvention is included or supported.

---

## Features

- **Search** — queries `ytfzf` / `yt-dlp` and displays results with title, channel, duration, thumbnail
- **Play** — streams in-browser (via direct URL extraction) or launches `mpv`
- **Download queue** — concurrent download manager with real-time log output, backed by `yt-dlp`
- **Rights confirmation** — mandatory confirmation step before any download starts
- **Dependency checker** — startup screen if `ytfzf` or `yt-dlp` are missing, with install instructions
- **Settings** — download directory, max results, player mode — all persisted in `localStorage`

---

## Requirements

| Tool     | Required | Install (Debian/Ubuntu/Crostini)                                 |
|----------|----------|-------------------------------------------------------------------|
| Node.js  | yes      | `sudo apt install nodejs` or use [nvm](https://github.com/nvm-sh/nvm) |
| npm      | yes      | bundled with Node.js                                              |
| ytfzf    | yes      | see [ytfzf install guide](https://github.com/pystardust/ytfzf#installation) |
| yt-dlp   | yes      | `sudo apt install yt-dlp` or `pip install yt-dlp`               |
| mpv      | optional | `sudo apt install mpv`                                            |
| fzf      | optional | `sudo apt install fzf`                                            |

### Quick dependency install (Debian/Ubuntu)

```bash
# Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Media tools
sudo apt install -y yt-dlp mpv fzf

# ytfzf (from source — check https://github.com/pystardust/ytfzf for latest)
git clone https://github.com/pystardust/ytfzf
cd ytfzf && sudo make install
```

---

## Setup

```bash
# 1. Clone / copy the project
cd ytfzf-web

# 2. Install all dependencies
npm run install:all

# 3. Copy and edit environment config (optional)
cp .env.example .env
# Edit .env to set DOWNLOAD_DIR, PORT, etc.
```

---

## Usage

### Development mode (hot reload)

```bash
npm run dev
# Server: http://localhost:3001
# Client: http://localhost:5173  ← open this in your browser
```

### Production build

```bash
npm run build       # compile server + client
npm start           # serve everything from port 3001
# Open http://localhost:3001
```

### Run tests

```bash
npm test
```

---

## Configuration (`.env`)

| Variable                  | Default                    | Description                        |
|---------------------------|----------------------------|------------------------------------|
| `PORT`                    | `3001`                     | Backend listen port                |
| `DOWNLOAD_DIR`            | `~/Downloads/only-music`   | Where audio downloads are saved    |
| `MAX_RESULTS`             | `20`                       | Default search result count (1-50) |
| `PLAYER_MODE`             | `auto`                     | `browser` / `mpv` / `auto`        |
| `MAX_CONCURRENT_DOWNLOADS`| `2`                        | Parallel download limit            |
| `YTFZF_BIN`               | `ytfzf`                    | Path to ytfzf binary               |
| `YTDLP_BIN`               | `yt-dlp`                   | Path to yt-dlp binary              |
| `MPV_BIN`                 | `mpv`                      | Path to mpv binary                 |

---

## API reference

| Endpoint                  | Method | Description                                         |
|---------------------------|--------|-----------------------------------------------------|
| `/api/health`             | GET    | Dependency status, download directory               |
| `/api/search`             | POST   | `{ query, maxResults }` → list of video results     |
| `/api/play`               | POST   | `{ url, mode }` → stream URL or mpv launch          |
| `/api/download`           | POST   | `{ url, format, confirmRights: true }` → job ID     |
| `/api/jobs`               | GET    | Active queue + history                              |
| `/api/jobs/:id/logs`      | GET    | Recent log lines for a job                          |

---

## Project structure

```
ytfzf-web/
├── shared/
│   └── types.ts              # TypeScript interfaces shared by server + client
├── server/
│   └── src/
│       ├── index.ts           # Express entry point
│       ├── routes/            # health, search, play, download, jobs
│       ├── services/
│       │   ├── dependency.ts  # Binary version detection
│       │   ├── ytfzf.ts       # ytfzf / yt-dlp integration + output parsers
│       │   └── jobQueue.ts    # Download queue (in-memory + JSON history)
│       └── utils/
│           └── validation.ts  # Input sanitization and allowlisting
└── client/
    └── src/
        ├── App.tsx
        ├── api/index.ts       # Typed fetch wrapper + localStorage settings
        └── components/
            ├── DependencyCheck.tsx
            ├── SearchBar.tsx
            ├── ResultsList.tsx
            ├── Player.tsx
            ├── Downloads.tsx
            └── Settings.tsx
```

---

## Security notes

### How command injection is prevented

1. **`spawn` with `shell: false`** — every subprocess call uses `child_process.spawn(binary, argsArray, { shell: false })`. User input is never concatenated into a shell string; it is always passed as a discrete element in the args array.

2. **Input allowlisting** (`server/src/utils/validation.ts`):
   - `validateQuery` — rejects characters outside `[\w\s.,!?'"()\-:+&@#%/]` and enforces a 200-char limit.
   - `validateUrl` — tests against an explicit allowlist of regex patterns (YouTube, Vimeo, PeerTube, Odysee, Rumble, Dailymotion). Any URL that does not match is rejected with HTTP 400.
   - `validateFormat` — maps user-facing format names (`best`, `mp4`, `audio`, `720p`, `480p`) to pre-defined yt-dlp format strings. Arbitrary format strings from clients are never passed through.
   - `validateMaxResults` — clamps to 1–50.

3. **Binary allowlisting** — only `ytfzf`, `yt-dlp`, and `mpv` are ever spawned. The binaries are resolved at startup from `process.env` or a known path; no binary name comes from user input.

4. **Path traversal prevention** — `sanitizePath` strips everything except `[a-zA-Z0-9_\-./~ ]` and `path.resolve()` is applied to eliminate `..` segments before writing any files.

5. **Rights confirmation** — the download endpoint requires `confirmRights: true` in the request body. The results list shows an inline confirmation dialog before calling the API.

6. **No DRM circumvention** — no encrypted stream decryption, no Widevine/FairPlay bypass, no browser cookie extraction for paywalled content.

7. **Localhost only** — the server binds to `127.0.0.1` only. CORS allows only `localhost` origins.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Missing dependencies" screen | Install `ytfzf` and `yt-dlp`, then refresh |
| Search returns no results | Check `ytfzf` works in your terminal: `ytfzf "test"` |
| In-browser player shows blank | Some streams are CORS-restricted; use mpv mode instead |
| mpv doesn't open | Confirm `mpv` is installed: `which mpv` |
| Downloads fail | Check `yt-dlp --version` and update it: `pip install -U yt-dlp` |

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkDependencies = checkDependencies;
exports.getBin = getBin;
const child_process_1 = require("child_process");
const util_1 = require("util");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const DEPS = [
    {
        name: 'ytfzf',
        bin: process.env.YTFZF_BIN ?? 'ytfzf',
        versionFlag: '--version',
        versionRegex: /(\d+\.\d+[\w.-]*)/,
        installCommand: 'See https://github.com/pystardust/ytfzf for install instructions',
        required: true,
    },
    {
        name: 'yt-dlp',
        bin: process.env.YTDLP_BIN ?? 'yt-dlp',
        versionFlag: '--version',
        versionRegex: /(\d{4}\.\d+\.\d+[\w.]*)/,
        installCommand: 'sudo apt install yt-dlp  OR  pip install yt-dlp',
        required: true,
    },
    {
        name: 'mpv',
        bin: process.env.MPV_BIN ?? 'mpv',
        versionFlag: '--version',
        versionRegex: /mpv (\d+\.\d+[\w.-]*)/,
        installCommand: 'sudo apt install mpv',
        required: false,
    },
    {
        name: 'ffmpeg',
        bin: process.env.FFMPEG_BIN ?? 'ffmpeg',
        versionFlag: '-version',
        versionRegex: /ffmpeg version (\S+)/,
        installCommand: 'sudo apt install ffmpeg',
        required: false,
    },
    {
        name: 'fzf',
        bin: 'fzf',
        versionFlag: '--version',
        versionRegex: /(\d+\.\d+[\w.-]*)/,
        installCommand: 'sudo apt install fzf',
        required: false,
    },
];
async function checkDep(dep) {
    try {
        const { stdout } = await execFileAsync(dep.bin, [dep.versionFlag], { timeout: 5000 });
        const match = stdout.match(dep.versionRegex);
        return {
            name: dep.name,
            installed: true,
            version: match ? match[1] : 'unknown',
            installCommand: dep.installCommand,
            required: dep.required,
        };
    }
    catch {
        return {
            name: dep.name,
            installed: false,
            installCommand: dep.installCommand,
            required: dep.required,
        };
    }
}
let cachedResult = null;
const CACHE_TTL_MS = 30000;
async function checkDependencies() {
    const now = Date.now();
    if (cachedResult && now - cachedResult.ts < CACHE_TTL_MS) {
        return cachedResult.deps;
    }
    const deps = await Promise.all(DEPS.map(checkDep));
    cachedResult = { deps, ts: now };
    return deps;
}
function getBin(name) {
    const map = {
        ytfzf: process.env.YTFZF_BIN ?? 'ytfzf',
        'yt-dlp': process.env.YTDLP_BIN ?? 'yt-dlp',
        mpv: process.env.MPV_BIN ?? 'mpv',
        ffmpeg: process.env.FFMPEG_BIN ?? 'ffmpeg',
    };
    return map[name] ?? name;
}

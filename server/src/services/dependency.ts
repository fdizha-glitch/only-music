import { execFile } from 'child_process';
import { promisify } from 'util';
import type { DependencyStatus } from '../../../shared/types';

const execFileAsync = promisify(execFile);

interface DepConfig {
  name: string;
  bin: string;
  versionFlag: string;
  versionRegex: RegExp;
  installCommand: string;
  required: boolean;
}

const DEPS: DepConfig[] = [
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

async function checkDep(dep: DepConfig): Promise<DependencyStatus> {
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
  } catch {
    return {
      name: dep.name,
      installed: false,
      installCommand: dep.installCommand,
      required: dep.required,
    };
  }
}

let cachedResult: { deps: DependencyStatus[]; ts: number } | null = null;
const CACHE_TTL_MS = 30_000;

export async function checkDependencies(): Promise<DependencyStatus[]> {
  const now = Date.now();
  if (cachedResult && now - cachedResult.ts < CACHE_TTL_MS) {
    return cachedResult.deps;
  }
  const deps = await Promise.all(DEPS.map(checkDep));
  cachedResult = { deps, ts: now };
  return deps;
}

export function getBin(name: 'ytfzf' | 'yt-dlp' | 'mpv' | 'ffmpeg'): string {
  const map: Record<string, string> = {
    ytfzf: process.env.YTFZF_BIN ?? 'ytfzf',
    'yt-dlp': process.env.YTDLP_BIN ?? 'yt-dlp',
    mpv: process.env.MPV_BIN ?? 'mpv',
    ffmpeg: process.env.FFMPEG_BIN ?? 'ffmpeg',
  };
  return map[name] ?? name;
}

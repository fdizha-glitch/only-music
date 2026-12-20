import fs from 'fs';
import path from 'path';
import os from 'os';
import type { Job } from '../../../shared/types';

const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.aac', '.flac', '.wav', '.ogg', '.opus', '.webm']);

export function configuredDownloadRoot(): string {
  const raw = process.env.DOWNLOAD_DIR ?? '~/Downloads/only-music';
  return path.resolve(raw.startsWith('~/') ? path.join(os.homedir(), raw.slice(2)) : raw);
}

/** Only completed, regular audio files inside the configured download directory. */
export function resolveCompletedAudioFile(job: Job | undefined, downloadRoot = configuredDownloadRoot()): string | null {
  if (job?.status !== 'success' || !job.outputPath) return null;
  try {
    const root = fs.realpathSync(downloadRoot);
    const real = fs.realpathSync(path.resolve(job.outputPath));
    const relative = path.relative(root, real);
    if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
    if (!AUDIO_EXTENSIONS.has(path.extname(real).toLowerCase()) || !fs.statSync(real).isFile()) return null;
    return real;
  } catch {
    return null;
  }
}

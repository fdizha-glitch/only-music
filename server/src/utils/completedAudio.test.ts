import fs from 'fs';
import os from 'os';
import path from 'path';
import { resolveCompletedAudioFile } from './completedAudio';
import type { Job } from '../../../shared/types';

describe('resolveCompletedAudioFile', () => {
  let root: string;
  let outside: string;
  let file: string;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'only-music-root-'));
    outside = fs.mkdtempSync(path.join(os.tmpdir(), 'only-music-outside-'));
    file = path.join(root, 'owned.mp3');
    fs.writeFileSync(file, 'audio fixture');
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  function job(outputPath: string, status: Job['status'] = 'success'): Job {
    return { id: 'test', url: 'https://example.invalid', title: 'Fixture', format: 'audio', status, outputPath, createdAt: '', logs: [] };
  }
  test('returns the canonical path for a completed audio file', () => {
    expect(resolveCompletedAudioFile(job(file), root)).toBe(fs.realpathSync(file));
  });
  test('rejects pending or missing jobs', () => {
    expect(resolveCompletedAudioFile(job(file, 'running'), root)).toBeNull();
    expect(resolveCompletedAudioFile(undefined, root)).toBeNull();
  });
  test('rejects unsupported extensions and directories', () => {
    const text = path.join(root, 'private.txt'); fs.writeFileSync(text, 'private');
    expect(resolveCompletedAudioFile(job(text), root)).toBeNull();
    expect(resolveCompletedAudioFile(job(root), root)).toBeNull();
  });
  test('rejects paths and symlinks outside the download root', () => {
    const secret = path.join(outside, 'secret.mp3'); fs.writeFileSync(secret, 'private');
    expect(resolveCompletedAudioFile(job(secret), root)).toBeNull();
    const link = path.join(root, 'link.mp3'); fs.symlinkSync(secret, link);
    expect(resolveCompletedAudioFile(job(link), root)).toBeNull();
  });
});

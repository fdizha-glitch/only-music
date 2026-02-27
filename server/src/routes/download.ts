import { Router } from 'express';
import { jobQueue } from '../services/jobQueue';
import { validateUrl, validateFormat, sanitizePath } from '../utils/validation';
import type { DownloadRequest, DownloadResponse } from '../../../shared/types';
import os from 'os';
import path from 'path';

export const downloadRouter = Router();

downloadRouter.post('/', (req, res) => {
  const body = req.body as Partial<DownloadRequest & { confirmRights: unknown }>;

  // Explicit rights confirmation is mandatory
  if (body?.confirmRights !== true) {
    res.status(400).json({
      error: 'You must confirm you have rights to download this content (confirmRights: true)',
    });
    return;
  }

  const urlResult = validateUrl(body?.url);
  if (!urlResult.valid) {
    res.status(400).json({ error: urlResult.error });
    return;
  }

  // Sanitize optional fields
  const format = validateFormat(body?.format);
  const title = typeof body?.title === 'string'
    ? body.title.replace(/[^a-zA-Z0-9 _\-.,()[\]]/g, '').slice(0, 200)
    : undefined;

  let outputDir: string | undefined;
  if (typeof body?.outputDir === 'string' && body.outputDir.length > 0) {
    const sanitized = sanitizePath(body.outputDir);
    const expanded = sanitized.startsWith('~/') ? path.join(os.homedir(), sanitized.slice(2)) : sanitized;
    outputDir = path.resolve(expanded); // Resolve to absolute, eliminating traversal
  }

  const job = jobQueue.enqueue({ url: urlResult.value, format, title, outputDir });

  const response: DownloadResponse = { jobId: job.id };
  res.status(202).json(response);
});

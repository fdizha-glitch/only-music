import { Router } from 'express';
import os from 'os';
import path from 'path';
import { checkDependencies } from '../services/dependency';
import type { HealthResponse } from '../../../shared/types';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const deps = await checkDependencies();
  const requiredOk = deps.filter(d => d.required).every(d => d.installed);

  const rawDir = process.env.DOWNLOAD_DIR ?? '~/Downloads/only-music';
  const downloadDir = rawDir.startsWith('~/') ? path.join(os.homedir(), rawDir.slice(2)) : rawDir;

  const body: HealthResponse = {
    status: requiredOk ? 'ok' : 'degraded',
    dependencies: deps,
    downloadDir,
  };

  res.status(requiredOk ? 200 : 503).json(body);
});

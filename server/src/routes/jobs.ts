import { Router } from 'express';
import { jobQueue } from '../services/jobQueue';
import { resolveCompletedAudioFile } from '../utils/completedAudio';
import type { JobsResponse, JobLogsResponse } from '../../../shared/types';

export const jobsRouter = Router();

// GET /api/jobs — list active + history
jobsRouter.get('/', (_req, res) => {
  const body: JobsResponse = {
    active: jobQueue.getActive(),
    history: jobQueue.getHistory(),
  };
  res.json(body);
});

// GET /api/jobs/:id/logs — recent logs for a job
jobsRouter.get('/:id/logs', (req, res) => {
  const id = req.params.id;
  if (!/^[\w-]{36}$/.test(id)) {
    res.status(400).json({ error: 'Invalid job ID format' });
    return;
  }

  const job = jobQueue.getJob(id);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }

  const body: JobLogsResponse = {
    id: job.id,
    logs: job.logs.slice(-100), // Return last 100 log lines
    status: job.status,
  };
  res.json(body);
});

// Download an authorised, completed audio artifact by job ID; never accept paths.
jobsRouter.get('/:id/file', (req, res) => {
  const id = req.params.id;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    res.status(400).json({ error: 'Invalid job ID format' });
    return;
  }
  const file = resolveCompletedAudioFile(jobQueue.getJob(id));
  if (!file) {
    res.status(404).json({ error: 'Completed audio file unavailable' });
    return;
  }
  res.download(file);
});

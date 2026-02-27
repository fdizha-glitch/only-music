import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { healthRouter } from './routes/health';
import { searchRouter } from './routes/search';
import { playRouter } from './routes/play';
import { streamRouter } from './routes/stream';
import { downloadRouter } from './routes/download';
import { jobsRouter } from './routes/jobs';
import { jobQueue } from './services/jobQueue';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3001', 10);

// Middleware
app.use(cors({ origin: [`http://localhost:${PORT}`, 'http://localhost:5173'] }));
app.use(express.json({ limit: '10kb' }));

// Request size guard
app.use((req, _res, next) => {
  if (req.headers['content-length'] && parseInt(req.headers['content-length']) > 10240) {
    _res.status(413).json({ error: 'Request too large' });
    return;
  }
  next();
});

// Routes
app.use('/api/health', healthRouter);
app.use('/api/search', searchRouter);
app.use('/api/play', playRouter);
app.use('/api/stream', streamRouter);
app.use('/api/download', downloadRouter);
app.use('/api/jobs', jobsRouter);

// Serve built client in production; redirect to Vite in dev
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  const vitePort = process.env.VITE_PORT ?? '5173';
  app.get('/', (_req, res) => {
    res.redirect(`http://localhost:${vitePort}`);
  });
}

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`ytfzf-web server running at http://localhost:${PORT}`);
  console.log(`Mode: ${process.env.NODE_ENV ?? 'development'}`);
});

// Graceful shutdown
const shutdown = async (signal: string) => {
  console.log(`\nReceived ${signal}. Shutting down...`);
  await jobQueue.shutdown();
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;

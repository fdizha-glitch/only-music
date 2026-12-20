import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { healthRouter } from './routes/health';
import { searchRouter } from './routes/search';
import { playRouter } from './routes/play';
import { streamRouter } from './routes/stream';
import { downloadRouter } from './routes/download';
import { jobsRouter } from './routes/jobs';
import { jobQueue } from './services/jobQueue';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3001', 10);
const HOST = process.env.HOST ?? '127.0.0.1';

// Middleware
const allowedOrigins = new Set([
  `http://localhost:${PORT}`,
  'http://localhost:5173',
  `http://127.0.0.1:${PORT}`,
]);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.has(origin) || HOST === '0.0.0.0') return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
}));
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
  const candidates = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../../../../client/dist'),
  ];
  const clientDist = candidates.find(p => fs.existsSync(path.join(p, 'index.html'))) ?? candidates[1];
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

const server = app.listen(PORT, HOST, () => {
  console.log(`Only Music server running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (HOST === '0.0.0.0') {
    console.log(`LAN mode enabled — open http://<your-mac-ip>:${PORT} on your phone`);
  }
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

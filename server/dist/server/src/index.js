"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const health_1 = require("./routes/health");
const search_1 = require("./routes/search");
const play_1 = require("./routes/play");
const stream_1 = require("./routes/stream");
const download_1 = require("./routes/download");
const jobs_1 = require("./routes/jobs");
const jobQueue_1 = require("./services/jobQueue");
const app = (0, express_1.default)();
const PORT = parseInt(process.env.PORT ?? '3001', 10);
const HOST = process.env.HOST ?? '127.0.0.1';
// Middleware
const allowedOrigins = new Set([
    `http://localhost:${PORT}`,
    'http://localhost:5173',
    `http://127.0.0.1:${PORT}`,
]);
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.has(origin) || HOST === '0.0.0.0')
            return callback(null, true);
        callback(new Error('Not allowed by CORS'));
    },
}));
app.use(express_1.default.json({ limit: '10kb' }));
// Request size guard
app.use((req, _res, next) => {
    if (req.headers['content-length'] && parseInt(req.headers['content-length']) > 10240) {
        _res.status(413).json({ error: 'Request too large' });
        return;
    }
    next();
});
// Routes
app.use('/api/health', health_1.healthRouter);
app.use('/api/search', search_1.searchRouter);
app.use('/api/play', play_1.playRouter);
app.use('/api/stream', stream_1.streamRouter);
app.use('/api/download', download_1.downloadRouter);
app.use('/api/jobs', jobs_1.jobsRouter);
// Serve built client in production; redirect to Vite in dev
if (process.env.NODE_ENV === 'production') {
    const candidates = [
        path_1.default.resolve(__dirname, '../../client/dist'),
        path_1.default.resolve(__dirname, '../../../../client/dist'),
    ];
    const clientDist = candidates.find(p => fs_1.default.existsSync(path_1.default.join(p, 'index.html'))) ?? candidates[1];
    app.use(express_1.default.static(clientDist));
    app.get('*', (_req, res) => {
        res.sendFile(path_1.default.join(clientDist, 'index.html'));
    });
}
else {
    const vitePort = process.env.VITE_PORT ?? '5173';
    app.get('/', (_req, res) => {
        res.redirect(`http://localhost:${vitePort}`);
    });
}
// Global error handler
app.use((err, _req, res, _next) => {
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
const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Shutting down...`);
    await jobQueue_1.jobQueue.shutdown();
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
exports.default = app;

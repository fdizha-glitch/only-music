"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobsRouter = void 0;
const express_1 = require("express");
const jobQueue_1 = require("../services/jobQueue");
exports.jobsRouter = (0, express_1.Router)();
// GET /api/jobs — list active + history
exports.jobsRouter.get('/', (_req, res) => {
    const body = {
        active: jobQueue_1.jobQueue.getActive(),
        history: jobQueue_1.jobQueue.getHistory(),
    };
    res.json(body);
});
// GET /api/jobs/:id/logs — recent logs for a job
exports.jobsRouter.get('/:id/logs', (req, res) => {
    const id = req.params.id;
    if (!/^[\w-]{36}$/.test(id)) {
        res.status(400).json({ error: 'Invalid job ID format' });
        return;
    }
    const job = jobQueue_1.jobQueue.getJob(id);
    if (!job) {
        res.status(404).json({ error: 'Job not found' });
        return;
    }
    const body = {
        id: job.id,
        logs: job.logs.slice(-100), // Return last 100 log lines
        status: job.status,
    };
    res.json(body);
});

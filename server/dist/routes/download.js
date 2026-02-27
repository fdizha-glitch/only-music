"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadRouter = void 0;
const express_1 = require("express");
const jobQueue_1 = require("../services/jobQueue");
const validation_1 = require("../utils/validation");
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
exports.downloadRouter = (0, express_1.Router)();
exports.downloadRouter.post('/', (req, res) => {
    const body = req.body;
    // Explicit rights confirmation is mandatory
    if (body?.confirmRights !== true) {
        res.status(400).json({
            error: 'You must confirm you have rights to download this content (confirmRights: true)',
        });
        return;
    }
    const urlResult = (0, validation_1.validateUrl)(body?.url);
    if (!urlResult.valid) {
        res.status(400).json({ error: urlResult.error });
        return;
    }
    // Sanitize optional fields
    const format = (0, validation_1.validateFormat)(body?.format);
    const title = typeof body?.title === 'string'
        ? body.title.replace(/[^a-zA-Z0-9 _\-.,()[\]]/g, '').slice(0, 200)
        : undefined;
    let outputDir;
    if (typeof body?.outputDir === 'string' && body.outputDir.length > 0) {
        const sanitized = (0, validation_1.sanitizePath)(body.outputDir);
        const expanded = sanitized.startsWith('~/') ? path_1.default.join(os_1.default.homedir(), sanitized.slice(2)) : sanitized;
        outputDir = path_1.default.resolve(expanded); // Resolve to absolute, eliminating traversal
    }
    const job = jobQueue_1.jobQueue.enqueue({ url: urlResult.value, format, title, outputDir });
    const response = { jobId: job.id };
    res.status(202).json(response);
});

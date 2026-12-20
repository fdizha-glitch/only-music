"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthRouter = void 0;
const express_1 = require("express");
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
const dependency_1 = require("../services/dependency");
exports.healthRouter = (0, express_1.Router)();
exports.healthRouter.get('/', async (_req, res) => {
    const deps = await (0, dependency_1.checkDependencies)();
    const requiredOk = deps.filter(d => d.required).every(d => d.installed);
    const rawDir = process.env.DOWNLOAD_DIR ?? '~/Downloads/only-music';
    const downloadDir = rawDir.startsWith('~/') ? path_1.default.join(os_1.default.homedir(), rawDir.slice(2)) : rawDir;
    const body = {
        status: requiredOk ? 'ok' : 'degraded',
        dependencies: deps,
        downloadDir,
    };
    res.status(requiredOk ? 200 : 503).json(body);
});

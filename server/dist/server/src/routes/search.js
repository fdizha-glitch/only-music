"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchRouter = void 0;
const express_1 = require("express");
const ytfzf_1 = require("../services/ytfzf");
const validation_1 = require("../utils/validation");
exports.searchRouter = (0, express_1.Router)();
exports.searchRouter.post('/', async (req, res) => {
    const queryResult = (0, validation_1.validateQuery)(req.body?.query);
    if (!queryResult.valid) {
        res.status(400).json({ error: queryResult.error });
        return;
    }
    const maxResults = (0, validation_1.validateMaxResults)(req.body?.maxResults ?? process.env.MAX_RESULTS ?? 20);
    try {
        const results = await (0, ytfzf_1.search)(queryResult.value, maxResults);
        const body = {
            results,
            query: queryResult.value,
            count: results.length,
        };
        res.json(body);
    }
    catch (err) {
        console.error('[search] Error:', err.message);
        res.status(500).json({ error: 'Search failed', details: err.message });
    }
});

import { Router } from 'express';
import { search } from '../services/ytfzf';
import { validateQuery, validateMaxResults } from '../utils/validation';
import type { SearchResponse } from '../../../shared/types';

export const searchRouter = Router();

searchRouter.post('/', async (req, res) => {
  const queryResult = validateQuery(req.body?.query);
  if (!queryResult.valid) {
    res.status(400).json({ error: queryResult.error });
    return;
  }

  const maxResults = validateMaxResults(req.body?.maxResults ?? process.env.MAX_RESULTS ?? 20);

  try {
    const results = await search(queryResult.value, maxResults);
    const body: SearchResponse = {
      results,
      query: queryResult.value,
      count: results.length,
    };
    res.json(body);
  } catch (err) {
    console.error('[search] Error:', (err as Error).message);
    res.status(500).json({ error: 'Search failed', details: (err as Error).message });
  }
});

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { createPaste, getPaste, decrementViews, deletePaste } = require('../db');

router.post('/', async (req, res) => {
  try {
    // accept both `ttl_seconds` (assignment) and `expire_seconds` (existing tests)
    const { content, ttl_seconds: ttlA, expire_seconds: ttlB, max_views } = req.body;
    const ttl_seconds = ttlA != null ? ttlA : ttlB;
    if (!content || typeof content !== 'string' || content.trim() === '') {
      return res.status(400).json({ error: 'content is required' });
    }
    if (ttl_seconds != null) {
      const n = Number(ttl_seconds);
      if (!Number.isInteger(n) || n < 1) return res.status(400).json({ error: 'ttl_seconds must be integer >= 1' });
    }
    if (max_views != null) {
      const m = Number(max_views);
      if (!Number.isInteger(m) || m < 1) return res.status(400).json({ error: 'max_views must be integer >= 1' });
    }
    const id = uuidv4();
    const now = Date.now();
    const paste = {
      id,
      content,
      created_at: now,
      expires_at: ttl_seconds ? now + Number(ttl_seconds) * 1000 : null,
      remaining_views: max_views != null ? Number(max_views) : null
    };
    await createPaste(paste);
    const url = `${req.protocol}://${req.get('host')}/p/${id}`;
    return res.status(201).json({ id, url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const paste = await getPaste(id);
    if (!paste) return res.status(404).json({ error: 'not found' });
    // deterministic time support
    let now = Date.now();
    if (process.env.TEST_MODE === '1' && req.headers['x-test-now-ms']) {
      const t = Number(req.headers['x-test-now-ms']);
      if (!Number.isNaN(t)) now = t;
    }
    if (paste.expires_at && now > paste.expires_at) {
      await deletePaste(id);
      return res.status(404).json({ error: 'not found' });
    }
    let remaining = paste.remaining_views != null ? paste.remaining_views : null;
    if (remaining != null) {
      const next = await decrementViews(id);
      if (next == null) return res.status(404).json({ error: 'not found' });
      remaining = next;
    }
    return res.json({ content: paste.content, remaining_views: remaining, expires_at: paste.expires_at ? new Date(paste.expires_at).toISOString() : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

module.exports = router;

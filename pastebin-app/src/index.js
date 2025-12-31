const express = require('express');
const app = express();
const pasteRoutes = require('./routes/pastes');
const { getPaste, decrementViews } = require('./db');

app.use(express.json());
app.use('/api/pastes', pasteRoutes);
// compatibility for existing local tests
app.use('/pastes', pasteRoutes);

// Simple root page with a small UI to create/view pastes
app.get('/', (req, res) => {
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Pastebin Lite</title></head>
<body>
<h1>Pastebin Lite</h1>
<form id="f">
  <textarea id="content" rows="10" cols="60" placeholder="Paste text..."></textarea><br>
  <input type="number" id="ttl" placeholder="ttl_seconds (optional)" min="1" />
  <input type="number" id="views" placeholder="max_views (optional)" min="1" />
  <button type="submit">Create Paste</button>
</form>
<div id="out"></div>
<script>
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  const content = document.getElementById('content').value;
  const ttl = document.getElementById('ttl').value;
  const views = document.getElementById('views').value;
  const body = { content };
  if (ttl) body.ttl_seconds = Number(ttl);
  if (views) body.max_views = Number(views);
  const r = await fetch('/api/pastes', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
  const j = await r.json();
  document.getElementById('out').innerText = JSON.stringify(j, null, 2);
});
</script>
</body></html>`;
  res.set('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});

app.get('/api/healthz', async (req, res) => {
  try {
    // quick DB access check
    await require('./db').getDb();
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false });
  }
});

// HTML view for a paste
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

app.get('/p/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const paste = await getPaste(id);
    if (!paste) return res.status(404).send('Not found');
    // deterministic time support
    let now = Date.now();
    if (process.env.TEST_MODE === '1' && req.headers['x-test-now-ms']) {
      const t = Number(req.headers['x-test-now-ms']);
      if (!Number.isNaN(t)) now = t;
    }
    if (paste.expires_at && now > paste.expires_at) {
      await require('./db').deletePaste(id);
      return res.status(404).send('Not found');
    }
    if (paste.remaining_views != null) {
      const next = await decrementViews(id);
      if (next == null) return res.status(404).send('Not found');
    }
    const body = `<html><head><meta charset="utf-8"><title>Paste ${escapeHtml(id)}</title></head><body><pre>${escapeHtml(paste.content)}</pre></body></html>`;
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(body);
  } catch (err) {
    console.error(err);
    res.status(500).send('internal');
  }
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Server listening on ${PORT}`));
}

module.exports = app;

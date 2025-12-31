const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

const DB_PATH = process.env.PASTE_DB_PATH || path.join(__dirname, '..', 'data.sqlite');

async function getDb() {
  const db = await open({
    filename: DB_PATH,
    driver: sqlite3.Database
  });
  await db.exec(`CREATE TABLE IF NOT EXISTS pastes (
    id TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER,
    remaining_views INTEGER
  )`);
  return db;
}

async function createPaste(paste) {
  const db = await getDb();
  await db.run(
    'INSERT INTO pastes (id, content, created_at, expires_at, remaining_views) VALUES (?, ?, ?, ?, ?)',
    paste.id,
    paste.content,
    paste.created_at,
    paste.expires_at || null,
    paste.remaining_views != null ? paste.remaining_views : null
  );
  await db.close();
}

async function getPaste(id) {
  const db = await getDb();
  const row = await db.get('SELECT * FROM pastes WHERE id = ?', id);
  await db.close();
  return row;
}

async function deletePaste(id) {
  const db = await getDb();
  await db.run('DELETE FROM pastes WHERE id = ?', id);
  await db.close();
}

async function decrementViews(id) {
  const db = await getDb();
  const row = await db.get('SELECT remaining_views FROM pastes WHERE id = ?', id);
  if (!row) {
    await db.close();
    return null;
  }
  if (row.remaining_views == null) {
    await db.close();
    return null;
  }
  const next = row.remaining_views - 1;
  if (next <= 0) {
    await db.run('DELETE FROM pastes WHERE id = ?', id);
  } else {
    await db.run('UPDATE pastes SET remaining_views = ? WHERE id = ?', next, id);
  }
  await db.close();
  return next;
}

module.exports = { getDb, createPaste, getPaste, deletePaste, decrementViews };

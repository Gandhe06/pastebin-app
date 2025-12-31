
# Pastebin-Lite

Small Pastebin-style app (assignment template).

## What this is
- Simple server using Node.js + Express.
- Persistence: SQLite file (`data.sqlite` by default). The app uses `PASTE_DB_PATH` to override the DB location.

## Run locally
1. Install dependencies

```bash
npm install
```

2. Start the app

```bash
npm start
# or for dev with autoreload
npm run dev
```

3. API endpoints
- Health: `GET /api/healthz` → JSON `{ "ok": true }`
- Create paste: `POST /api/pastes`
	- Body JSON (example):
		```json
		{
			"content": "hello",
			"ttl_seconds": 60,
			"max_views": 5
		}
		```
	- Returns `{ "id": "...", "url": "https://your-domain/p/<id>" }`
- Fetch paste (API): `GET /api/pastes/:id` → JSON with `content`, `remaining_views`, `expires_at` (ISO)
- View paste (HTML): `GET /p/:id` → HTML page with content inside a `<pre>` (escaped)

4. Tests

```bash
npm test
```

## Deterministic expiry testing
- If `TEST_MODE=1` is set in the environment, requests may include header `x-test-now-ms: <milliseconds>` to override "now" for expiry checks.

## Persistence & deployment notes
- Current persistence is a local SQLite file (`data.sqlite`). This works locally and for tests, but serverless platforms (e.g. Vercel) have ephemeral filesystems — SQLite will not reliably persist across invocations there.
- For a reliable deployed app you should use an external persistent store (Postgres, Redis, or a hosted KV). Recommended: Vercel Postgres or a managed Postgres/Redis instance. Set `PASTE_DB_PATH` (or connection string/config) as needed.

## Design notes
- Inputs validated: `content` required; `ttl_seconds` / `max_views` must be integers >= 1 when present.
- Paste becomes unavailable when TTL expires or remaining views reach zero.
- HTML view escapes content to prevent script execution.

## Deploying (high level)
1. Push repository to GitHub.
2. Create a Vercel project and point it at the GitHub repo.
3. Set required environment variables in the Vercel dashboard (if using a hosted DB).
4. If using SQLite on Vercel, note that persistence is not reliable — instead configure a managed DB and update `src/db.js` to use that DB.

---

If you want, I can:
- Prepare a minimal `vercel.json` and deployment instructions, or
- Replace SQLite with Postgres and add a small migration, or
- Create the GitHub repo and push the code for you.

Which would you like next?

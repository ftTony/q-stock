# Q-Stock FastAPI (`services/api`)

Modular monolith for the main product path: auth JWT, market quotes/candles/search, watchlist, paper trading, strategy CRUD + replay enqueue, and **Python strategy Worker** (replay / lab / rule-candidate mining).

Worker (same package):

```bash
cd services/api
python -m app.worker
```

Do **not** run Node `strategy_replay` drain alongside this Worker for the same jobs (use `tickJobs({ forceTsStrategyDrain: true })` only as emergency fallback).

## Local

```bash
# from repo root
docker compose up -d db redis
cd services/api
pip install -r requirements.txt
# DATABASE_URL / REDIS_URL / AUTH_SECRET (or JWT_SECRET) from ../.env
# --app-dir . avoids another project's `app` package winning via a global *.pth
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --app-dir .
```

Or: `npm run dev:api` from repo root.

If OpenAPI shows unrelated routes (e.g. `/api/product/*`), port 8000 is occupied by another uvicorn or a site-packages `*.pth` is shadowing `app` — free the port or set `API_INTERNAL_URL` to this process.

OpenAPI: http://127.0.0.1:8000/docs

Next.js rewrites `/api/v1/*` → `API_INTERNAL_URL` (default `http://127.0.0.1:8000`).

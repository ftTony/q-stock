# Q-Stock FastAPI (`backend/`)

Modular monolith: auth JWT, market quotes/candles/search, watchlist, paper trading, strategy CRUD + replay enqueue, and **Python strategy Worker** (replay / lab / rule-candidate mining).

Managed with **[uv](https://docs.astral.sh/uv/)** (`pyproject.toml` + `uv.lock`).

## Local

```bash
# from repo root
docker compose up -d db redis
# optional Kafka (strategy job wake-ups):
# docker compose --profile full -f docker-compose.yml -f docker-compose.full.yml up -d

cd backend
uv sync
# DATABASE_URL / REDIS_URL / AUTH_SECRET (or JWT_SECRET) from ../.env
# KAFKA_BROKERS=localhost:9092 when using full profile locally
uv run python run_dev.py
# or: uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Worker:

```bash
cd backend
uv run python -m app.worker
```

Strategy jobs: Postgres `pending` rows are the source of truth; when `KAFKA_BROKERS` is set the Worker also consumes `strategy.*.requested`. Without Kafka it scans the table.

From repo root: `npm run dev:api` / `npm run worker`.

OpenAPI: http://127.0.0.1:8000/docs (or `API_PORT=8001` via `run_dev.py`).

Next.js rewrites `/api/v1/*` → `API_INTERNAL_URL` (default `http://127.0.0.1:8000`).

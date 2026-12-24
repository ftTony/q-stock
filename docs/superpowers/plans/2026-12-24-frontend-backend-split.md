# Frontend / Backend folder split (plan A)

> **For agentic workers:** Execute task-by-task. Structural only — no API migration.

**Goal:** `frontend/` = Next.js; `backend/` = FastAPI + **uv**; root keeps compose/docs/openspec.

## Layout

```text
q-stock/
  frontend/          # Next (src, prisma, messages, public, package.json, …)
  backend/           # was services/api; pyproject.toml + uv.lock
  docker-compose.yml
  docs/ openspec/ .github/ .agents/ .cursor/
  （无根 package.json；命令在 frontend/ / backend/ 内执行）
```

## Tasks

- [x] 1. Create `backend/` from `services/api`; add `pyproject.toml` via uv; keep `requirements.txt` as export or remove after lock
- [x] 2. Create `frontend/`; move Next app files (exclude `node_modules`, `.next`)
- [x] 3. Root thin `package.json` scripts → `frontend` / `uv run` in `backend`
- [x] 4. Update `docker-compose.yml`, root + `backend` Dockerfiles, `.github` workflows, `.dockerignore`
- [x] 5. Fix code comments / README paths `services/api` → `backend` (high-traffic docs only)
- [x] 6. Verify: `uv sync` in backend; `npm install` in frontend; smoke scripts

## Out of scope

Migrating remaining Next `src/app/api` routes into Python (plan B).

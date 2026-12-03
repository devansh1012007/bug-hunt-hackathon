#!/usr/bin/env bash
# Start the full local development stack (D0 profile):
#   1. PostgreSQL (auto-detected binaries) + roles/schemas
#   2. Migrations
#   3. Seed (dev-only demo data; pass --no-seed to skip)
#   4. API server (port 8100) and the evaluator/GT worker.
#      REM-002: the API process holds NO gt credential (the gt engine is lazy
#      and only the worker/seed materialize it). The worker is the evaluator/GT
#      process; evaluator_worker.py is an alias entry point for the same loop.
#
# Usage: scripts/run_dev.sh [--no-seed] [--reset-seed]
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Prefer the backend venv when it exists (backend/.venv), else python3.
if [ -z "${PYTHON:-}" ]; then
  if [ -x "$REPO_ROOT/backend/.venv/bin/python" ]; then
    PYTHON="$REPO_ROOT/backend/.venv/bin/python"
  else
    PYTHON="python3"
  fi
fi

bash "$REPO_ROOT/scripts/dev_db.sh"
DB=bughunt PGUSER="${PGUSER:-pgadmin}" PGPASSWORD="${PGPASSWORD:-}" "$REPO_ROOT/scripts/migrate.sh"

SEED_ARGS=""
for a in "$@"; do
  [ "$a" = "--no-seed" ] && SEED_ARGS="skip"
  [ "$a" = "--reset-seed" ] && SEED_ARGS="--reset"
done
# Strip PYTHONPATH: foreign entries (e.g. a sourced ROS install) rank ahead of
# venv site-packages and can shadow the pinned dependencies.
if [ "${SEED_ARGS:-}" != "skip" ]; then
  (cd "$REPO_ROOT/backend" && env -u PYTHONPATH "$PYTHON" seed.py $SEED_ARGS)
fi

mkdir -p "$REPO_ROOT/logs"
(cd "$REPO_ROOT/backend" && nohup env -u PYTHONPATH "$PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port 8100 > "$REPO_ROOT/logs/api.log" 2>&1 &)
(cd "$REPO_ROOT/backend" && nohup env -u PYTHONPATH "$PYTHON" worker.py > "$REPO_ROOT/logs/worker.log" 2>&1 &)

sleep 2
# AUD-034: bounded health wait, mirroring the CI "Wait for API health" loop in
# .github/workflows/ci.yml (~30 attempts x 1 s). curl -fsS fails on HTTP errors
# and empty replies, so the loop cannot be fooled by a half-open port; on
# timeout the script exits non-zero instead of reporting success (the old
# `curl | head` pipeline masked the exit status behind head's).
api_healthy=0
for _i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8100/health >/dev/null 2>&1; then
    api_healthy=1
    curl -fsS http://127.0.0.1:8100/health || echo "(health endpoint stopped responding between probe and print)"
    echo
    break
  fi
  sleep 1
done
if [ "$api_healthy" -ne 1 ]; then
  echo "API did not become healthy after 30s; inspect logs/api.log and logs/worker.log" >&2
  tail -n 50 "$REPO_ROOT/logs/api.log" >&2 || true
  exit 1
fi
echo "API: http://127.0.0.1:8100  (logs: logs/api.log, logs/worker.log)"
echo "Evaluator/GT process: worker.py (evaluator_worker.py alias) - holds the gt credential"

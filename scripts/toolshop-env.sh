#!/usr/bin/env bash
# Disposable Toolshop environment for the test suite (v0.2.0 scope).
#
# Toolshop (testsmith-io/practice-software-testing) is NOT vendored into this repo: its licence
# forbids redistribution and public hosting. Instead this script fetches ONLY its production
# Compose file and its small _docker/ build files from the upstream repo at a pinned commit, then
# starts the prebuilt Docker Hub images (API, UI, MariaDB) on the local machine or CI runner,
# builds the web server locally (its Docker Hub image is arm64-only, see
# scripts/toolshop-compose.override.yml), seeds the database, and tears everything down again.
#
# Usage: scripts/toolshop-env.sh up|seed|wait|down|logs|status|config
set -euo pipefail

UPSTREAM_REPO="${TOOLSHOP_UPSTREAM_REPO:-https://github.com/testsmith-io/practice-software-testing.git}"
# Pinned upstream commit (merge of PR #857, 11 Oct 2026). Bump deliberately, never float on main.
UPSTREAM_SHA="${TOOLSHOP_UPSTREAM_SHA:-ae7caecb811dd8952c09d997e69be7cb946ecd44}"
SPRINT="${TOOLSHOP_SPRINT:-sprint5}"
WORK_DIR="${TOOLSHOP_DIR:-.toolshop/upstream}"
PROJECT="${TOOLSHOP_PROJECT:-toolshop}"
API_URL="${API_URL:-http://localhost:8091}"
BASE_URL="${BASE_URL:-http://localhost:4200}"
WAIT_SECONDS="${TOOLSHOP_WAIT_SECONDS:-300}"
OVERRIDE_FILE="${TOOLSHOP_OVERRIDE_FILE:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/toolshop-compose.override.yml}"
# Optional Laravel scheduler container (off by default, see the override file).
WITH_CRON="${TOOLSHOP_WITH_CRON:-0}"
# Files the sparse checkout needs: the Compose file plus the build files for web and cron.
SPARSE_PATHS=(/docker-compose.prod.yml /_docker/web.docker /_docker/vhost.conf /_docker/cron/)

log() { printf '[toolshop-env] %s\n' "$*" >&2; }

compose() {
  local profiles=""
  [[ "$WITH_CRON" == "1" ]] && profiles="cron"
  SPRINT="$SPRINT" DISABLE_LOGGING="${DISABLE_LOGGING:-true}" \
    TOOLSHOP_IMAGE_TAG="${UPSTREAM_SHA:0:12}" COMPOSE_PROFILES="$profiles" \
    docker compose -p "$PROJECT" -f "$WORK_DIR/docker-compose.prod.yml" -f "$OVERRIDE_FILE" "$@"
}

fetch_upstream() {
  if [[ -f "$WORK_DIR/docker-compose.prod.yml" ]] && [[ -f "$WORK_DIR/_docker/web.docker" ]] &&
    [[ "$(git -C "$WORK_DIR" rev-parse HEAD 2>/dev/null)" == "$UPSTREAM_SHA" ]]; then
    log "upstream already at $UPSTREAM_SHA"
    return
  fi
  log "fetching docker-compose.prod.yml and _docker/ build files from upstream at $UPSTREAM_SHA"
  rm -rf "$WORK_DIR"
  mkdir -p "$WORK_DIR"
  git -C "$WORK_DIR" init -q
  git -C "$WORK_DIR" remote add origin "$UPSTREAM_REPO"
  # Sparse, shallow: only the Compose file and the web/cron build files, no application source.
  git -C "$WORK_DIR" sparse-checkout set --no-cone "${SPARSE_PATHS[@]}"
  git -C "$WORK_DIR" fetch -q --depth 1 --filter=blob:none origin "$UPSTREAM_SHA"
  git -C "$WORK_DIR" checkout -q FETCH_HEAD
  [[ "$(git -C "$WORK_DIR" rev-parse HEAD)" == "$UPSTREAM_SHA" ]] || {
    log "pinned commit mismatch"
    exit 1
  }
}

wait_for() {
  local name="$1" url="$2" deadline=$((SECONDS + WAIT_SECONDS))
  log "waiting for $name at $url (max ${WAIT_SECONDS}s)"
  until curl -fsS -o /dev/null --max-time 5 "$url"; do
    if ((SECONDS >= deadline)); then
      log "$name did not become ready within ${WAIT_SECONDS}s"
      return 1
    fi
    sleep 3
  done
  log "$name is ready"
}

cmd_wait() {
  wait_for "API" "${API_URL%/}/status"
  wait_for "UI" "${BASE_URL%/}/"
}

cmd_seed() {
  # MariaDB can still be initialising when the API answers, so retry a few times.
  local attempt
  for attempt in 1 2 3 4 5; do
    log "resetting and seeding the database (migrate:fresh --seed), attempt $attempt"
    if compose exec -T laravel-api php artisan migrate:fresh --seed --force; then
      return 0
    fi
    sleep 5
  done
  log "seeding failed after 5 attempts"
  return 1
}

cmd_up() {
  fetch_upstream
  log "building the web server image (cron too if TOOLSHOP_WITH_CRON=1) from upstream build files"
  compose build
  log "starting Toolshop ($SPRINT) as compose project '$PROJECT'"
  compose up -d --pull missing
  wait_for "API" "${API_URL%/}/status"
  cmd_seed
  cmd_wait
}

cmd_down() {
  if [[ -f "$WORK_DIR/docker-compose.prod.yml" ]]; then
    # Include the cron profile so a container started with TOOLSHOP_WITH_CRON=1 is removed too.
    WITH_CRON=1 compose down -v --remove-orphans
  else
    log "nothing to stop (no upstream compose file at $WORK_DIR)"
  fi
}

case "${1:-}" in
  up) cmd_up ;;
  seed) cmd_seed ;;
  wait) cmd_wait ;;
  down) cmd_down ;;
  logs) compose logs --no-color --timestamps ;;
  status) compose ps ;;
  config) compose config ;;
  *)
    echo "usage: $0 up|seed|wait|down|logs|status|config" >&2
    exit 2
    ;;
esac

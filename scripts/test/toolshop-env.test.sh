#!/usr/bin/env bash
# Offline test for scripts/toolshop-env.sh: stubs git, docker and curl on PATH and checks the
# script pins the upstream commit, fetches only the Compose file and the web/cron build files,
# layers our override, builds the web image before starting, seeds, waits and tears down.
# Needs no Docker and no network. Run: bash scripts/test/toolshop-env.test.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"
CALLS="$TMP/calls.log"
PIN="ae7caecb811dd8952c09d997e69be7cb946ecd44"

cat >"$TMP/bin/git" <<STUB
#!/usr/bin/env bash
echo "git \$*" >>"$CALLS"
dir="."; if [[ "\$1" == "-C" ]]; then dir="\$2"; shift 2; fi
case "\$1" in
  checkout) echo "services: {}" >"\$dir/docker-compose.prod.yml" ;;
  rev-parse) echo "$PIN" ;;
esac
STUB
cat >"$TMP/bin/docker" <<STUB
#!/usr/bin/env bash
echo "docker \$* SPRINT=\$SPRINT PROFILES=\$COMPOSE_PROFILES" >>"$CALLS"
STUB
cat >"$TMP/bin/curl" <<STUB
#!/usr/bin/env bash
echo "curl \${@: -1}" >>"$CALLS"
STUB
chmod +x "$TMP/bin/"*

fail() { echo "FAIL: $*"; echo "--- calls ---"; cat "$CALLS"; exit 1; }
expect() { grep -qF -- "$1" "$CALLS" || fail "expected call containing: $1"; }

cd "$TMP"
PATH="$TMP/bin:$PATH" TOOLSHOP_DIR="$TMP/up" bash "$ROOT/scripts/toolshop-env.sh" up 2>/dev/null
expect "fetch -q --depth 1 --filter=blob:none origin $PIN"
expect "sparse-checkout set --no-cone /docker-compose.prod.yml /_docker/web.docker /_docker/vhost.conf /_docker/cron/"
OVR="$ROOT/scripts/toolshop-compose.override.yml"
[[ -f "$OVR" ]] || fail "override file missing: $OVR"
expect "docker compose -p toolshop -f $TMP/up/docker-compose.prod.yml -f $OVR build SPRINT=sprint5 PROFILES="
expect "docker compose -p toolshop -f $TMP/up/docker-compose.prod.yml -f $OVR up -d --pull missing SPRINT=sprint5 PROFILES="
grep -q "PROFILES=cron" "$CALLS" && fail "cron profile must be off by default"
expect "exec -T laravel-api php artisan migrate:fresh --seed --force"
expect "curl http://localhost:8091/status"
expect "curl http://localhost:4200/"
# Order: build, compose up, then seed, then the UI readiness check.
order="$(grep -nE ' build |up -d|migrate:fresh|localhost:4200' "$CALLS" | cut -d: -f1 | tr '\n' ' ')"
read -r z a b c <<<"$order"
((z < a && a < b && b < c)) || fail "wrong order (build, up, seed, UI wait): $order"

: >"$CALLS"
PATH="$TMP/bin:$PATH" TOOLSHOP_DIR="$TMP/up" bash "$ROOT/scripts/toolshop-env.sh" down 2>/dev/null
expect "down -v --remove-orphans SPRINT=sprint5 PROFILES=cron"

: >"$CALLS"
PATH="$TMP/bin:$PATH" TOOLSHOP_DIR="$TMP/up" TOOLSHOP_WITH_CRON=1 bash "$ROOT/scripts/toolshop-env.sh" status 2>/dev/null
expect "ps SPRINT=sprint5 PROFILES=cron"

if PATH="$TMP/bin:$PATH" bash "$ROOT/scripts/toolshop-env.sh" bogus 2>/dev/null; then
  fail "unknown command should exit non-zero"
fi
echo "PASS: toolshop-env.sh (pinned fetch, override, build, compose up, seed, readiness, teardown, cron opt-in, usage error)"

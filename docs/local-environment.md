# Disposable Toolshop environment (Docker Compose)

Part of the v0.2.0 scope: run the suite against our own throwaway Toolshop instead of the shared
public demo, which rate-limits and sometimes shows a Cloudflare challenge to the UI tests.

## How it works

1. `scripts/toolshop-env.sh up` fetches **only** `docker-compose.prod.yml` and the web/cron
   build files (`_docker/web.docker`, `_docker/vhost.conf`, `_docker/cron/`) from
   [testsmith-io/practice-software-testing](https://github.com/testsmith-io/practice-software-testing)
   at a pinned commit (sparse, shallow fetch into `.toolshop/upstream/`, which is git-ignored).
2. It layers our own `scripts/toolshop-compose.override.yml` on top, builds the web server
   (nginx) image locally from upstream's `_docker/web.docker`, starts it with the prebuilt Docker
   Hub images (Laravel API, Angular UI, MariaDB 10.6) as Compose project `toolshop`, waits for
   `GET /status`, runs
   `php artisan migrate:fresh --seed` (with retries while MariaDB starts), then waits for the UI.
3. The tests run with `API_URL=http://localhost:8091` and `BASE_URL=http://localhost:4200`.
4. `scripts/toolshop-env.sh down` removes the containers and volumes.

The workflow `.github/workflows/local-env.yml` does exactly this on pull requests and on demand,
uploads the report, prints the container logs on failure and always tears down. The public-demo
workflow `ci.yml` is unchanged and stays as the fallback.

## Why the web server is built locally (29 Nov 2026)

The first real run (PR #3, run 46253455969) timed out waiting for the API: `web-1` and `cron-1`
exited with `exec format error`. Docker Hub publishes `testsmith/practice-software-testing-web`
and `-cron` for `linux/arm64` only (the API and UI images are `linux/amd64` only), so on the amd64
runner nginx never started and nothing listened on port 8091, while the API container itself was
healthy. `platform: linux/amd64` cannot fix that because no amd64 variant exists, so the override
builds the web image from upstream's own build file at the same pinned commit, for the host's
architecture. The scheduler (`cron`) is off by default: the tests do not need it and its
production schedule includes an hourly `migrate:fresh --seed`. `TOOLSHOP_WITH_CRON=1` builds and
starts it from `_docker/cron/Dockerfile`. The 300 s readiness timeout is unchanged: the API was
not slow, the web server was missing. On an Apple-silicon Mac the API and UI images run under
emulation, which is slower but works.

## Why Toolshop is not vendored

Toolshop's licence does not allow commercial use, public hosting or redistribution without
written permission. This repo therefore never copies its source or Compose file: it fetches the
Compose file at run time from upstream at a pinned commit and only runs it privately on the
developer's machine or the CI runner, then destroys it.

## Run it locally

```bash
scripts/toolshop-env.sh up
API_URL=http://localhost:8091 BASE_URL=http://localhost:4200 npx playwright test
scripts/toolshop-env.sh down
```

Other commands: `seed` (reset the database), `wait`, `logs`, `status`, `config` (print the merged
Compose file). Settings can be overridden with `TOOLSHOP_UPSTREAM_SHA`, `TOOLSHOP_SPRINT` (default
`sprint5`), `TOOLSHOP_DIR`, `TOOLSHOP_PROJECT`, `TOOLSHOP_WAIT_SECONDS`, `TOOLSHOP_WITH_CRON` and
`TOOLSHOP_OVERRIDE_FILE`.

## Verification status

- `scripts/test/toolshop-env.test.sh` checks the script offline with stubbed `git`, `docker` and
  `curl` (pinned fetch, Compose-file-only checkout, up, seed, readiness order, teardown).
- First real run (PR #3, 29 Nov 2026) failed on the arm64-only web and cron images (see above).
  The fix was checked on the build machine without Docker: `docker compose config` on the merged
  files (build context resolves to the upstream `_docker/`, cron left out by default), the
  upstream `vhost.conf` served by a local nginx routes `/status` to PHP-FPM, and the base images
  (`nginx:1.23.3-alpine`, `php:8.3-fpm-alpine`) are published for amd64. The next
  `local-env.yml` run is the real test.

## Still to do for v0.2.0

- SQL data-integrity checks against the local MariaDB (port 3306): order → invoice and invoice
  lines, totals, orphaned rows, duplicate emails.
- Python/pytest API suite with parametrised and JSON-schema tests, plus its own workflow.

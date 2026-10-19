# Disposable Toolshop environment (Docker Compose)

Part of the v0.2.0 scope: run the suite against our own throwaway Toolshop instead of the shared
public demo, which rate-limits and sometimes shows a Cloudflare challenge to the UI tests.

## How it works

1. `scripts/toolshop-env.sh up` fetches **only** `docker-compose.prod.yml` from
   [testsmith-io/practice-software-testing](https://github.com/testsmith-io/practice-software-testing)
   at a pinned commit (sparse, shallow fetch into `.toolshop/upstream/`, which is git-ignored).
2. It starts the prebuilt Docker Hub images (Laravel API, Angular UI, web server, MariaDB 10.6)
   as Compose project `toolshop`, waits for `GET /status`, runs
   `php artisan migrate:fresh --seed` (with retries while MariaDB starts), then waits for the UI.
3. The tests run with `API_URL=http://localhost:8091` and `BASE_URL=http://localhost:4200`.
4. `scripts/toolshop-env.sh down` removes the containers and volumes.

The workflow `.github/workflows/local-env.yml` does exactly this on pull requests and on demand,
uploads the report, prints the container logs on failure and always tears down. The public-demo
workflow `ci.yml` is unchanged and stays as the fallback.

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

Other commands: `seed` (reset the database), `wait`, `logs`, `status`. Settings can be overridden
with `TOOLSHOP_UPSTREAM_SHA`, `TOOLSHOP_SPRINT` (default `sprint5`), `TOOLSHOP_DIR`,
`TOOLSHOP_PROJECT` and `TOOLSHOP_WAIT_SECONDS`.

## Verification status

- `scripts/test/toolshop-env.test.sh` checks the script offline with stubbed `git`, `docker` and
  `curl` (pinned fetch, Compose-file-only checkout, up, seed, readiness order, teardown).
- The real Docker run has **not** happened yet: the build machine has no Docker. The first real
  run is the `local-env.yml` workflow on the v0.2.0 pull request.

## Still to do for v0.2.0

- SQL data-integrity checks against the local MariaDB (port 3306): order → invoice and invoice
  lines, totals, orphaned rows, duplicate emails.
- Python/pytest API suite with parametrised and JSON-schema tests, plus its own workflow.

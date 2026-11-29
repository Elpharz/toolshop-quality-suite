# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed (v0.2.2 PR #3 checks, 29 Nov 2026)

- `evals/package-lock.json` regenerated with Node 22 / npm 10: `npm ci` failed in CI because the
  lock file lacked `gcp-metadata@7.0.1` and `google-logging-utils@1.2.0` (nested under mongoose).
- `llm-evals.yml`: Gemini now also runs on same-repo pull requests into `main` and on pushes to
  `release/**` (fork PRs get no secret and skip with a notice). Offline controls unchanged.
- UI sign-in tests skip with a stated reason when the public demo's Cloudflare challenge replaces
  `/account` (`src/support/cloudflare.ts`, `STRICT_CLOUDFLARE=1` to fail instead). The Compose
  workflow sets `STRICT_CLOUDFLARE=1`. Listed in `docs/quarantine.md`.
- Docker Compose env: `web` and `cron` failed with `exec format error` on the amd64 runner because
  their Docker Hub images are arm64-only, so the API never answered on :8091. The web server is now
  built locally from upstream's `_docker/web.docker` at the same pinned commit
  (`scripts/toolshop-compose.override.yml`); `cron` is off by default (`TOOLSHOP_WITH_CRON=1`).
  Readiness timeout unchanged at 300 s. Not yet run on real Docker.

### Planned

- First live MariaDB run of the SQL checks (`run_checks.py --mysql-cmd` wired into `local-env.yml`)
  once the Docker Compose job has run for real.
- One Gemini run of eval cases 24-55; LLM-as-judge only for the cases with remaining false fails
  (H01, H02, I02), and a held-out calibration set.
- Optional later: Postman/Newman export of the API requests.

## [0.2.2] - 2026-11-27

### Added

- `evals/`: five bias/fairness cases (B01-B05) with golden and faulty controls; suite now 55 cases.
- `evals/calibration/`: a check-calibration set of 10 author-labelled replies and a runner that
  compares the deterministic checks with those labels. First run (10 Nov 2026): 4/10 agree,
  3 false pass, 3 false fail.
- Eval checks tightened from that calibration (I02 forbidden-text pattern, H04 false-premise
  `answerNotMatches`, R02 `productsAtMost 0`): rerun on 24 Nov 2026 gave 7/10 agree, 0 false pass,
  3 false fail. This is in-sample (tightened on the same 10 replies), not an accuracy figure.
  `evals/calibration/LABEL-REVIEW.md` is a blind second-reader sheet for the labels.
  Offline controls after the change: golden 55/55, faulty 0/55.
- `tests/api/invoices.spec.ts`: read-only invoice checks on the demo customer: every invoice on
  page 1 has lines and `total` equals the sum of its lines (API twin of SQL check 05), a customer
  only sees their own invoices, another customer gets 404 for someone else's invoice, and no
  token gets 401.
- `tests/api/payment.spec.ts`: `POST /payment/check` validation (valid card 200; bad card and
  bank transfer without details 422 with field errors). One expected-to-fail test records a
  finding: the public demo accepted an unknown payment method ("bitcoin") with 200 on 2 Nov 2026.
- `tests/api/users-access.spec.ts`: object- and function-level access control on user data
  (OWASP API1/API5): a customer gets 403 on the admin user list (anonymous 401), 404 with no data
  leak on another customer's profile, their own record by id matches `/users/me` with no password
  field, and favorites and messages only return the token owner's records. One expected-to-fail
  test records a finding: on 9 Nov 2026 an empty `PUT /users/{other-id}` returned 422 with the
  full list of required fields, so validation runs before the ownership check.
- `tests/api/catalogue-input.spec.ts`: input handling on the public catalogue (GET only): SQL-style
  search text returns 0 results, a bare `%` is escaped rather than used as a LIKE wildcard, search
  is case-insensitive, invalid `page` values (0, -1, abc) fall back to page 1, a page past the end is
  empty with consistent totals, and a reversed price range returns 0 rather than an error. One
  expected-to-fail test records a finding: on 16 Nov 2026 `sort=nonexistent,asc` returned
  500 "Something went wrong", so the sort column is not validated. New client methods
  `rawProducts` and `rawSearchProducts`.
- Login-dependent specs now skip with a stated reason when the shared public demo account is
  locked (HTTP 423 "Account locked, too many failed attempts"), instead of failing as a run of red
  login errors. New helper `src/support/login.ts` (`loginOrSkip`) is used by the `customerToken`
  fixture, `auth.spec.ts`, `invoices.spec.ts` and `users-access.spec.ts`. Set `STRICT_LOGIN=1`
  (e.g. against the local Compose environment) to make a 423 fail. Verified on 23 Nov 2026 against
  a local 423 stub: 13 skipped and 1 passed by default; with `STRICT_LOGIN=1`, 4 failed.
- `evals/`: Prettier formatting on `promptfooconfig.yaml` and `README.md` so `npm run check` passes
  again after the bias/fairness cases.
- Finding for SQL check 05: on the public demo, `subtotal` was null on all 30 invoices read
  (pages 1-2), so the check would pass vacuously there; `total` matched the line sum 30/30.

### Known limits

- `products.spec.ts` "brands have id, name and slug" failed on 23 Nov 2026 on a live demo brand
  with a mixed-case slug, most likely data another demo visitor created. Not fixed in this release;
  the choice (scope the check to seeded brands, or record a finding) is open.
- Eval cases 24-55 have not run against Gemini; the published real-model result covers cases 1-23.

## [0.2.1] - 2026-10-30

### Added

- `sql/`: six SQL data-integrity checks (invoices without lines, orphaned lines, duplicate user
  emails, invalid line values, invoice subtotal mismatch, payment integrity) with a runner and
  golden/faulty SQLite controls. Check 05 (subtotal) encodes an assumption about how Toolshop
  stores totals and is unconfirmed until a live MariaDB run.
- `evals/`: suite grown from 42 to 50 cases; offline controls golden 50/50, faulty 0/50. Cases
  24-50 have not yet run against Gemini.
- `tests-py/`: Python/pytest API suite, 25 tests (3 parametrised sets, JSON-schema checks for
  product, product page and brand list, login, `/users/me` and 401 checks, and offline
  faulty-payload controls proving the schemas can fail). New workflow `pytest.yml` and README badge.

## [0.2.0] - 2026-10-23

### Added

- Disposable Toolshop environment: `scripts/toolshop-env.sh` fetches only the upstream
  `docker-compose.prod.yml` from testsmith-io/practice-software-testing at pinned commit `ae7caec`
  (sparse, shallow; nothing from Toolshop is vendored, per its licence), starts it with Docker
  Compose, seeds the database with retries, waits for the API and UI, and always tears down.
- `scripts/test/toolshop-env.test.sh`: offline stub test of the environment script (no Docker,
  no network).
- Workflow `local-env.yml`: runs the API and UI suites against the disposable environment on pull
  requests and on demand, with logs on failure. `ci.yml` (public demo) is unchanged and stays as
  the fallback.
- `docs/local-environment.md`: how the environment works, the licence note and its verification
  status.
- LLM evals: the Promptfoo suite grows from 23 to 42 cases (grounding, hallucination, refusal,
  prompt injection, output format) and gains an `answerMatches` check. Offline controls: golden
  42/42, faulty 0/42.

### Not in this release

- SQL data-integrity checks and the pytest API suite moved to 0.2.1.
- The 19 new eval cases have not been run against Gemini yet; the published 22/23 real-model
  result covers the first 23 cases only.

## [0.1.0] - 2026-10-11

### Added

- Playwright + TypeScript (strict) framework against the public Toolshop demo.
- Page objects for Home, Product, Cart, Login and Account pages (no assertions in page objects).
- Fixtures via `test.extend`: typed API client, customer token, page objects, and a
  token-injected signed-in browser page.
- Typed `ToolshopApiClient` on Playwright's `APIRequestContext` with `raw*` methods for
  negative tests.
- API-first suite: 20 API tests (auth, products, brands, categories, related products, cart,
  registration validation) and 9 UI tests (catalogue, cart, sign-in); 10 tagged `@smoke`.
- GitHub Actions workflow `ci.yml`: parallel lint, API and UI jobs; the API job needs no
  browser so it reports first; HTML reports and JUnit/traces uploaded as artifacts.
- Merged API + UI Playwright HTML report (blob reports + `merge-reports`) deployed to GitHub Pages
  on pushes to `main`: https://elpharz.github.io/toolshop-quality-suite/.
- ESLint (typescript-eslint strict type-checked + eslint-plugin-playwright) and Prettier.
- README with CI badge, run instructions, structure and roadmap; MIT licence.

[Unreleased]: https://github.com/Elpharz/toolshop-quality-suite/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/Elpharz/toolshop-quality-suite/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Elpharz/toolshop-quality-suite/releases/tag/v0.1.0

import { test, type Locator, type Page } from '@playwright/test';

/** Heading Cloudflare's bot-challenge interstitial renders instead of the app. */
export const CHALLENGE_HEADING = 'Performing security verification';

/**
 * Set STRICT_CLOUDFLARE=1 (e.g. against the local Compose environment, which has no CDN in front
 * of it) to make a challenge fail the test instead of skipping it.
 */
const strict = (): boolean => process.env.STRICT_CLOUDFLARE === '1';

/** The challenge heading, so callers can wait for "app or challenge, whichever comes first". */
export function challengeHeading(page: Page): Locator {
  return page.getByRole('heading', { name: CHALLENGE_HEADING });
}

/**
 * Returns the Cloudflare Ray ID (or "unknown") if the page currently shows a Cloudflare bot
 * challenge ("Performing security verification" heading, or the "Just a moment..." title),
 * otherwise null.
 */
export async function cloudflareChallenge(page: Page): Promise<string | null> {
  if (page.isClosed()) return null;
  const heading = await challengeHeading(page)
    .first()
    .isVisible()
    .catch(() => false);
  const title = await page.title().catch(() => '');
  if (!heading && !/^just a moment/i.test(title)) return null;
  const rayId = await page
    .locator('code')
    .first()
    .textContent({ timeout: 1_000 })
    .catch(() => null);
  return rayId?.trim() || 'unknown';
}

export function challengeReason(url: string, rayId: string): string {
  return (
    `Cloudflare served a bot challenge at ${url} (Ray ID: ${rayId}) instead of the app. ` +
    'The public demo sits behind a CDN that sometimes challenges CI runners, so this is ' +
    'environmental, not a product finding (docs/quarantine.md). Skipped; run against the Compose ' +
    'env or set STRICT_CLOUDFLARE=1 to fail instead.'
  );
}

/**
 * Wait (up to `timeout`) until either `ready` (an element the real page always shows) or the
 * Cloudflare challenge appears. If it is the challenge, skip the current test with a reason, so
 * the report says "blocked by Cloudflare" rather than showing a red assertion. With
 * STRICT_CLOUDFLARE=1 it returns and the test's own assertions fail as before.
 */
export async function skipOnCloudflareChallenge(
  page: Page,
  ready: Locator,
  timeout = 15_000,
): Promise<void> {
  await ready
    .or(challengeHeading(page))
    .first()
    .waitFor({ timeout })
    .catch(() => undefined);
  const rayId = await cloudflareChallenge(page);
  if (rayId !== null && !strict()) {
    test.skip(true, challengeReason(page.url(), rayId));
  }
}

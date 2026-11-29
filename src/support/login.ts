import { test } from '@playwright/test';
import type { ToolshopApiClient } from '../api/ToolshopApiClient';
import type { LoginResponse } from '../api/types';

/** HTTP status the Toolshop API returns after too many failed logins on one account. */
export const ACCOUNT_LOCKED = 423;

/**
 * Set STRICT_LOGIN=1 (e.g. against the local Compose environment, where nobody else shares the
 * account) to make a 423 fail the test instead of skipping it.
 */
const strict = (): boolean => process.env.STRICT_LOGIN === '1';

export function lockedReason(email: string, body: string): string {
  return (
    'Login for ' +
    email +
    ' returned 423 (account locked: ' +
    body.slice(0, 120) +
    '). ' +
    'The public demo shares this account with every visitor, so the lock is environmental, not a ' +
    'product finding. Skipped; run against the Compose env or set STRICT_LOGIN=1 to fail instead.'
  );
}

/**
 * Log in and keep the token on the client. If the shared demo account is locked (423), skip the
 * current test (or, from beforeAll, the whole describe block) with a reason, so the report says
 * "environment locked" rather than showing a run of red login failures.
 */
export async function loginOrSkip(
  client: ToolshopApiClient,
  email: string,
  password: string,
): Promise<LoginResponse> {
  const response = await client.rawLogin(email, password);
  if (response.status() === ACCOUNT_LOCKED && !strict()) {
    test.skip(true, lockedReason(email, await response.text()));
  }
  if (response.status() !== 200) {
    throw new Error(`Login for ${email} returned ${response.status()}: ${await response.text()}`);
  }
  const body = (await response.json()) as LoginResponse;
  client.useToken(body.access_token);
  return body;
}

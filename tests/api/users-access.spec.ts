import { test, expect } from '../../src/fixtures';
import { ToolshopApiClient } from '../../src/api/ToolshopApiClient';
import { env } from '../../src/config/env';
import { loginOrSkip } from '../../src/support/login';

// Access control on user-owned data (OWASP API1 object-level and API5 function-level
// authorisation). Read-only against the shared demo: the one write call sends a body the API
// rejects, so no account is changed.
const SECOND_CUSTOMER = process.env.CUSTOMER2_EMAIL ?? 'customer2@practicesoftwaretesting.com';
const SECOND_PASSWORD = process.env.CUSTOMER2_PASSWORD ?? env.customer.password;

test.describe('Users API access control', () => {
  let secondCustomerId = '';

  test.beforeAll(async ({ playwright }) => {
    const context = await playwright.request.newContext({
      baseURL: `${env.apiUrl.replace(/\/$/, '')}/`,
      extraHTTPHeaders: { Accept: 'application/json' },
    });
    try {
      const other = new ToolshopApiClient(context);
      await loginOrSkip(other, SECOND_CUSTOMER, SECOND_PASSWORD);
      secondCustomerId = (await other.me()).id;
    } finally {
      await context.dispose();
    }
  });

  test('a customer cannot list all users (403); anonymous gets 401', async ({
    api,
    customerToken,
  }) => {
    expect((await api.useToken(customerToken).rawUsers()).status()).toBe(403);
    expect((await api.useToken(undefined).rawUsers()).status()).toBe(401);
  });

  test("a customer cannot read another customer's profile (404, no data leak)", async ({
    api,
    customerToken,
  }) => {
    const response = await api.useToken(customerToken).rawUser(secondCustomerId);

    expect(response.status()).toBe(404);
    const body = await response.text();
    expect(body).not.toContain(SECOND_CUSTOMER);
    expect(body).not.toContain(secondCustomerId);
  });

  test('a customer reading their own profile by id gets the same record as /users/me', async ({
    api,
    customerToken,
  }) => {
    const me = await api.useToken(customerToken).me();
    const response = await api.rawUser(me.id);

    expect(response.status()).toBe(200);
    const byId = (await response.json()) as Record<string, unknown>;
    expect(byId).toMatchObject({ id: me.id, email: me.email });
    expect(byId).not.toHaveProperty('password');
  });

  test("favorites and messages only return the token owner's records; anonymous gets 401", async ({
    api,
    customerToken,
  }) => {
    const me = await api.useToken(customerToken).me();

    const favorites = (await (await api.rawFavorites()).json()) as { user_id: string }[];
    for (const fav of favorites) expect(fav.user_id).toBe(me.id);

    const messages = (await (await api.rawMessages()).json()) as {
      data: { user_id: string | null }[];
    };
    for (const msg of messages.data) expect(msg.user_id).toBe(me.id);

    api.useToken(undefined);
    expect((await api.rawFavorites()).status()).toBe(401);
    expect((await api.rawMessages()).status()).toBe(401);
  });

  test("updating another customer's profile is refused before validation runs", async ({
    api,
    customerToken,
  }) => {
    // Found 9 Nov 2026: an empty PUT to another user's id returns 422 with the full list of
    // required fields, so validation runs before the ownership check. No data is exposed or
    // changed, but the ownership check should come first (403/404). Marked expected-to-fail so
    // the report shows it as a known finding; if the API fixes the order, this test flips.
    test.fail(true, 'known finding: PUT /users/{other} validates before authorising (9 Nov 2026)');
    const response = await api.useToken(customerToken).rawUpdateUser(secondCustomerId, {});

    expect([403, 404]).toContain(response.status());
  });
});

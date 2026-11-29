import { test as base, expect, Page, request as playwrightRequest } from '@playwright/test';
import { ToolshopApiClient } from '../api/ToolshopApiClient';
import { env } from '../config/env';
import { cloudflareChallenge } from '../support/cloudflare';
import { loginOrSkip } from '../support/login';
import { AccountPage, CartPage, HomePage, LoginPage, ProductPage } from '../pages';

interface Fixtures {
  api: ToolshopApiClient;
  customerToken: string;
  homePage: HomePage;
  productPage: ProductPage;
  cartPage: CartPage;
  loginPage: LoginPage;
  accountPage: AccountPage;
  /** A browser page already signed in as the demo customer (token injected, no UI login). */
  customerPage: Page;
}

export const test = base.extend<Fixtures>({
  // When a UI test fails, check whether the public demo's CDN served a Cloudflare bot
  // challenge instead of the app. If so, record it as an annotation and a text attachment so
  // the report and CI log say "blocked by Cloudflare" rather than only "element not found".
  // Pass/fail is unchanged here: the test still fails. Specs that call skipOnCloudflareChallenge
  // (src/support/cloudflare.ts) skip with a reason instead, unless STRICT_CLOUDFLARE=1.
  page: async ({ page }, use, testInfo) => {
    await use(page);
    if (testInfo.status === testInfo.expectedStatus || page.isClosed()) return;
    const rayId = await cloudflareChallenge(page);
    if (rayId === null) return;
    const description =
      `Cloudflare served a bot challenge at ${page.url()} (Ray ID: ${rayId}); ` +
      'the app was not rendered. See docs/quarantine.md.';
    testInfo.annotations.push({ type: 'cloudflare-challenge', description });
    await testInfo.attach('cloudflare-challenge', { body: description, contentType: 'text/plain' });
  },

  // A dedicated API context so UI specs can also call the API for setup and
  // cross-checks, independent of the page's baseURL.
  api: async ({}, use) => {
    const context = await playwrightRequest.newContext({
      baseURL: `${env.apiUrl.replace(/\/$/, '')}/`,
      extraHTTPHeaders: { Accept: 'application/json' },
    });
    await use(new ToolshopApiClient(context));
    await context.dispose();
  },

  customerToken: async ({ api }, use) => {
    const { access_token } = await loginOrSkip(api, env.customer.email, env.customer.password);
    await use(access_token);
  },

  homePage: async ({ page }, use) => use(new HomePage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  accountPage: async ({ page }, use) => use(new AccountPage(page)),

  customerPage: async ({ page, customerToken }, use) => {
    // The Angular app keeps the JWT in localStorage under "auth-token".
    await page.addInitScript((token) => {
      window.localStorage.setItem('auth-token', token);
    }, customerToken);
    await use(page);
  },
});

export { expect };

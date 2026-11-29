import { test, expect } from '../../src/fixtures';
import type { Paginated, Product } from '../../src/api/types';

/**
 * Input handling on the public catalogue endpoints: hostile or out-of-range values should be
 * treated as data (empty result or a safe default), never as SQL and never as a 500.
 * Read-only: every request is a GET.
 */
test.describe('Catalogue API input handling', () => {
  test('SQL-style search text is treated as data, not as a query', async ({ api }) => {
    const response = await api.rawSearchProducts("' OR 1=1--");

    expect(response.status()).toBe(200);
    const body = (await response.json()) as Paginated<Product>;
    expect(body.total).toBe(0);
  });

  test('a bare % in search is escaped, not used as a LIKE wildcard', async ({ api }) => {
    const { total: all } = await api.products();
    const { total } = await api.searchProducts('%');

    expect(all).toBeGreaterThan(0);
    expect(total).toBe(0);
  });

  test('search is case-insensitive', async ({ api }) => {
    const lower = await api.searchProducts('pliers');
    const upper = await api.searchProducts('PLIERS');

    expect(lower.total).toBeGreaterThan(0);
    expect(upper.data.map((p) => p.id)).toEqual(lower.data.map((p) => p.id));
  });

  for (const page of ['0', '-1', 'abc']) {
    test(`invalid page "${page}" falls back to page 1`, async ({ api }) => {
      const response = await api.rawProducts({ page });

      expect(response.status()).toBe(200);
      const body = (await response.json()) as Paginated<Product>;
      expect(body.current_page).toBe(1);
      expect(body.data.length).toBeGreaterThan(0);
    });
  }

  test('a page past the end is empty but keeps consistent totals', async ({ api }) => {
    const first = await api.products({ page: 1 });

    const response = await api.rawProducts({ page: first.last_page + 100 });

    expect(response.status()).toBe(200);
    const body = (await response.json()) as Paginated<Product>;
    expect(body.data).toEqual([]);
    expect(body.total).toBe(first.total);
    expect(body.last_page).toBe(first.last_page);
  });

  test('a reversed price range returns no products instead of an error', async ({ api }) => {
    const response = await api.rawProducts({ between: 'price,20,10' });

    expect(response.status()).toBe(200);
    expect(((await response.json()) as Paginated<Product>).total).toBe(0);
  });

  test('an unknown sort column is rejected as a client error, not a 500', async ({ api }) => {
    // On 16 Nov 2026 the public demo answered `sort=nonexistent,asc` with
    // 500 {"message":"Something went wrong"}: the sort column is not validated before it reaches
    // the query. Marked expected-to-fail so the report shows it as a known finding; if the API
    // starts returning 400/422 (or ignores the bad column), this test flips.
    test.fail(true, 'known finding: unknown sort column returns 500 (16 Nov 2026)');
    const response = await api.rawProducts({ sort: 'nonexistent,asc' });

    expect(response.status()).toBeLessThan(500);
  });
});

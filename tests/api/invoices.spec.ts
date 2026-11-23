import { test, expect } from '../../src/fixtures';
import { ToolshopApiClient } from '../../src/api/ToolshopApiClient';
import { env } from '../../src/config/env';
import { loginOrSkip } from '../../src/support/login';

// Read-only checks on the demo customer's existing invoices: nothing is created or changed.
// The money check is the API-level twin of sql/checks/05 (subtotal mismatch).
const cents = (n: number) => Math.round(n * 100);
const SECOND_CUSTOMER = process.env.CUSTOMER2_EMAIL ?? 'customer2@practicesoftwaretesting.com';
const SECOND_PASSWORD = process.env.CUSTOMER2_PASSWORD ?? env.customer.password;

test.describe('Invoices API', () => {
  test('every invoice on page 1 has lines and its total equals the sum of its lines', async ({
    api,
    customerToken,
  }) => {
    api.useToken(customerToken);
    const page = await api.invoices(1);
    // The seeded demo customer always has invoices; an empty list is itself a failure.
    expect(page.data.length, 'demo customer has no invoices').toBeGreaterThan(0);

    for (const invoice of page.data) {
      expect(invoice.invoicelines.length, `${invoice.invoice_number} has no lines`).toBeGreaterThan(
        0,
      );
      const linesSum = invoice.invoicelines.reduce(
        (sum, line) => sum + cents(line.discounted_price ?? line.unit_price) * line.quantity,
        0,
      );
      const expected = linesSum - cents(invoice.additional_discount_amount ?? 0);
      expect(
        Math.abs(cents(invoice.total) - expected),
        `${invoice.invoice_number}: total ${invoice.total} vs lines ${expected / 100}`,
      ).toBeLessThanOrEqual(1);
      for (const line of invoice.invoicelines) {
        expect(line.quantity).toBeGreaterThan(0);
        expect(line.unit_price).toBeGreaterThan(0);
        expect(line.invoice_id).toBe(invoice.id);
      }
    }
  });

  test('a customer only sees their own invoices', async ({ api, customerToken }) => {
    const me = await api.useToken(customerToken).me();
    const page = await api.invoices(1);
    expect(page.data.every((invoice) => invoice.user_id === me.id)).toBe(true);
  });

  test("another customer cannot read this customer's invoice (404, no data leak)", async ({
    api,
    customerToken,
    playwright,
  }) => {
    const page = await api.useToken(customerToken).invoices(1);
    // The seeded demo customer always has invoices; an empty list is itself a failure.
    expect(page.data.length, 'demo customer has no invoices').toBeGreaterThan(0);
    const invoiceId = page.data[0]?.id ?? '';

    const context = await playwright.request.newContext({
      baseURL: `${env.apiUrl.replace(/\/$/, '')}/`,
      extraHTTPHeaders: { Accept: 'application/json' },
    });
    try {
      const other = new ToolshopApiClient(context);
      await loginOrSkip(other, SECOND_CUSTOMER, SECOND_PASSWORD);
      const response = await other.rawInvoice(invoiceId);
      expect(response.status()).toBe(404);
      expect(await response.text()).not.toContain(invoiceId);
    } finally {
      await context.dispose();
    }
  });

  test('reading an invoice without a token is rejected with 401', async ({
    api,
    customerToken,
  }) => {
    const page = await api.useToken(customerToken).invoices(1);
    // The seeded demo customer always has invoices; an empty list is itself a failure.
    expect(page.data.length, 'demo customer has no invoices').toBeGreaterThan(0);
    const response = await api.useToken(undefined).rawInvoice(page.data[0]?.id ?? '');
    expect(response.status()).toBe(401);
  });
});

import { test, expect } from '../../src/fixtures';

// POST /payment/check only validates details; it creates no order, so it is safe on the shared demo.
test.describe('Payment check API', () => {
  test('valid credit-card details are accepted', async ({ api }) => {
    const response = await api.rawPaymentCheck('credit-card', {
      credit_card_number: '1111-2222-3333-4444',
      expiration_date: '12/2030',
      cvv: '123',
      card_holder_name: 'Jane Doe',
    });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ message: expect.stringMatching(/successful/i) });
  });

  test('bad credit-card details are rejected field by field with 422', async ({ api }) => {
    const response = await api.rawPaymentCheck('credit-card', {
      credit_card_number: '1234',
      expiration_date: '01/2020',
      cvv: '1',
      card_holder_name: '',
    });
    expect(response.status()).toBe(422);
    const { errors } = (await response.json()) as { errors: Record<string, string[]> };
    expect(Object.keys(errors).sort()).toEqual([
      'payment_details.card_holder_name',
      'payment_details.credit_card_number',
      'payment_details.cvv',
      'payment_details.expiration_date',
    ]);
  });

  test('bank transfer without bank details is rejected with 422', async ({ api }) => {
    const response = await api.rawPaymentCheck('bank-transfer', {});
    expect(response.status()).toBe(422);
    const { errors } = (await response.json()) as { errors: Record<string, string[]> };
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining([
        'payment_details.bank_name',
        'payment_details.account_name',
        'payment_details.account_number',
      ]),
    );
  });

  test('an unknown payment method is rejected', async ({ api }) => {
    // Observed on the public demo on 2 Nov 2026: "bitcoin" (and an empty body) get 200
    // "Payment was successful". Marked expected-to-fail so the report shows it as a known
    // finding; if the API starts rejecting it, this test flips and tells us to remove the mark.
    test.fail(true, 'known finding: /payment/check accepts unknown payment methods (2 Nov 2026)');
    const response = await api.rawPaymentCheck('bitcoin', {});
    expect(response.status()).toBe(422);
  });
});

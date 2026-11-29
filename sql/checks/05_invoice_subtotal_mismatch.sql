-- HYPOTHESIS, not yet confirmed on live Toolshop data: an invoice's subtotal equals the sum of
-- its lines, using discounted_price when set, else unit_price, times quantity (1 cent tolerance).
-- Run against a seeded environment before treating a failure as a defect.
-- Returns violating rows; zero rows = pass.
SELECT i.id AS invoice_id, i.subtotal,
       SUM(COALESCE(ii.discounted_price, ii.unit_price) * ii.quantity) AS lines_sum
FROM invoices i
JOIN invoice_items ii ON ii.invoice_id = i.id
WHERE i.subtotal IS NOT NULL
GROUP BY i.id, i.subtotal
HAVING ABS(i.subtotal - SUM(COALESCE(ii.discounted_price, ii.unit_price) * ii.quantity)) > 0.01;

-- Each payment must belong to an existing invoice, and an invoice has at most one payment.
-- Returns violating rows; zero rows = pass.
SELECT p.invoice_id, COUNT(*) AS payments, MAX(CASE WHEN i.id IS NULL THEN 1 ELSE 0 END) AS orphaned
FROM payments p
LEFT JOIN invoices i ON i.id = p.invoice_id
GROUP BY p.invoice_id
HAVING COUNT(*) > 1 OR MAX(CASE WHEN i.id IS NULL THEN 1 ELSE 0 END) = 1;

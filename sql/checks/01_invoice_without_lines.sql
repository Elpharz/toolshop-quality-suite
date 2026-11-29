-- Every invoice must have at least one invoice line.
-- Returns violating rows; zero rows = pass.
SELECT i.id AS invoice_id, i.invoice_number
FROM invoices i
LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
WHERE ii.id IS NULL;

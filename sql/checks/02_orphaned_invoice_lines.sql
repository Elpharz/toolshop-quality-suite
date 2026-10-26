-- Invoice lines must point at an existing invoice and an existing product.
-- Returns violating rows; zero rows = pass.
SELECT ii.id AS line_id, ii.invoice_id, ii.product_id
FROM invoice_items ii
LEFT JOIN invoices i ON i.id = ii.invoice_id
LEFT JOIN products p ON p.id = ii.product_id
WHERE i.id IS NULL OR p.id IS NULL;

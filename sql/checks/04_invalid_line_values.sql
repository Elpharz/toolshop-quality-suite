-- Invoice lines need a positive quantity and a non-negative unit price.
-- Returns violating rows; zero rows = pass.
SELECT ii.id AS line_id, ii.invoice_id, ii.quantity, ii.unit_price
FROM invoice_items ii
WHERE ii.quantity <= 0 OR ii.unit_price < 0;

-- Broken data: each check must return at least one row (one planted fault per check).
INSERT INTO users VALUES ('u1','ann@example.test'),('u2',' ANN@example.test');        -- 03 duplicate email
INSERT INTO products VALUES ('p1','Hammer',10.00);
INSERT INTO invoices VALUES
  ('i1','INV-1',25.00,25.00,'u1'),                                                       -- 05 subtotal 25 vs lines 10
  ('i2','INV-2',NULL,NULL,'u2');                                                         -- 01 no lines
INSERT INTO invoice_items VALUES
  ('l1',10.00,1,NULL,NULL,'i1','p1'),
  ('l2',5.00,1,NULL,NULL,'i404','p1'),                                                   -- 02 orphan invoice
  ('l3',5.00,0,NULL,NULL,'i404','p404');                                                 -- 02 orphan product, 04 qty 0
INSERT INTO payments VALUES ('pay1','i1','cash'),('pay2','i1','cash'),('pay3','i404','cash'); -- 06 double + orphan

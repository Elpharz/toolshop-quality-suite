-- Clean data: every check must return zero rows.
INSERT INTO users VALUES ('u1','ann@example.test'),('u2','ben@example.test');
INSERT INTO products VALUES ('p1','Hammer',10.00),('p2','Pliers',5.50);
INSERT INTO invoices VALUES ('i1','INV-1',21.00,21.00,'u1'),('i2','INV-2',9.00,9.00,'u2');
INSERT INTO invoice_items VALUES
  ('l1',10.00,1,NULL,NULL,'i1','p1'),('l2',5.50,2,NULL,NULL,'i1','p2'),
  ('l3',10.00,1,10.00,9.00,'i2','p1');
INSERT INTO payments VALUES ('pay1','i1','cash-on-delivery'),('pay2','i2','bank-transfer');

-- Minimal subset of the Toolshop tables the checks read, column names as in upstream migrations
-- (testsmith-io/practice-software-testing @ ae7caec, sprint5). No foreign keys, so the faulty
-- fixture can hold the broken rows the checks must catch. Synthetic data only.
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL);
CREATE TABLE products (id TEXT PRIMARY KEY, name TEXT, price DECIMAL(10,2));
CREATE TABLE invoices (id TEXT PRIMARY KEY, invoice_number TEXT, subtotal DECIMAL(20,2), total DECIMAL(20,2), user_id TEXT);
CREATE TABLE invoice_items (id TEXT PRIMARY KEY, unit_price DECIMAL(10,2), quantity INTEGER, discount_percentage DECIMAL(8,2), discounted_price DECIMAL(8,2), invoice_id TEXT, product_id TEXT);
CREATE TABLE payments (id TEXT PRIMARY KEY, invoice_id TEXT, payment_method TEXT);

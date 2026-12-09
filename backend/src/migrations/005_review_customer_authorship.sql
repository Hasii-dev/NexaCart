ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id);

CREATE INDEX IF NOT EXISTS reviews_customer_id_idx ON reviews (customer_id);

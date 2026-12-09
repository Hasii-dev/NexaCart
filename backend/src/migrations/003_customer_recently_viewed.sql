BEGIN;

CREATE TABLE IF NOT EXISTS customer_recently_viewed_products (
  id BIGSERIAL PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT customer_recently_viewed_products_customer_product_unique
    UNIQUE (customer_id, product_id)
);

CREATE INDEX IF NOT EXISTS customer_recently_viewed_products_customer_viewed_idx
  ON customer_recently_viewed_products (customer_id, viewed_at DESC);

COMMIT;

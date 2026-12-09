BEGIN;

CREATE TABLE IF NOT EXISTS sales (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  discount_type VARCHAR(16) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  all_products BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  banner_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sales_date_range_check CHECK (ends_at > starts_at),
  CONSTRAINT sales_percentage_limit_check CHECK (discount_type <> 'percentage' OR discount_value <= 100)
);

CREATE TABLE IF NOT EXISTS sale_products (
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, product_id)
);

CREATE INDEX IF NOT EXISTS sales_schedule_idx
  ON sales (is_active, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS sale_products_product_idx
  ON sale_products (product_id, sale_id);

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS original_unit_price NUMERIC(12, 2);

UPDATE order_items
SET original_unit_price = unit_price
WHERE original_unit_price IS NULL;

ALTER TABLE order_items
  ALTER COLUMN original_unit_price SET NOT NULL;

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS sale_id INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'order_items_sale_id_fkey'
      AND conrelid = 'order_items'::regclass
  ) THEN
    ALTER TABLE order_items
      ADD CONSTRAINT order_items_sale_id_fkey
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS order_items_sale_id_idx
  ON order_items (sale_id);
CREATE INDEX IF NOT EXISTS order_items_discounted_idx
  ON order_items (order_id) WHERE discount_amount > 0;

COMMIT;

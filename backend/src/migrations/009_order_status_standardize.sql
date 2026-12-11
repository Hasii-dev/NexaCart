BEGIN;

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_status_check;

-- "Packed" is no longer a supported public status. Keep those orders active
-- at the closest remaining pre-shipment stage without cancelling or restocking.
UPDATE orders
SET status = 'Processing'
WHERE status = 'Packed';

ALTER TABLE orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN (
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled'
  ));

COMMIT;

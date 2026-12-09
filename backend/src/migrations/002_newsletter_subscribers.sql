BEGIN;

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  subscription_status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (subscription_status IN ('active', 'unsubscribed')),
  CONSTRAINT newsletter_subscribers_email_lowercase_check
    CHECK (email = LOWER(BTRIM(email))),
  CONSTRAINT newsletter_subscribers_email_unique UNIQUE (email)
);

COMMIT;

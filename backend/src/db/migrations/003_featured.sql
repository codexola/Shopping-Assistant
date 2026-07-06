-- Featured / trending products (hourly scrape)
CREATE TABLE IF NOT EXISTS featured_products (
  id                VARCHAR(64) PRIMARY KEY,
  category_slug     VARCHAR(64) NOT NULL,
  category_label    VARCHAR(128) NOT NULL,
  category_tag      VARCHAR(64) NOT NULL,
  name              VARCHAR(255) NOT NULL,
  description       TEXT NOT NULL,
  price             DECIMAL(12,2) NOT NULL,
  currency          VARCHAR(8) NOT NULL DEFAULT 'JPY',
  image_url         TEXT,
  source_url        TEXT,
  marketplace       VARCHAR(32),
  marketplace_name  VARCHAR(128),
  country           VARCHAR(4),
  rank              INTEGER NOT NULL DEFAULT 0,
  scraped_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_featured_category ON featured_products(category_slug, rank);
CREATE INDEX IF NOT EXISTS idx_featured_scraped ON featured_products(scraped_at DESC);

CREATE TABLE IF NOT EXISTS trending_scrape_runs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  products_count  INTEGER NOT NULL DEFAULT 0,
  status          VARCHAR(32) NOT NULL,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at    TIMESTAMPTZ
);

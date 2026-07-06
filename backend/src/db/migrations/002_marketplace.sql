-- Marketplace scraping extensions
-- Run via: npm run db:migrate

ALTER TABLE products ADD COLUMN IF NOT EXISTS marketplace VARCHAR(32);
ALTER TABLE products ADD COLUMN IF NOT EXISTS marketplace_name VARCHAR(128);
ALTER TABLE products ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS currency VARCHAR(8) DEFAULT 'USD';
ALTER TABLE products ADD COLUMN IF NOT EXISTS country VARCHAR(4);

CREATE TABLE IF NOT EXISTS scrape_jobs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id      UUID,
  query           TEXT NOT NULL,
  marketplaces    TEXT[] NOT NULL DEFAULT '{}',
  products_found  INTEGER NOT NULL DEFAULT 0,
  status          VARCHAR(32) NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_marketplace ON products(marketplace);
CREATE INDEX IF NOT EXISTS idx_products_country ON products(country);
CREATE INDEX IF NOT EXISTS idx_scrape_jobs_created ON scrape_jobs(created_at);

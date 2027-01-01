import { pool } from './pool.ts';
import { env } from '../config/env.ts';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(200) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role VARCHAR(24) NOT NULL DEFAULT 'BUSINESS_OWNER' CHECK (role IN ('SUPER_ADMIN', 'STAFF', 'BUSINESS_OWNER')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role_active ON users (role, is_active);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent VARCHAR(300) NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  category VARCHAR(60) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  logo VARCHAR(1000) NOT NULL DEFAULT '',
  cover_image VARCHAR(1000) NOT NULL DEFAULT '',
  phone VARCHAR(30) NOT NULL DEFAULT '',
  whatsapp VARCHAR(30) NOT NULL DEFAULT '',
  email VARCHAR(200) NOT NULL DEFAULT '',
  website VARCHAR(500) NOT NULL DEFAULT '',
  google_review_url VARCHAR(500) NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL DEFAULT '',
  state VARCHAR(80) NOT NULL DEFAULT '',
  country VARCHAR(80) NOT NULL DEFAULT 'India',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  working_hours VARCHAR(300) NOT NULL DEFAULT '',
  theme_preset VARCHAR(16) NOT NULL DEFAULT 'light',
  accent_color VARCHAR(16) NOT NULL DEFAULT '#D97706',
  business_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  feature_toggles JSONB NOT NULL DEFAULT '{"showLinks":true,"showCatalogue":true,"showPrices":true,"showCall":true,"showWhatsapp":true,"showEmail":true,"showWebsite":true,"showMap":true,"showVcard":true,"showShare":true,"showQr":true,"showReviews":true,"showBusinessDetails":true,"showWorkingHours":true}'::jsonb,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  test_expires_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  published_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_businesses_owner ON businesses (owner_id);
CREATE INDEX IF NOT EXISTS idx_businesses_status_category ON businesses (status, category);
CREATE INDEX IF NOT EXISTS idx_businesses_city ON businesses (city);

CREATE TABLE IF NOT EXISTS staff_business_assignments (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  assigned_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (staff_id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_assign_business ON staff_business_assignments (business_id);
CREATE INDEX IF NOT EXISTS idx_staff_assign_staff ON staff_business_assignments (staff_id);

CREATE TABLE IF NOT EXISTS nfc_cards (
  id TEXT PRIMARY KEY,
  serial_number VARCHAR(40) NOT NULL UNIQUE,
  nfc_uid VARCHAR(64) NOT NULL DEFAULT '',
  card_type VARCHAR(24) NOT NULL DEFAULT 'NTAG213' CHECK (card_type IN ('NTAG213', 'NTAG215', 'NTAG216', 'METAL', 'PVC', 'STANDEE')),
  business_id TEXT REFERENCES businesses(id) ON DELETE SET NULL,
  redirect_token VARCHAR(64) NOT NULL UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'UNASSIGNED' CHECK (status IN ('UNASSIGNED', 'ASSIGNED', 'ACTIVE', 'INACTIVE', 'LOST', 'DAMAGED', 'SUSPENDED', 'RETIRED')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  valid_until TIMESTAMPTZ,
  test_expires_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  published_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ,
  written_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  last_used_at TIMESTAMPTZ,
  write_count INTEGER NOT NULL DEFAULT 0,
  created_by_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nfc_cards_business ON nfc_cards (business_id);
CREATE INDEX IF NOT EXISTS idx_nfc_cards_status ON nfc_cards (status);

CREATE TABLE IF NOT EXISTS catalogue_items (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  price NUMERIC(10, 2),
  discount_price NUMERIC(10, 2),
  show_price BOOLEAN NOT NULL DEFAULT TRUE,
  image VARCHAR(1000) NOT NULL DEFAULT '',
  category VARCHAR(60) NOT NULL DEFAULT '',
  availability VARCHAR(24) NOT NULL DEFAULT 'IN_STOCK' CHECK (availability IN ('IN_STOCK', 'OUT_OF_STOCK', 'ON_ORDER')),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_catalogue_biz_order ON catalogue_items (business_id, is_active, display_order);

CREATE TABLE IF NOT EXISTS business_links (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title VARCHAR(80) NOT NULL,
  url VARCHAR(500) NOT NULL,
  icon VARCHAR(40) NOT NULL DEFAULT 'link',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_links_biz_order ON business_links (business_id, is_active, display_order);

CREATE TABLE IF NOT EXISTS tap_events (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  card_id TEXT REFERENCES nfc_cards(id) ON DELETE SET NULL,
  source VARCHAR(16) NOT NULL DEFAULT 'DIRECT' CHECK (source IN ('NFC', 'QR', 'DIRECT')),
  event_type VARCHAR(24) NOT NULL DEFAULT 'VIEW' CHECK (event_type IN ('VIEW', 'WHATSAPP', 'PHONE', 'EMAIL', 'WEBSITE', 'MAP', 'VCARD', 'SHARE', 'CATALOGUE', 'ENQUIRY', 'LINK_CLICK', 'REVIEW_CLICK')),
  link_id TEXT REFERENCES business_links(id) ON DELETE SET NULL,
  visitor_fingerprint_hash VARCHAR(128) NOT NULL DEFAULT '',
  device_type VARCHAR(40) NOT NULL DEFAULT 'Desktop',
  referrer VARCHAR(300) NOT NULL DEFAULT '',
  user_agent VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tap_events_biz_created ON tap_events (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tap_events_card_created ON tap_events (card_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tap_events_source_type ON tap_events (source, event_type);

CREATE TABLE IF NOT EXISTS link_clicks (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  link_id TEXT NOT NULL REFERENCES business_links(id) ON DELETE CASCADE,
  source VARCHAR(16) NOT NULL DEFAULT 'DIRECT' CHECK (source IN ('NFC', 'QR', 'DIRECT')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_link_clicks_biz_created ON link_clicks (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_link_clicks_link ON link_clicks (link_id);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  message VARCHAR(500) NOT NULL,
  type VARCHAR(24) NOT NULL DEFAULT 'INFO' CHECK (type IN ('INFO', 'SUCCESS', 'WARNING', 'CARD', 'BUSINESS')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  user_email VARCHAR(200) NOT NULL DEFAULT '',
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(128) NOT NULL,
  metadata VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS platform_settings (
  id TEXT PRIMARY KEY,
  site_name VARCHAR(80) NOT NULL DEFAULT 'DI NFC',
  tap_base_url VARCHAR(200) NOT NULL DEFAULT 'https://tap.dakshyaminnovations.in',
  support_whatsapp VARCHAR(30) NOT NULL DEFAULT '',
  support_phone VARCHAR(30) NOT NULL DEFAULT '',
  support_email VARCHAR(200) NOT NULL DEFAULT '',
  default_country VARCHAR(60) NOT NULL DEFAULT 'India',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  uploaded_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  folder VARCHAR(80) NOT NULL DEFAULT 'di_nfc/catalogue',
  mime_type VARCHAR(40) NOT NULL DEFAULT 'image/webp',
  byte_size INTEGER NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

const ALTER_SQL = `
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS google_review_url VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS business_details JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS feature_toggles JSONB NOT NULL DEFAULT '{"showLinks":true,"showCatalogue":true,"showPrices":true,"showCall":true,"showWhatsapp":true,"showEmail":true,"showWebsite":true,"showMap":true,"showVcard":true,"showShare":true,"showQr":true,"showReviews":true,"showBusinessDetails":true,"showWorkingHours":true}'::jsonb;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS test_expires_at TIMESTAMPTZ;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS published_by_id TEXT REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE nfc_cards ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE nfc_cards ADD COLUMN IF NOT EXISTS valid_until TIMESTAMPTZ;
ALTER TABLE nfc_cards ADD COLUMN IF NOT EXISTS test_expires_at TIMESTAMPTZ;
ALTER TABLE nfc_cards ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
ALTER TABLE nfc_cards ADD COLUMN IF NOT EXISTS published_by_id TEXT REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE catalogue_items ADD COLUMN IF NOT EXISTS show_price BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE platform_settings ADD COLUMN IF NOT EXISTS support_phone VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE platform_settings ADD COLUMN IF NOT EXISTS support_email VARCHAR(200) NOT NULL DEFAULT '';

-- Allow REVIEW_CLICK event type on existing tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tap_events_event_type_check') THEN
    ALTER TABLE tap_events DROP CONSTRAINT tap_events_event_type_check;
  END IF;
  ALTER TABLE tap_events ADD CONSTRAINT tap_events_event_type_check
    CHECK (event_type IN ('VIEW', 'WHATSAPP', 'PHONE', 'EMAIL', 'WEBSITE', 'MAP', 'VCARD', 'SHARE', 'CATALOGUE', 'ENQUIRY', 'LINK_CLICK', 'REVIEW_CLICK'));
END $$;
`;

export async function runMigrations(): Promise<void> {
  if (!env.isDatabaseConfigured) {
    throw new Error('DATABASE_URL is not configured.');
  }
  await pool.query(SCHEMA_SQL);
  await pool.query(ALTER_SQL);
  await pool.query(
    `INSERT INTO platform_settings (id, site_name, tap_base_url, support_whatsapp, default_country)
     VALUES ('general', 'DI NFC', $1, $2, 'India')
     ON CONFLICT (id) DO NOTHING`,
    [env.TAP_BASE_URL, env.DAKSHYAM_SUPPORT_WHATSAPP],
  );
}

// Allow direct execution: npx tsx server/db/migrate.ts
if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations()
    .then(async () => {
      console.log('Supabase PostgreSQL schema migrations completed successfully.');
      await pool.end();
    })
    .catch(async (err) => {
      console.error('Migration failed:', err);
      await pool.end().catch(() => undefined);
      process.exit(1);
    });
}

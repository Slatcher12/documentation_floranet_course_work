/**
 * DDL-схема бази даних SQLite.
 */
export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT    NOT NULL UNIQUE,
  password_hash   TEXT    NOT NULL,
  full_name       TEXT    NOT NULL,
  phone           TEXT,
  address         TEXT,
  role            TEXT    NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  card_type       TEXT    NOT NULL DEFAULT 'bonus' CHECK (card_type IN ('bonus','gold','social')),
  bonus_balance   INTEGER NOT NULL DEFAULT 0,
  total_spent     REAL    NOT NULL DEFAULT 0,
  notify_email    INTEGER NOT NULL DEFAULT 1,
  notify_sms      INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS salons (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  address     TEXT NOT NULL,
  phone       TEXT,
  open_hours  TEXT,
  active      INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS events (
  code        TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT,
  icon        TEXT
);

CREATE TABLE IF NOT EXISTS flowers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  kind       TEXT    NOT NULL DEFAULT 'flower' CHECK (kind IN ('flower','greenery')),
  color      TEXT    NOT NULL DEFAULT '#e75480',
  price      REAL    NOT NULL CHECK (price >= 0),
  stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active     INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bouquets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  description TEXT,
  event_code  TEXT    REFERENCES events(code) ON DELETE SET NULL,
  work_fee    REAL    NOT NULL DEFAULT 0,
  image_url   TEXT,
  is_new      INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bouquet_items (
  bouquet_id  INTEGER NOT NULL REFERENCES bouquets(id) ON DELETE CASCADE,
  flower_id   INTEGER NOT NULL REFERENCES flowers(id),
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (bouquet_id, flower_id)
);

CREATE TABLE IF NOT EXISTS options (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  code    TEXT    NOT NULL UNIQUE,
  kind    TEXT    NOT NULL CHECK (kind IN ('packaging','ribbon','card','extra')),
  name    TEXT    NOT NULL,
  price   REAL    NOT NULL DEFAULT 0,
  active  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL REFERENCES users(id),
  salon_id          INTEGER NOT NULL REFERENCES salons(id),
  status            TEXT    NOT NULL,
  event_code        TEXT    REFERENCES events(code),
  delivery_method   TEXT    NOT NULL,
  delivery_address  TEXT,
  delivery_date     TEXT,
  recipient_name    TEXT,
  recipient_phone   TEXT,
  greeting_text     TEXT,
  card_type         TEXT    NOT NULL,
  subtotal          REAL    NOT NULL,
  discount          REAL    NOT NULL DEFAULT 0,
  bonus_used        INTEGER NOT NULL DEFAULT 0,
  delivery_cost     REAL    NOT NULL DEFAULT 0,
  total             REAL    NOT NULL,
  bonus_earned      INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  bouquet_id       INTEGER REFERENCES bouquets(id) ON DELETE SET NULL,
  is_custom        INTEGER NOT NULL DEFAULT 0,
  name             TEXT    NOT NULL,
  description      TEXT,
  composition_json TEXT    NOT NULL,
  options_json     TEXT    NOT NULL DEFAULT '[]',
  unit_price       REAL    NOT NULL,
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  line_total       REAL    NOT NULL
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     TEXT    NOT NULL,
  note       TEXT,
  changed_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT    NOT NULL,
  title      TEXT    NOT NULL,
  message    TEXT    NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_user    ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_notif_user     ON notifications(user_id, is_read);
`;

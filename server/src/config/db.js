import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// SQLite file located in project root "subguard.db"
const dbPath = path.resolve(__dirname, '../../subguard.db');
const db = new Database(dbPath);

// Enable WAL mode for better concurrency and reliability
db.pragma('journal_mode = WAL');

export function initDatabase() {
  // 1. Ensure core tables exist (including users)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      cost REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('weekly','monthly','quarterly','yearly')),
      next_renewal_date TEXT NOT NULL,
      auto_renew INTEGER NOT NULL DEFAULT 1,
      website_url TEXT,
      notes TEXT,
      payment_method TEXT,
      cancel_url TEXT,
      cancel_steps TEXT,
      usage_level TEXT CHECK(usage_level IN ('High','Medium','Low')),
      is_trial INTEGER DEFAULT 0,
      previous_cost REAL,
      price_history TEXT,
      reviewed_cycle INTEGER DEFAULT 0,
      item_type TEXT DEFAULT 'subscription',
      user_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE,
      email TEXT DEFAULT '',
      whatsapp_number TEXT DEFAULT '',
      enable_price_hike INTEGER DEFAULT 1,
      enable_7day INTEGER DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS alert_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      type TEXT,
      content TEXT,
      status TEXT,
      subscription_id TEXT,
      mailto_link TEXT,
      whatsapp_link TEXT,
      user_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      expense_date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // 2. Safe Auto-migrations for existing tables
  // Add user_id and item_type columns if missing from existing database tables
  const subCols = db.pragma('table_info(subscriptions)').map(c => c.name);
  if (!subCols.includes('user_id')) {
    db.exec('ALTER TABLE subscriptions ADD COLUMN user_id INTEGER');
  }
  if (!subCols.includes('item_type')) {
    db.exec("ALTER TABLE subscriptions ADD COLUMN item_type TEXT DEFAULT 'subscription'");
  }

  const notifCols = db.pragma('table_info(notification_settings)').map(c => c.name);
  if (!notifCols.includes('user_id')) {
    db.exec('ALTER TABLE notification_settings ADD COLUMN user_id INTEGER');
  }

  const alertCols = db.pragma('table_info(alert_logs)').map(c => c.name);
  if (!alertCols.includes('user_id')) {
    db.exec('ALTER TABLE alert_logs ADD COLUMN user_id INTEGER');
  }

  // Create performance indices
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_subs_user_id ON subscriptions(user_id);
    CREATE INDEX IF NOT EXISTS idx_notif_user_id ON notification_settings(user_id);
    CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alert_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, expense_date);
  `);

  // Migrate legacy data without user_id: if existing rows have user_id IS NULL and users table has rows or demo user, bind them
  const legacySubCount = db.prepare('SELECT count(*) as count FROM subscriptions WHERE user_id IS NULL').get().count;
  if (legacySubCount > 0) {
    // If a default user exists, assign legacy subscriptions to user 1
    db.prepare('UPDATE subscriptions SET user_id = 1 WHERE user_id IS NULL').run();
    db.prepare('UPDATE notification_settings SET user_id = 1 WHERE user_id IS NULL').run();
    db.prepare('UPDATE alert_logs SET user_id = 1 WHERE user_id IS NULL').run();
  }

  // Remove all pre-seeded sample subscriptions and sample alert logs so the app starts completely empty ($0.00, 0 subscriptions)
  try {
    db.prepare("DELETE FROM subscriptions WHERE id LIKE 'sub-%' OR name IN ('Netflix Premium', 'Paramount+ with Showtime', 'Spotify Premium', 'Disney+ Bundle', 'MasterClass Annual', 'GitHub Copilot Pro')").run();
    db.prepare("DELETE FROM alert_logs WHERE subscription_id LIKE 'sub-%'").run();
  } catch (err) {
    // ignore
  }
}

// Run init on module load
initDatabase();

export default db;

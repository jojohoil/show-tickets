
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const db = new Database(path.join(__dirname, '../../data.sqlite'));

export function migrate() {
  db.pragma('journal_mode = WAL');

  db.prepare(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    birthdate TEXT,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();

  db.prepare(`CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    description TEXT,
    organizer_name TEXT,
    organizer_phone TEXT,
    organizer_email TEXT,
    organizer_website TEXT,
    manager_name TEXT,
    manager_email TEXT,
    event_icon_url TEXT,
    poster_image_url TEXT,
    terms_and_conditions TEXT,
    status TEXT DEFAULT 'قريباً',
    overall_start_at TEXT,
    overall_end_at TEXT,
    auto_status_rule INTEGER DEFAULT 1,
    created_by TEXT,
    created_at TEXT
  )`).run();

  db.prepare(`CREATE TABLE IF NOT EXISTS shows (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    date TEXT,
    start_time TEXT,
    end_time TEXT,
    seat_capacity INTEGER,
    status TEXT DEFAULT 'متاح',
    notes TEXT,
    FOREIGN KEY(event_id) REFERENCES events(id)
  )`).run();

  db.prepare(`CREATE TABLE IF NOT EXISTS ticket_categories (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    name TEXT NOT NULL,
    color_hex TEXT NOT NULL,
    zone TEXT,
    price INTEGER DEFAULT 0,
    stock INTEGER DEFAULT 0,
    is_free INTEGER DEFAULT 0,
    FOREIGN KEY(event_id) REFERENCES events(id)
  )`).run();

  db.prepare(`CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    name TEXT NOT NULL,
    icon_url TEXT,
    price INTEGER DEFAULT 0,
    stock INTEGER DEFAULT 0,
    per_show INTEGER DEFAULT 0,
    FOREIGN KEY(event_id) REFERENCES events(id)
  )`).run();

  db.prepare(`CREATE TABLE IF NOT EXISTS discounts (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    code TEXT NOT NULL,
    percent_off INTEGER DEFAULT 0,
    valid_from TEXT,
    valid_to TEXT,
    usage_limit INTEGER,
    used_count INTEGER DEFAULT 0,
    UNIQUE(event_id, code),
    FOREIGN KEY(event_id) REFERENCES events(id)
  )`).run();

  db.prepare(`CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    event_id TEXT,
    action TEXT,
    meta_json TEXT,
    created_at TEXT
  )`).run();
}

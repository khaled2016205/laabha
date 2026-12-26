// LAABHA — database layer (SQLite via node:sqlite, zero native deps).
// Schema mirrors supabase/migrations/0001_init.sql so the same code can be
// ported to Postgres later. All game logic lives server-side (server.mjs).
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = process.env.LAABHA_DB || path.join(__dirname, "data", "laabha.db");
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });

export const db = new DatabaseSync(DB_FILE);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

// Lightweight in-place migrations for databases created by earlier builds.
function ensureColumn(table, column, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
}

db.exec(`
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  avatar TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'ar',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT,
  host_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'lobby',      -- lobby | playing | finished
  locale TEXT NOT NULL DEFAULT 'ar',
  settings TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS room_players (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id TEXT,
  name TEXT NOT NULL,
  team INTEGER NOT NULL DEFAULT 0,          -- 0 none | 1 blue | 2 red
  connected INTEGER NOT NULL DEFAULT 1,
  joined_at INTEGER NOT NULL,
  UNIQUE(room_id, user_id)
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icon TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  locale TEXT NOT NULL,                       -- ar | en
  prompt TEXT NOT NULL,
  options TEXT NOT NULL,                      -- JSON array of 4
  answer INTEGER NOT NULL,                    -- 0..3 (never sent to clients early)
  explanation TEXT NOT NULL DEFAULT '',
  difficulty INTEGER NOT NULL DEFAULT 1,      -- 1..3
  points INTEGER NOT NULL DEFAULT 100,
  img TEXT NOT NULL DEFAULT '',               -- illustration key → /qimg/<img>.svg
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE(category_id, slug, locale)
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'playing',     -- playing | finished
  locale TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  winner_team INTEGER,                        -- 0 tie, 1, 2 or NULL
  active_team INTEGER NOT NULL DEFAULT 1,
  turn_passed INTEGER NOT NULL DEFAULT 0,
  question_id INTEGER,
  question_ended_at INTEGER,
  question_phase TEXT NOT NULL DEFAULT 'idle', -- idle | answering | stealing | revealed
  revealed_from_steal INTEGER NOT NULL DEFAULT 0, -- whether the current reveal came from a steal window
  answered_by TEXT,
  answered_team INTEGER,
  answer_correct INTEGER
);
CREATE TABLE IF NOT EXISTS match_question_states (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id),
  state TEXT NOT NULL DEFAULT 'used',         -- used | answered | skipped
  selected_by_team INTEGER,
  resolved_at INTEGER,
  PRIMARY KEY(match_id, question_id)
);
CREATE TABLE IF NOT EXISTS scores (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(match_id, team)
);
CREATE TABLE IF NOT EXISTS match_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter TEXT,
  question_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'ar',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_players_room ON room_players(room_id);
CREATE INDEX IF NOT EXISTS idx_questions_lookup ON questions(category_id, locale, active);
CREATE INDEX IF NOT EXISTS idx_states_match ON match_question_states(match_id);
`);

ensureColumn("matches", "revealed_from_steal", "INTEGER NOT NULL DEFAULT 0");
ensureColumn("questions", "img", "TEXT NOT NULL DEFAULT ''");

export function now() { return Date.now(); }

export function toCamelQuestions(rows) {
  return rows.map((r) => ({
    id: r.id, categoryId: r.category_id, locale: r.locale, prompt: r.prompt,
    options: JSON.parse(r.options), difficulty: r.difficulty, points: r.points,
  }));
}

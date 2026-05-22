"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteSession = exports.deleteMessages = exports.getMessages = exports.insertMessage = exports.touchSession = exports.createSession = exports.getSession = exports.db = void 0;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const DATA_DIR = path_1.default.resolve(__dirname, '..', 'data');
const DB_PATH = path_1.default.join(DATA_DIR, 'you-absolutely-wrong.db');
// Ensure data directory exists
if (!fs_1.default.existsSync(DATA_DIR)) {
    fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
}
const db = new better_sqlite3_1.default(DB_PATH);
exports.db = db;
// Enable WAL mode for better concurrent reads
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_active_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'bot')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_last_active ON sessions(last_active_at);
`);
// Prepared statements for performance
const getSession = db.prepare('SELECT id, created_at, last_active_at FROM sessions WHERE id = ?');
exports.getSession = getSession;
const createSession = db.prepare('INSERT INTO sessions (id) VALUES (?)');
exports.createSession = createSession;
const touchSession = db.prepare("UPDATE sessions SET last_active_at = datetime('now') WHERE id = ?");
exports.touchSession = touchSession;
const insertMessage = db.prepare('INSERT INTO messages (session_id, role, content) VALUES (?, ?, ?)');
exports.insertMessage = insertMessage;
const getMessages = db.prepare('SELECT id, role, content, created_at FROM messages WHERE session_id = ? ORDER BY created_at ASC');
exports.getMessages = getMessages;
const deleteMessages = db.prepare('DELETE FROM messages WHERE session_id = ?');
exports.deleteMessages = deleteMessages;
const deleteSession = db.prepare('DELETE FROM sessions WHERE id = ?');
exports.deleteSession = deleteSession;
// Periodic cleanup of old sessions (runs every hour)
function cleanupOldSessions() {
    db.exec(`
    DELETE FROM messages WHERE session_id IN (
      SELECT id FROM sessions WHERE last_active_at < datetime('now', '-7 days')
    );
    DELETE FROM sessions WHERE last_active_at < datetime('now', '-7 days');
  `);
}
// Run cleanup on startup and every hour
cleanupOldSessions();
setInterval(cleanupOldSessions, 60 * 60 * 1000);

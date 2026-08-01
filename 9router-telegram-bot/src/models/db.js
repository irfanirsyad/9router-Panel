// src/models/db.js
const sqlite3 = require('better-sqlite3');
const { SQLITE_PATH } = require('../config/constants');
const logger = require('../utils/logger');

let db;

async function setupDatabase() {
  try {
    db = sqlite3(SQLITE_PATH);
    logger.info(`Connected to SQLite database at ${SQLITE_PATH}`);

    // Run migrations
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        telegram_id TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        username TEXT,
        first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS installs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        status TEXT NOT NULL DEFAULT 'idle',  -- idle|installing|running|stopped|error|installed
        version TEXT,
        pid INTEGER,
        port INTEGER,
        public_url TEXT,
        installed_at DATETIME,
        started_at DATETIME,
        error TEXT
      );
    `);
    logger.info('Database migrations applied successfully.');
  } catch (error) {
    logger.error('Error setting up database:', error);
    process.exit(1);
  }
}

function getDatabase() {
  if (!db) {
    logger.error('Database not initialized. Call setupDatabase() first.');
    process.exit(1);
  }
  return db;
}

module.exports = { setupDatabase, getDatabase };

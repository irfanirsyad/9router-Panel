// src/models/users.js
const { getDatabase } = require('./db');

class User {
  static findOrCreate(telegram_id, username) {
    const db = getDatabase();
    let user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegram_id);
    if (!user) {
      const stmt = db.prepare('INSERT INTO users (telegram_id, username, role) VALUES (?, ?, ?)');
      stmt.run(telegram_id, username, 'user');
      user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegram_id);
    }
    return user;
  }

  static getAdminUsers() {
    const db = getDatabase();
    return db.prepare('SELECT * FROM users WHERE role = ?').all('admin');
  }

  static updateRole(telegram_id, role) {
    const db = getDatabase();
    const stmt = db.prepare('UPDATE users SET role = ? WHERE telegram_id = ?');
    stmt.run(role, telegram_id);
  }
}

module.exports = User;

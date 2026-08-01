// src/models/installs.js
const { getDatabase } = require('./db');

class Install {
  static get() {
    const db = getDatabase();
    return db.prepare('SELECT * FROM installs ORDER BY id DESC LIMIT 1').get();
  }

  static create(data) {
    const db = getDatabase();
    const { status, version, pid, port, public_url, installed_at, started_at, error } = data;
    const stmt = db.prepare(`
      INSERT INTO installs (status, version, pid, port, public_url, installed_at, started_at, error)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(status, version, pid, port, public_url, installed_at, started_at, error);
    return info.lastInsertRowid;
  }

  static update(id, data) {
    const db = getDatabase();
    let query = 'UPDATE installs SET ';
    const params = [];
    for (const key in data) {
      query += `${key} = ?, `;
      params.push(data[key]);
    }
    query = query.slice(0, -2) + ' WHERE id = ?'; // Remove trailing comma and add WHERE clause
    params.push(id);

    const stmt = db.prepare(query);
    stmt.run(params);
  }
}

module.exports = Install;

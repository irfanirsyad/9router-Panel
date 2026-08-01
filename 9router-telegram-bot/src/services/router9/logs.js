// src/services/router9/logs.js
// This file is mostly handled by manager.js for ring buffer logs
// We can add persistent file reading here if needed in the future

const fs = require('fs');
const path = require('path');

const LOG_FILE_PATH = path.join(process.cwd(), 'data', '9router.log');

function read9RouterFullLogs(lines = 100) {
  if (fs.existsSync(LOG_FILE_PATH)) {
    const content = fs.readFileSync(LOG_FILE_PATH, 'utf8');
    const allLines = content.split('\n').filter(line => line.trim() !== '');
    return allLines.slice(-lines).join('\n');
  }
  return 'Log file not found.';
}

module.exports = { read9RouterFullLogs };

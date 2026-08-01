// src/utils/formatter.js
function formatUptime(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  let result = [];
  if (days) result.push(`${days} hari`);
  if (hours % 24) result.push(`${hours % 24} jam`);
  if (minutes % 60) result.push(`${minutes % 60} menit`);
  if (seconds % 60) result.push(`${seconds % 60} detik`);

  return result.length ? result.join(', ') : '0 detik';
}

module.exports = { formatUptime };

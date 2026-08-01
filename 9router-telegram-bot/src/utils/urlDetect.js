// src/utils/urlDetect.js
const fetch = require('node-fetch');
const { PUBLIC_URL, SERVER_PORT } = require('../config/constants');
const logger = require('./logger');

async function getPublicUrl() {
  if (PUBLIC_URL) {
    logger.info(`Menggunakan PUBLIC_URL dari .env: ${PUBLIC_URL}`);
    // If PUBLIC_URL is provided, assume it's the full base URL
    // Append SERVER_PORT if not already present and it's a domain/IP without port
    const url = PUBLIC_URL.startsWith('http') ? PUBLIC_URL : `http://${PUBLIC_URL}`;
    if (!url.includes(':') && SERVER_PORT) {
      return `${url}:${SERVER_PORT}`;
    }
    return url;
  }

  // Try to detect public IP
  const ipSources = [
    'https://api.ipify.org',
    'https://ifconfig.me/ip',
    'https://icanhazip.com',
  ];

  let publicIp = null;
  for (const source of ipSources) {
    try {
      const response = await fetch(source, { timeout: 3000 });
      if (response.ok) {
        publicIp = (await response.text()).trim();
        logger.info(`IP publik terdeteksi via ${source}: ${publicIp}`);
        break;
      }
    } catch (error) {
      logger.warn(`Gagal deteksi IP publik dari ${source}: ${error.message}`);
    }
  }

  if (publicIp) {
    return `http://${publicIp}:${SERVER_PORT}`;
  }

  logger.error('Gagal mendeteksi IP publik dan PUBLIC_URL tidak diset. Default ke localhost.');
  return `http://localhost:${SERVER_PORT}`;
}

module.exports = { getPublicUrl };

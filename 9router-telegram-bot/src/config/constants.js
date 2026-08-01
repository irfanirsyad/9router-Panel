// src/config/constants.js
require('dotenv').config();

module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN,
  ADMIN_IDS: process.env.ADMIN_IDS ? process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim())) : [],
  PUBLIC_URL: process.env.PUBLIC_URL,
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  SQLITE_PATH: process.env.SQLITE_PATH || './data/database.sqlite',
  // Pterodactyl-specific
  SERVER_PORT: process.env.SERVER_PORT ? parseInt(process.env.SERVER_PORT) : 20128,
  CONTAINER_NAME: process.env.CONTAINER_NAME || 'pterodactyl-bot-9router', // for logging purpose
};

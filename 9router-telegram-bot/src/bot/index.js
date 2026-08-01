// src/bot/index.js
const { Telegraf } = require('telegraf');
require('dotenv').config();

const { BOT_TOKEN, ADMIN_IDS } = require('../config/constants');
const logger = require('../utils/logger');
const { setupDatabase } = require('../models/db');
const rbacMiddleware = require('./middleware/rbac');
const commands = require('./handlers/commands');
const { autoStart9Router } = require('../services/router9/manager');

async function startBot() {
  if (!BOT_TOKEN) {
    logger.error('BOT_TOKEN is not defined in .env');
    process.exit(1);
  }

  const bot = new Telegraf(BOT_TOKEN);

  // Setup database
  await setupDatabase();

  // Middlewares
  bot.use(rbacMiddleware); // RBAC before other handlers that might be restricted

  // Handlers
  commands.setup(bot);

  // Error handling
  bot.catch((err, ctx) => {
    logger.error(`Error for ${ctx.updateType}:`, err);
    if (ctx.chat) {
      ctx.reply('Terjadi kesalahan. Silakan coba lagi nanti.');
    }
  });

  // Start bot
  bot.launch()
    .then(async () => {
      logger.info('Bot started successfully');
      await autoStart9Router(); // Attempt to auto-start 9Router if previously running
    })
    .catch((err) => {
      logger.error('Failed to start bot:', err);
      process.exit(1);
    });

  // Enable graceful stop
  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
}

startBot();

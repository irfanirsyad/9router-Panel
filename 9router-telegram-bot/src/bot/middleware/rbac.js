// src/bot/middleware/rbac.js
const { ADMIN_IDS } = require('../../config/constants');
const logger = require('../../utils/logger');
const User = require('../../models/users');

const rbacMiddleware = async (ctx, next) => {
  const telegramId = ctx.from.id;
  const username = ctx.from.username || ctx.from.first_name;

  // Ensure user exists in DB
  let user = User.findOrCreate(telegramId, username);

  // If user is in ADMIN_IDS, ensure their role is 'admin' in DB
  if (ADMIN_IDS.includes(telegramId) && user.role !== 'admin') {
    User.updateRole(telegramId, 'admin');
    user = User.findOrCreate(telegramId, username); // Re-fetch updated user
    logger.info(`User ${username} (${telegramId}) promoted to admin.`);
  } else if (!ADMIN_IDS.includes(telegramId) && user.role === 'admin') {
    // If user was admin but not in ADMIN_IDS anymore, demote
    User.updateRole(telegramId, 'user');
    user = User.findOrCreate(telegramId, username); // Re-fetch updated user
    logger.info(`User ${username} (${telegramId}) demoted from admin.`);
  }

  ctx.state.user = user; // Attach user to context

  // Check if command is restricted and user is not admin
  if (ctx.message && ctx.message.text && ctx.message.text.startsWith('/')) {
    const command = ctx.message.text.split(' ')[0];
    const restrictedCommands = ['/install', '/status', '/restart', '/stop', '/logs'];
    if (restrictedCommands.includes(command) && ctx.state.user.role !== 'admin') {
      logger.warn(`Non-admin user ${username} (${telegramId}) attempted command: ${command}`);
      await ctx.reply('Perintah ini hanya untuk admin.');
      return;
    }
  }

  await next();
};

module.exports = rbacMiddleware;
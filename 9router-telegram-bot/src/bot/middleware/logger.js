// src/bot/middleware/logger.js
const logger = require('../../utils/logger');

const logMiddleware = (ctx, next) => {
  logger.info(`[${ctx.from.id}] ${ctx.from.username || ctx.from.first_name}: ${ctx.message ? ctx.message.text : 'callback_query'}`);
  return next();
};

module.exports = logMiddleware;
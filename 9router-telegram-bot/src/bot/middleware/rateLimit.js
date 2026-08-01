// src/bot/middleware/rateLimit.js
const { RateLimiterMemory } = require('rate-limiter-flexible');
const logger = require('../../utils/logger');

const rateLimiter = new RateLimiterMemory({
  points: 5, // 5 points
  duration: 10, // per 10 seconds
});

const rateLimitMiddleware = async (ctx, next) => {
  try {
    await rateLimiter.consume(ctx.from.id);
    await next();
  } catch (rejRes) {
    logger.warn(`Rate limit exceeded for user ${ctx.from.id}`);
    if (ctx.updateType === 'message') {
      await ctx.reply('Terlalu banyak permintaan. Harap tunggu sebentar.');
    }
  }
};

module.exports = rateLimiter;
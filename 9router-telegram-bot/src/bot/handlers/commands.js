// src/bot/handlers/commands.js
const { Markup } = require('telegraf');
const { checkNodeVersion, install9Router, get9RouterVersion } = require('../../services/router9/installer');
const { start9Router, stop9Router, get9RouterStatus, get9RouterLogs } = require('../../services/router9/manager');
const Install = require('../../models/installs');
const logger = require('../../utils/logger');
const { formatUptime } = require('../../utils/formatter');

function setup(bot) {
  bot.command('start', async (ctx) => {
    const user = ctx.state.user;
    let welcomeMessage = `Halo ${user.username}! Selamat datang di 9Router Installer Bot.`;
    if (user.role === 'admin') {
      welcomeMessage += '\nAnda adalah seorang admin. Gunakan perintah yang tersedia untuk mengelola 9Router.';
    } else {
      welcomeMessage += '\nAnda bukan admin bot ini. Beberapa perintah mungkin tidak bisa diakses.';
    }

    const keyboard = Markup.inlineKeyboard([
      [Markup.button.callback('Install 9Router', 'install')],
      [Markup.button.callback('Status 9Router', 'status')],
      [Markup.button.callback('Bantuan', 'help')],
    ]);

    await ctx.reply(welcomeMessage, keyboard);
  });

  bot.command('install', async (ctx) => {
    await ctx.reply('Memulai proses instalasi 9Router...');
    const nodeOk = await checkNodeVersion();
    if (!nodeOk) {
      await ctx.reply('Versi Node.js harus minimal v22.0.0. Silakan upgrade environment Anda.');
      return;
    }

    let installRecord = Install.get();
    if (installRecord && installRecord.status !== 'idle' && installRecord.status !== 'error' && installRecord.status !== 'stopped') {
      await ctx.reply(`9Router sudah dalam status ${installRecord.status}.`);
      if (installRecord.status === 'installed' || installRecord.status === 'running') {
        const keyboard = Markup.inlineKeyboard([
          [Markup.button.callback('Start 9Router', 'start_router')],
          [Markup.button.callback('Status 9Router', 'status')],
        ]);
        await ctx.reply('Anda bisa memulai atau mengecek statusnya.', keyboard);
      }
      return;
    }

    await ctx.reply('Versi Node.js OK. Melanjutkan instalasi...');
    const newInstallId = Install.create({ status: 'installing' }); // Create new record or update existing idle/error one
    try {
      await install9Router();
      const version = await get9RouterVersion();
      Install.update(newInstallId, { status: 'installed', version: version, installed_at: new Date().toISOString() });
      await ctx.reply(`9Router berhasil diinstal! Versi: ${version}`);
      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('Start 9Router', 'start_router')],
        [Markup.button.callback('Status 9Router', 'status')],
      ]);
      await ctx.reply('Anda bisa langsung memulainya sekarang.', keyboard);
    } catch (error) {
      logger.error('Error during 9Router installation:', error);
      Install.update(newInstallId, { status: 'error', error: error.message });
      await ctx.reply(`Gagal menginstal 9Router: ${error.message}`);
    }
  });

  bot.command('status', async (ctx) => {
    const status = await get9RouterStatus();
    let message = status.message;
    await ctx.reply(message);
  });

  bot.command('restart', async (ctx) => {
    await ctx.reply('Memulai ulang 9Router...');
    await stop9Router(ctx);
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait for it to fully stop
    await start9Router(ctx);
  });

  bot.command('stop', async (ctx) => {
    await stop9Router(ctx);
  });

  bot.command('logs', async (ctx) => {
    const logs = get9RouterLogs();
    if (logs) {
      await ctx.replyWithMarkdownV2(`\`\`\`\n${logs}\n\`\`\``);
    } else {
      await ctx.reply('Tidak ada log 9Router yang tersedia.');
    }
  });

  bot.command('help', async (ctx) => {
    const helpMessage = `
Daftar Perintah Admin:
/start - Memulai bot dan menampilkan menu
/install - Menginstal 9Router (jika belum)
/status - Mengecek status 9Router yang terinstal
/restart - Memulai ulang 9Router
/stop - Menghentikan 9Router
/logs - Menampilkan log terbaru dari 9Router
/help - Menampilkan pesan bantuan ini
`;
    await ctx.reply(helpMessage);
  });

  // Handle callback queries from inline keyboards
  bot.action('install', async (ctx) => {
    if (ctx.state.user.role !== 'admin') {
      await ctx.answerCbQuery('Perintah ini hanya untuk admin.');
      return;
    }
    await ctx.answerCbQuery();
    await ctx.telegram.sendChatAction(ctx.chat.id, 'typing');
    // Using command handler directly to avoid code duplication
    await bot.telegram.callApi('sendMessage', { chat_id: ctx.chat.id, text: '/install' }); 
  });
  
  bot.action('status', async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.telegram.sendChatAction(ctx.chat.id, 'typing');
    await bot.telegram.callApi('sendMessage', { chat_id: ctx.chat.id, text: '/status' });
  });

  bot.action('start_router', async (ctx) => {
    if (ctx.state.user.role !== 'admin') {
      await ctx.answerCbQuery('Perintah ini hanya untuk admin.');
      return;
    }
    await ctx.answerCbQuery();
    await ctx.telegram.sendChatAction(ctx.chat.id, 'typing');
    await start9Router(ctx);
  });
}

module.exports = { setup };

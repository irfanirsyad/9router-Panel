// src/bot/keyboards/mainMenu.js
const { Markup } = require('telegraf');

const mainMenu = Markup.inlineKeyboard([
  [Markup.button.callback('Install 9Router', 'install')],
  [Markup.button.callback('Status 9Router', 'status')],
  [Markup.button.callback('Bantuan', 'help')],
]);

module.exports = { mainMenu };

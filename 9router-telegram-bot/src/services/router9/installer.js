// src/services/router9/installer.js
const { exec } = require('child_process');
const logger = require('../../utils/logger');
const path = require('path');

const INSTALL_DIR = process.cwd(); // Install 9router in the project root

async function install9Router() {
  return new Promise((resolve, reject) => {
    logger.info('Starting 9Router installation...');
    // Use npx to ensure we are running the local version of npm
    exec(`npm install 9router --prefix ${INSTALL_DIR} --no-audit --no-fund`, { cwd: INSTALL_DIR }, (error, stdout, stderr) => {
      if (error) {
        logger.error(`exec error: ${error}`);
        return reject(`Failed to install 9Router: ${error.message}`);
      }
      if (stderr) {
        logger.warn(`stderr: ${stderr}`);
      }
      logger.info(`stdout: ${stdout}`);
      logger.info('9Router installation complete.');
      resolve(stdout);
    });
  });
}

async function checkNodeVersion() {
  return new Promise((resolve, reject) => {
    exec('node -v', (error, stdout, stderr) => {
      if (error) {
        logger.error(`exec error: ${error}`);
        return reject(`Failed to check Node.js version: ${error.message}`);
      }
      const version = stdout.trim();
      logger.info(`Node.js version: ${version}`);
      const majorVersion = parseInt(version.replace('v', '').split('.')[0]);
      if (majorVersion >= 22) {
        resolve(true);
      } else {
        resolve(false);
      }
    });
  });
}

async function get9RouterVersion() {
  return new Promise((resolve, reject) => {
    // Ensure npx finds the locally installed 9router
    exec(`npx 9router --version`, { cwd: INSTALL_DIR }, (error, stdout, stderr) => {
      if (error) {
        logger.warn(`Could not get 9Router version: ${error.message}`);
        resolve('Unknown');
      } else {
        resolve(stdout.trim());
      }
    });
  });
}

module.exports = { install9Router, checkNodeVersion, get9RouterVersion };

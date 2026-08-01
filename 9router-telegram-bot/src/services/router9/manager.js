// src/services/router9/manager.js
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { SERVER_PORT } = require('../../config/constants');
const logger = require('../../utils/logger');
const Install = require('../../models/installs');
const { getPublicUrl } = require('../../utils/urlDetect');

const PID_FILE = path.join(process.cwd(), 'data', '9router.pid');
const LOG_FILE = path.join(process.cwd(), 'data', '9router.log');
const RING_BUFFER_SIZE = 100; // Keep last 100 lines of logs

let childProcess = null;
let logRingBuffer = [];
let retryCount = 0;
const MAX_RETRY = 5;
const RETRY_DELAY_MS = 5000;

// Ensure data directory exists
if (!fs.existsSync(path.dirname(PID_FILE))) {
  fs.mkdirSync(path.dirname(PID_FILE), { recursive: true });
}

function writePid(pid) {
  fs.writeFileSync(PID_FILE, pid.toString());
}

function readPid() {
  if (fs.existsSync(PID_FILE)) {
    return parseInt(fs.readFileSync(PID_FILE, 'utf8'));
  }
  return null;
}

function removePid() {
  if (fs.existsSync(PID_FILE)) {
    fs.unlinkSync(PID_FILE);
  }
}

function isProcessRunning(pid) {
  try {
    process.kill(pid, 0); // Signal 0 to check if process exists
    return true;
  } catch (e) {
    return e.code === 'EPERM'; // EPERM means process exists but we don't have permission
  }
}

async function start9Router(ctx) {
  let installRecord = Install.get();
  if (!installRecord || installRecord.status === 'idle') {
    await ctx.reply('9Router belum terinstall. Jalankan /install dulu.');
    return;
  }

  // Check if it's already running (from PID file or current childProcess)
  let existingPid = readPid();
  if (existingPid && isProcessRunning(existingPid)) {
    logger.info(`9Router (PID: ${existingPid}) sudah berjalan.`);
    await ctx.reply('9Router sudah berjalan.');
    // Ensure the childProcess variable is updated if it was started before bot
    if (!childProcess || childProcess.pid !== existingPid) {
      // This part is tricky. If process was started by previous bot run,
      // we can't easily re-attach to it in Node.js for stdio.
      // For now, we'll just acknowledge it's running.
      // Future improvement: use a persistent logger like winston to file directly from 9Router process if possible.
    }
    const status = await get9RouterStatus(); // Get updated status message
    await ctx.reply(status.message);
    return;
  } else if (existingPid) {
    // PID file exists but process isn't running, clean up
    logger.warn(`PID file exists for ${existingPid} but process not found. Cleaning up.`);
    removePid();
    Install.update(installRecord.id, { status: 'stopped', pid: null });
    installRecord = Install.get(); // Refresh
  }

  try {
    const publicUrl = await getPublicUrl();
    await ctx.reply(`Memulai 9Router di port ${SERVER_PORT}.`);

    childProcess = spawn(
      'npx',
      ['9router', '--no-browser', '--skip-update'],
      {
        cwd: process.cwd(), // Execute npx in the project root
        env: {
          ...process.env,
          PORT: SERVER_PORT.toString(),
          HOSTNAME: '0.0.0.0',
          NEXT_PUBLIC_BASE_URL: publicUrl,
          DATA_DIR: path.join(process.cwd(), 'data', '.9router'), // Custom data directory
        },
        detached: true, // Detach from parent process
        stdio: ['ignore', 'pipe', 'pipe'], // Redirect stdout and stderr to pipes
      }
    );

    childProcess.unref(); // Allow parent to exit independently

    // Store PID immediately
    writePid(childProcess.pid);
    Install.update(installRecord.id, { status: 'running', pid: childProcess.pid });

    // Stream logs to ring buffer and logger
    const logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });
    childProcess.stdout.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        logger.info(`9Router stdout: ${line}`);
        logStream.write(line + '\n');
        logRingBuffer.push(line);
        if (logRingBuffer.length > RING_BUFFER_SIZE) {
          logRingBuffer.shift();
        }
      }
    });

    childProcess.stderr.on('data', (data) => {
      const line = data.toString().trim();
      if (line) {
        logger.error(`9Router stderr: ${line}`);
        logStream.write(`[ERROR] ${line}\n`);
        logRingBuffer.push(`[ERROR] ${line}`);
        if (logRingBuffer.length > RING_BUFFER_SIZE) {
          logRingBuffer.shift();
        }
      }
    });

    childProcess.on('error', (err) => {
      logger.error('Failed to start 9Router process:', err);
      Install.update(installRecord.id, { status: 'error', error: err.message });
      ctx.reply(`Gagal memulai 9Router: ${err.message}`);
      removePid();
      childProcess = null;
    });

    childProcess.on('exit', (code, signal) => {
      logger.warn(`9Router process exited with code ${code} and signal ${signal}`);
      childProcess = null;
      removePid();
      Install.update(installRecord.id, { status: 'stopped' });
      if (code !== 0 && signal !== 'SIGTERM' && signal !== 'SIGINT') { // Only retry if not gracefully stopped
        if (retryCount < MAX_RETRY) {
          retryCount++;
          logger.info(`Attempting to restart 9Router (retry ${retryCount}/${MAX_RETRY})...`);
          setTimeout(() => start9Router(ctx), RETRY_DELAY_MS);
        } else {
          logger.error('Max retries reached for 9Router. Not restarting.');
          ctx.reply('9Router berhenti tak terduga. Cek log bot untuk detail.');
          retryCount = 0; // Reset retry count for next manual start
        }
      } else {
        retryCount = 0; // Reset on graceful exit
        // ctx.reply('9Router berhasil dihentikan.'); // Don't reply on auto-restart
      }
    });

    // Give it a moment to start and bind
    setTimeout(async () => {
      if (childProcess && childProcess.pid) {
        installRecord = Install.update(installRecord.id, {
          status: 'running',
          pid: childProcess.pid,
          port: SERVER_PORT,
          public_url: publicUrl,
          started_at: new Date().toISOString(),
        });
        await ctx.reply(`9Router berhasil dimulai!\nDashboard: ${publicUrl}/dashboard\nAPI: ${publicUrl}/v1`);
      } else {
        await ctx.reply('Gagal memulai 9Router. Cek log bot untuk detail.');
      }
    }, 10000); // 10 seconds grace period for 9Router to fully start
  } catch (error) {
    logger.error('Error in start9Router:', error);
    await ctx.reply(`Terjadi kesalahan saat memulai 9Router: ${error.message}`);
  }
}

async function stop9Router(ctx) {
  let currentInstall = Install.get();
  if (!currentInstall || currentInstall.status !== 'running') {
    await ctx.reply('9Router tidak sedang berjalan.');
    return;
  }

  let pid = readPid();
  if (!pid) { // Fallback if PID file got deleted somehow
    pid = currentInstall.pid;
  }

  if (pid && isProcessRunning(pid)) {
    try {
      process.kill(pid, 'SIGTERM'); // Send termination signal
      await ctx.reply(`Menghentikan proses 9Router (PID: ${pid})...`);
      // Update DB status immediately to avoid race conditions with exit handler
      Install.update(currentInstall.id, { status: 'stopping' });

      // Wait for exit event to update status, or force kill after timeout
      const timeout = setTimeout(() => {
        if (isProcessRunning(pid)) {
          process.kill(pid, 'SIGKILL'); // Force kill
          logger.warn(`9Router process (PID: ${pid}) force killed.`);
          Install.update(currentInstall.id, { status: 'stopped', error: 'Force killed due to timeout.' });
          ctx.reply('9Router dihentikan paksa.');
          removePid();
          childProcess = null;
        }
      }, 10000); // 10 seconds grace period

      // If childProcess is defined and it's the one we killed, clear timeout on its exit
      if (childProcess && childProcess.pid === pid) {
        childProcess.once('exit', () => clearTimeout(timeout));
      }

    } catch (error) {
      logger.error(`Error stopping 9Router process (PID: ${pid}):`, error);
      ctx.reply(`Gagal menghentikan 9Router: ${error.message}`);
      removePid();
      Install.update(currentInstall.id, { status: 'error', error: `Stop failed: ${error.message}` });
    }
  } else {
    // Process not running, clean up state
    logger.warn('9Router tidak berjalan tapi status DB "running". Membersihkan.');
    removePid();
    Install.update(currentInstall.id, { status: 'stopped', pid: null });
    await ctx.reply('9Router tidak berjalan (status DB diperbarui).');
  }
}

async function get9RouterStatus() {
  let installRecord = Install.get();
  if (!installRecord || installRecord.status === 'idle') {
    return { status: 'idle', message: '9Router belum terinstall.' };
  }

  let pid = readPid();
  const running = pid && isProcessRunning(pid);

  if (running) {
    if (installRecord.status !== 'running') {
      // If PID file exists and process is running but DB says otherwise, update DB
      Install.update(installRecord.id, { status: 'running', pid: pid });
      installRecord = Install.get(); // Refresh record
    }
    const startedAt = new Date(installRecord.started_at);
    const uptimeMs = Date.now() - startedAt.getTime();
    const uptime = require('../../utils/formatter').formatUptime(uptimeMs);

    return {
      status: 'running',
      message: `9Router berjalan (PID: ${pid}).\nVersi: ${installRecord.version || 'Unknown'}\nUptime: ${uptime}\nDashboard: ${installRecord.public_url}/dashboard\nAPI: ${installRecord.public_url}/v1`,
      public_url: installRecord.public_url,
      pid: pid,
      version: installRecord.version,
      started_at: installRecord.started_at,
    };
  } else {
    if (installRecord.status === 'running') {
      // Process died unexpectedly
      logger.warn('9Router seharusnya berjalan tapi proses tidak ada. Menandai sebagai berhenti.');
      Install.update(installRecord.id, { status: 'stopped', error: 'Process terminated unexpectedly.', pid: null });
      installRecord = Install.get(); // Refresh record
    }
    return {
      status: 'stopped',
      message: `9Router tidak berjalan. Status terakhir: ${installRecord.status}. ${installRecord.error ? 'Error: ' + installRecord.error : ''}`,
      version: installRecord.version,
    };
  }
}

function get9RouterLogs() {
  // Read from file for persistent logs, or use ring buffer if preferred
  if (fs.existsSync(LOG_FILE)) {
    const content = fs.readFileSync(LOG_FILE, 'utf8');
    const allLines = content.split('\n').filter(line => line.trim() !== '');
    return allLines.slice(-RING_BUFFER_SIZE).join('\n');
  }
  return 'Log file not found or empty.';
}


// Auto-start on bot launch
async function autoStart9Router() {
  const installRecord = Install.get();
  if (installRecord && installRecord.status === 'running') {
    const pid = readPid();
    if (pid && isProcessRunning(pid)) {
      logger.info(`9Router (PID: ${pid}) ditemukan berjalan. Tidak perlu auto-start.`);
      // If it's already running, make sure current childProcess is null to avoid
      // trying to kill it if stop is called later, and rely on PID file
      childProcess = null;
    } else {
      logger.warn('9Router seharusnya berjalan, tapi proses tidak ditemukan. Memulai ulang...');
      removePid(); // Clean up stale PID file
      Install.update(installRecord.id, { status: 'stopped', pid: null }); // Update DB
      // Use a dummy ctx for auto-start so it doesn't try to reply to a non-existent chat
      await start9Router({ reply: (msg) => logger.info(`Auto-start message: ${msg}`), chat: { id: 'auto-start' } });
    }
  }
}

module.exports = {
  start9Router,
  stop9Router,
  get9RouterStatus,
  get9RouterLogs,
  autoStart9Router,
};

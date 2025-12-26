import { appendFile, mkdir } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const LOG_DIR = path.resolve(__dirname, '..', '..', 'logs');

// Ensure logs directory exists once
let logDirReady = mkdir(LOG_DIR, { recursive: true }).catch(err => {
  console.error('[LOGGER_INIT_FAILED] Failed to create log directory:', err);
  throw err;
});

function currentLogFile() {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return path.join(LOG_DIR, `${date}.log`);
}

function formatLine(level, args) {
  const ts = new Date().toISOString();
  const serialized = args
    .map(arg => {
      if (arg instanceof Error) return `${arg.message} ${arg.stack ?? ''}`.trim();
      if (typeof arg === 'object') {
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      }
      return String(arg);
    })
    .join(' ');
  return `${ts} [${level}] ${serialized}\n`;
}

// Use a simple queue to ensure writes complete in order
// This prevents race conditions and ensures logs are written
const writeQueue = [];
let processingPromise = null;

async function processWriteQueue() {
  // If already processing, don't start another process
  if (processingPromise) return processingPromise;

  processingPromise = (async () => {
    while (writeQueue.length > 0) {
      const { level, args } = writeQueue.shift();
      try {
        await logDirReady;
        const line = formatLine(level, args);
        const target = currentLogFile();
        await appendFile(target, line, { encoding: 'utf8' });
      } catch (err) {
        // Log to console if file writing fails - don't silently fail
        console.error('[LOGGER_WRITE_FAILED]', {
          level,
          args: args.map(a => String(a)).join(' '),
          error: err.message,
          stack: err.stack
        });
      }
    }
    processingPromise = null;
  })();

  return processingPromise;
}

function writeLog(level, args) {
  writeQueue.push({ level, args });
  // Trigger processing (non-blocking)
  processWriteQueue().catch(err => {
    console.error('[LOGGER_QUEUE_FAILED]', err);
    processingPromise = null;
  });
}

export const logger = {
  info: (...args) => {
    console.log('[INFO]', ...args);
    writeLog('INFO', args);
  },
  warn: (...args) => {
    console.warn('[WARN]', ...args);
    writeLog('WARN', args);
  },
  error: (...args) => {
    console.error('[ERROR]', ...args);
    writeLog('ERROR', args);
  },
};


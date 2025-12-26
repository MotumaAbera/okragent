import express from 'express';
import cors from 'cors';
import apiRouter from './routes/api.js';
import { config } from './config.js';
import { logger, LOG_DIR } from './utils/logger.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  logger.info('[http:start]', { method: req.method, url: req.originalUrl });
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('[http:finish]', {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      durationMs: duration,
    });
  });
  next();
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', apiRouter);

app.use((err, _req, res, _next) => {
  logger.error('Unhandled error', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(config.port, () => {
  logger.info(`OKR backend listening on port ${config.port}`, { logDir: LOG_DIR });
});


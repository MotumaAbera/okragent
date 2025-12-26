import pkg from 'pg';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

const { Pool } = pkg;
let pool = null;

if (config.databaseUrl) {
  pool = new Pool({
    connectionString: config.databaseUrl,
    ssl: config.databaseUrl.includes('amazonaws.com')
      ? { rejectUnauthorized: false }
      : false,
  });

  pool.on('error', (err) => {
    logger.error('PostgreSQL connection error', err);
  });
} else {
  logger.warn('DATABASE_URL not set, using in-memory persistence only.');
}

export async function runQuery(text, params = []) {
  if (!pool) return null;
  try {
    return await pool.query(text, params);
  } catch (error) {
    logger.error('PostgreSQL query failed', error);
    return null;
  }
}


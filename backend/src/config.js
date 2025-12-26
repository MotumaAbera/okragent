import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootEnv = path.resolve(__dirname, '../../.env');
const backendEnv = path.resolve(__dirname, '../.env');

dotenv.config({ path: rootEnv });
dotenv.config({ path: backendEnv });
dotenv.config();

const DEFAULT_PORT = 5004;
const parsedPort = Number(process.env.BACKEND_PORT ?? process.env.PORT ?? DEFAULT_PORT);

export const config = {
  port: Number.isFinite(parsedPort) ? parsedPort : DEFAULT_PORT,
  openAiApiKey: process.env.OPENAI_API_KEY ?? '',
  model: process.env.AI_MODEL ?? 'gpt-4o-mini',
  temperature: Number(process.env.AI_TEMPERATURE ?? 0.4),
  maxTokens: Number(process.env.AI_MAX_TOKENS ?? 2048),
  databaseUrl: process.env.DATABASE_URL ?? '',
  qdrant: {
    url: process.env.QDRANT_URL ?? '',
    apiKey: process.env.QDRANT_API_KEY ?? process.env.QDRANT_API ?? '',
    collection: process.env.QDRANT_COLLECTION ?? 'okr-ssot',
  },
};


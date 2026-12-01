import { existsSync } from 'fs';
import { resolve } from 'path';

const ENV_FILE = '.env';
const TEST_ARTIFACTS_DIR = '../../storage/test-runs';
const TEST_RATE_LIMIT = '100000';
const TEST_GEMINI_KEY = 'test-only-key';

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL must be set to run the tests');

process.env.DATABASE_URL = testDatabaseUrl;
process.env.RATE_LIMIT_MAX_REQUESTS = TEST_RATE_LIMIT;
process.env.RUN_ARTIFACTS_DIR = resolve(TEST_ARTIFACTS_DIR);
process.env.GEMINI_API_KEY = TEST_GEMINI_KEY;
process.env.LOG_FORMAT = 'pretty';

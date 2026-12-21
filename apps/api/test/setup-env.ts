import { existsSync } from 'fs';
import { resolve } from 'path';

const ENV_FILE = '.env';
const TEST_ARTIFACTS_DIR = '../../storage/test-runs';
const TEST_RATE_LIMIT = '100000';
const TEST_LLM_BASE_URL = 'http://127.0.0.1:4999';

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL must be set to run the tests');

process.env.DATABASE_URL = testDatabaseUrl;
process.env.RATE_LIMIT_MAX_REQUESTS = TEST_RATE_LIMIT;
process.env.RUN_ARTIFACTS_DIR = resolve(TEST_ARTIFACTS_DIR);
process.env.LLM_BASE_URL = TEST_LLM_BASE_URL;
process.env.LOG_FORMAT = 'pretty';
// Known prices so AI cost estimates can be checked: $0.50 in, $2.00 out per million tokens.
process.env.LLM_PRICE_INPUT_PER_MTOK = '0.5';
process.env.LLM_PRICE_OUTPUT_PER_MTOK = '2';
process.env.AI_DATA_REDACTION = 'secrets';
// Invitation links must use the configured public address, never a hard-coded localhost.
process.env.APP_PUBLIC_URL = 'https://qi.example.test';

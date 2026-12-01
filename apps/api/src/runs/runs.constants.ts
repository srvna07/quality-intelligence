export const RUNNER_MODULE = 'qi_runner';
export const RUNNER_SCRIPT_FOLDER = 'script';
export const RUN_EXIT_PASSED = 0;
export const RUN_EXIT_FAILED = 1;
export const WINDOWS_PLATFORM = 'win32';
export const RUN_RESTARTED_MESSAGE = 'The API restarted while this run was in progress.';
export const REDACTED_SECRET = '***';

export const RUNNER_ENV = {
  browsersPath: 'PLAYWRIGHT_BROWSERS_PATH',
  pythonPath: 'PYTHONPATH',
  baseUrl: 'QI_BASE_URL',
  outputDir: 'QI_OUTPUT_DIR',
  username: 'QI_TEST_USERNAME',
  password: 'QI_TEST_PASSWORD',
  unbuffered: 'PYTHONUNBUFFERED',
  ioEncoding: 'PYTHONIOENCODING',
} as const;

export const ARTIFACT_CONTENT_TYPES: Record<string, string> = {
  '.zip': 'application/zip',
  '.webm': 'video/webm',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
};
export const DEFAULT_ARTIFACT_CONTENT_TYPE = 'application/octet-stream';

export const SOCKET_URL_BASE = 'http://localhost';
export const SOCKET_CLOSE_POLICY = 1008;
export const SOCKET_BACKLOG_LOG_LINES = 500;

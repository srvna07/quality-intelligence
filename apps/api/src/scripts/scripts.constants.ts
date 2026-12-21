export const MCP_CLIENT_NAME = 'quality-intelligence-planner';
export const MCP_CLIENT_VERSION = '1.0.0';
export const BROWSER_VIEWPORT = '1280x800';
export const MCP_OUTPUT_DIR_NAME = 'quality-intelligence-mcp';

export const PLANNER_TOOLS = [
  'browser_navigate',
  'browser_navigate_back',
  'browser_snapshot',
  'browser_click',
  'browser_type',
  'browser_fill_form',
  'browser_select_option',
  'browser_press_key',
  'browser_hover',
  'browser_wait_for',
  'browser_handle_dialog',
] as const;

export const NAVIGATE_TOOL = 'browser_navigate';
export const PLANNER_MAX_STEPS = 30;
export const TOOL_RESULT_MAX_CHARS = 12000;
export const EXPLORATION_SUMMARY_MAX_CHARS = 600;
export const TRACE_ACTION_LIMIT = 15;
export const TRACE_FILE_SUFFIX = '.trace';
export const TOOL_NOT_ALLOWED_MESSAGE =
  'That tool is not available. Use only the browser tools you were given.';
export const NAVIGATION_BLOCKED_MESSAGE =
  'Navigation outside the selected environment is not allowed. Stay on the base URL origin.';
export const WWW_PREFIX = 'www.';
export const ALLOWED_ORIGIN_SEPARATOR = ';';
export const PAGE_URL_MARKER = 'Page URL:';
export const HTTP_STATUS_PATTERN = /HTTP status: (\d{3})/;
export const HTTP_ERROR_MIN_STATUS = 400;

export const SLEEP_PATTERN = /time\.sleep\s*\(|wait_for_timeout\s*\(/;
export const ASSERTION_PATTERN = /\bexpect\(/;
export const STEP_BLOCK_PATTERN = /\bwith step\(/;

export const PLANNER_INSTRUCTIONS = `You are a QA engineer exploring a web application with a real browser to confirm exactly how to perform one test case.

Rules:
1. Start by calling browser_navigate with the base URL you are given, then call browser_snapshot to see the page.
2. Perform the test case steps in order using the browser tools. Use element references from the latest snapshot.
3. When a step needs the test account, type the literal placeholders {{TEST_USERNAME}} and {{TEST_PASSWORD}}. They are replaced with the real values for you. Never ask for or invent credentials.
4. Stay on the given base URL origin. Do not open other sites.
5. If an action fails, take a new snapshot and try another way once. If the step is still impossible, stop.
6. When every step is done, or you cannot continue, stop calling tools and reply with a short plain text summary of what worked, naming each element by its role and accessible name.`;

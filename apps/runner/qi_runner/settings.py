import os
from dataclasses import dataclass
from pathlib import Path

ENV_BASE_URL = "QI_BASE_URL"
ENV_OUTPUT_DIR = "QI_OUTPUT_DIR"
ENV_USERNAME = "QI_TEST_USERNAME"
ENV_PASSWORD = "QI_TEST_PASSWORD"

VIEWPORT = {"width": 1280, "height": 800}

# Pages count as loaded once their HTML is parsed. Waiting for the "load" event also waits for
# every image, font, chat widget and tracker, which on busy storefronts can take longer than
# the timeout even though the page is usable. Scripts still wait for the elements they need.
NAVIGATION_WAIT_UNTIL = "domcontentloaded"
NAVIGATION_TIMEOUT_MS = 45_000
ACTION_TIMEOUT_MS = 15_000
SCREENSHOT_TIMEOUT_MS = 10_000
SCREENCAST_FORMAT = "jpeg"
SCREENCAST_QUALITY = 60
SCREENCAST_EVERY_NTH_FRAME = 2
TRACEBACK_MAX_CHARS = 8000
MESSAGE_MAX_CHARS = 2000
STEP_ERROR_MAX_CHARS = 500

TRACE_FILE = "trace.zip"
VIDEO_FILE = "video.webm"
FINAL_SCREENSHOT_FILE = "final.png"
FAILURE_SCREENSHOT_FILE = "failure.png"
VIDEO_DIR = "video"


@dataclass(frozen=True)
class RunSettings:
    base_url: str
    output_dir: Path
    username: str
    password: str


def load_settings() -> RunSettings:
    return RunSettings(
        base_url=os.environ[ENV_BASE_URL],
        output_dir=Path(os.environ[ENV_OUTPUT_DIR]),
        username=os.environ.get(ENV_USERNAME, ""),
        password=os.environ.get(ENV_PASSWORD, ""),
    )

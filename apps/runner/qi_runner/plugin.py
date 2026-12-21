import time
from collections.abc import Callable, Iterator
from contextlib import AbstractContextManager, contextmanager
from dataclasses import dataclass

import pytest
from playwright.sync_api import Browser, BrowserContext, Frame, Page, Playwright, sync_playwright

from . import events
from .navigation import apply_navigation_defaults
from .settings import (
    FAILURE_SCREENSHOT_FILE,
    FINAL_SCREENSHOT_FILE,
    MESSAGE_MAX_CHARS,
    SCREENCAST_EVERY_NTH_FRAME,
    SCREENCAST_FORMAT,
    SCREENCAST_QUALITY,
    SCREENSHOT_TIMEOUT_MS,
    STEP_ERROR_MAX_CHARS,
    TRACE_FILE,
    TRACEBACK_MAX_CHARS,
    VIDEO_DIR,
    VIDEO_FILE,
    VIEWPORT,
    RunSettings,
    load_settings,
)


@dataclass(frozen=True)
class Credentials:
    username: str
    password: str


_pages: dict[str, Page] = {}

StepRunner = Callable[[str], AbstractContextManager[None]]


def _screenshot(page: Page, path: str, artifact_name: str) -> None:
    """Captures what the page shows now; a page that is still loading never holds up the run."""
    try:
        page.screenshot(path=path, timeout=SCREENSHOT_TIMEOUT_MS, animations="disabled", caret="hide")
    except Exception as error:
        events.log(f"Screenshot skipped: {str(error).splitlines()[0][:MESSAGE_MAX_CHARS]}")
        return
    events.emit("artifact", artifact={"kind": "screenshot", "name": artifact_name})


CALL_LOG_MARKER = "Call log:"


def summarize_error(error: BaseException | str) -> str:
    """The readable part of an error: Playwright's message without its call log, or the assertion."""
    text = error if isinstance(error, str) else f"{type(error).__name__}: {error}"
    text = text.split(CALL_LOG_MARKER, 1)[0]
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return " ".join(lines)[:STEP_ERROR_MAX_CHARS]


def _emit_step(title: str, status: str, started: float, error: str | None = None) -> None:
    step = {"title": title, "status": status, "durationMs": round((time.perf_counter() - started) * 1000)}
    if error:
        step["error"] = error
    events.emit("step", step=step)


@pytest.fixture
def step() -> StepRunner:
    @contextmanager
    def run(title: str) -> Iterator[None]:
        started = time.perf_counter()
        events.log(f"Step: {title}")
        try:
            yield
        except BaseException as error:
            _emit_step(title, "failed", started, summarize_error(error))
            raise
        _emit_step(title, "passed", started)

    return run


@pytest.fixture(scope="session")
def run_settings() -> RunSettings:
    settings = load_settings()
    settings.output_dir.mkdir(parents=True, exist_ok=True)
    return settings


@pytest.fixture(scope="session")
def playwright_instance() -> Iterator[Playwright]:
    with sync_playwright() as playwright:
        yield playwright


@pytest.fixture(scope="session")
def browser(playwright_instance: Playwright) -> Iterator[Browser]:
    instance = playwright_instance.chromium.launch(headless=True)
    yield instance
    instance.close()


@pytest.fixture(scope="session")
def base_url(run_settings: RunSettings) -> str:
    return run_settings.base_url


@pytest.fixture(scope="session")
def credentials(run_settings: RunSettings) -> Credentials:
    return Credentials(username=run_settings.username, password=run_settings.password)


@pytest.fixture
def context(browser: Browser, run_settings: RunSettings) -> Iterator[BrowserContext]:
    video_dir = run_settings.output_dir / VIDEO_DIR
    instance = browser.new_context(
        base_url=run_settings.base_url,
        viewport=VIEWPORT,
        record_video_dir=str(video_dir),
        record_video_size=VIEWPORT,
    )
    instance.tracing.start(screenshots=True, snapshots=True, sources=True)
    yield instance
    instance.tracing.stop(path=str(run_settings.output_dir / TRACE_FILE))
    events.emit("artifact", artifact={"kind": "trace", "name": TRACE_FILE})
    pages = list(instance.pages)
    instance.close()
    for opened in pages:
        if opened.video:
            opened.video.save_as(str(run_settings.output_dir / VIDEO_FILE))
            events.emit("artifact", artifact={"kind": "video", "name": VIDEO_FILE})
            break


@pytest.fixture
def page(context: BrowserContext, request: pytest.FixtureRequest, run_settings: RunSettings) -> Iterator[Page]:
    instance = apply_navigation_defaults(context.new_page())
    _pages[request.node.nodeid] = instance
    session = context.new_cdp_session(instance)

    def on_frame(frame: dict) -> None:
        events.emit("frame", data=frame["data"])
        try:
            session.send("Page.screencastFrameAck", {"sessionId": frame["sessionId"]})
        except Exception:
            return

    session.on("Page.screencastFrame", on_frame)
    session.send(
        "Page.startScreencast",
        {
            "format": SCREENCAST_FORMAT,
            "quality": SCREENCAST_QUALITY,
            "maxWidth": VIEWPORT["width"],
            "maxHeight": VIEWPORT["height"],
            "everyNthFrame": SCREENCAST_EVERY_NTH_FRAME,
        },
    )
    def on_navigated(frame: Frame) -> None:
        if frame == instance.main_frame:
            events.log(f"Navigated to {frame.url}")

    instance.on("console", lambda message: events.log(f"[browser {message.type}] {message.text}"))
    instance.on("framenavigated", on_navigated)
    yield instance
    try:
        session.send("Page.stopScreencast")
    except Exception:
        pass
    if not instance.is_closed():
        _screenshot(instance, str(run_settings.output_dir / FINAL_SCREENSHOT_FILE), FINAL_SCREENSHOT_FILE)
    _pages.pop(request.node.nodeid, None)


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo) -> Iterator[None]:
    outcome = yield
    report = outcome.get_result()
    if report.when != "call" or not report.failed:
        return
    opened = _pages.get(item.nodeid)
    if opened is None or opened.is_closed():
        return
    settings = load_settings()
    _screenshot(opened, str(settings.output_dir / FAILURE_SCREENSHOT_FILE), FAILURE_SCREENSHOT_FILE)


def pytest_runtest_logreport(report: pytest.TestReport) -> None:
    crash = getattr(report.longrepr, "reprcrash", None)
    message = crash.message if crash is not None else str(report.longrepr)
    if report.when == "call" or (report.when == "setup" and report.failed):
        step = {
            "title": report.nodeid.split("::")[-1],
            "status": "passed" if report.passed else "failed",
            "durationMs": round(report.duration * 1000),
        }
        if report.failed:
            step["error"] = summarize_error(message)
        events.emit("step", step=step)
    if report.failed:
        events.emit(
            "failure",
            failure={
                "test": report.nodeid,
                "message": message[:MESSAGE_MAX_CHARS],
                "traceback": report.longreprtext[-TRACEBACK_MAX_CHARS:],
            },
        )


def pytest_sessionfinish(session: pytest.Session, exitstatus: int) -> None:
    events.emit("result", passed=exitstatus == 0)

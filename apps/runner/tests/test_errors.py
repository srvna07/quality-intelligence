from qi_runner.plugin import summarize_error
from qi_runner.settings import STEP_ERROR_MAX_CHARS


def test_keeps_the_message_and_drops_the_call_log() -> None:
    error = AssertionError(
        "Locator expected to be visible\nActual value: <element(s) not found>\n"
        "Call log:\n  - Expect \"to_be_visible\" with timeout 5000ms\n"
    )
    assert summarize_error(error) == (
        "AssertionError: Locator expected to be visible Actual value: <element(s) not found>"
    )


def test_accepts_pytest_crash_text_and_caps_the_length() -> None:
    assert summarize_error("TimeoutError: Page.goto: Timeout 45000ms exceeded.") == (
        "TimeoutError: Page.goto: Timeout 45000ms exceeded."
    )
    assert len(summarize_error("x" * 2000)) == STEP_ERROR_MAX_CHARS

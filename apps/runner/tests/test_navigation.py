from typing import Any

from qi_runner.navigation import NAVIGATION_METHODS, apply_navigation_defaults
from qi_runner.settings import ACTION_TIMEOUT_MS, NAVIGATION_TIMEOUT_MS, NAVIGATION_WAIT_UNTIL


class RecordingPage:
    def __init__(self) -> None:
        self.calls: list[tuple[str, tuple[Any, ...], dict[str, Any]]] = []
        self.navigation_timeout: float | None = None
        self.action_timeout: float | None = None
        for name in NAVIGATION_METHODS:
            setattr(self, name, self._recorder(name))

    def _recorder(self, name: str):
        def record(*args: Any, **kwargs: Any) -> str:
            self.calls.append((name, args, kwargs))
            return name

        return record

    def set_default_navigation_timeout(self, timeout: float) -> None:
        self.navigation_timeout = timeout

    def set_default_timeout(self, timeout: float) -> None:
        self.action_timeout = timeout


def test_navigation_waits_for_the_dom_by_default() -> None:
    page = apply_navigation_defaults(RecordingPage())  # type: ignore[arg-type]
    assert page.goto("/") == "goto"
    page.reload()
    page.go_back(timeout=1000)
    page.go_forward()
    assert [call[2]["wait_until"] for call in page.calls] == [NAVIGATION_WAIT_UNTIL] * 4
    assert page.calls[0][1] == ("/",)
    assert page.calls[2][2]["timeout"] == 1000


def test_a_script_can_still_ask_for_another_wait() -> None:
    page = apply_navigation_defaults(RecordingPage())  # type: ignore[arg-type]
    page.goto("/checkout", wait_until="load")
    page.goto("/cart", wait_until=None)
    assert page.calls[0][2]["wait_until"] == "load"
    assert page.calls[1][2]["wait_until"] == NAVIGATION_WAIT_UNTIL


def test_timeouts_are_set() -> None:
    page = apply_navigation_defaults(RecordingPage())  # type: ignore[arg-type]
    assert page.navigation_timeout == NAVIGATION_TIMEOUT_MS
    assert page.action_timeout == ACTION_TIMEOUT_MS

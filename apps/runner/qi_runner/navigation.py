from collections.abc import Callable
from functools import wraps
from typing import Any

from playwright.sync_api import Page

from .settings import ACTION_TIMEOUT_MS, NAVIGATION_TIMEOUT_MS, NAVIGATION_WAIT_UNTIL

NAVIGATION_METHODS = ("goto", "reload", "go_back", "go_forward")


def _wait_for_dom(method: Callable[..., Any]) -> Callable[..., Any]:
    @wraps(method)
    def navigate(*args: Any, **kwargs: Any) -> Any:
        if kwargs.get("wait_until") is None:
            kwargs["wait_until"] = NAVIGATION_WAIT_UNTIL
        return method(*args, **kwargs)

    return navigate


def apply_navigation_defaults(page: Page) -> Page:
    """Navigation waits for the DOM instead of every resource, unless the script asks otherwise."""
    page.set_default_navigation_timeout(NAVIGATION_TIMEOUT_MS)
    page.set_default_timeout(ACTION_TIMEOUT_MS)
    for name in NAVIGATION_METHODS:
        setattr(page, name, _wait_for_dom(getattr(page, name)))
    return page

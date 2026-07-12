"""
conftest.py — pytest session-wide fixtures for the orchestrator test suite.

KEY PROBLEM SOLVED:
    Multiple test files share the same FastAPI `app` singleton.
    If any test sets `app.dependency_overrides` and does NOT clean up,
    subsequent tests receive polluted overrides — causing 403/404 failures
    that are impossible to reproduce when tests run in isolation.

SOLUTION:
    The `auto_clear_dependency_overrides` fixture runs automatically after
    EVERY test (autouse=True, scope="function") and guarantees
    `app.dependency_overrides` is empty before the next test begins.

    This is safe because each test that needs overrides sets them up at the
    START of the test body; clearing them at teardown does not affect the
    test that just ran.
"""

import pytest
from services.orchestrator.main import app


@pytest.fixture(autouse=True)
def auto_clear_dependency_overrides():
    """Automatically clear FastAPI dependency overrides after every test.

    This prevents cross-test contamination when test files share the same
    `app` singleton but fail to clean up their dependency_overrides.
    """
    yield  # run the test
    app.dependency_overrides.clear()

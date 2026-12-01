"""Optional Chromium integration check of the private console. Requires Playwright."""

import argparse
import tempfile
import threading
from pathlib import Path

from server import make_server
from store import configure_account, connect, initialize


def verify(browser_path):
    from playwright.sync_api import expect, sync_playwright

    with tempfile.TemporaryDirectory() as temp:
        db_path = Path(temp) / "browser-test.sqlite"
        initialize(db_path)
        with connect(db_path) as db:
            author = configure_account(db, "fixture-author", "researcher")
            reviewer = configure_account(db, "fixture-reviewer", "editor")
        with make_server(db_path, 0) as srv:
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as p:
                    browser = p.chromium.launch(
                        executable_path=browser_path, headless=True
                    )
                    page = browser.new_page(viewport={"width": 390, "height": 780})
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(f"http://127.0.0.1:{srv.server_port}/")

                    def signin(secret):
                        page.get_by_label("Staff access token").fill(secret)
                        page.get_by_role("button", name="Sign in", exact=True).click()
                        expect(page.locator("#identity")).to_be_visible()

                    signin(author)
                    form = page.locator("#record")
                    fields = {
                        "id": "browser-article",
                        "title": "Browser fixture",
                        "summary": "Sandbox-only article.",
                        "sourceTitle": "Test source",
                        "sourceUrl": "https://example.org/source",
                        "reportingPeriod": "2024",
                        "observedAt": "2024-01-01",
                        "reviewAfter": "2026-12-01",
                        "licence": "Test fixture",
                    }
                    for field, value in fields.items():
                        form.locator('[name="' + field + '"]').fill(value)
                    page.get_by_role(
                        "button", name="Submit for independent review"
                    ).click()
                    expect(page.locator("#message")).to_contain_text(
                        "Queued as revision"
                    )
                    page.get_by_role("button", name="Sign out").click()
                    signin(reviewer)
                    page.get_by_role("button", name="Review queue", exact=True).click()
                    section = page.locator("#revisions article").filter(
                        has_text="Browser fixture"
                    )
                    expect(section).to_be_visible()
                    section.get_by_label("Review note").fill(
                        "Fixture reviewed in a browser."
                    )
                    section.get_by_role("button", name="Approve revision").click()
                    expect(page.locator("#message")).to_contain_text("approved")
                    page.get_by_label("Pending decisions").uncheck()
                    page.get_by_role("button", name="Load revisions").click()
                    expect(page.locator("#revisions")).to_contain_text(
                        "Decision by fixture-reviewer"
                    )
                    assert not errors, errors
                    assert page.evaluate(
                        "document.documentElement.scrollWidth <= window.innerWidth"
                    ), "mobile page overflow"
                    browser.close()
            finally:
                srv.shutdown()
                thread.join()
    print(
        "PASS: private Chromium desk sign-in, mobile submission, sign-out, independent approval and history."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Installed Chromium executable")
    verify(parser.parse_args().chromium)

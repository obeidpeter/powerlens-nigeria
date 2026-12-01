"""Exercise a shared reform record, phase link and scenario export in Chromium."""
import csv
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run():
    dist = Path(__file__).resolve().parents[1] / "dist"
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(dist)))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=which("chromium"), headless=True)
            page = browser.new_page(viewport={"width": 360, "height": 780}, accept_downloads=True)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base + "/tracker.html")
            expect(page.get_by_role("link", name="National metering coverage")).to_be_visible()
            all_links = page.locator('#results article h3 a').evaluate_all('(a)=>a.map(x=>x.href)')
            assert len(set(all_links)) == 8
            page.get_by_role("link", name="National metering coverage").click()
            expect(page.get_by_role("heading", level=1)).to_have_text("National metering coverage")
            expect(page.locator(".policy-history li")).to_have_count(5)
            expect(page.locator(".policy-history")).to_contain_text("62.37%")
            expect(page.locator(".policy-history")).to_contain_text("63.10%")
            page.goto(base + "/tracker.html#dares-distributed-renewable-access")
            expect(page.locator(".policy-history li")).to_have_count(4)
            for evidence in ("US$750 million", "Grant agreements signed", "US$115.66 million", "8,217,192", "remain unverified"):
                expect(page.locator(".policy-history")).to_contain_text(evidence)
            assert page.locator(".policy-history li a").count() == 4
            page.goto(base + "/tracker.html?item=unknown")
            expect(page.locator("#results [role=status]")).to_contain_text("could not be found")

            page.goto(base + "/blueprint.html")
            page.get_by_role("link", name="First 100 days").click()
            phase = page.locator("#phase-first-100-days")
            expect(phase).to_be_in_viewport()
            expect(phase).to_contain_text("Federal Ministry of Finance")
            expect(phase.get_by_role("link").first).to_be_visible()
            expect(page.get_by_role("link", name="Read the claim audit", exact=True)).to_have_attribute("href", "/reports/blueprint-04-proposal-audit.html")
            assert page.locator(".policy-finding").count() == 31

            page.goto(base + "/future.html")
            page.get_by_label("Horizon", exact=True).select_option("2040")
            page.get_by_label("Pathway", exact=True).select_option("Renewables and storage")
            link = page.get_by_role("link", name="Link to this comparison").get_attribute("href")
            assert "horizon=2040" in link and "pathway=renewables-and-storage" in link
            page.goto(base + link)
            expect(page.get_by_label("Horizon", exact=True)).to_have_value("2040")
            expect(page.get_by_label("Pathway", exact=True)).to_have_value("Renewables and storage")
            expect(page.locator("#results tbody tr")).to_have_count(1)
            expect(page.get_by_role("columnheader",name="Additional distributed-generation capital cost (US$bn)")).to_be_visible()
            with page.expect_download() as download:
                page.get_by_role("link",name="Download this comparison (CSV)").click()
            with Path(download.value.path()).open(encoding="utf-8-sig") as file:
                data = list(csv.DictReader(file))
            assert len(data) == 1
            assert (data[0]["Horizon"], data[0]["Pathway"]) == ("2040", "Renewables and storage")
            assert "Additional distributed-generation capital cost (US$bn) low" in data[0]
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page.goto(base+"/future.html?horizon=2050")
            expect(page.locator("#results")).to_contain_text("unavailable horizon")
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    run()
    print("Verified tracker histories, blueprint navigation and filtered scenario exports at 360px.")

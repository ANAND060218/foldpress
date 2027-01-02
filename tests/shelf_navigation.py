"""Check Discover and the public Shelf without posting, publishing or signing in."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("FP_TEST", "http://localhost:3100").rstrip("/")
preview = "https://preview-2yt4--foldpress.amplify.app"
assert base in ("http://localhost:3100", preview)
Path("tmp").mkdir(exist_ok=True)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True)
    try:
        for width in (1366, 390, 320):
            p = browser.new_page(viewport={"width":width, "height":860})
            p.set_default_timeout(30000)
            errors = []
            p.on("pageerror", lambda err: errors.append(str(err)[:120]))
            nav = p.get_by_role("navigation", name="Main", exact=True)
            link = p.get_by_role("link", name="Browse samples", exact=True)
            heading = p.get_by_role("heading", name="Sample zines", exact=True)
            section = p.locator("#samples")
            def check_samples():
                expect(heading).to_be_in_viewport(timeout=15000)
                expect(section.locator(".grid article")).to_have_count(5)
                expect(nav.locator('[aria-current="page"]')).to_have_text("Discover")
                expect(p.locator('a[href="#shelf"]')).to_have_count(1)
                assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert p.goto(base, wait_until="domcontentloaded", timeout=100000).status == 200
            link.wait_for()
            expect(link).to_have_attribute("href", "#samples")
            expect(p.locator("main")).not_to_contain_text("shelf", ignore_case=True)
            p.evaluate("document.fonts.ready")
            p.screenshot(path=f"tmp/discover-{width}.png")
            link.click()
            check_samples()
            section.get_by_role("button", name="Poetry", exact=True).click()
            expect(section.locator(".grid article")).to_have_count(1)
            section.get_by_role("button", name="All", exact=True).click()
            check_samples()
            nav.get_by_role("link", name="Shelf", exact=True).click()
            expect(nav.locator('[aria-current="page"]')).to_have_text("Shelf")
            expect(section).to_have_count(0)
            p.get_by_role("heading", name="Community shelf", exact=True).wait_for()
            p.locator(".community [role=status]").wait_for(state="detached")
            expect(p.locator('a[href="#shelf"]')).to_have_count(1)
            expect(p.locator('.picks a:not([href^="#edition/"])')).to_have_count(0)
            if base == preview:
                expect(p.locator('.community [role=alert]')).to_have_count(0)
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
            p.screenshot(path=f"tmp/community-{width}.png", full_page=True)
            if p.locator(".emptyShelf").count():
                expect(p.get_by_label("Sort stories")).to_have_count(0)
                p.get_by_role("button", name="Start creating", exact=True).click()
                p.get_by_role("dialog", name="Create a zine").wait_for()
                p.get_by_role("button", name="Close", exact=True).click()
            if not p.locator('.community [role=alert]').count():
                p.get_by_role("button", name="Open Boards", exact=True).click()
                expect(p.get_by_role("button", name="Open Boards", exact=True)).to_have_attribute("aria-pressed","true")
                p.get_by_role("button", name="Stories", exact=True).click()
            if link.count():
                link.click()
            else:
                p.goto(base+"/#samples")
            check_samples()
            p.reload(wait_until="domcontentloaded")
            check_samples()
            section.locator('.grid a[href="#read/home"]').click()
            p.get_by_role("button", name="Remix", exact=True).first.wait_for()
            assert not errors,errors
            print(f"PASS {width}px, one Shelf, sample links, filters, reload and reader")
            p.close()
    finally:
        browser.close()

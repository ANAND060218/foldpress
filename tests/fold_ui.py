"""Check the complete reader fold, including fractional device scaling and replay."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("FP_TEST","http://localhost:3100").rstrip("/")
assert base in ("http://localhost:3100", "http://localhost:3110","https://preview-2yt4--foldpress.amplify.app")
Path("tmp").mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",headless=True)
    try:
        for w,h,dpr,slug in [(990,690,1.25,"tuesday"),(390,844,2,"tuesday"),
                             (1366,768,1,"home"),(320,640,1.5,"midnight"),
                             (844,390,1.5,"tuesday"),(768,920,1,"salt"),(1440,900,1.25,"wild")]:
            p = browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr)
            p.set_default_timeout(40000)
            errors=[]
            p.on("pageerror",lambda e:errors.append(str(e)[:100]))
            def click(s):
                p.get_by_role("button",name=s,exact=True).click()
            assert p.goto(base+'/#read/'+slug,timeout=95000,wait_until="domcontentloaded").status==200
            click('Unfold')
            slider=p.get_by_label("Fold the sheet")
            field=p.locator(".foldField")
            final=field.locator(".foldedBook")
            expect(field.locator('.art')).to_have_count(8)
            cover=field.locator('[aria-label="Read page 1"] svg').first.evaluate("el=>el.outerHTML")
            def verify():
                expect(p.locator('.foldDesk output')).to_have_text("100%",timeout=17000)
                expect(final).to_be_enabled()
                expect(field.locator('.art')).to_have_count(1)
                expect(field.locator('.sheet')).to_have_count(0)
                expect(p.locator('.foldDesk .openBook')).to_be_in_viewport()
                assert final.locator("svg").first.evaluate("el=>el.outerHTML")==cover
                p.wait_for_timeout(100)
                a=final.bounding_box()
                box=field.bounding_box()
                assert abs(a['x']+a['width']/2-box['x']-box['width']/2)<15,(w,a)
                assert a['y']>=box['y'] and a['y']+a['height']<box['y']+box['height'],(a,box)
                assert a['width']>min(w*.45,box['height']*.46),(w,a,box)
                assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if w==990:
                for label in ('1 Length','2 Quarters','3 Cut'): click(label)
                p.locator('.slit svg').wait_for()
                click('4 Close')
                verify()
                click('Replay folding')
                click('Pause folding')
                expect(field.locator('.art')).to_have_count(8)
                for value in (70,85,91,92,93,94,97,99,100):
                    slider.fill(str(value))
                    expect(field.locator('.art')).to_have_count(8 if value < 93 else 1)
            else:
                click("Booklet")
            verify()
            p.screenshot(path=f"tmp/closed-{w}.png")
            slider.fill("85")
            expect(field.locator('.art')).to_have_count(8)
            slider.fill("100")
            verify()
            if w==390:
                p.set_viewport_size({"width":430,"height":756})
                p.wait_for_timeout(200)
                expect(field.locator('.art')).to_have_count(1)
                final.click()
            else:
                click('Open book')
            p.locator(".stage.Book .stf__parent").wait_for()
            click('Unfold')
            click("Read page 5")
            expect(p.locator(".stage.Page .art")).to_have_count(1)
            assert not errors,errors
            print(f"PASS {slug} at {w}x{h} scaled {dpr}, clean cover, reverse fold, book and flat page")
            p.close()
    finally:
        browser.close()

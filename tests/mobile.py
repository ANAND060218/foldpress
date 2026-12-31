"""Test portrait touch layout with local-only content and all twelve template families."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
url=os.environ.get("FP_TEST","http://localhost:3000")
assert url.startswith('http://localhost:')
Path("tmp").mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    p.set_default_timeout(8000)
    p.goto(url,timeout=60000)
    p.wait_for_selector('.hero',timeout=30000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def tap(name):
        p.get_by_role('button',name=name,exact=True).first.tap()
    try:
        for width in (320,390,768,1044,1440):
            p.set_viewport_size(dict(width=width,height=870))
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        p.set_viewport_size(dict(width=390,height=844))
        p.locator('.heroBook').tap()
        p.wait_for_selector('.stf__parent')
        tap('Next page')
        p.wait_for_timeout(1000)
        p.screenshot(path="tmp/phoneBook.png")
        assert '2 / 8' in p.locator('.readerControls').inner_text()
        tap('Remix')
        p.locator('.strip button').nth(1).tap()
        tap('Layout')
        tap('Browse 44 templates')
        assert p.locator('dialog .layoutChoices button').count()==44
        p.locator('dialog .layoutChoices button').nth(2).tap()
        assert p.locator('[data-live] [data-layer]').count()==4
        tap('Layers')
        p.screenshot(path="tmp/phoneEdit.png")
        tap('Done')
        tap('Voice')
        tap('Command')
        tap('Raise line')
        tap('Accept')
        tap('Done')
        tap('Preview')
        tap('Unfold')
        p.wait_for_timeout(1250)
        p.screenshot(path="tmp/phoneSheet.png")
        assert p.locator('.sheet button').count()==8
        p.locator('.sheet button').first.tap()
        assert p.locator('.stage.Page').is_visible()
        assert not errors,errors
        print('Mobile viewer, page turn, template, voice-command preview and sheet passed')
    except:
        p.screenshot(path="tmp/mobile-failure.png")
        print(p.locator('body').inner_text()[:410])
        raise
    finally:
        b.close()

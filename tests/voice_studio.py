"""Exercise real browser controls with typed text. No speech API substitution."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,json
base=os.getenv("FP_TEST","http://localhost:3000").rstrip("/")
assert base in ("http://localhost:3000","https://preview-2yt4--foldpress.amplify.app")
Path("tmp").mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 p=b.new_page(viewport={"width":1400,"height":950})
 p.set_default_timeout(18000)
 def click(name):p.get_by_role("button",name=name,exact=True).first.click()
 try:
    p.goto(base+"/#read/home",timeout=85000)
    click("Remix")
    p.locator(".strip button").nth(2).click()
    click("Voice")
    for lang in ["en-IN","en-US","hi-IN","te-IN"]:
        selector=p.get_by_label("Recognition language")
        selector.select_option(lang)
        expect(selector).to_have_value(lang)
    story="Mira: Stop!\nRavi: Why?\nMira: Look.\nRavi: A kite!"
    p.get_by_label("Story or command").fill(story)
    click("Create editable panels")
    expect(p.locator("[data-live] [data-layer]")).to_have_count(4)
    click("Discard")
    expect(p.locator("[data-live] [data-layer]")).to_have_count(0)
    click("Create editable panels")
    click("Accept")
    p.screenshot(path="tmp/typed-voice.png")
    click("Settings")
    with p.expect_download() as file:click("Download project")
    layers=json.loads(file.value.path().read_text(encoding="utf8"))["pages"][2]["layers"]
    assert len(layers)==4 and layers[0]["background"]==layers[2]["background"]!=layers[1]["background"]
    click("Undo")
    expect(p.locator("[data-live] [data-layer]")).to_have_count(0)
    print("PASS four language options, typed script preview, discard, accept, two consistent speaker colours and undo.")
 except Exception:
    p.screenshot(path="tmp/voice-fail.png")
    raise
 finally:b.close()

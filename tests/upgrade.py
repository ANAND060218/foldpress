"""Browser smoke test with disposable local drafts. Never logs in or publishes."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright,expect
from importlib.util import find_spec
samples=Path(find_spec("skimage").origin).parent/"data"
files=[samples/"coffee.png",samples/"chelsea.png"]
base=os.getenv("FP_TEST","http://localhost:3000").rstrip("/")
assert base in ("http://localhost:3000","https://preview-2yt4--foldpress.amplify.app")
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 p=b.new_page(viewport={"width":1440,"height":950})
 p.set_default_timeout(16000)
 issues=[]
 p.on("pageerror",lambda e:issues.append(str(e)[:220]))
 def click(name):p.get_by_role("button",name=name,exact=True).first.click()
 def snap(n):p.screenshot(path="tmp/upgrade-"+n+".png")
 def new():
    r=p.goto(base+"/",timeout=90000)
    if r:assert r.status==200
    p.locator("header button.primary").first.click()
 def save():
    click("Settings")
    with p.expect_download() as d:click("Download project")
    return json.loads(d.value.path().read_text(encoding="utf8"))
 try:
    new()
    click("Pass the Line")
    p.wait_for_selector(".surface")
    p.get_by_label("Story line").fill("Sunday at the beach")
    area=p.locator(".surface").bounding_box()
    p.mouse.move(area['x']+22,area['y']+140)
    p.mouse.down()
    p.mouse.move(area['x']+200,area['y']+190,steps=14)
    p.mouse.up()
    snap("relay")
    click("Finish & pass")
    expect(p.locator('.strip button').nth(1)).to_have_attribute('aria-pressed','true')
    data=save()
    assert len(data["pages"][0]["thread"])>5 and data["pages"][0]["text"]=="Sunday at the beach"
    print("Pass the Line drawing, creditable page and handoff passed",flush=True)
    new()
    click("Free Book (no line)")
    click("Open editor")
    click("Browse 104 templates")
    p.get_by_label("Find a template").fill("two photos side")
    p.locator("dialog .layoutChoices button").filter(has_text="Two photos side by side").first.click()
    click("Photo")
    for f in files:p.locator('input[type=file]').last.set_input_files(f);p.wait_for_timeout(500)
    expect(p.locator(".surface image")).to_have_count(2)
    click("Text")
    click("Speech bubble")
    p.get_by_label("Layer text").fill("A little company.")
    p.get_by_label("Bubble style").select_option("whisper")
    p.get_by_label("Typeface").select_option("Bangers")
    click("Italic")
    click("Shadow")
    snap("editor")
    data=save()
    assert not data["connected"]
    assert data["pages"][0]["layers"][-1]["style"]=="whisper"
    click("Export")
    p.locator('.living summary').first.click()
    p.get_by_label('Seconds per page').select_option('1')
    p.get_by_label('Transition').select_option('Slide')
    with p.expect_download(timeout=40000) as d:click("Export video")
    assert d.value.path().stat().st_size>20000
    click("Close")
    print("Template search, 2 photo frames, custom text, silent slide video passed",flush=True)
    new()
    click("Turn photos into a comic")
    p.locator("input[multiple]").set_input_files(files)
    expect(p.locator(".fc-strip button")).to_have_count(8)
    click("Frame 5")
    p.get_by_label("Caption",exact=True).fill("Someone had followed me.")
    snap("photos")
    click("Open in editor")
    expect(p.locator('.strip button image')).to_have_count(8)
    p.goto(base+"/#read/home")
    click("Unfold")
    for t in ["1 Length","2 Quarters","3 Cut"]:click(t)
    p.locator(".slit svg").wait_for()
    snap("guide")
    click("4 Close")
    click("Pause folding")
    p.get_by_label("Fold the sheet").fill("100")
    expect(p.locator("output")).to_have_text("100%")
    assert not issues,issues
    print("Photo Comic import, 8 editable pages and guided 3D folding passed",flush=True)
 except Exception:
    print(issues,p.locator('body').inner_text()[-340:],flush=True)
    snap("fail")
    raise
 finally:b.close()

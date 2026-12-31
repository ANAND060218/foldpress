"""Read-only except for device drafts and local downloads. No cloud accounts or model calls."""
from pathlib import Path
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import fitz
base=os.environ.get("FP_TEST","http://localhost:3000").rstrip("/")
assert urlsplit(base).hostname=="localhost" or urlsplit(base).hostname.endswith(".amplify.app")
Path("tmp").mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 p=b.new_page(viewport={"width":1366,"height":900})
 p.set_default_timeout(20000)
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)[:130]))
 def click(name):
    p.get_by_role("button",name=name,exact=True).first.click()
 def snap(name):
    p.screenshot(path="tmp/"+name+".png")
 try:
    p.goto(base,timeout=90000)
    p.wait_for_selector(".hero",timeout=60000)
    p.locator(".heroBook").click()
    p.wait_for_selector(".stf__parent")
    assert p.request.post(base+"/api/assist",data={"task":"caption","text":"hi"}).status==401
    status=p.request.get(base+"/api/assist").json()
    print("AI config",status)
    p.evaluate("""() => {window.clips=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.clips.push(this);this.playbackRate=2;return play.call(this)}}""")
    click("Read aloud")
    p.wait_for_function("clips.length>0 && clips[0].currentTime>0.1")
    p.wait_for_function("clips.length===8 && clips[0].ended", timeout=45000)
    assert "8 / 8" in p.locator(".readerControls").inner_text()
    print("All eight recordings played in sequence")
    click("Unfold")
    for width,height in [(360,740),(1366,900)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(300)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not p.locator(".readerControls").count()
        for label,num in [("Flat sheet",0),("Pinch",70),("Booklet",100)]:
            click(label)
            p.wait_for_timeout(250)
            assert p.locator("output").inner_text()==str(num)+"%"
            snap(label.replace(" ","")+str(width))
        click("Flat sheet")
    click("Print")
    p.locator("select[name=format]").select_option("Story")
    p.locator("select[name=ink]").select_option("riso")
    p.get_by_alt_text("Cover proof").wait_for()
    with p.expect_download(timeout=40000) as d: click("Download PNG")
    d.value.save_as("tmp/teaser.png")
    image=fitz.Pixmap("tmp/teaser.png")
    assert (image.width,image.height)==(1080,1920)
    import cv2
    decoded=cv2.QRCodeDetector().detectAndDecode(cv2.imread("tmp/teaser.png"))[0]
    assert decoded==base+"/#read/home",decoded
    click("Close")
    click("Remix")
    p.wait_for_selector(".surface")
    p.locator(".strip button").nth(2).click()
    assert p.locator("#page-description").count() and p.locator("#page-credit").count()
    click("Voice")
    p.locator("textarea[name=script]").fill("Home again. Lights out. One star. A window opens.")
    click("Split into four locally" if status["enabled"] else "Draft four panels")
    assert p.locator("[data-live] [data-layer]").count()==4
    click("Discard")
    assert p.locator("[data-live] [data-layer]").count()==0
    click("Split into four locally" if status["enabled"] else "Draft four panels")
    click("Accept")
    assert p.locator("[data-live] [data-layer]").count()==4
    click("Undo")
    click("Shapes")
    click("mountains")
    assert p.locator("[data-live] [data-layer]").count()==1
    assert not errors,errors
    print("Folding, responsive layout, QR export, assistant review, undo and stamps passed")
 except:
    snap("showcase-error")
    print(p.locator("body").inner_text()[:430],errors)
    raise
 finally:
    b.close()

"""Count file selections and manual page switches. Automated workflow comparison, no user timing."""
from pathlib import Path
from importlib.util import find_spec
from playwright.sync_api import sync_playwright,expect
import json
data = Path(find_spec("skimage").origin).parent / "data"
files=[data/n for n in ("coffee.png","chelsea.png","brick.png","rocket.jpg","grass.png","coins.png","moon.png","hubble_deep_field.jpg")]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    for batch in [False,True]:
        p=b.new_page(viewport={'width':1480,'height':950})
        p.set_default_timeout(12000)
        def click(name):
            p.get_by_role('button',name=name,exact=True).first.click()
        def select(name,paths):
            with p.expect_file_chooser() as chooser:
                p.get_by_text(name,exact=True).first.click()
            chooser.value.set_files(paths)
        try:
            p.goto("http://localhost:3000/",timeout=60000)
            p.locator('.hero').wait_for(timeout=30000)
            p.evaluate("""()=>{
                window.counts = {selections:0,switches:0,files:0};
                document.addEventListener("change", e=>{
                    if(e.target.type==="file"){counts.selections++;counts.files+=e.target.files.length}
                },true);
                document.addEventListener("click",e=>{if(e.target.closest(".strip button,.fc-strip button"))counts.switches++},true);
            }""")
            p.locator("header button.primary").click()
            if batch:
                click("Turn photos into a comic")
                select("Choose photos",files)
                p.locator(".fc-picture").wait_for()
                click("Photo")
                expect(p.get_by_role("button",name="Photo",exact=True)).to_have_attribute("aria-pressed","true")
                click("Open in editor")
            else:
                click("Free Book (no line)")
                click("Open editor")
                for i,path in enumerate(files):
                    if i:
                        p.locator(".strip button").nth(i).click()
                    click("Photo")
                    select("Choose photo",path)
                    expect(p.locator(".strip button").nth(i).locator("image")).to_have_count(1)
            expect(p.locator('.strip button image')).to_have_count(8)
            counts=p.evaluate('window.counts')
            print(("Batch" if batch else "Classic"),counts,flush=True)
            assert counts==dict(files=8,selections=(1 if batch else 8),switches=(0 if batch else 7))
            click("Settings")
            with p.expect_download() as dl: click("Download project")
            path=Path("tmp")/("batch-roll.json" if batch else "manual-roll.json")
            dl.value.save_as(path)
            pages=json.loads(path.read_text(encoding="utf8"))["pages"]
            images=[l["src"] for page in pages for l in page["layers"] if l["kind"]=="photo"]
            assert len(set(images))==8 and all(len([l for l in pg["layers"] if l["kind"]=="photo"])==1 for pg in pages)
        except Exception:
            p.screenshot(path="tmp/compare-fail.png")
            print(p.locator("body").inner_text()[:450],flush=True)
            raise
        finally:p.close()
    print("Confirmed 8 different photo layers, one per page, in both exported drafts.")
    b.close()

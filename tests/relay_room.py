"""Exercise two real local browser sessions and the blind reveal countdown."""
import asyncio
from collaboration import base,click,join,choose,async_playwright,expect,button
assert base=="http://localhost:3000"
async def run():
 async with async_playwright() as pw:
    browser=await pw.chromium.launch(channel="chrome",headless=True)
    a,b=await asyncio.gather(join(browser,"Ink"),join(browser,"Pencil"))
    try:
      await a.locator("header button.primary").click()
      await click(a,"Blind Relay")
      await click(a,"Invite")
      invite=await a.get_by_label("Share URL").input_value()
      await click(a,"Close")
      await b.goto(invite)
      await b.wait_for_selector('.issueTiles')
      for i in range(8):
        p=b if i%2 else a
        await choose(p,i)
        await click(p,"Claim page")
        await click(p,"Edit page")
        await p.get_by_label("Story line").fill("Page secret "+str(i))
        await click(p,"Save page")
        await click(p,"Approve for release")
        await button(p,"Undo approval").wait_for()
        if i==6:
          await click(b,"Refresh")
          assert "Page secret 0" not in await b.locator("body").inner_text()
          hidden=b.get_by_role("img",name="Hidden page 1",exact=True)
          await expect(hidden.locator("circle")).to_have_count(2)
          for width in (390,1360):
            await b.set_viewport_size({"width":width,"height":900})
            rect=await hidden.bounding_box()
            assert rect and rect["width"]>75 and abs(rect["height"]-rect["width"]*594/420)<2,rect
          await b.screenshot(path="tmp/blind-hidden.png")
      await asyncio.gather(*(p.locator(".unveil").wait_for(timeout=21000) for p in [a,b]))
      for p in [a,b]:
        text=await p.locator(".issueTiles").inner_text()
        for i in range(8):assert ("Page secret "+str(i)) in text
      await b.wait_for_timeout(1500)
      await b.screenshot(path="tmp/blind-open.png")
      print("Both sessions received all eight captions after approval and countdown.")
    except Exception:
      for p in [a,b]:print((await p.locator('body').inner_text())[-235:])
      raise
    finally:await browser.close()
asyncio.run(run())

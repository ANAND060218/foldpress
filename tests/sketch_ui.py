"""Two disposable accounts, one private room. Never publishes a story."""
from collaboration import join,choose,click,button,base,asyncio,async_playwright,expect
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(channel="chrome",headless=True)
  try:
   a,b=await asyncio.gather(join(browser,"Studio test"),join(browser,"Ink test"))
   await a.goto(base+"/#read/home")
   await click(a,'Remix')
   await click(a,'Collaborate')
   await click(a,'Create room')
   await click(a,'Invite')
   invite=await a.get_by_label("Share URL").input_value()
   await click(a,"Close")
   await b.goto(invite)
   await b.wait_for_selector('.issueTiles')
   await asyncio.gather(choose(a,2),choose(b,2))
   await click(a,'Claim page')
   await button(a,'Live sketch').wait_for()
   await click(b,'Refresh')
   await asyncio.gather(click(a,'Live sketch'),click(b,'Live sketch'))
   async def draw(p,dy):
    el=p.locator('.liveInk svg')
    await el.wait_for()
    r=await el.bounding_box()
    x,y=r["x"]+35,r["y"]+dy
    await p.mouse.move(x,y)
    await p.mouse.down()
    await p.mouse.move(x+92,y+90,steps=14)
    await p.mouse.up()
   await asyncio.gather(draw(a,42),draw(b,126))
   await expect(a.locator('.liveInk text')).to_have_count(1,timeout=20000)
   await expect(b.locator('.liveInk text')).to_have_count(1,timeout=20000)
   await button(a,'Keep 2 strokes').wait_for()
   if await button(b,'Keep 2 strokes').count():
    await expect(button(b,'Keep 2 strokes')).to_be_disabled()
   await a.screenshot(path="tmp/live-drawing.png")
   await click(a,'Keep 2 strokes')
   await a.get_by_text("Sketch saved as editable layers.",exact=True).wait_for()
   print('PASS simultaneous private cursors, two drawings, artist-only merge')
  finally:await browser.close()
asyncio.run(main())

"""Verify local or approved public preview using isolated test accounts."""
from collaboration import join,choose,click,button,base,asyncio,async_playwright,expect
import uuid
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(channel="chrome",headless=True)
  a,b=await asyncio.gather(join(browser,"Tester Ash"),join(browser,"Tester Rey"))
  for p in [a,b]:
   p.on("dialog",lambda d:asyncio.create_task(d.accept()))
   p.on('pageerror',lambda e:print('page error:',str(e)[:120]))
   p.set_default_timeout(30000)
  slug='foldtest-'+uuid.uuid4().hex[:7]
  prompt="Morning sketches "+slug
  board=None
  try:
   await a.goto(base+"/#settings")
   await a.get_by_label("Display name").fill("Test studio")
   await a.get_by_label("Handle",exact=True).fill(slug)
   await a.get_by_label('Public creator profile').check()
   await click(a,'Save profile')
   await a.get_by_text("Profile saved",exact=True).wait_for()
   await a.goto(base+"/#read/home")
   await click(a,"Remix")
   await click(a,"Collaborate")
   await click(a,"Create room")
   await a.wait_for_selector('.issueTiles')
   board=a.url
   await a.locator('summary').filter(has_text='Board settings').click()
   print('settings',await a.locator('.sizeCard select').count(),flush=True)
   await a.get_by_label("Access",exact=True).select_option("open")
   await a.get_by_label('Public theme prompt').fill(prompt)
   await click(a,'Save board settings')
   await a.get_by_text(prompt,exact=True).wait_for()
   print("Profile and open prompt saved",flush=True)
   await b.goto(base+"/#shelf")
   await click(b,'Open Boards')
   await b.locator('.stories article').filter(has_text=prompt).get_by_role('button',name='Claim 1',exact=True).click()
   await click(b,"Approve for release")
   await button(b,"Undo approval").wait_for()
   await click(a,"Refresh")
   await click(a,"Approve page 1 as host")
   await a.get_by_text("Host review · 1/8").wait_for()
   for i in range(1,8):
    await choose(a,i)
    await click(a,'Claim page')
    await click(a,'Approve for release')
    await click(a,'Approve page '+str(i+1)+' as host')
    await a.get_by_text('Host review · '+str(i+1)+'/8').wait_for()
   await a.get_by_label('Visibility',exact=True).select_option("public")
   await a.get_by_label('Share format').select_option("book_print")
   await click(a,'Publish edition')
   target=await a.get_by_label('Share URL').input_value()
   await click(a,'Close')
   print('Two contributors and eight reviews released',flush=True)
   await b.goto(base+"/#shelf")
   item=b.locator(".stories article").filter(has=b.locator('a[href="'+target[target.index('#'):]+'"]'))
   await item.get_by_role("button",name="Like",exact=True).click()
   await item.get_by_role("button",name="Unlike",exact=True).wait_for()
   await item.get_by_role("button",name="Remix · 0").click()
   await b.wait_for_selector('.surface')
   g=await browser.new_page(viewport={'width':390,'height':844})
   await g.goto(base+"/#shelf")
   await g.locator('.stories article').first.wait_for()
   assert "example.com" not in await g.locator('body').inner_text()
   await g.screenshot(path="tmp/shelf-mobile.png",full_page=True)
   await g.goto(base+"/#profile/"+slug)
   await g.get_by_text('First Issue').wait_for()
   await g.goto(target)
   await click(g,'Credits')
   assert await g.locator('.credits li').count()==8
   await click(g,'Close')
   await click(g,'Print')
   assert not await g.locator('.living').count()
   await g.get_by_role('button',name='Printable QR poster flyer').wait_for()
   print('PASS shelf, like, remix, signed-out profile, safe credits and print mode',flush=True)
  except Exception:
   for p in [a,b]:
    print('Board loaded',bool(await p.locator('.issueTiles').count()),flush=True)
   raise
  finally:
   if board:
    await a.goto(board)
    await a.reload()
    await a.wait_for_selector('.issueTiles',timeout=45000)
    if await button(a,'Withdraw').count():
     await click(a,'Withdraw')
     await button(a,'Withdraw').wait_for(state='detached')
     print('Test publication withdrawn',flush=True)
    if await a.locator('summary').filter(has_text='Open Community Board').count():
     await a.locator('summary').filter(has_text='Board settings').click()
     await a.get_by_label("Access",exact=True).select_option("friends")
     await click(a,'Save board settings')
     await a.locator('summary').filter(has_text="Invite-only friends").wait_for()
     print('QA board closed',flush=True)
   await a.goto(base+"/#settings")
   await a.get_by_label("Public creator profile").uncheck()
   await click(a,'Save profile')
   await a.get_by_text("Profile saved",exact=True).wait_for()
   await browser.close()
asyncio.run(main())
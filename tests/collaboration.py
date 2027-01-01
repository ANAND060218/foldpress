"""One public-preview QA exercise using only disposable fictional data."""
import asyncio,uuid,time,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
import os
base=os.getenv("FP_TEST","http://localhost:3000")
assert base in ("http://localhost:3100","http://localhost:3000","https://preview-2yt4--foldpress.amplify.app")
records=[]
def record(msg):
    print(msg,flush=True)
    records.append(msg)
    Path('tmp/preview-review.txt').write_text('\n'.join(records)+'\n')
def button(p,s):return p.get_by_role('button',name=s,exact=True).first
async def click(p,s):
    await button(p,s).click(timeout=24000)
async def join(browser,name):
    context=await browser.new_context(viewport={'width':1360,'height':900})
    p=await context.new_page()
    p.set_default_timeout(24000)
    await p.goto(base,timeout=100000,wait_until="domcontentloaded")
    await p.wait_for_selector('.hero')
    await click(p,'Sign in')
    await click(p,'Create an account')
    await p.locator('[name=name]').fill(name)
    await p.locator('[name=email]').fill('foldqa'+uuid.uuid4().hex+'@example.com')
    await p.locator('[name=password]').fill('Tmp!'+uuid.uuid4().hex)
    await click(p,'Create account')
    await p.locator('.avatar').wait_for()
    return p
async def choose(p,n):
    await p.locator('.issueTiles button').nth(n).click()
async def approve(p,n):
    for attempt in range(3):
        if await button(p,'Undo approval').is_visible():return
        await click(p,'Approve for release')
        try:
            await button(p,'Undo approval').wait_for(timeout=12000)
            return
        except Exception:
            toast=await p.locator('.toast').all_inner_texts()
            record(f'Page {n+1} needed refresh on approve. Toast {str(toast)[:150]}')
            await click(p,'Refresh')
            await p.wait_for_timeout(2000)
            await choose(p,n)
    raise AssertionError("Approval did not settle")
async def run():
 async with async_playwright() as pw:
    browser=await pw.chromium.launch(channel="chrome",headless=True)
    a,b=await asyncio.gather(join(browser,"Ash"),join(browser,"Rey"))
    a.on('dialog',lambda d: asyncio.create_task(d.accept()))
    try:
        status=await (await a.request.get(base+'/api/assist')).json()
        record("Two separate accounts signed in. Cloud model enabled = "+str(status.get('enabled')))
        await a.locator('.heroBook').click()
        await click(a,'Remix')
        await a.wait_for_selector('.surface')
        await click(a,'Collaborate')
        await click(a,'Create room')
        await click(a,'Invite')
        invite=await a.get_by_label("Share URL").input_value()
        await click(a,"Close")
        await b.goto(invite)
        await b.wait_for_selector('.issueTiles')
        await asyncio.gather(choose(a,2),choose(b,2))
        assert await button(a,'Publish edition').is_disabled()
        barrier=asyncio.Event()
        arrivals=[]
        async def onroute(route):
            if route.request.method=='PATCH':
                arrivals.append(time.perf_counter())
                if len(arrivals)==2:barrier.set()
                try: await asyncio.wait_for(barrier.wait(),12)
                except asyncio.TimeoutError: pass
            await route.continue_()
        for p in (a,b):await p.route("**/leaves?*",onroute)
        await asyncio.gather(click(a,'Claim page'),click(b,'Claim page'))
        await asyncio.gather(*[p.locator('.issueTiles button').nth(2).filter(has_text='Yours').or_(p.locator('.issueTiles button').nth(2).filter(has_text='Taken')).wait_for(timeout=35000) for p in (a,b)])
        for p in (a,b):await p.unroute("**/leaves?*",onroute)
        owned=[await button(p,'Edit page').is_visible() for p in (a,b)]
        assert sum(owned)==1,owned
        record(f"Claim on page 3: {len(arrivals)} PATCHes intercepted. Both pending before transmission = {barrier.is_set()}. Exactly 1 artist can edit.")
        owner,other=(a,b) if owned[0] else (b,a)
        await other.get_by_label('Message',exact=True).fill('Private test: kite meeting')
        start=time.perf_counter()
        await click(other,'Send')
        await owner.get_by_text("Private test: kite meeting",exact=True).wait_for()
        record(f"Private chat visible in the other browser after {time.perf_counter()-start:.1f}s, without manual refresh")
        await other.locator('.discussion summary').click()
        await click(other,'Raise line')
        await click(other,'Send')
        await click(owner,'Preview curve suggestion')
        await click(owner,'Accept change')
        await owner.get_by_role('dialog').wait_for(state="hidden")
        await owner.get_by_text('Suggestion applied.',exact=False).wait_for()
        record("Pinned suggestion previewed and accepted by page owner")
        stale=await owner.context.new_page()
        await stale.goto(owner.url)
        await choose(stale,2)
        for p in [owner,stale]:
            await choose(p,2)
            await expect(p.locator('.issueTiles button').nth(2)).to_have_attribute('aria-pressed','true')
            await expect(p.locator('.issueTiles button').nth(2)).to_contain_text('Yours')
            await click(p,'Edit page')
            await click(p,'Text')
        caption=lambda q:q.locator('textarea').first
        await caption(owner).fill('A kite meets the moon.')
        await caption(stale).fill('An older draft.')
        await click(owner,'Save page')
        await owner.wait_for_selector('.issueTiles')
        await click(stale,'Save page')
        await stale.locator('.toast').filter(has_text='page has changed').wait_for()
        assert await caption(stale).input_value()=='An older draft.'
        assert await button(stale,'Keep copy').is_visible()
        record("Stale tab save blocked, unsaved text retained with Keep copy available")
        await stale.close()
        await choose(owner,2)
        await click(owner,'Approve for release')
        await button(owner,'Undo approval').wait_for(timeout=12000)
        record('Edited page approved on first attempt after conflict without refresh')
        for i in [0,1,3,4,5,6,7]:
            p=other if i%2==0 else owner
            await choose(p,i)
            await click(p,'Claim page')
            await approve(p,i)
            record(f'Approved page {i+1}')
        await expect(button(a,"Publish edition")).to_be_enabled(timeout=28000)
        record('Publication disabled at start and enabled after eight approvals from both contributors')
        await click(a,"Publish edition")
        try:
            url=await a.get_by_label('Share URL').input_value()
            await click(a,'Close')
            q=await browser.new_page()
            await q.goto(url)
            await click(q,'Scroll')
            await q.locator('.scrollPages').wait_for()
            body=await q.locator('body').inner_text()
            assert "A kite meets the moon." in body and 'An older draft.' not in body and "kite meeting" not in body
            record('Anonymous reader saw saved caption and did not display stale text or private chat')
        finally:
            if await a.get_by_role('dialog').count():await click(a,"Close")
            await click(a,"Withdraw")
            await button(a,"Withdraw").wait_for(state='detached')
            record("Temporary QA edition withdrawn")
        await q.reload()
        await q.get_by_text('This edition is unavailable or has been withdrawn.').wait_for()
        record('Reload after withdrawal correctly denied the edition')
    finally:
        await browser.close()
if __name__=="__main__":asyncio.run(run())

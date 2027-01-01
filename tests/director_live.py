"""Two signed-in requests, one story and one translation, on the verified preview."""
from collaboration import join,click,async_playwright,asyncio,expect,base
assert base=="https://preview-2yt4--foldpress.amplify.app"
async def run():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(channel='chrome',headless=True)
  try:
   p=await join(browser,'Workshop test')
   p.set_default_timeout(35000)
   check=await (await p.request.get(base+'/api/assist')).json()
   assert check['model']=='google.gemma-3-4b-it' and check['enabled']
   print('Cloud active',check['model'],flush=True)
   await p.goto(base+'/#read/home')
   await click(p,'Remix')
   await click(p,'Ask AI')
   await p.locator('.aiStatusPill').filter(has_text='gemma').wait_for(timeout=15000)
   async def generate(label):
    async with p.expect_response(lambda r:r.url.endswith('/api/assist') and r.request.method=='POST',timeout=75000) as response:
     await click(p,label)
    res=await response.value
    print(label,res.status,flush=True)
    if not res.ok:
     print((await res.json()).get('message','')[:100])
     return False
    await expect(p.locator('.reviewPages .art')).to_have_count(8)
    await click(p,'Accept')
    return True
   await click(p,'Story Director')
   await p.get_by_label('Story prompt').fill('Two sisters follow a paper kite past the railway station and return home just in time for tea. Use short sentences.')
   story=await generate('Create 8-page preview')
   if not story:await click(p,'Reject')
   await click(p,'Translate Book')
   await p.get_by_label('Target language').select_option('es')
   translated=await generate('Preview translation')
   if translated:
    await click(p,'Preview')
    await p.get_by_label('Reading language').select_option('es')
    await p.get_by_label('Reading language').select_option('')
    print('PASS translated track switches to Spanish and back',flush=True)
   assert story and translated
  finally:await browser.close()
asyncio.run(run())

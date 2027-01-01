"""Live, bounded narration and full-book editing. No personal projects or publication."""
from collaboration import join,click,async_playwright,asyncio,expect,base
import os,av,numpy as np
assert base=="https://preview-2yt4--foldpress.amplify.app"
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(channel='chrome',headless=True)
  try:
   p=await join(browser,'Narration test')
   p.set_default_timeout(40000)
   assert (await p.request.post(base+'/api/narrate',data={"text":"Guest","voice":"Ivy-en-US"})).status==401
   check=await(await p.request.get(base+"/api/assist")).json()
   assert check["enabled"] and check["model"]=="google.gemma-3-4b-it"
   print("Guest rejection and Gemma configuration passed.")
   await p.goto(base+"/#read/home")
   await click(p,"Remix")
   await click(p,"Shapes")
   await click(p,"Pip")
   await click(p,"Export")
   await p.locator(".living summary").first.click()
   await p.get_by_label('Seconds per page').select_option('1')
   await p.get_by_label('Scene effect').select_option('Rain')
   await p.get_by_label('Video ratio').select_option('16:9')
   await p.locator(".living summary").filter(has_text="Review subtitles").click()
   script=p.locator('.living textarea')
   for i in range(8):await script.nth(i).fill('')
   await p.locator(".living summary").filter(has_text="Amazon Polly").click()
   voice=os.getenv("FP_VOICE","Arjun-hi-IN")
   await p.locator(".polly select").first.select_option(voice)
   await script.first.fill("आज दो दोस्त घर लौटे।" if "-hi-" in voice else "Two friends walked home together.")
   async with p.expect_response(lambda r:r.url.endswith("/api/narrate") and r.request.method=="POST",timeout=65000) as response:
    await click(p,"Preview voice")
   r=await response.value
   print("Polly",voice,r.status)
   assert r.ok, (await r.json())["message"]
   assert len(await r.body())>1800
   await expect(p.locator(".polly audio")).to_have_count(1)
   await p.locator(".polly audio").evaluate("a=>a.play()")
   await p.screenshot(path="tmp/live-polly.png")
   if not os.getenv("FP_NO_VIDEO"):
    async with p.expect_download(timeout=125000) as movie:await click(p,'Export video')
    path=await(await movie.value).path()
    with av.open(str(path)) as v:
     assert v.streams.video[0].width==1280 and v.streams.video[0].height==720
     wave=np.concatenate([f.to_ndarray().ravel() for f in v.decode(audio=0)])
     assert np.abs(wave).max()>.025
    with av.open(str(path)) as v:
     for f in v.decode(video=0):
      if f.time>.65:
       f.to_image().save("tmp/preview-narration.png")
       break
    print("PASS decoded 16:9 video with Polly speech")
   await click(p,'Close')
   if not os.getenv("FP_NO_AI"):
    await click(p,'Ask AI')
    await click(p,'Rewrite book')
    await p.get_by_label("Editing instruction").fill("Use shorter, warmer words for a family reading together. Keep speaker names.")
    async with p.expect_response(lambda r:r.url.endswith('/api/assist') and r.request.method=='POST',timeout=75000) as response:
     await click(p,'Preview rewrite')
    res=await response.value
    print('Rewrite',res.status,flush=True)
    assert res.ok,(await res.json())['message']
    await expect(p.locator('.reviewPages .art')).to_have_count(8)
    await click(p,'Accept')
    print("PASS Gemma book rewrite with 8 previews")
  finally:await browser.close()
asyncio.run(main())

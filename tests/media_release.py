"""Smoke-test exports and the warmed offline shell on a built app."""
import os,zipfile,fitz,json,cv2,av
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import numpy as np
from io import BytesIO
base=os.getenv('FP_TEST','http://localhost:3100').rstrip('/')
assert base in ('http://localhost:3100','https://preview-2yt4--foldpress.amplify.app')
with sync_playwright() as w:
 b=w.chromium.launch(channel='chrome',headless=True)
 c=b.new_context(viewport=dict(width=1400,height=960))
 p=c.new_page()
 p.set_default_timeout(35000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:80]))
 def click(t):p.get_by_role('button',name=t,exact=True).first.click()
 try:
  assert p.goto(base,timeout=75000).status==200
  p.locator('.hero').wait_for()
  for path in ['/terms','/privacy','/manifest.webmanifest','/sw.js','/app192.png','/app512.png']:
   assert p.request.get(base+path).status==200,path
  p.goto(base+'/#read/home')
  click("Print")
  with p.expect_download(timeout=90000) as download:click('Export all formats · 6 files in ZIP')
  with zipfile.ZipFile(download.value.path()) as z:
   print("ZIP",z.namelist(),flush=True)
   assert len(z.namelist())==6 and z.testzip()==None
   with fitz.open(stream=z.read("QR-flyer.pdf"),filetype="pdf") as pdf:
    pix=pdf[0].get_pixmap(matrix=fitz.Matrix(2,2))
    image=np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width,3)
    qr=cv2.QRCodeDetector().detectAndDecode(image)[0]
    assert qr==base+"/#read/home",qr
    print("A4 flyer decoded",qr,flush=True)
  p.locator(".living summary").first.click()
  p.get_by_label('Seconds per page').select_option('1')
  p.get_by_label('Music mood').select_option('Warm Piano')
  expect(p.get_by_label('Lower music during narration')).to_be_checked()
  with p.expect_download(timeout=140000) as movie:click("Export video")
  video=movie.value.path()
  with av.open(str(video)) as v:
   assert v.streams.video[0].width==720 and v.streams.video[0].height==1280
   samples=np.concatenate([f.to_ndarray().ravel() for f in v.decode(audio=0)])
   assert np.abs(samples).max()>.04 and np.mean(samples[-48000:]**2)>1e-7
   audio_len=len(samples)/v.streams.audio[0].rate/v.streams.audio[0].channels
   print("Narrated 9:16 movie decoded, music still audible under QR",flush=True)
  with av.open(str(video)) as v:
   times=[f.time for f in v.decode(video=0)]
   print("Frame timing",len(times),round(times[-1],2),"vs audio",round(audio_len,2))
   assert len(times)>100 and abs(times[-1]-audio_len)<0.2
   assert max(b-a for a,b in zip(times,times[1:]))<0.1
  click("Close")
  p.wait_for_function("navigator.serviceWorker.controller!=null",timeout=30000)
  c.set_offline(True)
  p.goto(base+"/",wait_until='domcontentloaded')
  p.locator('.offlineFlag').wait_for()
  p.locator('header button.primary').first.click()
  click('Free Book (no line)')
  click('Open editor')
  p.locator('.surface').wait_for()
  click('Ask AI')
  click('Story Director')
  p.get_by_label("Story prompt").fill("A blue kite. We chase it home.")
  click('Create 8-page preview')
  expect(p.locator('.reviewPages .art')).to_have_count(8)
  click('Accept')
  click('Undo')
  print("Offline shell, draft, local director, eight pages, accept and undo passed",flush=True)
  assert not errors,errors
 finally:b.close()
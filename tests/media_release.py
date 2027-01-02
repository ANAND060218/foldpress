"""Smoke-test exports and the warmed offline shell on a built app."""
import os,zipfile,fitz,json,cv2,av
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import numpy as np
from io import BytesIO
from PIL import Image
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
  assert p.goto(base,timeout=120000).status==200
  p.locator('.hero').wait_for()
  for path in ['/terms','/privacy','/manifest.webmanifest','/sw.js','/app192.png','/app512.png']:
   assert p.request.get(base+path).status==200,path
  p.goto(base+'/#read/home')
  click("Print")
  with p.expect_download(timeout=200000) as download:click('Export all formats · 6 files in ZIP')
  with zipfile.ZipFile(download.value.path()) as z:
   print("ZIP",z.namelist(),flush=True)
   assert len(z.namelist())==6 and z.testzip()==None
   webtoon=z.read("Webtoon-strip.png")
   with Image.open(BytesIO(webtoon)) as strip:
    assert strip.size==(920,9960),strip.size
    assert all(np.asarray(strip.crop((40,40+1216*i,880,1228+1216*i))).std()>10 for i in range(8))
    footer=np.asarray(strip.convert("RGB").crop((680,9740,920,9960)))
    code=cv2.QRCodeDetector().detectAndDecode(cv2.cvtColor(footer,cv2.COLOR_RGB2GRAY))[0]
    assert code==base+"/#read/home",code
   with fitz.open(stream=z.read("QR-flyer.pdf"),filetype="pdf") as pdf:
    pix=pdf[0].get_pixmap(matrix=fitz.Matrix(2,2))
    image=np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width,3)
    qr=cv2.QRCodeDetector().detectAndDecode(image)[0]
    assert qr==base+"/#read/home",qr
    print("A4 flyer decoded",qr,flush=True)
  p.get_by_label('Format',exact=True).select_option('Webtoon')
  with p.expect_download(timeout=120000) as png:click("Download PNG")
  with Image.open(png.value.path()) as separate,Image.open(BytesIO(webtoon)) as packed:
   assert separate.size==packed.size
   from PIL import ImageChops, ImageStat
   diff=ImageChops.difference(separate.convert('RGB'),packed.convert('RGB'))
   print('Webtoon mean absolute pixel changes (0-255)',ImageStat.Stat(diff).mean,'bounds',diff.getbbox(),flush=True)
   # Independent canvas rasterizations can differ by one shade at antialiased edges.
   assert max(ImageStat.Stat(diff).mean)<0.005
   assert all(maximum<=12 for _,maximum in diff.getextrema())
   roi=np.asarray(separate.convert("RGB").crop((680,9740,920,9960)))
   assert cv2.QRCodeDetector().detectAndDecode(cv2.cvtColor(roi,cv2.COLOR_RGB2GRAY))[0]==qr
  print("Standalone and packed Webtoon strips match, 8 pages and QR verified",flush=True)
  if os.getenv('FP_OUTPUT'):
   png.value.save_as(str(Path(os.environ['FP_OUTPUT']).with_suffix('.png')))
  p.get_by_label('Format',exact=True).select_option('A4')
  p.locator(".living summary").first.click()
  p.get_by_label('Seconds per page').select_option('1')
  p.get_by_label('Scene effect').select_option('Falling Leaves')
  p.get_by_label('Effect intensity').select_option('Medium')
  p.get_by_label('Transition').select_option('page')
  for _ in range(3):
   click("Preview motion")
   canvas=p.locator(".living canvas")
   p.wait_for_function("()=>{const c=document.querySelector('.living canvas');return c&&c.getContext('2d').getImageData(2,2,1,1).data[3]>0}")
   frame=canvas.evaluate('c=>c.toDataURL()')
   p.wait_for_function("prev=>document.querySelector('.living canvas').toDataURL()!==prev",arg=frame)
   click("Stop motion preview")
   assert not errors,errors
  expect(p.get_by_label('Music mood').locator('option')).to_have_count(55)
  p.get_by_label('Music genre').select_option('Indian & Tabla-Inspired Rhythms')
  expect(p.get_by_label('Music mood').locator('option')).to_have_count(7)
  p.get_by_label('Music mood').select_option('Monsoon Steps')
  click('Play music preview')
  click('Stop music preview')
  print("PASS motion preview, music filter and playback controls",flush=True)
  expect(p.get_by_label('Lower music during narration')).to_be_checked()
  with p.expect_download(timeout=360000) as movie:click("Export video")
  video=movie.value.path()
  movie.value.save_as(os.environ.get('FP_OUTPUT','tmp/media-sample.webm'))
  with av.open(str(video)) as v:
   assert v.streams.video[0].width==720 and v.streams.video[0].height==1280
   samples=np.concatenate([f.to_ndarray().ravel() for f in v.decode(audio=0)])
   assert np.abs(samples).max()>.04 and np.mean(samples[-48000:]**2)>1e-7
   audio_len=len(samples)/v.streams.audio[0].rate/v.streams.audio[0].channels
   print("Narrated 9:16 movie decoded, music still audible under QR",flush=True)
  with av.open(str(video)) as v:
   times=[]
   for frame in v.decode(video=0):
    times.append(frame.time)
   video_len=frame.time+float(frame.duration*frame.time_base) if frame.duration else len(times)/24
   print("Frame timing",len(times),round(times[-1],2),"vs audio",round(audio_len,2))
   assert len(times)>100 and abs(times[-1]-audio_len)<0.2
   assert max(abs(t-i/24) for i,t in enumerate(times))<.0015
   gap=abs(video_len-audio_len)
   print("Decoded video and audio lengths",video_len,audio_len,flush=True)
   print("A/V end gap in milliseconds",round(gap*1000,3),flush=True)
   assert gap<1/24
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
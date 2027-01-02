"""Browser regression using a disposable local book. No publication or paid requests."""
import os
from pathlib import Path
from importlib.util import find_spec
from playwright.sync_api import sync_playwright,expect
base=os.getenv("FP_TEST","http://localhost:3100").rstrip("/")
assert base in ("http://localhost:3100","https://preview-2yt4--foldpress.amplify.app")
with sync_playwright() as w:
 b=w.chromium.launch(channel="chrome",headless=True)
 p=b.new_page(viewport={'width':1440,'height':960})
 p.set_default_timeout(24000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:160]))
 def click(t):p.get_by_role('button',name=t,exact=True).first.click()
 def snap(n):p.screenshot(path='tmp/cast-'+n+'.png')
 try:
  assert p.goto(base+'/#read/home',timeout=100000).status==200
  click('Remix');click('Shapes')
  expect(p.locator('.stickerGrid svg')).to_have_count(12)
  snap('library')
  click("Pip")
  p.get_by_label('Speaker name').fill('Aria')
  p.get_by_label('Pose',exact=True).select_option("Cheer")
  p.get_by_label('Expression',exact=True).select_option('Wow')
  click('Save to cast');snap('character')
  click('Shapes');click('My cast');click('Aria')
  click('Shapes');p.get_by_label('Find art').fill('car')
  click('automobile')
  p.get_by_label('Ink 1',exact=True).fill('#ab1122')
  assert p.locator(".surface image").count()>=1
  snap('sticker')
  print("PASS customizable character, saved preset, vehicle and color")
  click("Photo")
  p.locator('input[type=file]').first.set_input_files(str(Path(find_spec("skimage").origin).parent/"data"/"astronaut.png"))
  click("Remove background")
  click("Isolate person")
  p.get_by_text("Check fine edges.",exact=False).wait_for(timeout=135000)
  snap("portrait")
  click("Apply cutout")
  print("PASS on-device portrait model and apply")
  click('Export')
  p.locator('.living summary').first.click()
  p.get_by_label('Video ratio').select_option('1:1')
  p.get_by_label('Seconds per page').select_option('1')
  p.get_by_label('Scene effect').select_option('Twinkling Stars')
  with p.expect_download(timeout=100000) as movie:click('Export video')
  import av
  with av.open(str(movie.value.path())) as v:
   assert v.streams.video[0].width==1080 and v.streams.video[0].height==1080
   frames=list(f for _,f in zip(range(14),v.decode(video=0)))
   assert len(frames)>8
   frames[2].to_image().save("tmp/cast-frame.png")
  print("PASS square animated render")
  assert not errors,errors
 finally:
  snap('state');print('errors',errors[:3]);print(p.locator('dialog[open]').all_inner_texts()[0][-220:] if p.locator('dialog[open]').count() else '')
  b.close()

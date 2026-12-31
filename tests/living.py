"""Local or preview end-to-end video check with the supplied sample narration."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import cv2,os
from urllib.parse import urlsplit
base=os.getenv("FP_TEST","http://localhost:3000").rstrip("/")
assert urlsplit(base).hostname in ("localhost","preview-2yt4--foldpress.amplify.app")
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True)
 p=b.new_page(viewport={"width":1366,"height":880})
 p.set_default_timeout(20000)
 p.on('pageerror',lambda e:print(str(e)[:250],flush=True))
 def click(name):p.get_by_role("button",name=name,exact=True).first.click()
 try:
  r=p.goto(base+"/#read/home",timeout=90000)
  assert r.status==200
  click("Print")
  p.locator(".living summary").first.click()
  p.get_by_label("Seconds per page").select_option("1")
  with p.expect_download(timeout=90000) as movie:
    click("Export video")
    p.locator('progress').first.wait_for()
    p.wait_for_timeout(1800)
    p.screenshot(path="tmp/export-living.png")
  video=Path("tmp")/("living"+Path(movie.value.suggested_filename).suffix)
  movie.value.save_as(video)
  with p.expect_download() as file:click("Download subtitles")
  file.value.save_as("tmp/living.vtt")
  assert Path("tmp/living.vtt").read_text(encoding="utf8").count("-->")==8
  p.evaluate("()=>{const file=document.createElement('input'); file.type='file';file.id='recorded-audio-check';document.body.append(file)}")
  p.locator('#recorded-audio-check').set_input_files(video)
  stats=p.locator('#recorded-audio-check').evaluate("""async node=>{const c=new AudioContext();const buf=await c.decodeAudioData(await node.files[0].arrayBuffer());const data=buf.getChannelData(0);const level=data.reduce((s,n)=>s+n*n,0)/data.length;await c.close();return [buf.duration,level]}""")
  print("audio duration and mean square",stats,flush=True)
  assert stats[0]>30 and stats[1]>.000001
  cap=cv2.VideoCapture(str(video))
  frames=0
  while True:
   success,image=cap.read()
   if not success:break
   assert image.shape[:2]==(1280,720)
   last=image
   frames+=1
  cap.release()
  decoded=cv2.QRCodeDetector().detectAndDecode(last)[0]
  assert decoded==base+"/#read/home",decoded
  assert frames>75
  print("PASS",base,video,frames,"frames, 720x1280, 8 VTT entries, QR",decoded)
 except Exception:
  print(p.locator("body").inner_text()[-450:])
  p.screenshot(path="tmp/living-fail.png")
  raise
 finally:b.close()

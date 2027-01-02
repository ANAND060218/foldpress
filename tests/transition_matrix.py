"""Encode and decode all ten transitions in all three output sizes via the production WebCodecs path."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import av,base64,io,os,subprocess,numpy as np
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
tmp=root/'tmp'
tmp.mkdir(exist_ok=True)
cmd=root/'node_modules'/'.bin'/('esbuild.cmd' if os.name=='nt' else 'esbuild')
subprocess.run([str(cmd),'tests/transition-bench.ts','--platform=browser','--bundle','--outfile=tmp/bench.js'],check=True,cwd=root)
html=tmp/'transition-bench.html'
html.write_text('<!doctype html><meta charset="utf-8"><script src="./bench.js"></script>')
with sync_playwright() as w:
 browser=w.chromium.launch(channel="chrome",headless=True)
 page=browser.new_page()
 page.goto(html.as_uri())
 names,ratios=page.evaluate("[window.names,window.ratios]")
 assert len(names)==10 and len(ratios)==3
 proof=Image.new("RGB",(1200,10*112),"#faf8ef")
 labels=ImageDraw.Draw(proof)
 for row,name in enumerate(names):
  labels.text((10,112*row+35),name,fill="#123033")
  for col,ratio in enumerate(ratios):
   data=base64.b64decode(page.evaluate("v=>window.run(...v)",[name,ratio]))
   with av.open(io.BytesIO(data)) as v:
    video=v.streams.video[0]
    assert (video.width,video.height)=={'9:16':(720,1280),'1:1':(1080,1080),'16:9':(1280,720)}[ratio]
    times=[]
    for i,frame in enumerate(v.decode(video=0)):
     times.append(frame.time)
     thumb=frame.reformat(width=128,height=128,format="gray").to_ndarray()
     assert thumb.std()>3,(name,ratio,i)
     if i==0:first=thumb.astype(float)
     if i in [7,11,15]:
      shot=frame.to_image()
      shot.thumbnail((108,102))
      proof.paste(shot,(98+col*366+((i-7)//4)*118,112*row+4))
    assert len(times)==24 and max(abs(t-i/24) for i,t in enumerate(times))<.0015,(ratio,name,times)
    assert np.abs(first-thumb).mean()>4,(ratio,name)
  print(name,"all three ratios · 72 frames",flush=True)
 proof.save(tmp/"transition-matrix.png")
 browser.close()
print("PASS 30 videos, 720 decoded frames, no dropped timestamps")

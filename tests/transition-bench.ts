// Bundle this browser entry point from transition_matrix.py. No server, credentials or uploads.
import {transition,transitions,type Transition} from "../lib/transitions"
import {videoRatios,type VideoRatio} from "../lib/living"
import {encodeFrames} from "../lib/renderMovie"
import {samples} from "../lib/book"
import {pageSVG} from "../lib/art"
const pages=[0,1].map(i=>{
 const img=new Image()
 img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(pageSVG(samples[0],i))
 return img
})
const names=Object.keys(transitions) as Transition[]
const ratios=Object.keys(videoRatios) as VideoRatio[]
async function run(kind:Transition,ratio:VideoRatio){
 await Promise.all(pages.map(i=>i.decode()))
 const canvas=document.createElement("canvas"),{w,h}=videoRatios[ratio]
 canvas.width=w;canvas.height=h
 const g=canvas.getContext("2d")!
 const ph=h*.74,pw=ph*420/594,x=(w-pw)/2,y=(h-ph)/2
 const draw=(i:number)=>g.drawImage(pages[i],x,y,pw,ph)
 const paint=(t:number)=>{
 g.fillStyle="#132f32";g.fillRect(0,0,w,h)
 transition(g,kind,(t-.125)/.7,x,y,pw,ph,()=>draw(0),()=>draw(1))
 }
 const blob=await encodeFrames(canvas,1,paint,new AbortController().signal,()=>{},[],[],{})
 if(!blob)throw Error("Browser has no compatible WebCodecs encoder.")
 const reader=new FileReader()
 return await new Promise<string>((ok,no)=>{reader.onload=()=>ok(String(reader.result).split(",")[1]);reader.onerror=no;reader.readAsDataURL(blob)})
}
Object.assign(window,{run,names,ratios})

// Local Chromecast transport check. No real receiver, home library or API needed.
import {createServer} from 'node:http'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import ffmpeg from 'ffmpeg-static'
import {makeStream} from './stream.mjs'
import {makeDeck,kinds} from './deck.mjs'
const duration=Number(process.argv[2]||60),ip='127.0.0.1'
const audio={id:'demo',mix:65,fx:55,effects:false,music:true,track:'jazz',tracks:[]}
const pick=makeDeck(),start=performance.now()
let client,video,serial=1,failure
const segments=[],times=[]
const state={card:{...pick(kinds),serial},mode:'live',duration:15,left:15000,phase:'question',cast:{state:'playing',method:'video',audio}}
function send(){
  client.write('data: '+JSON.stringify(state)+'\n\n')
}
const server=createServer(async(req,res)=>{
  if(req.url.startsWith('/live/')){
    if(req.method==='PUT'&&req.url.endsWith('.ts')){
      const chunks=[]
      req.on('data',c=>chunks.push(c))
      req.on('end',()=>{times.push(performance.now());segments.push(Buffer.concat(chunks))})
    }
    return video.serve(req,res)
  }
  if(req.url==='/events'){
    client=res
    res.writeHead(200,{'Content-Type':'text/event-stream'});send();return
  }
  const name=req.url==='/'?'index.html':req.url.slice(1)
  const type={html:'text/html',css:'text/css',js:'text/javascript',mp3:'audio/mpeg',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml'}
  if(!/^(pictures\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(name))return res.writeHead(404).end()
  const data=await readFile(new URL('./public/'+name,import.meta.url)).catch(()=>null)
  if(!data)return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':type[name.split('.')[1]]}).end(data)
})
server.listen(0,ip)
await once(server,'listening')
video=makeStream({profile:process.argv[3],port:server.address().port,lan:ip,ip,failed:e=>{failure=e}})
let sim
try{
  await video.start()
  console.log('Startup ms',Math.round(performance.now()-start))
  console.log((await (await fetch(video.url)).text()).slice(0,320))
  sim=setInterval(()=>{
    state.phase=state.phase==='question'?'answer':'question'
    if(state.phase==='question')state.card={...pick(kinds),serial:++serial}
    send()
  },3800)
  while(performance.now()-times[0]<duration*1000){
    await sleep(250)
    if(failure)throw failure
  }
}finally{
  clearInterval(sim)
  await video.close();server.closeAllConnections();server.close()
}
const bytes=Buffer.concat(segments)
const deltas=[],packetCounts=[]
let last
for(const chunk of segments){
  let packets=0
  for(let i=0;i<chunk.length;i+=188){
    if(!(chunk[i+1]&64))continue
    const p=i+4+((chunk[i+3]&32)?chunk[i+4]+1:0)
    if(chunk[p]||chunk[p+1]||chunk[p+2]!==1||chunk[p+3]!==192||!(chunk[p+7]&128))continue
    const j=p+9
    const pts=((chunk[j]>>1)&7)*1073741824+chunk[j+1]*4194304+(chunk[j+2]>>1)*32768+chunk[j+3]*128+(chunk[j+4]>>1)
    if(last!=null)deltas.push(pts-last)
    last=pts
    packets++
  }
  packetCounts.push(packets)
}
console.log('Audio starts per segment',packetCounts.slice(0,10),'90 kHz timestamp steps',[...new Set(deltas)].slice(0,10))
const run=(data,args)=>spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-i','pipe:0',...args],{input:data,maxBuffer:64000000,windowsHide:true})
const decode=data=>run(data,['-map','0:a','-ac','1','-ar','12000','-f','s16le','pipe:1']).stdout
const track=decode(await readFile(new URL('./public/hearth.mp3',import.meta.url)))
const out=decode(bytes)
const total=out.length/24000,interval=total/segments.length
const stats=values=>{
  values.sort((a,b)=>a-b)
  return [0,.5,.95,.99,1].map(p=>Number(values[Math.floor((values.length-1)*p)].toFixed(3)))
}
console.log({segments:times.length,seconds:total,mbps:bytes.length/total*8e-6,segmentMbps:stats(segments.map(b=>b.length*8e-6/interval)),gapMs:stats(times.slice(1).map((x,i)=>x-times[i])),lateMs:stats(times.map((x,i)=>x-times[0]-i*interval*1000))})
// Locate one sample offset and correlate every 50ms of the decoded output with the original.
function score(index,lag,step=2){
  let ab=0,aa=0,bb=0
  for(let j=index;j<index+600;j+=step){
    const a=out.readInt16LE(2*j),b=track.readInt16LE(2*(j+lag))
    ab+=a*b;aa+=a*a;bb+=b*b
  }
  return ab/Math.sqrt(aa*bb+1)
}
let lag=0,best=-1
for(let offset=-10000;offset<30000;offset++){
  const q=score(18000,offset,6)
  if(q>best){best=q;lag=offset}
}
const scores=[],dips=[]
for(let j=Math.max(1200,600-lag);j+600<Math.min(out.length/2,track.length/2-lag);j+=600){
  const v=score(j,lag)
  scores.push(v)
  if(v<.9)dips.push(j/12000)
}
console.log({lag,best,correlation:stats(scores),tested:scores.length,dips:dips.length,first:dips.slice(0,10)})

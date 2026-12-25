import {makeSnow} from './snow.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import ffmpeg from 'ffmpeg-static'

const fps=30, captureRate=12
// At 48 kHz, 1.6 s is exactly 75 AAC packets and 48 video frames.
const profiles={
  steady:{frames:48,preroll:4,window:10},
  quick:{frames:30,preroll:3,window:8}
}
async function videoCodec(){
  // Test an actual encode. The driver can be present with all sessions occupied.
  const probe=spawn(ffmpeg,['-loglevel','error','-nostdin','-f','lavfi','-i',
    'color=size=1920x1080','-frames:v','1','-c:v','h264_nvenc','-preset','p4','-tune','ll','-f','null','-'],
    {windowsHide:true,stdio:'ignore',timeout:4000})
  const gpu=await once(probe,'exit').then(([code])=>code===0).catch(()=>false)
  return gpu?['-c:v','h264_nvenc','-preset','p4','-tune','ll','-zerolatency','1','-rc','vbr','-cq','19','-b:v','3600k','-no-scenecut','1']:
    ['-c:v','libx264','-preset','veryfast','-tune','zerolatency','-threads','4','-crf','19','-sc_threshold','0']
}

// Render only the dedicated quiz page. No desktop, other tabs or microphones.
export function makeStream({port,lan,ip,failed,profile='steady'}){
  const {frames,preroll,window}=profiles[profile]||profiles.steady
  const readyPart='part'+(preroll-1)+'.ts'
  const id=randomUUID(), writeKey=randomUUID()
  const url='http://'+lan+':'+port+'/live/'+id+'/show.m3u8'
  const sink='http://127.0.0.1:'+port+'/live/'+writeKey+'/'
  const files=new Map()
  let browser,encoder,closed=false,lastRead=0,latest=0
  let delivered=0,maxGap=0,misses=0,slowest=0
  async function snow(start){
    const render=makeSnow(),pipe=encoder.stdio[4]
    let frame=0
    while(!closed){
      if(!pipe.write(render(frame/fps)))await once(pipe,'drain',{signal:AbortSignal.timeout(5000)})
      frame++
      await sleep(Math.max(0,start+frame*1000/fps-performance.now()))
    }
  }
  async function produce(page){
    const session=await page.context().newCDPSession(page)
    const start=performance.now()
    snow(start).catch(abort)
    let frame=0
    while(!closed){
      const shot=await session.send('Page.captureScreenshot',{format:'jpeg',quality:96,optimizeForSpeed:true})
      const image=Buffer.from(shot.data,'base64')
      // Repeat a late frame rather than let the video clock fall behind the room.
      do{
        if(closed)return
        if(!encoder.stdin.write(image))await once(encoder.stdin,'drain',{signal:AbortSignal.timeout(4000)})
        frame++
      }while(frame*1000/captureRate<performance.now()-start)
      await sleep(Math.max(0,start+frame*1000/captureRate-performance.now()))
    }
  }
  function abort(err){if(!closed)failed(err)}
  return {
    url,
    get lastRead(){return lastRead},
    metrics:()=>({delivered,misses,maxGap,slowest,latest}),
    async start(){
      const codec=videoCodec()
      const launched=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required'],timeout:15000})
      browser=launched
      if(closed){await launched.close();throw Error('Cancelled')}
      const page=await browser.newPage({viewport:{width:1920,height:1080}})
      const queued=[]
      let piping=false
      await page.exposeFunction('yulePCM',block=>{
        if(closed)return
        // Buffer only the renderer's most recent audio during startup.
        const chunk=Buffer.from(block,'base64')
        if(!piping){
          queued.push(chunk)
          if(queued.length>3)queued.shift()
          return
        }
        const pipe=encoder.stdio[3]
        if(!pipe.destroyed&&!pipe.write(chunk)&&pipe.writableLength>48000*4*4)abort(Error('Audio encoder stalled'))
      })
      page.on('pageerror',e=>console.warn('Video renderer:',e.message.slice(0,120)))
      await page.goto('http://127.0.0.1:'+port+'/#tv',{timeout:8000})
      await page.waitForSelector('h1:not(:empty)',{timeout:6000})
      await page.evaluate(()=>document.fonts.ready)
      const options=await codec
      const limit=Date.now()+5000
      while(!queued.length&&Date.now()<limit&&!closed)await sleep(30)
      if(!queued.length)throw Error('Audio renderer did not start')
      if(closed)throw Error('Cancelled')
      encoder=spawn(ffmpeg,[
        '-hide_banner','-loglevel','error','-nostdin',
        '-f','image2pipe','-framerate',String(captureRate),'-analyzeduration','0','-probesize','32','-vcodec','mjpeg','-i','pipe:0',
        '-thread_queue_size','256','-f','s16le','-ar','48000','-ac','2','-probesize','32','-analyzeduration','0','-i','pipe:3',
        '-thread_queue_size','6','-f','rawvideo','-pixel_format','gray','-video_size','1920x1080','-framerate',String(fps),'-i','pipe:4',
        '-filter_complex_threads','3','-filter_complex',
        '[0:v]scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fps='+fps+'[quiz];'+
        'color=c=0xfffaed:s=1920x1080:r='+fps+',format=yuv420p[white];'+
        '[white][2:v]alphamerge[flakes];[quiz][flakes]overlay=shortest=1:format=yuv420[out]',
        '-map','[out]','-map','1:a',...options,
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-profile:v','high','-level:v','4.1','-g',String(frames),'-bf','0',
        '-maxrate','4800k','-bufsize','2400k',
        '-c:a','aac','-b:a','160k','-shortest','-f','hls','-hls_time',String(frames/fps),'-hls_list_size',String(window),
        '-hls_flags','independent_segments','-muxdelay','0',
        '-hls_segment_filename',sink+'part%d.ts','-method','PUT',sink+'show.m3u8'
      ],{windowsHide:true,stdio:['pipe','ignore','pipe','pipe','pipe']})
      encoder.on('error',abort)
      encoder.stdin.on('error',abort)
      encoder.stdio[3].on('error',abort)
      encoder.stdio[4].on('error',abort)
      piping=true
      for(const chunk of queued)encoder.stdio[3].write(chunk)
      encoder.on('exit',code=>abort(Error('Video encoder exited '+code)))
      encoder.stderr.on('data',b=>console.warn('Yule TV encoder:',b.toString().slice(-350)))
      produce(page).catch(abort)
      const deadline=Date.now()+19000
      while(!closed && (!files.has(readyPart)||!files.get('show.m3u8')?.includes(readyPart))){
        if(Date.now()>deadline)throw Error('Video startup timed out')
        await sleep(120)
      }
      if(closed)throw Error('Cancelled')
    },
    async serve(req,res){
      const [,prefix,key,name,extra]=req.url.split('/')
      const end=(status,data)=>{res.statusCode=status;res.end(data)}
      if(closed||prefix!=='live'||extra!==undefined||!/^((part\d+\.ts)|show\.m3u8)$/.test(name))return end(404)
      const addr=req.socket.remoteAddress
      if(addr==='127.0.0.1'&&req.method==='PUT'&&key===writeKey){
        const parts=[]
        let size=0
        for await (const piece of req){
          size+=piece.length
          if(size>4000000)return end(413)
          parts.push(piece)
        }
        const buf=Buffer.concat(parts)
        files.set(name,buf)
        if(name.endsWith('.ts')){
          latest=Number(name.slice(4,-3))
          files.delete('part'+(latest-window*2)+'.ts')
        }
        return end(200)
      }
      if(key!==id||addr!==ip)return end(404)
      res.setHeader('Cache-Control',name==='show.m3u8'?'no-store':'private, max-age=30, immutable')
      res.setHeader('Access-Control-Allow-Origin','*')
      res.setHeader('Access-Control-Allow-Methods','GET, HEAD, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers','Range, Content-Type, Origin, Accept, Cache-Control')
      res.setHeader('Access-Control-Allow-Private-Network','true')
      res.setHeader('Access-Control-Expose-Headers','Content-Length, Content-Range')
      if(req.method==='OPTIONS')return end(204)
      if(!['GET','HEAD'].includes(req.method)||!files.has(name)){
        if(req.method==='GET'&&name.endsWith('.ts'))misses++
        return end(404)
      }
      const buf=files.get(name)
      res.setHeader('Content-Type',name.endsWith('.ts')?'video/mp2t':'application/vnd.apple.mpegurl')
      res.setHeader('Content-Length',buf.length)
      if(name.endsWith('.ts')&&req.method==='GET'){
        const start=Date.now()
        if(lastRead)maxGap=Math.max(maxGap,start-lastRead)
        lastRead=start
        res.once('finish',()=>{delivered++;slowest=Math.max(slowest,Date.now()-start)})
      }
      end(200,buf)
    },
    async close(){
      if(closed)return
      closed=true
      encoder?.kill()
      await browser?.close().catch(()=>{})
      files.clear()
    }
  }
}

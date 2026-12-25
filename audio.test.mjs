import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import {spawnSync} from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import {makeStream} from './stream.mjs'
import {makeSoundboard} from './soundboard.mjs'
import {opener} from './deck.mjs'

test('stereo video stream carries jazz and effects, mutes on pause, and plays a queued MP3', {timeout:42000},async t=>{
  const ip='127.0.0.1'
  let video,client,failure
  const board=makeSoundboard({mix:50,fx:55,music:true,effects:false},ip,()=>{},{has:id=>id==='lib-test'})
  const state={card:opener,phase:'question',mode:'live',duration:30,left:30000}
  function publish(){
    client.write('data: '+JSON.stringify({...state,cast:{state:'playing',method:'video',audio:board.status()}})+'\n\n')
  }
  const server=createServer(async(req,res)=>{
    if(req.url==='/music/lib-test')return res.writeHead(200,{'Content-Type':'audio/mpeg'}).end(sample)
    if(req.url.startsWith('/tracks/'))return board.serve(req,res)
    if(req.url.startsWith('/live/'))return video.serve(req,res)
    if(req.url==='/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      client=res;publish()
      return
    }
    const file=req.url==='/'?'index.html':req.url.slice(1)
    const type={html:'text/html',css:'text/css',js:'text/javascript',mp3:'audio/mpeg',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml'}
    if(!/^[a-z0-9-]+\.[a-z0-9]+$/.test(file))return res.writeHead(404).end()
    const bytes=await readFile(new URL('./public/'+file,import.meta.url)).catch(()=>null)
    if(!bytes)return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':type[file.split('.')[1]]}).end(bytes)
  })
  server.listen(0,ip)
  await once(server,'listening')
  const port=server.address().port
  const origin='http://'+ip+':'+port
  video=makeStream({lan:ip,ip,port,failed:e=>{failure=e;console.warn(e.message)}})
  t.after(async()=>{await video.close();server.closeAllConnections();server.close()})
  const path=origin+'/tracks/'+board.status().id+'/'
  const sample=await readFile(new URL('./public/hearth.mp3',import.meta.url))
  const add=await fetch(path+'add',{method:'POST',headers:{origin,'Content-Type':'audio/mpeg','X-Title':'Test'},body:sample})
  assert.ok(add.ok)
  const {id}=await add.json()
  assert.equal(board.update({mix:210}),false)
  assert.equal(board.update({track:'foreign'}),false)
  assert.equal(board.update({music:true,fx:65}),true)
  await video.start()
  async function peak(label,parts=1){
    assert.ifError(failure)
    const manifest=await (await fetch(video.url)).text()
    assert.match(manifest,/#EXT-X-INDEPENDENT-SEGMENTS/)
    assert.match(manifest,/#EXT-X-TARGETDURATION:2/)
    assert.match(manifest,/#EXTINF:1\.600000,/)
    const files=manifest.match(/part\d+\.ts/g).slice(-parts)
    const bits=Buffer.concat(await Promise.all(files.map(async name=>Buffer.from(await (await fetch(new URL(name,video.url))).arrayBuffer()))))
    if(label==='pause'){
      // The quiz is stationary. Measure actual encoded motion at the edge of the screen.
      const motion=spawnSync(ffmpeg,['-hide_banner','-f','mpegts','-i','pipe:0','-an','-vf','crop=480:480:0:120,format=gray','-fps_mode','passthrough','-f','rawvideo','pipe:1'],{windowsHide:true,input:bits,maxBuffer:20000000})
      assert.equal(motion.status,0)
      const log=motion.stderr.toString()
      assert.match(log,/1920x1080.*30 fps/)
      const bytes=480*480,frames=motion.stdout.length/bytes
      let changes=0
      for(let i=1;i<frames;i++){
        let active=0
        for(let j=i*bytes;j<(i+1)*bytes;j++)if(Math.abs(motion.stdout[j]-motion.stdout[j-bytes])>5)active++
        if(active>12)changes++
      }
      t.diagnostic('1080p snow in a static scene: '+changes+' of '+(frames-1)+' consecutive frames changed')
      assert.ok(frames>=47&&changes>=frames-2)
    }
    const decoded=spawnSync(ffmpeg,['-v','error','-f','mpegts','-i','pipe:0','-map','0:a:0','-f','s16le','pipe:1'],{windowsHide:true,input:bits,maxBuffer:2000000})
    assert.equal(decoded.status,0,decoded.stderr.toString())
    const samples=decoded.stdout
    assert.ok(samples.length>48000)
    let max=0
    for(let i=0;i<samples.length;i+=2)max=Math.max(max,Math.abs(samples.readInt16LE(i)))
    t.diagnostic(label+' peak '+max+' in '+files.join(', '))
    return max
  }
  assert.ok(await peak('jazz')>100)
  state.mode='paused';publish();await sleep(3700)
  assert.ok(await peak('pause')<10)
  board.update({music:false,effects:true})
  state.mode='live';state.phase='answer';publish();await sleep(2550)
  assert.ok(await peak('effect',2)>100)
  board.update({music:true,track:id,effects:false});publish();await sleep(3700)
  assert.ok(await peak('playlist')>100)
  board.clear()
  assert.ok(board.update({track:'lib-test',music:true}))
  publish();await sleep(3700)
  assert.ok(await peak('home folder')>100)
  assert.equal((await fetch(path+id)).status,404)
})

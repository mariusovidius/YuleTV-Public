import {makeSoundboard} from './soundboard.mjs'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {discover,sender} from './receivers.mjs'
import {makeDisplay} from './display.mjs'
import {makeStream} from './stream.mjs'

export function createCasting({lan,port,publish,mode,subscribe,library}){
  let current=null,scan,entries=[],expires=0,notice=''
  const status=()=>current?{name:current.device.name,state:current.state,method:current.method,profile:current.profile,audio:current.board.status()}:{state:'idle',notice}
  const list=async()=>{
    if(!scan){
      scan=discover(lan).then(devices=>{
        entries=devices.map(d=>({...d,id:entries.find(e=>e.ip===d.ip&&e.name===d.name)?.id||randomUUID()}))
        expires=Date.now()+180000
        return entries.map(({name,model,id})=>({name,model,id}))
      }).finally(()=>{scan=null})
    }
    return scan
  }
  async function finish(job,stopTV,error){
    if(!job||job!==current)return
    current=null
    clearInterval(job.watch)
    job.board.close()
    if(error){
      console.warn('Cast:',error.message)
      notice='Lost connection to '+job.device.name+'. Open Cast to try again.'
    }
    publish()
    job.display?.close()
    await Promise.allSettled([job.client.close(stopTV),job.video?.close()])
  }
  async function video(job){
    const device=job.device
    job.video=makeStream({lan,port,profile:job.profile,ip:device.ip,failed:err=>finish(job,true,err)})
    // Launch the receiver while the first few segments are being encoded.
    const prepared=job.video.start()
    let [playback]=await Promise.all([job.client.play(job.video.url,prepared),prepared])
    const deadline=Date.now()+15000
    while(current===job && (!job.video.lastRead || playback!=='PLAYING')){
      if(Date.now()>deadline)throw Error('TV did not begin playback')
      await sleep(500)
      if(current===job)playback=await job.client.status()
    }
  }
  async function audioBlocked(job){
    if(job!==current||job.method!=='direct')return
    job.blocked=true
    if(job.state==='connecting')return
    job.method='video'
    job.state='connecting'
    publish()
    try{
      await video(job)
      if(job!==current)return
      job.display.close()
      job.state='playing'
      publish()
    }catch(e){await finish(job,true,e)}
  }
  async function start(id,replace,videoOnly=false,audio,profile){
    if(current)return {error:'Stop the current cast before choosing another TV.'}
    const device=entries.find(d=>d.id===id)
    if(!device||Date.now()>expires)return {error:'Refresh the TV list and choose your screen again.'}
    const job={device,profile:profile==='quick'?'quick':'steady',board:makeSoundboard(audio,device.ip,publish,library),state:'connecting',method:videoOnly?'video':'direct'}
    current=job
    notice=''
    job.client=sender(device,err=>finish(job,false,err))

    publish()
    try{
      const existing=await job.client.open()
      if(existing && !replace){
        await finish(job,false)
        return {confirm:existing}
      }
      if(current!==job)return {cancelled:true}
      if(!videoOnly){
        job.display=makeDisplay({lan,port,ip:device.ip,subscribe,blocked:()=>audioBlocked(job)})
        let ready=false
        try{
          await job.client.display(job.display.url)
          ready=await job.display.ready()
        }catch(err){console.warn('Direct display:',err.message)}
        if(current!==job)return {cancelled:true}
        if(!ready||job.blocked){
          job.display.close()
          job.method='video'
          publish()
        }
      }
      if(job.method==='video')await video(job)
      if(current!==job)return {cancelled:true}
      console.log('Cast playing on '+device.name+' ('+job.method+')')
      job.state='playing'
      publish()
      const started=Date.now()
      job.watch=setInterval(()=>{
        if(job.state==='connecting')return
        if(job.method==='direct'?job.display.lost:Date.now()-job.video.lastRead>32000)finish(job,true,Error('TV stopped requesting video'))
        else if(mode()==='off'&&Date.now()-started>300000)finish(job,true)
      },3000)
      return {ok:true}
    }catch(err){
      if(current!==job)return {cancelled:true}
      await finish(job,true,err)
      return {error:'Couldn’t play on '+device.name+'. Check that the TV is awake and on this network, then try again.'}
    }
  }
  return {
    status,list,start,
    diagnostics:()=>current?.video?{...current.video.metrics(),...current.client.metrics()}:undefined,
    audio(id,change){
      const board=current?.board
      if(!board||id!==board.status().id)return false
      if(change==='clear')board.clear()
      else if(change?.advance? !board.advance(change.advance):!board.update(change))return false
      publish()
      return true
    },
    stop:()=>finish(current,true),
    serve(req,res){
      const output=req.url.startsWith('/tracks/')?current?.board:req.url.startsWith('/screen/')?current?.display:current?.video
      if(output)return output.serve(req,res)
      res.writeHead(404);res.end()
    }
  }
}

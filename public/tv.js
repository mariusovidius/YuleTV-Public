// Only a selected receiver or the dedicated video renderer creates a TV mix.
if(location.hash.startsWith('#tv/screen/')||(location.hash==='#tv'&&window.yulePCM)){
  window.tvMix=(()=>{
    const video=!!window.yulePCM
    let context,master,background,fx,source,offset=0,started=0,track,loaded,buffer,init,stopped=false
    let prev,seq=0,lastTick=0,buffering,tickTimer,expires=0
    const effects=new Map(),active=new Set()
    const decode=async url=>{
      const response=await fetch(url)
      if(!response.ok)throw Error('Missing track')
      return context.decodeAudioData(await response.arrayBuffer())
    }
    async function open(){
      context=new AudioContext({sampleRate:48000})
      master=context.createGain()
      background=context.createGain()
      fx=context.createGain()
      background.connect(master)
      fx.connect(master)
      if(video){
        await context.audioWorklet.addModule('/pcm.js')
        const pcm=new AudioWorkletNode(context,'quiz-pcm',{channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]})
        pcm.port.onmessage=({data})=>window.yulePCM(btoa(String.fromCharCode(...new Uint8Array(data.buffer)))).catch(()=>{})
        // The worklet emits silence locally. Its message port carries the actual mix.
        master.connect(pcm).connect(context.destination)
      }else master.connect(context.destination)
      await context.resume()
    }
    function stopMusic(){
      if(!source)return
      offset=(context.currentTime-started+offset)%buffer.duration
      source.onended=null
      source.stop()
      source.disconnect()
      source=null
    }
    function quiet(){
      for(const s of active)s.stop()
      active.clear()
    }
    function cue(name,delay=0){
      if(!effects.has(name)||!prev?.cast.audio.effects||prev.mode==='paused')return
      const s=context.createBufferSource(),gain=context.createGain()
      s.buffer=effects.get(name)
      gain.gain.value=name==='tick'?.32:.78
      s.connect(gain).connect(fx)
      s.start(context.currentTime+delay)
      active.add(s)
      s.onended=()=>active.delete(s)
    }
    function clock(){
      if(prev?.mode!=='live'||prev.phase!=='question')return
      const now=Math.ceil((expires-performance.now())/1000)
      if(now!==lastTick&&now>0&&now<4)cue('tick')
      lastTick=now
    }
    function nextTrack(){
      const audio=prev?.cast.audio
      if(stopped||!audio||audio.track==='jazz')return
      const list=prev.library?.find(group=>group.tracks.some(t=>t.id===audio.track))?.tracks||audio.tracks
      const next=list[(list.findIndex(t=>t.id===audio.track)+1)%list.length]
      if(!next)return
      if(next.id===track){offset=0;source=null;play();return}
      fetch('/cast',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'audio',id:audio.id,change:track.startsWith('lib-')?{advance:track}:{track:next.id}})}).catch(()=>{})
    }
    function play(){
      if(stopped||source||!buffer||!prev.cast.audio.music||prev.mode==='paused')return
      source=context.createBufferSource()
      source.buffer=buffer
      source.loop=track==='jazz'
      source.connect(background)
      source.onended=nextTrack
      started=context.currentTime
      source.start(0,offset)
    }
    async function render(state){
      const a=state.cast?.audio
      if(!a||stopped){
        if(!a&&prev&&!stopped)stop()
        return 'off'
      }
      const revision=++seq
      if(!video&&!a.music&&!a.effects&&!init){prev=state;return 'off'}
      init??=open()
      await init
      if(context.state!=='running')await context.resume()
      if(stopped||seq!==revision)return 'superseded'
      background.gain.setTargetAtTime(a.mix/100,context.currentTime,.025)
      fx.gain.setTargetAtTime(a.fx/100,context.currentTime,.015)
      if(!a.music||state.mode==='paused'||a.track!==track)stopMusic()
      if(!a.effects||state.mode==='paused')quiet()
      if(a.track!==track){
        track=a.track;loaded=buffer=null;offset=0
      }
      if(a.effects){
        buffering??=Promise.all(['arrival','reveal','tick','cheer'].map(async name=>effects.set(name,await decode('/'+name+'.mp3'))))
        await buffering
      }
      if(stopped||seq!==revision)return 'superseded'
      const before=prev
      prev=state
      if(a.effects&&state.mode!=='paused'){
        const changed=before&&(before.phase!==state.phase||before.card.serial!==state.card.serial||before.card.q!==state.card.q)
        if(changed&&state.mode==='live'){
          const answer=state.phase==='answer'
          cue(answer?'reveal':'arrival')
          if(answer&&state.card.clues)cue('cheer',.45)
        }else if(!before?.cast.audio.effects||before.mode==='off'&&state.mode==='live')cue('arrival')
      }
      expires=performance.now()+state.left
      tickTimer??=setInterval(clock,90)
      if(a.music&&state.mode!=='paused'){
        loaded??=decode(track==='jazz'?'/hearth.mp3':track.startsWith('lib-')?'/music/'+track:'/tracks/'+a.id+'/'+track)
        let result
        try{result=await loaded}catch(e){
          loaded=null
          if(track==='jazz')throw e
          if(seq===revision&&!stopped)await fetch('/cast',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({action:'audio',id:a.id,change:{track:'jazz',music:false}})}).catch(()=>{})
          return 'off'
        }
        if(stopped||seq!==revision)return 'superseded'
        buffer=result
        play()
      }
      return source?'music':a.effects?'effects':'ready'
    }
    function stop(){
      stopped=true;seq++
      clearInterval(tickTimer)
      quiet();stopMusic()
      context?.close().catch(()=>{})
    }
    return {render,stop}
  })()
}

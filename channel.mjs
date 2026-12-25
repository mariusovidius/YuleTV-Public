import {makeDeck,kinds,opener} from './deck.mjs'

export function createChannel({publish,stop=()=>{},research,available=()=>false}){
  const config={scene:'auto',seconds:30,answer:15,enabled:kinds,sleep:0}
  const select=makeDeck()
  let history=[opener],index=0,serial=1
  let phase='question',mode='off',left=config.seconds*1000,deadline=0,stopAt=0,timer,sleepTimer
  let topic='',pending,error='',more=[],waiting=false
  const card=()=>history[index]
  const duration=()=>phase==='question'?config.seconds:config.answer
  const remaining=()=>mode==='live'&&!waiting?Math.max(0,deadline-Date.now()):left
  function payload(){
    return {card:card(),kinds,mode,phase,config,stopAt,left:remaining(),duration:duration(),canBack:index>0,
      topic,available:available(),busy:!!pending,waiting,error,offer:!!topic&&card().position===4&&index===history.length-2&&!pending&&!more.length}
  }
  function schedule(){
    clearTimeout(timer)
    if(mode==='live'&&!waiting){
      deadline=Date.now()+left
      timer=setTimeout(()=>phase==='question'?show('answer'):advance(),left)
    }
    publish()
  }
  function show(next){
    waiting=false
    phase=next
    left=duration()*1000
    schedule()
  }
  function advance(){
    if(index<history.length-1)index++
    else if(topic&&more.length){
      history.push(...more);more=[];index++
      if(history.length>60){history.splice(0,5);index-=5}
    }else if(topic&&pending){
      phase='answer';waiting=true;left=0;schedule();return
    }else{
      if(topic){history=[];topic='';error=''}
      history.push({...select(config.enabled),serial:++serial})
      if(history.length>60)history.shift()
      index=history.length-1
    }
    show('question')
  }
  function sleepClock(){
    clearTimeout(sleepTimer)
    stopAt=0
    if(mode!=='off'&&config.sleep){
      stopAt=Date.now()+config.sleep*60000
      sleepTimer=setTimeout(turnOff,config.sleep*60000)
    }
  }
  function cancel(){
    pending?.abort();pending=undefined;more=[];error=''
    if(topic){history=[{...select(config.enabled),serial:++serial}];index=0;topic=''}
    waiting=false
  }
  function turnOff(){
    mode='off';stop();cancel();sleepClock();show('question')
  }
  function configure(c){
    if(!c||![15,20,30,45,60].includes(c.seconds)||![6,10,15,20].includes(c.answer)||
      ![0,30,60,120,240].includes(c.sleep)||!Array.isArray(c.enabled)||
      !c.enabled.length||new Set(c.enabled).size!==c.enabled.length||!c.enabled.every(k=>kinds.includes(k)))return false
    c.scene??=config.scene
    if(!['auto','village','aurora','fireside'].includes(c.scene))return false
    const reset=c.sleep!==config.sleep,old=duration()
    Object.keys(config).forEach(k=>config[k]=c[k])
    if(reset)sleepClock()
    if(!topic){
      const now=card()
      history=history.slice(0,index).filter(c=>config.enabled.includes(c.kind))
      if(!config.enabled.includes(now.kind)){index=history.length-1;advance();return true}
      history.push(now);index=history.length-1
    }
    if(old!==duration()&&!waiting)show(phase)
    else publish()
    return true
  }
  async function batch(name,append){
    const controller=pending=new AbortController()
    error=''
    publish()
    try{
      const cards=await research(name,append?history:[],controller.signal)
      if(controller.signal.aborted)return
      pending=undefined
      const ready=cards.map((c,i)=>({...c,position:i+1,serial:++serial}))
      if(append){
        more=ready
        if(waiting)advance()
        else publish()
      }else{
        topic=name;history=ready;index=0
        show('question')
      }
    }catch(e){
      if(controller.signal.aborted)return
      pending=undefined
      error=({'HTTP 401':'Check the server’s OpenAI key.','HTTP 429':'OpenAI quota or rate limit reached.','HTTP 403':'The server could not access OpenAI.'})[e.message]||'Couldn’t verify five questions. Try again or choose a broader topic.'
      if(waiting){const message=error;advance();error=message}
      publish()
    }
  }
  function command({action,settings}){
    switch(action){
      case 'topic':{
        const name=typeof settings==='string'?settings.trim():''
        if(!available()||pending||!name||name.length>64||/[<>\x00-\x1f]/.test(name))return false
        left=remaining()||config.seconds*1000
        const replaced=!!topic
        cancel()
        if(replaced){phase='question';left=config.seconds*1000}
        if(mode==='off'){mode='live';sleepClock()}
        else mode='live'
        schedule();batch(name,false);break
      }
      case 'more':
        if(!payload().offer||settings!==card().serial)return false
        batch(topic,true);break
      case 'christmas':cancel();show('question');break
      case 'play':
        if(mode==='live')return true
        if(mode==='off'){mode='live';sleepClock()}
        if(mode==='paused')mode='live'
        schedule();break
      case 'pause':
        if(mode==='live'){left=remaining();mode='paused';schedule()}
        break
      case 'off':turnOff();break
      case 'next':advance();break
      case 'back':index=Math.max(0,index-1);show('question');break
      case 'reveal':show('answer');break
      case 'hide':show('question');break
      case 'configure':return configure(settings)
      default:return false
    }
    return true
  }
  return {command,payload,turnOff}
}

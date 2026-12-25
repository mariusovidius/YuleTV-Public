import {createSocket} from 'node:dgram'
import {randomUUID} from 'node:crypto'
import dns from 'dns-packet'
import cast from 'castv2'

const service='_googlecast._tcp.local'
export function displayInfo(packet,ip,local){
  // Only use a local response's actual source, never a target supplied by a browser.
  const subnet=local.slice(0,local.lastIndexOf('.')+1)
  if(!ip.startsWith(subnet)||ip===local||!/^\d{1,3}$/.test(ip.slice(subnet.length)))return
  const records=[...packet.answers,...packet.additionals]
  const text=records.find(x=>x.type==='TXT'&&x.name.toLowerCase().endsWith('.'+service))
  if(!text||!records.some(x=>x.type==='SRV'&&x.name===text.name&&x.data.port===8009))return
  const props=new Map(text.data.map(b=>{
    const s=b.toString('utf8'),eq=s.indexOf('=')
    return [s.slice(0,eq),s.slice(eq+1)]
  }))
  const name=props.get('fn')?.trim(),model=props.get('md')?.trim()
  if(!name||!model||!(Number(props.get('ca'))&1))return
  return {name:name.slice(0,68),model:model.slice(0,48),ip}
}

export function discover(local){
  return new Promise((resolve,reject)=>{
    const sock=createSocket('udp4'),found=new Map()
    let repeat,timeout
    function finish(error){
      clearTimeout(timeout);clearTimeout(repeat)
      sock.close()
      if(error)reject(error)
      else resolve([...found.values()].sort((a,b)=>a.name.localeCompare(b.name)))
    }
    sock.once('error',finish)
    sock.on('message',(buf,peer)=>{
      if(peer.port!==5353||buf.length>9000)return
      try{
        const d=displayInfo(dns.decode(buf),peer.address,local)
        if(d)found.set(d.ip,d)
      }catch{} // Ignore unrelated or malformed multicast traffic.
    })
    sock.bind(0,local,()=>{
      sock.setMulticastInterface(local)
      sock.setMulticastTTL(255)
      const data=dns.encode({type:'query',questions:[{type:'PTR',name:service}]})
      const search=()=>sock.send(data,5353,'224.0.0.251')
      search()
      repeat=setTimeout(search,650)
      timeout=setTimeout(finish,1550)
    })
  })
}

const receiver='urn:x-cast:com.google.cast.receiver'
const media='urn:x-cast:com.google.cast.media'
const connect='urn:x-cast:com.google.cast.tp.connection'
const heartbeat='urn:x-cast:com.google.cast.tp.heartbeat'
const appId='CC1AD845' // Google Default Media Receiver
const dashboardId='84912283' // DashCast, used only to open the local display page
const dashboard='urn:x-cast:com.madmod.dashcast'
const platform='receiver-0'

export function sender(device,onEnd){
  const client=new cast.Client(),pending=new Map()
  const senderId='sender-'+randomUUID()
  let buffers=0,playing=false,playerState='IDLE'
  let next=0,session,ticker,closing=false,lastPong=Date.now(),contentId,mediaId,loaded=false
  function send(to,namespace,data){
    if(client.socket?.destroyed||!client.ps)return
    client.send(senderId,to,namespace,JSON.stringify(data))
  }
  function request(to,ns,data,ms=9000){
    return new Promise((resolve,reject)=>{
      const requestId=++next
      const timer=setTimeout(()=>{pending.delete(requestId);reject(Error('TV timed out'))},ms)
      pending.set(requestId,(err,msg)=>{
        clearTimeout(timer)
        pending.delete(requestId)
        if(err)reject(err)
        else resolve(msg)
      })
      send(to,ns,{...data,requestId})
    })
  }
  function end(error){
    if(!closing)onEnd(error)
  }
  client.on('error',err=>end(err))
  client.on('close',()=>end(Error('Disconnected from TV')))
  client.on('message',(from,to,ns,raw)=>{
    if(closing||!(to===senderId||to==='*'))return
    let msg
    try{msg=JSON.parse(raw)}catch{return}
    if(ns===heartbeat){
      if(msg.type==='PING')send(from,heartbeat,{type:'PONG'})
      if(msg.type==='PONG')lastPong=Date.now()
      return
    }
    if(msg.requestId)pending.get(msg.requestId)?.(null,msg)
    if(session&&ns===receiver&&msg.type==='RECEIVER_STATUS'&&
       !msg.status?.applications?.some(a=>a.sessionId===session.sessionId))return end()
    if(!session||from!==session.transportId)return
    // A top-level navigation away from the DashCast loader closes its message bus.
    // The new page and the platform session are monitored separately.
    if(ns===connect&&msg.type==='CLOSE'&&session.appId!==dashboardId)return end()
    if(ns!==media||msg.type!=='MEDIA_STATUS')return
    const state=msg.status?.[0]
    if(!state)return
    if(loaded&&(state.media?.contentId&&state.media.contentId!==contentId||state.mediaSessionId!==mediaId))return end()
    if(state.playerState==='BUFFERING'&&playing&&playerState!=='BUFFERING')buffers++
    if(state.playerState==='PLAYING')playing=true
    playerState=state.playerState
    if(state.idleReason==='ERROR')end(Error('The TV could not read the stream'))
    else if(loaded&&state.playerState==='IDLE')end()
  })
  return {
    metrics:()=>({buffers,playerState}),
    async open(){
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('TV did not respond')),6500)
        client.connect({host:device.ip,port:8009},()=>{clearTimeout(timer);resolve()})
      })
      if(closing)throw Error('Cancelled')
      send(platform,connect,{type:'CONNECT',origin:{}})
      lastPong=Date.now()
      ticker=setInterval(()=>{
        if(Date.now()-lastPong>22000)return end(Error('TV disconnected'))
        send(platform,heartbeat,{type:'PING'})
      },5000)
      const info=await request(platform,receiver,{type:'GET_STATUS'})
      const active=info.status?.applications?.[0]
      return active&&!active.isIdleScreen&&active.appId!=='E8C28D3C'?active.displayName||'another app':null
    },
    async display(url){
      if(closing)throw Error('Cancelled')
      const result=await request(platform,receiver,{type:'LAUNCH',appId:dashboardId},11000)
      session=result.status?.applications?.find(a=>a.appId===dashboardId)
      if(!session?.transportId||closing)throw Error('Display receiver unavailable')
      send(session.transportId,connect,{type:'CONNECT',origin:{}})
      send(session.transportId,dashboard,{sessionId:session.sessionId,url,force:true,reload:false,reload_time:0})
    },
    async play(url,prepared){
      if(closing)throw Error('Cancelled')
      session=null
      const result=await request(platform,receiver,{type:'LAUNCH',appId},17000)
      session=result.status?.applications?.find(a=>a.appId===appId)
      if(!session?.transportId||closing)throw Error('Could not launch the Cast receiver')
      send(session.transportId,connect,{type:'CONNECT',origin:{}})
      await prepared
      if(closing)throw Error('Cancelled')
      contentId=url
      const reply=await request(session.transportId,media,{
        type:'LOAD',sessionId:session.sessionId,autoplay:true,
        media:{contentId:url,contentType:'application/x-mpegURL',streamType:'LIVE',
          metadata:{metadataType:0,title:'Yule TV',subtitle:'Christmas Quiz'}}
      },22000)
      const state=reply.status?.[0]
      if(!state||state.idleReason)throw Error('Cast load failed: '+reply.type+' '+(reply.reason||state?.idleReason||''))
      mediaId=state.mediaSessionId
      loaded=true
      return state.playerState
    },
    async status(){
      if(!session||closing)return
      const result=await request(session.transportId,media,{type:'GET_STATUS'})
      return result.status?.[0]?.playerState
    },
    async close(stop=false){
      if(closing)return
      closing=true
      clearInterval(ticker)
      for(const reject of pending.values())reject(Error('Cast stopped'))
      // Never stop a session that replaced ours.
      if(stop&&session?.sessionId&&client.ps&&!client.socket.destroyed){
        send(platform,receiver,{requestId:++next,type:'STOP',sessionId:session.sessionId})
        await new Promise(r=>setTimeout(r,180))
      }
      if(client.socket)client.close()
    }
  }
}

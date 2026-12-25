import {randomUUID} from 'node:crypto'

const mb=1024*1024
export function makeSoundboard(initial,ip,publish,library){
  const mix={music:false,effects:false,mix:32,fx:55,track:'jazz'}
  const files=new Map()
  const id=randomUUID()
  let bytes=0,pending=0,closed=false
  function update(change){
    if(closed||!change||typeof change!=='object')return false
    for(const [k,v] of Object.entries(change)){
      if(k==='music'||k==='effects'){if(typeof v!=='boolean')return false}
      else if(k==='mix'||k==='fx'){if(!Number.isInteger(v)||v<0||v>100)return false}
      else if(k==='track'){if(v!=='jazz'&&!files.has(v)&&!library?.has(v))return false}
      else return false
    }
    Object.assign(mix,change)
    return true
  }
  update(initial)
  return {
    status(){if(mix.track.startsWith('lib-')&&!library?.has(mix.track)){mix.track='jazz';mix.music=false}return {...mix,id,tracks:[...files].map(([id,f])=>({id,title:f.title}))}},
    update,
    advance(id){
      if(id!==mix.track||!library?.has(id))return false
      return update({track:library.next(id)})
    },
    clear(){if(files.has(mix.track)){mix.music=false;mix.track='jazz'}files.clear();bytes=0},
    close(){closed=true;files.clear()},
    async serve(req,res){
      const [,,session,key,extra]=req.url.split('/')
      const end=(status,body)=>{res.statusCode=status;res.end(body)}
      if(closed||session!==id||extra!==undefined)return end(404)
      if(req.method==='POST'&&key==='add'){
        const size=Number(req.headers['content-length'])
        if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='audio/mpeg')return end(403)
        if(!Number.isInteger(size)||size<128||size>24*mb||bytes+size>100*mb||files.size>=30||pending)return end(413)
        pending=size
        try{
          const title=decodeURIComponent(req.headers['x-title']||'MP3').slice(0,96)
          const chunks=[]
          for await(const chunk of req)chunks.push(chunk)
          if(closed)return end(410)
          const data=Buffer.concat(chunks)
          if(data.length!==size||!(data.toString('ascii',0,3)==='ID3'||(data[0]===255&&(data[1]&224)===224)))return end(415)
          const key=randomUUID()
          files.set(key,{data,title})
          bytes+=size
          publish()
          return end(200,JSON.stringify({id:key}))
        }catch{return end(400)}
        finally{pending=0}
      }
      if(req.method!=='GET'||![ip,'127.0.0.1'].includes(req.socket.remoteAddress)||!files.has(key))return end(404)
      res.setHeader('Content-Type','audio/mpeg')
      end(200,files.get(key).data)
    }
  }
}

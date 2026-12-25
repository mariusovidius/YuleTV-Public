import {watch,lstatSync,readdirSync,realpathSync} from 'node:fs'
import {open} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import {homedir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {pipeline} from 'node:stream/promises'

export const names=['Christmas Coffeehouse','Christmas Hits','Classic Christmas']
export function scramble(tracks,avoid){
  for(let i=tracks.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[tracks[i],tracks[j]]=[tracks[j],tracks[i]]
  }
  if(tracks.length>1&&tracks[0].id===avoid)tracks.push(tracks.shift())
  return tracks
}
const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
export function createLibrary(publish,root=join(homedir(),'Music','Yule TV')){
  let files=new Map(),groups=[],timer
  const observers=[]
  const folder=name=>{
    const path=join(root,name)
    const info=lstatSync(path)
    if(!info.isDirectory()||info.isSymbolicLink()||dirname(realpathSync(path))!==realpathSync(root))throw Error('Invalid playlist')
    return path
  }
  function scan(){
    const old=new Map([...files.values()].map(f=>[f.path,f]))
    const updated=new Map()
    const lists=names.map(name=>{
      const tracks=[]
      try{
        const dir=folder(name)
        const entries=readdirSync(dir,{withFileTypes:true}).filter(e=>e.isFile()&&/^[^.].*\.mp3$/i.test(e.name))
        for(const entry of entries.sort((a,b)=>order.compare(a.name,b.name))){
          try{
            const path=join(dir,entry.name),s=lstatSync(path)
            if(!s.isFile()||s.isSymbolicLink()||s.size<128||s.nlink!==1)continue
            const version=s.size+'-'+s.mtimeMs
            const last=old.get(path)
            const id=last?.version===version?last.id:'lib-'+randomUUID()
            const title=entry.name.slice(0,-4)
            tracks.push({id,title})
            updated.set(id,{path,name,version,id})
          }catch{}
        }
      }catch{}
      const last=groups.find(g=>g.name===name)
      const existing=last?.tracks.filter(t=>updated.has(t.id))||[]
      const ids=new Set(existing.map(t=>t.id))
      return {name,tracks:existing.concat(scramble(tracks.filter(t=>!ids.has(t.id))))}
    })
    files=updated
    const changed=JSON.stringify(groups)!==JSON.stringify(lists)
    groups=lists
    return changed
  }
  function refresh(){
    clearTimeout(timer)
    timer=setTimeout(()=>{if(scan())publish()},850)
  }
  scan()
  for(const name of names){
    try{
      const observer=watch(folder(name),{persistent:false},refresh)
      observer.on('error',()=>observer.close())
      observers.push(observer)
    }catch{}
  }
  return {
    lists:()=>groups,
    next(id){
      const group=groups.find(g=>g.tracks.some(t=>t.id===id))
      if(!group)return null
      const list=group.tracks,index=list.findIndex(t=>t.id===id)
      return list[index+1]?.id||scramble(list,id)[0].id
    },
    has:id=>files.has(id),
    scan,
    close(){clearTimeout(timer);observers.forEach(o=>o.close())},
    async serve(req,res){
      const end=status=>res.writeHead(status).end()
      if(!['GET','HEAD'].includes(req.method))return end(405)
      if(req.headers['sec-fetch-site']==='cross-site')return end(403)
      const item=files.get(req.url.slice('/music/'.length))
      if(!item)return end(404)
      let handle
      try{
        const dir=folder(item.name)
        const stat=lstatSync(item.path)
        if(!stat.isFile()||stat.isSymbolicLink()||dirname(realpathSync(item.path))!==realpathSync(dir))return end(404)
        handle=await open(item.path,'r')
        const s=await handle.stat()
        if(!s.isFile()||s.nlink!==1||s.ino!==stat.ino||s.size+'-'+s.mtimeMs!==item.version)return end(404)
        const size=s.size,range=req.headers.range
        let start=0,stop=size-1
        if(range){
          const m=/^bytes=(\d*)-(\d*)$/.exec(range)
          if(!m||!m[1]&&!m[2])return end(416)
          if(m[1]){start=Number(m[1]);if(m[2])stop=Math.min(stop,Number(m[2]))}
          else start=Math.max(0,size-Number(m[2]))
          if(start>stop){res.setHeader('Content-Range','bytes */'+size);return end(416)}
          res.setHeader('Content-Range','bytes '+start+'-'+stop+'/'+size)
        }
        res.writeHead(range?206:200,{'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':stop-start+1,'Cross-Origin-Resource-Policy':'same-origin'})
        if(req.method==='HEAD')return res.end()
        await pipeline(handle.createReadStream({start,end:stop}),res)
      }catch{if(!res.headersSent)end(404);else res.destroy()}
      finally{await handle?.close().catch(()=>{})}
    }
  }
}

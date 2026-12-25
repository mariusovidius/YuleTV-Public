import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'

// A display can subscribe only from the selected TV, for this cast session.
// The screen acknowledges the first painted frame before we report success.
export function makeDisplay({lan,port,ip,subscribe,blocked}){
  const path='/screen/'+randomUUID()
  let response,closed=false,painted=0,disconnected=0
  return {
    url:'http://'+lan+':'+port+'/#tv'+path,
    get lost(){return !!disconnected&&Date.now()-disconnected>8000},
    async ready(timeout=8000){
      const until=Date.now()+timeout
      while(!closed&&Date.now()<until){
        if(painted&&response&&!response.destroyed)return true
        await sleep(80)
      }
      return false
    },
    serve(req,res){
      if(closed||req.url!==path||req.socket.remoteAddress!==ip)return res.writeHead(404).end()
      if(req.method==='GET'){
        const previous=response
        response=res
        painted=disconnected=0
        res.on('close',()=>{
          if(response===res&&!closed)disconnected=Date.now()
        })
        subscribe(res)
        previous?.end()
        return
      }
      if(req.method==='POST'&&response&&!response.destroyed){
        const sent=Number(req.headers['x-quiz-sent'])
        if(!Number.isSafeInteger(sent)||sent<1||sent>Date.now())return res.writeHead(400).end()
        if(req.headers['x-quiz-audio']==='blocked')blocked?.()
        const elapsed=Date.now()-sent
        console.log('TV '+(painted?'update':'ready')+' acknowledged after '+elapsed+' ms, audio '+(req.headers['x-quiz-audio']||'off'))
        painted=Date.now()
        return res.writeHead(204).end()
      }
      res.writeHead(405).end()
    },
    close(){closed=true;response?.end()}
  }
}

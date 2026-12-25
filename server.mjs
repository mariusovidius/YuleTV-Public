import {isIPv4} from 'node:net'
import QRCode from 'qrcode'
import {createLibrary} from './library.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {createChannel} from './channel.mjs'
import {watchFile} from 'node:fs'
import {research,available,keyPath} from './quizmaster.mjs'
import {createCasting} from './casting.mjs'

const lan=process.env.YULE_LAN_IP||'127.0.0.1',port=1225
if(!isIPv4(lan)||!(/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|127\.0\.0\.1$)/.test(lan)))throw Error('YULE_LAN_IP must be a private IPv4 address')
const subnet=lan.slice(0,lan.lastIndexOf('.')+1)
const home='http://'+lan+':'+port+'/'
const clients=new Set()
let revision=0
const channel=createChannel({publish,stop:()=>casting.stop(),research,available})
const library=createLibrary(publish)
const casting=createCasting({library,lan,port,publish,mode:()=>channel.payload().mode,subscribe})
if(keyPath)watchFile(keyPath,{interval:1800,persistent:false},()=>publish())
function payload(){
  return {...channel.payload(),revision,library:library.lists(),sentAt:Date.now(),cast:casting.status()}
}
function send(client){
  if(client.writableEnded||client.destroyed)return
  client.write('data: '+JSON.stringify(payload())+'\n\n')
}
function publish(){
  revision++
  for(const client of clients)send(client)
}
// Event streams share a single channel clock and a single producer across all screens.
function subscribe(res){
  res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'})
  clients.add(res)
  res.on('error',()=>res.destroy())
  res.on('close',()=>{
    clients.delete(res)
    if(!clients.size && channel.payload().mode!=='off')channel.turnOff()
  })
  send(res)
}
setInterval(()=>{
  for(const c of clients)if(!c.writableEnded&&!c.destroyed)c.write(': connected\n\n')
},12000).unref()
const mime={'.mp3':'audio/mpeg','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}
const hosts=new Set([lan,'localhost','127.0.0.1'].map(h=>h+':'+port))
async function serve(req,res){
  const {url,method,headers,socket}=req
  const end=(code,data)=>{res.statusCode=code;res.end(data)}
  if(!hosts.has(headers.host)||!(socket.remoteAddress==='127.0.0.1'||(lan!=='127.0.0.1'&&socket.remoteAddress.startsWith(subnet))))return end(403)
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  res.setHeader('Cache-Control','no-store')
  if(url.startsWith('/music/'))return library.serve(req,res)
  if(url.startsWith('/tracks/')||url.startsWith('/live/')||url.startsWith('/screen/'))return casting.serve(req,res)
  if(url==='/events'&&method==='GET')return subscribe(res)
  if((url==='/control'||url==='/cast')&&method==='POST'){
    if(headers.origin!=='http://'+headers.host||headers['content-type']!=='application/json')return end(403)
    let raw=''
    for await (const part of req){
      raw+=part
      if(raw.length>1536)return end(413)
    }
    let input
    try {input=JSON.parse(raw)}catch{return end(400)}
    if(url==='/control'&&input?.action==='rescan'){
      if(library.scan())publish()
      return end(204)
    }
    if(url==='/cast'){
      res.setHeader('Content-Type','application/json')
      if(input?.action==='list'){
        try{return end(200,JSON.stringify({devices:await casting.list()}))}
        catch{return end(503,JSON.stringify({error:'TV discovery failed. Check the server’s network connection.'}))}
      }
      if(input?.action==='start'&&typeof input.id==='string')return end(200,JSON.stringify(await casting.start(input.id,input.replace===true,input.videoOnly===true,input.audio,input.profile)))
      if(input?.action==='audio'){
        const ok=casting.audio(input.id,input.change)
        return end(ok?200:400,JSON.stringify(ok?{ok}:{error:'The cast session changed. Reopen Music.'}))
      }
      if(input?.action==='stop'){
        await casting.stop()
        return end(200,'{"ok":true}')
      }
      return end(400)
    }
    if(['topic','more','play'].includes(input?.action)&&!clients.size)return end(409)
    return end(input&&channel.command(input)?204:400)
  }
  if(url==='/status' && method==='GET'){
    res.setHeader('Content-Type','application/json')
    return end(200,JSON.stringify({...payload(),channel:'Yule TV',viewers:clients.size,delivery:casting.diagnostics()}))
  }
  if(url==='/remote.svg'){
    res.setHeader('Content-Type','image/svg+xml')
    return end(200,await QRCode.toString(home,{type:'svg'}))
  }
  const path=url==='/'?'/index.html':url
  if(!['GET','HEAD'].includes(method)||!/^\/(pictures\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(path)||!mime[extname(path)])return end(404)
  try {
    const file=await readFile(new URL('./public'+path,import.meta.url))
    res.setHeader('Content-Type',mime[extname(path)])
    if(/\.(woff2|png|svg|mp3)$/.test(path))res.setHeader('Cache-Control','private, max-age=3600')
    end(200,path==='/index.html'?file.toString().replaceAll('HOME_CHANNEL',home):file)
  }catch{end(404)}
}
async function guest(req,res){
  const path=req.url==='/'?'/index.html':req.url
  if(!['GET','HEAD'].includes(req.method)||!/^\/(pictures\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(path)||!mime[extname(path)])return res.writeHead(404).end()
  try{
    const file=await readFile(new URL('./guest-site/dist'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':mime[extname(path)],'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
    res.end(file)
  }catch{res.writeHead(404).end()}
}
for(const host of new Set([lan,'127.0.0.1'])){
  createServer(guest).on('error',e=>console.warn('Guest preview unavailable',e.message)).listen(1226,host)
  const server=createServer((req,res)=>serve(req,res).catch(()=>res.destroy()))
  server.on('error',e=>{console.error(host,e.message);process.exit(1)})
  server.listen(port,host,()=>console.log('Yule TV   http://'+host+':'+port+'/'))
}

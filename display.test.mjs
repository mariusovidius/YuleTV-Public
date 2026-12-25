import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {makeDisplay} from './display.mjs'
import {chromium} from 'playwright-core'
import {opener} from './deck.mjs'

test('a display cannot claim readiness before a connection and a render acknowledgement',async()=>{
  const display=makeDisplay({lan:'127.0.0.1',ip:'127.0.0.1',port:1225,subscribe:()=>assert.fail('unexpected subscriber')})
  const path=new URL(display.url).hash.slice(3)
  let status
  const response={writeHead(code){status=code;return this},end(){}}
  display.serve({method:'GET',url:path,socket:{remoteAddress:'192.0.2.3'}},response)
  assert.equal(status,404)
  display.serve({method:'POST',url:path,socket:{remoteAddress:'127.0.0.1'}},response)
  assert.equal(status,405)
  display.close()
  assert.equal(await display.ready(100),false)
})

test('direct display draws synchronized updates without a video feed or controls',async t=>{
  const ip='127.0.0.1'
  let display,screen,revision=0
  const requests=[]
  const send=phase=>screen.write('data: '+JSON.stringify({card:opener,sentAt:Date.now(),
    revision:++revision,mode:'paused',phase,duration:15,left:15000})+'\n\n')
  const server=createServer(async(req,res)=>{
    if(req.url.startsWith('/screen/')){
      display.serve(req,res)
      if(req.method==='POST'&&res.statusCode===204)requests.push(Date.now()-Number(req.headers['x-quiz-sent']))
      return
    }
    const file=req.url==='/'?'index.html':req.url.slice(1)
    if(!/^[a-z0-9-]+\.(html|css|js|woff2|png|svg)$/.test(file))return res.writeHead(404).end()
    const data=await readFile(new URL('./public/'+file,import.meta.url)).catch(()=>null)
    if(!data)return res.writeHead(404).end()
    const type={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml'}
    res.writeHead(200,{'Content-Type':type[file.split('.')[1]]})
    res.end(data)
  })
  server.listen(0,ip)
  await once(server,'listening')
  display=makeDisplay({ip,lan:ip,port:server.address().port,subscribe:res=>{
    screen=res
    res.writeHead(200,{'Content-Type':'text/event-stream'})
    send('question')
  }})
  t.after(()=>{display.close();server.closeAllConnections();server.close()})
  const browser=await chromium.launch({channel:'msedge',headless:true})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  page.setDefaultTimeout(4000)
  await page.goto(display.url)
  assert.ok(await display.ready(4500))
  assert.equal(await page.locator('h1').innerText(),opener.q)
  assert.equal(await page.locator('footer').isVisible(),false)
  assert.equal(await page.locator('nav').isVisible(),false)
  for(let i=0;i<6;i++){
    send(i%2?'question':'answer')
    const due=Date.now()+2000
    while(requests.length<i+2&&Date.now()<due)await new Promise(r=>setTimeout(r,10))
    assert.equal(requests.length,i+2)
    assert.equal(await page.locator('h1').innerText(),i%2?opener.q:opener.a)
  }
  t.diagnostic('Local update round trips (ms) '+requests.slice(1).join(', '))
})

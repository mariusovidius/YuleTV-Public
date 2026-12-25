import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeDeck,kinds,isChristmas,decks,opener} from './deck.mjs'
import {readdirSync} from 'node:fs'
import {facts} from './facts.mjs'
import {parseBatch} from './quizmaster.mjs'

test('each channel filter can play alone without a generator',()=>{
  assert.equal(kinds.length,5)
  for(const k of kinds){
    const next=makeDeck()
    for(let i=0;i<1000;i++){
      const c=next([k],[])
      assert.equal(c.kind,k)
      assert.ok(c.q && c.a)
      assert.ok(c.q.length<150)
      assert.ok(isChristmas(c.q),c.q)
      if(k==='Riddle')assert.equal(c.choices,undefined)
      else{
        assert.equal(c.choices.length,4)
        assert.equal(new Set(c.choices).size,4)
        assert.ok(c.choices.includes(c.a))
      }
      if(k==='Picture round')assert.match(c.img,/^\/pictures\/[a-z]+\.png$/)
    }
  }
})
test('every authored clue is Christmas-specific, with four distinct alternatives except riddles',()=>{
  assert.ok(facts.length>=150)
  const cards=[opener,...Object.values(decks).flat()]
  assert.equal(new Set(cards.map(c=>c.q)).size,cards.length)
  for(const c of cards){
    assert.ok(isChristmas(c.q),c.q)
    if(c.kind!=='Riddle')assert.ok(c.note?.length>=12,c.q)
    if(c.kind==='Connections')assert.equal(c.clues.length,3)
    if(c.kind!=='Riddle')assert.equal(new Set([c.a,...c.others]).size,4,c.q)
  }
  assert.deepEqual(readdirSync(new URL('./public/pictures/',import.meta.url)).sort(),decks['Picture round'].map(c=>c.img.split('/').pop()).sort())
})
test('500 or more cards without arithmetic or filler',()=>{
  assert.ok(Object.values(decks).flat().length>=500)
  const pick=makeDeck()
  const run=Array.from({length:Object.values(decks).flat().length},()=>pick(kinds).q)
  assert.equal(new Set(run).size,run.length)
  assert.ok(!kinds.includes('Brain teaser'))
  for(const c of decks['Um, Actually…'])assert.equal(new Set(c.choices).size,4)
})
import {createChannel} from './channel.mjs'
function fixture(prefix='X'){
  const source='https://example.org/research'
  const items=Array.from({length:7},(_,i)=>({question:prefix+' example question '+i+'?',correct:prefix+' answer '+i,wrong:['one','two','three'],explanation:'This is sample context.',source}))
  items[0].source='https://example.org/invented'
  items[1].wrong=['bad','bad','other']
  return {status:'completed',output:[{type:'web_search_call',status:'completed',action:{sources:[{url:source}]}},{type:'message',content:[{type:'output_text',text:JSON.stringify({items})}]}]}
}
test('only accept five unique, web-sourced questions',()=>{
  const data=fixture()
  const verified=parseBatch(data)
  assert.equal(verified.length,5)
  assert.equal(verified[0].a,'X answer 2')
  assert.throws(()=>parseBatch(data,verified))
  data.output.shift()
  assert.throws(()=>parseBatch(data))
})
test('extra five require a click at four, no double request, then back to Christmas',async()=>{
  let calls=0
  const {payload,command}=createChannel({publish(){},available:()=>true,research:async()=>parseBatch(fixture(String(++calls)))})
  const go=(action,settings)=>command({action,settings})
  assert.ok(go('topic','Classics'))
  await Promise.resolve()
  for(let i=1;i<=3;i++){assert.equal(payload().offer,false);go('next')}
  assert.equal(payload().offer,true)
  assert.equal(calls,1)
  const id=payload().card.serial
  assert.ok(go('more',id))
  assert.equal(go('more',id),false)
  go('next');go('next')
  assert.equal(payload().waiting,true)
  await Promise.resolve()
  assert.equal(payload().card.position,1)
  for(let i=0;i<5;i++)go('next')
  assert.equal(payload().topic,'')
  assert.equal(calls,2)
  assert.ok(isChristmas(payload().card.q))
  go('off')
})
test('switch off aborts work and a late completion cannot replace Christmas',async()=>{
  let signal
  const {payload,command}=createChannel({publish(){},available:()=>true,research:async(t,h,s)=>{signal=s;return parseBatch(fixture())}})
  command({action:'topic',settings:'Travel'})
  command({action:'off'})
  await Promise.resolve()
  assert.ok(signal.aborted)
  assert.equal(payload().mode,'off')
  assert.equal(payload().topic,'')
})

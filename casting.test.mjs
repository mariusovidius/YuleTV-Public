import {test} from 'node:test'
import assert from 'node:assert/strict'
import {displayInfo} from './receivers.mjs'
import {createCasting} from './casting.mjs'

const lan='192.0.2.128'
const name='receiver._googlecast._tcp.local'
function packet(ca,port=8009){
  return {answers:[],additionals:[
    {name,type:'SRV',data:{port}},
    {name,type:'TXT',data:['fn=Family TV','md=Chromecast','ca='+ca].map(t=>Buffer.from(t))}
  ]}
}
test('the picker only offers nearby video receivers with a matching Cast service',()=>{
  assert.deepEqual(displayInfo(packet(462853),'192.0.2.22',lan),
    {name:'Family TV',model:'Chromecast',ip:'192.0.2.22'})
  assert.equal(displayInfo(packet(198660),'192.0.2.23',lan),undefined)
  assert.equal(displayInfo(packet(462853,80),'192.0.2.24',lan),undefined)
  assert.equal(displayInfo(packet(462853),'10.5.0.2',lan),undefined)
  assert.equal(displayInfo(packet(462853),lan,lan),undefined)
})
test('playback requires a recent picker selection, never an arbitrary address',async()=>{
  const cast=createCasting({lan,port:1225,publish(){},mode:()=>'off'})
  assert.ok((await cast.start('192.0.2.22')).error)
  assert.equal(cast.status().state,'idle')
  await cast.stop()
})

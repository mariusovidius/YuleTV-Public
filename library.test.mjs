import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,copyFile,unlink,rmdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {createLibrary,names} from './library.mjs'
import {makeSoundboard} from './soundboard.mjs'

test('home folders refresh and stream only listed MP3s, shuffling without repetition',async t=>{
  const root=await mkdtemp(join(tmpdir(),'yule-music-'))
  for(const n of names)await mkdir(join(root,n))
  let notified
  const change=new Promise(resolve=>notified=resolve)
  const library=createLibrary(notified,root)
  const files=['One.mp3','Two.MP3','3 & 4.mp3','ignore.txt'].map(f=>join(root,names[0],f))
  const server=createServer((req,res)=>library.serve(req,res))
  t.after(async()=>{
    server.closeAllConnections();server.close()
    library.close()
    for(const file of files)await unlink(file).catch(()=>{})
    for(const n of names)await rmdir(join(root,n))
    await rmdir(root)
  })
  assert.equal(library.lists().length,3)
  assert.equal(library.lists()[0].tracks.length,0)
  for(const f of files)await copyFile(new URL('./public/reveal.mp3',import.meta.url),f)
  await Promise.race([change,new Promise((_,reject)=>setTimeout(()=>reject(Error('No library change')),4000).unref())])
  const tracks=library.lists()[0].tracks
  assert.equal(tracks.length,3)
  const board=makeSoundboard({track:tracks[0].id,music:true},'127.0.0.1',()=>{},library)
  for(let i=0;i<8;i++){
    const used=new Set()
    for(let j=0;j<3;j++){
      const id=board.status().track
      assert.ok(library.has(id))
      used.add(id)
      assert.ok(board.advance(id))
      assert.notEqual(board.status().track,id)
    }
    assert.equal(used.size,3)
  }
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/music/'
  const id=board.status().track
  const res=await fetch(base+id,{headers:{Range:'bytes=200-399'}})
  assert.equal(res.status,206)
  assert.equal((await res.arrayBuffer()).byteLength,200)
  assert.equal((await fetch(base+'not-a-track')).status,404)
  assert.equal((await fetch(base+'ignore.txt')).status,404)
  const now=tracks.find(t=>t.id===id)
  await unlink(files.find(f=>f.toLowerCase().endsWith(now.title.toLowerCase()+'.mp3')))
  library.scan()
  assert.equal(board.status().track,'jazz')
  assert.equal(board.status().music,false)
  assert.equal((await fetch(base+id)).status,404)
})

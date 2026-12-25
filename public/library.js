// The public site has no home library or Cast endpoints.
if(!tvView){
  window.libraryUI=(()=>{
    let local='jazz',rendered='',queue=[]
    const lists=()=>state?.library||[]
    const group=id=>lists().find(g=>g.tracks.some(t=>t.id===id))
    const selection=()=>remoteMix()?.track||local
    function choose(track){
      if(remoteMix())return setTV({track,music:true})
      if(!queue.includes(track))queue=group(track)?.tracks.map(t=>t.id)||[]
      local=track
      music(true)
      draw()
    }
    function skip(step){
      const current=selection(),tracks=group(current)?.tracks
      if(!tracks?.length)return
      const i=tracks.findIndex(t=>t.id===current)
      if(remoteMix()){
        if(step>0)return setTV({advance:current})
        return choose(tracks[(i+step+tracks.length)%tracks.length].id)
      }
      if(queue.length!==tracks.length||!queue.includes(current)||queue.some(id=>!tracks.some(t=>t.id===id)))queue=tracks.map(t=>t.id)
      let pos=queue.indexOf(current)+step
      if(pos===queue.length){
        for(let n=queue.length-1;n>0;n--){
          const j=Math.floor(Math.random()*(n+1))
          ;[queue[n],queue[j]]=[queue[j],queue[n]]
        }
        if(queue.length>1&&queue[0]===current)queue.push(queue.shift())
        pos=0
      }
      choose(queue[(pos+queue.length)%queue.length])
    }
    function draw(){
      if(!state)return
      if(local!=='jazz'&&!group(local)){
        local='jazz'
        if(!remoteMix())music(false)
      }
      const id=selection(),list=group(id)
      const title=list?.tracks.find(t=>t.id===id)?.title||remoteMix()?.tracks.find(t=>t.id===id)?.title||'Fireside Jazz'
      $('#trackName').textContent=title
      $('#trackName').title=title
      $('#jazz').ariaLabel=(musicOn?'Pause ':'Play ')+title
      const signature=JSON.stringify([id,lists()])
      if(signature===rendered)return
      rendered=signature
      $('#folders').replaceChildren(...lists().map(g=>{
        const button=document.createElement('button'),count=document.createElement('small')
        const n=g.tracks.length
        count.textContent=n?n+(n===1?' track':' · shuffle'):'Empty'
        button.append(g.name,count)
        button.disabled=!n
        button.setAttribute('aria-pressed',String(g===list))
        button.onclick=()=>{queue=[];choose(g.tracks[0].id)}
        return button
      }))
      $('#folderTip').hidden=lists().every(g=>g.tracks.length)
      $('#backJazz').hidden=$('#songControls').hidden=!list
      $('#song').replaceChildren(...(list?.tracks||[]).map(t=>new Option(t.title,t.id,false,t.id===id)))
    }
    jazz.onended=()=>{if(!remoteMix()&&musicOn&&local!=='jazz')skip(1)}
    jazz.onerror=()=>{if(!remoteMix()&&local!=='jazz'){music(false);$('#trackState').textContent='Track unavailable. Try another.'}}
    $('#backJazz').onclick=()=>choose('jazz')
    $('#previousSong').onclick=()=>skip(-1)
    $('#nextSong').onclick=()=>skip(1)
    $('#song').onchange=e=>choose(e.target.value)
    $('#refreshMusic').onclick=async e=>{
      const b=e.target
      b.disabled=true
      await act('rescan')
      b.textContent='Refreshed'
      setTimeout(()=>{b.disabled=false;b.textContent='Refresh'},1200)
    }
    draw()
    return {selection,draw,url:()=>local==='jazz'?null:'/music/'+local,restore:track=>{local=group(track)?track:'jazz'}}
  })()
}

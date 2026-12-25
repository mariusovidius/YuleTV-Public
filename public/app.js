const $=s=>document.querySelector(s)
const displayPath=/^#tv\/screen\/[a-f0-9-]+$/.test(location.hash)?location.hash.slice(3):''
const tvView=location.hash==='#tv'||!!displayPath
document.body.classList.toggle('tv',tvView)
const icon=id=>'<svg aria-hidden="true" class="icon"><use href="/icons.svg#'+id+'"></use></svg>'
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const form=$('#prefs'), settings=$('#options'), casting=$('#casting')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let state, deadline, quiet, audio, connected=false, sound=false, lastView, toastTimer
const live=()=>state?.mode==='live'
const modal=()=>settings.open||casting?.open||box.open||$('#topics')?.open
function toast(message){
  clearTimeout(toastTimer)
  $('#banner').textContent=message
  $('#banner').hidden=false
  toastTimer=setTimeout(()=>$('#banner').hidden=true,3800)
}
async function act(action,settings){
  if(!connected)return toast('Reconnecting to the channel…')
  try{
    const r=await fetch('/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,settings})})
    if(!r.ok)throw Error()
  }catch{toast('Couldn’t update the channel. Try again.')}
}
function wake(){
  clearTimeout(quiet)
  document.body.classList.remove('quiet')
  if(live()&&!modal())quiet=setTimeout(()=>document.body.classList.add('quiet'),4500)
}
for(const event of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(event,wake)
const jazz=new Audio(), effects=new Map(), playing=new Set()
let musicOn=false, lastSecond='', musicPaused=false
jazz.loop=true
const box=$('#jukebox')
const remoteMix=()=>!tvView&&state?.cast?.audio
const volume=()=>{jazz.volume=Number($('#mix').value)/100}
volume()
$('#mix').oninput=()=>{if(!remoteMix())volume()}
$('#mix').onchange=()=>{if(remoteMix())setTV({mix:+$('#mix').value})}
async function enableSound(){
  audio??=new AudioContext()
  await audio.resume()
  await Promise.all(['tick','arrival','reveal','cheer'].map(async key=>{
    if(effects.has(key))return
    const response=await fetch('/'+key+'.mp3')
    if(!response.ok)throw Error()
    effects.set(key,await audio.decodeAudioData(await response.arrayBuffer()))
  }))
}
function cue(key,delay=0){
  if(!sound||!effects.has(key)||tvView||remoteMix())return
  const source=audio.createBufferSource(),gain=audio.createGain()
  source.buffer=effects.get(key)
  gain.gain.value=Number($('#fx').value)/100*(key==='tick'?.32:.78)
  source.connect(gain).connect(audio.destination)
  playing.add(source)
  source.onended=()=>playing.delete(source)
  source.start(audio.currentTime+delay)
}
function silence(){
  for(const source of playing)source.stop()
  playing.clear()
}
function showSound(){
  $('#effects').checked=sound
  $('#fxLevel').hidden=!sound
  const b=$('#sound')
  b.title=b.ariaLabel=sound?'Mute effects':'Turn on effects'
  b.innerHTML=icon(sound?'volume-2':'volume-x')
}
$('#effects').onchange=$('#sound').onclick=async()=>{
  if(remoteMix())return setTV({effects:!sound})
  sound=!sound
  showSound()
  if(!sound)return silence()
  try{await enableSound();cue('arrival')}
  catch{sound=false;showSound();toast('Couldn’t load the sound effects.')}
}
$('#fx').onchange=()=>remoteMix()?setTV({fx:+$('#fx').value}):cue('reveal')
function trackUI(){
  $('#music').classList.toggle('active',musicOn)
  $('#jazz').innerHTML=icon(musicOn?'pause':'play')
  $('#jazz').ariaLabel=musicOn?'Pause Fireside Jazz':'Play Fireside Jazz'
  window.libraryUI?.draw()
  const folder=window.libraryUI?.selection()?.startsWith('lib-')
  $('#trackState').textContent=musicPaused?'Paused with quiz':folder?(musicOn?'Now playing · shuffle':'Paused · shuffle'):musicOn?'Now playing · loops':'Original instrumental · loops'
}
async function music(on,resume=false){
  musicOn=on
  musicPaused=resume
  trackUI()
  if(!on){jazz.pause();return}
  const url=window.libraryUI?.url()||'/hearth.mp3'
  jazz.loop=url==='/hearth.mp3'
  if(jazz.getAttribute('src')!==url)jazz.src=url
  try{await jazz.play()}catch{
    if(!musicOn)return
    musicOn=false;trackUI()
    $('#trackState').textContent='Press play to retry'
  }
}
$('#music').onclick=()=>{window.libraryUI?.draw();box.showModal()}
$('#jazz').onclick=()=>remoteMix()?setTV({music:!musicOn}):music(!musicOn)
$('#playlists').onclick=e=>{if(e.target.closest('a'))remoteMix()?setTV({music:false}):music(false)}
const customURL=$('#playlistURL')
function addPlaylist(id){
  if(!/^[\w-]{8,120}$/.test(id))return
  const link=$('#playlists a').cloneNode(true)
  link.id='custom'
  link.href='https://music.youtube.com/playlist?list='+id
  link.childNodes[1].textContent='My Christmas playlist'
  $('#custom')?.remove()
  $('#playlists').append(link)
  customURL.value=link.href
  $('#playlistForm button').textContent='Update saved playlist'
}
try{addPlaylist(localStorage.getItem('playlist')||'')}catch{}
customURL.oninput=()=>customURL.setCustomValidity('')
$('#playlistForm').onsubmit=e=>{
  e.preventDefault()
  const url=new URL(customURL.value),id=url.searchParams.get('list')||''
  if(!['music.youtube.com','www.youtube.com','youtube.com'].includes(url.hostname)||url.protocol!=='https:'||url.pathname!=='/playlist'||!/^[-\w]{8,120}$/.test(id)){
    customURL.setCustomValidity('Paste a YouTube Music playlist link containing ?list=.')
    return customURL.reportValidity()
  }
  addPlaylist(id)
  try{localStorage.setItem('playlist',id)}catch{}
  $('details').open=false
}
function sparkle(){
  if(reduce.matches)return
  for(let i=0;i<18;i++){
    const star=document.createElement('b')
    star.className='spark'
    star.textContent='✦'
    const angle=i*Math.PI/9
    document.body.append(star)
    const x=Math.cos(angle),y=Math.sin(angle)
    star.animate([{opacity:0,transform:'translate('+x*20+'vw,'+y*18+'vh) scale(.4)'},{opacity:1,offset:.32},
      {opacity:0,transform:'translate('+x*42+'vw,'+y*34+'vh) rotate(125deg)'}],{duration:1200+i%5*120,easing:'ease-out'}).onfinish=()=>star.remove()
  }
}
function fit(){
  const title=$('h1')
  title.style.fontSize=''
  const box=$('main')
  const max=innerHeight*(state?.card.choices ? (innerWidth/innerHeight<=.75 ? .66 : .57) : innerWidth/innerHeight<.75 ? .57 : .485)
  let px=parseFloat(getComputedStyle(title).fontSize)
  while(box.offsetHeight>max && px>16){
    px-=1
    title.style.fontSize=px+'px'
  }
}
document.fonts.ready.then(fit)
window.addEventListener('resize',fit)
function draw(){
  if(!state)return
  const {phase,card,mode,canBack}=state
  const answer=phase==='answer'
  const view=JSON.stringify([card.q,card.a,card.choices,phase])
  document.body.classList.toggle('answer',answer)
  document.body.classList.toggle('picture',!!card.img)
  document.body.classList.toggle('multiple',!!card.choices)
  const scene=state.config?.scene||'auto'
  document.body.dataset.scene=scene==='auto'?['village','aurora','fireside'][Math.floor(((card.serial||1)-1)/4)%3]:scene
  document.body.classList.toggle('actually',!!card.correction)
  if(view!==lastView){
    lastSecond=''
    if(lastView&&mode!=='off'){
      cue(answer?'reveal':'arrival')
      if(answer&&card.clues)cue('cheer',.45)
    }
    if(answer)sparkle()
    lastView=view
    const letters='ABCD'
    const key=card.choices?.indexOf(card.a)
    $('#kind').textContent=answer?(card.choices?(card.correction?'Mistake ':'Answer ')+letters[key]:'Answer'):card.kind
    $('h1').textContent=answer?(card.a):(card.prompt||card.q)
    if(!answer&&card.correction){
      const segments=card.q.split(/\[([^\]]+)\]/)
      $('h1').replaceChildren(...segments.map((text,i)=>{
        if(i%2===0)return text
        const mark=document.createElement('mark')
        mark.textContent=text
        return mark
      }))
    }
    $('#links').hidden=answer||!card.clues
    $('#links').replaceChildren(...(card.clues||[]).map(()=>document.createElement('span')))
    $('#choices').hidden=answer||!card.choices
    $('#choices').replaceChildren(...(card.choices||[]).map((name,i)=>{
      const item=document.createElement('li'),label=document.createElement('strong')
      label.textContent=letters[i]
      item.append(label,name)
      return item
    }))
    $('#note').hidden=!answer||!card.note
    $('#note').textContent=answer?card.note||'':''
    $('#note').dataset.title=card.correction?'The correction':card.clues?'The connection':card.kind==='Riddle'?'The clue':'Did you know?'
    $('#source').hidden=!answer||!card.source
    if(answer&&card.source){
      $('#source').href=card.source
      $('#source').textContent='Source · '+new URL(card.source).hostname.replace(/^www\./,'')+' ↗'
    }
    $('figure').hidden=!card.img
    if(card.img){
      // Enter on the crop so the full photo never flashes before the question.
      const photo=$('#photo')
      photo.style.transition=answer&&!reduce.matches?'transform 1.1s ease':'none'
      if(photo.getAttribute('src')!==card.img)photo.src=card.img
    }
    fit()
    if(!reduce.matches)$('#copy').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:480,easing:'ease-out'})
  }
  $('#back').disabled=!canBack&& !answer
  $('#play').innerHTML=icon(live()?'pause':'play')+({live:'Pause',paused:'Resume',off:'Start channel'})[mode]
  $('#play').title=live()?'Pause (Space)':'Play (Space)'
  $('#reveal').innerHTML=icon(answer?'eye-off':'eye')+'<span>'+(answer?'Hide answer':'Reveal answer')+'</span>'
  $('#reveal').ariaLabel=$('#reveal').title=answer?'Hide answer (A)':'Reveal answer (A)'
  document.querySelectorAll('.power').forEach(b=>b.hidden=mode==='off')
  topicUI()
  renderCast()
  window.libraryUI?.draw()
  tick()
}
function tick(){
  if(!state)return
  const ms=live()?Math.max(0,deadline-performance.now()):state.left
  const frac=Math.min(1,ms/(state.duration*1000))
  const seconds=state.waiting?'…':String(Math.ceil(ms/1000))
  if(state.card.clues&&state.phase!=='answer'){
    const count=state.mode==='off'?3:frac>2/3?1:frac>1/3?2:3
    ;[...$('#links').children].forEach((el,i)=>{
      const next=i<count?state.card.clues[i]:'· · ·'
      if(el.textContent!==next){
        el.textContent=next
        el.classList.toggle('waiting',i>=count)
        if(!reduce.matches&&i<count)el.animate([{opacity:.25,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:400})
      }
    })
  }
  if(lastSecond!==seconds){
    lastSecond=seconds
    if(live()&&state.phase==='question'&&+seconds>0&&+seconds<4)cue('tick')
  }
  if($('#count').textContent!==seconds)$('#count').textContent=seconds
  $('#ring').style.strokeDashoffset=1-frac
  $('#clock').classList.toggle('ending',frac<=.17&&state.phase==='question')
  if(state.card.img){
    $('#photo').style.transform='scale('+(state.phase==='answer'||reduce.matches?1:1+frac*.32)+')'
  }
}
setInterval(()=>{if(live()&&connected)tick()},100)
const stream=new EventSource(displayPath||'/events')
stream.onmessage=e=>{
  const change=!connected
  connected=true
  const before=state?.mode
  state=JSON.parse(e.data)
  if(!remoteMix()&&!tvView&&before!==state.mode){
    if(state.mode==='live'){
      if(musicPaused)music(true)
      if(before==='off')cue('arrival')
    }else if(before){
      silence()
      music(false,state.mode==='paused'&&musicOn)
      if(state.mode==='off'&&jazz.src)jazz.currentTime=0
    }
  }
  deadline=performance.now()+state.left
  if(change)$('#banner').hidden=true
  if(before!==state.mode||change)wake()
  draw()
  const output=window.tvMix?.render(state).catch(()=> 'blocked')
  if(displayPath){
    const sent=state.sentAt
    // Report a rendered update, including the first font load, over the LAN.
    document.fonts.ready.then(()=>requestAnimationFrame(()=>requestAnimationFrame(async()=>{
      const result=await Promise.race([output,new Promise(resolve=>setTimeout(()=>resolve('blocked'),4200))])
      if(result==='superseded')return
      fetch(displayPath,{method:'POST',headers:{'X-Quiz-Sent':String(sent),'X-Quiz-Audio':result||'off'}})
        .then(r=>{if(r.status===404){window.tvMix?.stop();stream.close()}}).catch(()=>{})
    })))
  }
}
stream.onerror=()=>{
  connected=false
  if(window.tvMix&&stream.readyState===EventSource.CLOSED)window.tvMix.stop()
  silence();music(false)
  wake()
  clearTimeout(toastTimer)
  $('#banner').hidden=false
  $('#banner').textContent='Reconnecting to Yule TV…'
}
$('#play').onclick=()=>act(live()?'pause':'play')
$('#off').onclick=()=>act('off')
$('#next').onclick=()=>act('next')
$('#back').onclick=()=>act(state?.phase==='answer'?'hide':'back')
$('#reveal').onclick=()=>act(state?.phase==='answer'?'hide':'reveal')
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Use your browser’s full-screen command.')}
}
$('#full').onclick=fullscreen
document.addEventListener('fullscreenchange',()=>{
  $('#full').innerHTML=icon(document.fullscreenElement?'minimize':'maximize')
  $('#full').ariaLabel=$('#full').title=document.fullscreenElement?'Exit full screen':'Full screen (F)'
  wake()
})
let castVersion='', scanId=0, selection=false
const castMessage=message=>$('#castMessage').textContent=message
async function castRequest(action,extra={}){
  const r=await fetch('/cast',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra})})
  const data=await r.json()
  if(data.error)throw Error(data.error)
  return data
}
let previousLocal
function localAudio(){
  return {track:window.libraryUI?.selection()||'jazz',music:musicOn||musicPaused,effects:sound,mix:+$('#mix').value,fx:+$('#fx').value}
}
async function setTV(change){
  const current=remoteMix()
  if(!current)return
  try{await castRequest('audio',{id:current.id,change})}
  catch(err){toast(err.message)}
}
function castAudioUI(){
  if(tvView)return
  const a=remoteMix()
  if(!a&&!previousLocal)return
  if(!previousLocal){
    previousLocal=localAudio()
    jazz.pause();silence()
  }
  const mix=a||previousLocal
  sound=mix.effects
  $('#fx').value=mix.fx
  $('#mix').value=mix.mix
  musicOn=!!a?.music
  musicPaused=false
  showSound()
  trackUI()
  $('#trackName').textContent=a?.tracks.find(t=>t.id===a.track)?.title||'Fireside Jazz'
  $('#tvQueue').hidden=$('#otherSpeaker').hidden=!a
  $('.device').textContent=a?'Audio goes to '+state.cast.name+'. Use these controls to adjust the TV mix.':'Audio plays on this device. Pause or turn off the quiz to stop it.'
  if(!a){
    window.libraryUI?.restore(previousLocal.track)
    previousLocal=null
    $('#tracks').replaceChildren()
    $('#uploadInfo').textContent='MP3 files are cleared when casting ends.'
    volume()
    return
  }
  $('#trackState').textContent=musicOn?(state.mode==='paused'?'Paused with quiz':'Playing on TV'):'Play on TV'
  $('#jazz').ariaLabel=musicOn?'Pause TV music':'Play TV music'
  $('#clearTracks').hidden=!a.tracks.length
  $('#tracks').replaceChildren(...[{id:'jazz',title:'Fireside Jazz'},...a.tracks].map(t=>{
    const b=document.createElement('button')
    b.textContent=t.title
    b.setAttribute('aria-pressed',String(a.track===t.id))
    b.onclick=()=>setTV({track:t.id,music:true})
    return b
  }))
}
$('#clearTracks').onclick=()=>setTV('clear')
$('#mp3s').onchange=async e=>{
  const files=[...e.target.files],a=remoteMix(),info=$('#uploadInfo')
  e.target.value=''
  if(!files.length||!a)return
  e.target.disabled=true
  let count=0
  try{
    for(const file of files){
      if(remoteMix()?.id!==a.id)return
      if(!/\.mp3$/i.test(file.name)||file.size>24*1024*1024)throw Error('Choose MP3 files up to 24 MB each.')
      info.textContent='Adding '+file.name+'…'
      const probe=new Audio(),url=URL.createObjectURL(file)
      try{
        await new Promise((resolve,reject)=>{
          const fail=()=>reject(Error('Cannot read '+file.name+'. Choose a playable MP3.'))
          const timer=setTimeout(fail,5000)
          probe.onloadedmetadata=()=>{clearTimeout(timer);Number.isFinite(probe.duration)&&probe.duration>0&&probe.duration<=1200?resolve():reject(Error('Use tracks up to 20 minutes long.'))}
          probe.onerror=()=>{clearTimeout(timer);fail()}
          probe.preload='metadata'
          probe.src=url
        })
      }finally{probe.removeAttribute('src');URL.revokeObjectURL(url)}
      const response=await fetch('/tracks/'+a.id+'/add',{method:'POST',headers:{'Content-Type':'audio/mpeg','X-Title':encodeURIComponent(file.name.replace(/\.mp3$/i,'').slice(0,96))},body:file})
      if(!response.ok)throw Error(response.status===413?'Playlist limit reached. Up to 30 tracks or 100 MB.':'Couldn’t add '+file.name+'. Use an MP3 file.')
      const track=(await response.json()).id
      if(remoteMix()?.id!==a.id)return
      if(count++===0&&a.track==='jazz')await setTV({track,music:true})
    }
    info.textContent='Added '+count+'. Your playlist loops until casting stops.'
  }catch(err){info.textContent=err.message}
  finally{e.target.disabled=false}
}
function renderCast(){
  castAudioUI()
  if(tvView)return
  const c=state?.cast||{state:'idle'}
  const version=JSON.stringify(c)
  if(version===castVersion)return
  castVersion=version
  const active=c.state!=='idle'
  $('#cast').classList.toggle('active',active)
  $('#cast span').textContent=active?'Casting':'Cast'
  $('#cast').title=$('#cast').ariaLabel=active?'Casting to '+c.name:'Cast to TV'
  $('#disconnect').hidden=!active
  $('#rescan').hidden=active
  $('#method').hidden=active
  if(active){
    scanId++
    $('#screens').replaceChildren()
    const linking=c.state==='connecting'
    $('#disconnect').textContent=linking?'Cancel':'Stop casting'
    const direct=c.method==='direct'
    castMessage(linking?(direct?'Opening the quiz directly on ':'Preparing 1080p video for ')+c.name+'…':
      c.name+(direct?' · Direct display with TV audio.':c.profile==='quick'?' · 1080p video with a shorter delay.':' · 1080p video with extra audio buffering.'))
  }else if(casting.open&&!selection)scan()
  if(c.notice&&!selection)toast(c.notice)
}
function screenButton(label,model,action){
  const button=document.createElement('button')
  button.innerHTML=icon('tv')+'<span></span>'+icon('chevron-right')
  const info=button.querySelector('span'),sub=document.createElement('small')
  sub.textContent=model
  info.append(label,sub)
  button.onclick=action
  return button
}
async function scan(){
  const id=++scanId
  $('#screens').replaceChildren()
  $('#rescan').disabled=true
  castMessage('Looking for TVs on your network…')
  try{
    const {devices}=await castRequest('list')
    if(id!==scanId)return
    castMessage(devices.length?'Choose a screen for Yule TV.':'No TVs found. Wake your Chromecast and check that it’s on the home network.')
    for(const d of devices)$('#screens').append(screenButton(d.name,d.model,()=>startCast(d)))
  }catch(err){if(id===scanId)castMessage(err.message)}
  finally{$('#rescan').disabled=false}
}
async function startCast(device,replace=false){
  if(selection)return
  selection=true
  $('#screens').replaceChildren()
  $('#rescan').hidden=true
  castMessage('Connecting to '+device.name+'…')
  try{
    const result=await castRequest('start',{id:device.id,replace,audio:localAudio(),videoOnly:$('#castMode').value!=='auto',profile:$('#castMode').value==='quick'?'quick':'steady'})
    if(result.confirm){
      castMessage(device.name+' is using '+result.confirm+'. Replace it with Yule TV?')
      $('#screens').append(screenButton('Cast anyway',device.name,()=>startCast(device,true)))
      $('#rescan').hidden=false
    }else if(result.ok){
      casting.close()
      toast('Casting to '+device.name+(state?.mode==='off'?'. Press Start channel to play.':'.'))
    }else if(casting.open)scan()
  }catch(err){
    castMessage(err.message)
    $('#rescan').hidden=false
    if(!casting.open)toast(err.message)
  }finally{selection=false}
}
$('#cast').onclick=()=>{
  casting.showModal()
  if(!state?.cast||state.cast.state==='idle')scan()
}
$('#rescan').onclick=scan
$('#disconnect').onclick=async()=>{
  try{await castRequest('stop');casting.close();toast('Casting stopped.')}
  catch{castMessage('Couldn’t disconnect. Try again.')}
}
document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close()
  d.addEventListener('close',wake)
  d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()})
})
const choices={seconds:[15,20,30,45,60],answer:[6,10,15,20],sleep:[0,30,60,120,240]}
for(const [key,values] of Object.entries(choices)){
  for(const n of values)form.elements[key].add(new Option(key==='sleep'?(!n?'Never':n<60?n+' min':n/60+(n===60?' hour':' hours')):n+' sec',n))
}
let declined,seenError=''
function topicUI(){
  const {topic,busy,available,offer,card,waiting,error}=state
  if(topic&&state.phase==='question')$('#kind').textContent=topic+' · '+card.position+' of 5'
  if(waiting)$('#count').textContent='…'
  if(tvView)return
  $('#offer').hidden=!offer||declined===card.serial
  $('#topic').classList.toggle('active',!!topic||busy)
  $('#topic span').textContent=busy?'Searching…':'Topics'
  $('#topicInfo').textContent=!available?'OpenAI is offline. Save your key in the API key file on the server desktop.':busy?'Researching five questions…':error|| (topic?'Now playing · '+topic:'')
  $('#topicForm .red').disabled=busy||!available
  $('#return').hidden=!topic&&!busy
  if(error&&error!==seenError)toast(error)
  seenError=error
}
$('#topic').onclick=()=>$('#topics').showModal()
$('#ideas').onclick=e=>{if(e.target.matches('button'))$('#subject').value=e.target.textContent}
$('#topicForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('#subject').value.trim()
  if(name&&state.available&&!state.busy){
    act('topic',name)
    $('#topics').close()
    toast('Researching '+name+'…')
  }
}
$('#return').onclick=()=>{act('christmas');$('#topics').close()}
$('#more').onclick=()=>{act('more',state.card.serial);$('#offer').hidden=true;toast('Preparing five more…')}
$('#decline').onclick=()=>{declined=state.card.serial;$('#offer').hidden=true}
$('#settings').onclick=()=>{
  if(!state)return
  const {config,kinds}=state
  for(const key of Object.keys(choices))form.elements[key].value=config[key]
  form.elements.scene.value=config.scene||'auto'
  $('#rounds').replaceChildren(...kinds.map(k=>{
    const label=document.createElement('label'),input=document.createElement('input')
    input.type='checkbox';input.name='kind';input.value=k;input.checked=config.enabled.includes(k)
    label.append(input,k)
    return label
  }))
  settings.showModal()
}
form.onchange=()=>{form.querySelector('[name=kind]')?.setCustomValidity('')}
form.onsubmit=e=>{
  e.preventDefault()
  const data=new FormData(form)
  const prefs={scene:data.get('scene'),enabled:data.getAll('kind')}
  if(!prefs.enabled.length){
    form.querySelector('[name=kind]').setCustomValidity('Choose at least one round.')
    return form.reportValidity()
  }
  for(const key of Object.keys(choices))prefs[key]=Number(data.get(key))
  act('configure',prefs)
  settings.close()
}
document.addEventListener('keydown',e=>{
  if(modal()||e.altKey||e.metaKey||e.ctrlKey||e.repeat)return
  if(e.key===' '&&e.target.matches('button:focus-visible') && e.target!==$('#play'))return
  const key={' ':'play',ArrowRight:'next',ArrowLeft:'back',f:'full',a:'reveal',m:'sound'}[e.key] 
  if(key){e.preventDefault();$('#'+key).click()}
})
// Draw each depth layer once. The compositor moves the textures between frames.
// In the encoded feed, the video mixer supplies snow after screen capture.
function snowfall(){
  const host=$('#snow')
  host.replaceChildren()
  if(reduce.matches||window.yulePCM)return
  const density=Math.min(devicePixelRatio||1,2,1920/innerWidth,1080/innerHeight)
  const w=Math.round(innerWidth*density),h=Math.round(innerHeight*density)
  for(let layer=0;layer<3;layer++){
    const sheet=document.createElement('canvas')
    sheet.width=w;sheet.height=2*h
    sheet.style.cssText='position:absolute;width:100%;height:200%;top:0;left:0;will-change:transform'
    const ctx=sheet.getContext('2d')
    for(let i=0;i<[65,43,27][layer];i++){
      const x=Math.random()*w,y=Math.random()*h
      const r=(.94+layer*.68+Math.random()*.65)*Math.max(.65,h/1080)
      const alpha=(.38+.14*layer+Math.random()*.22)*(x>w*.15&&x<w*.85?.48:1)
      for(const cy of [y,y+h,y-h,y+2*h]){
        if(cy<-r*2||cy>2*h+r*2)continue
        const glow=ctx.createRadialGradient(x,cy,0,x,cy,r*1.7)
        glow.addColorStop(0,'#fffdf0')
        glow.addColorStop(.44,'#fff9e3e8')
        glow.addColorStop(.68,'#fff6dd47')
        glow.addColorStop(1,'#fff6dd00')
        ctx.fillStyle=glow;ctx.globalAlpha=alpha
        ctx.fillRect(x-r*2,cy-r*2,r*4,r*4)
      }
    }
    host.append(sheet)
    const drift=Array.from({length:49},(_,i)=>{
      const dx=(11+layer*5)*Math.sin(i*Math.PI/8+layer)
      return {transform:'translate3d('+dx+'px,'+(-50+50*i/48)+'%,0)'}
    })
    sheet.animate(drift,{duration:[56000,34000,22000][layer],iterations:Infinity,easing:'linear'})
  }
}
snowfall()
window.addEventListener('resize',snowfall)
reduce.addEventListener('change',snowfall)

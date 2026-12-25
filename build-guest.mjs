import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {decks} from './deck.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='guest-site/dist/'
mkdirSync(out+'pictures',{recursive:true})
const read=f=>readFileSync(f,'utf8').replaceAll('\r','')
const save=(file,content)=>{
  if(typeof content==='string'&&/192\.168\.|OPENAI_API_KEY|localhost:|\/cast['"]|\/events['"]|\/control['"]|\/api\/|\/status['"]|11434/.test(content))throw Error('Unexpected private reference in '+file)
  writeFileSync(out+file,content)
}
function webPNG(file){
  const data=readFileSync(file),chunks=[data.subarray(0,8)]
  for(let i=8;i<data.length;){
    const size=data.readUInt32BE(i)+12
    const name=data.toString('ascii',i+4,i+8)
    if(!['iTXt','zTXt','tEXt','eXIf'].includes(name))chunks.push(data.subarray(i,i+size))
    i+=size
  }
  return Buffer.concat(chunks)
}
for(const file of ['fraunces.woff2','lobster.woff2','nunito-sans.woff2','icons.svg','logo.svg','style.css','hearth.mp3','arrival.mp3','tick.mp3','cheer.mp3','reveal.mp3'])copyFileSync('public/'+file,out+file)
for(const file of ['aurora.png','fireside.png','village.png',...decks['Picture round'].map(c=>c.img.slice(1))])save(file,webPNG('public/'+file))
save('licenses.txt',readdirSync('licenses').map(f=>read('licenses/'+f)).join('\n\n'))
const html=read('public/index.html')
  .replace('<script src="/library.js" defer></script>','')
  .replace(/  <section id="library"[\s\S]*?<\/section>/,'')
  .replace('<script src="/tv.js" defer></script>','')
  .replace(/  <section id="tvQueue"[\s\S]*?<\/section>/,'')
  .replace(/  <p id="otherSpeaker".*\n/,'')
  .replace(/    <button id="topic".*\n    <button id="cast".*\n/,'')
  .replace(/<aside id="offer"[\s\S]*?(?=<dialog id="options")/,'')
  .replace(/<dialog id="casting"[\s\S]*?<\/dialog>/,'')
  .replace('Settings apply to all home screens.','Your quiz runs independently in this browser.')
  .replace('<script src="/app.js"', '<script src="/guest.js" defer></script>\n<script src="/app.js"')
save('index.html',html)
const app=read('public/app.js')
  .replace(/const displayPath=.*\nconst tvView=.*/, 'const tvView=false')
  .replace(/async function act[\s\S]*?(?=function wake)/,'function act(action,settings){window.guestCommand({action,settings})}\n')
  .replace(/const stream=new EventSource.*/,'const stream=window.guestEvents')
  .replace(/  if\(displayPath\)[\s\S]*?(?=\n}\nstream.onerror)/,'')
  .replace(/let castVersion[\s\S]*?(?=document.querySelectorAll\('dialog'\))/, 'function renderCast(){}\n')
  .replace(/let declined,[\s\S]*?(?=\$\('#settings'\).onclick)/,'function topicUI(){}\n')
save('app.js',app)
const engine=['facts','mistakes','deck','channel'].map(f=>read(f+'.mjs').replace(/^import .*\n/gm,'').replace(/^export /gm,'')
  .replace(/\.filter\(c=>existsSync.*$/m,'')).join('\n')
save('guest.js','(()=>{\n'+engine+'\n'+
  'window.guestEvents={}\nconst quiz=createChannel({publish})\n'+
  'function publish(){window.guestEvents.onmessage({data:JSON.stringify(quiz.payload())})}\n'+
  'window.guestCommand=quiz.command\nwindow.addEventListener("DOMContentLoaded",publish)\n})()')
console.log('Guest quiz built',Object.values(decks).flat().length,'cards')

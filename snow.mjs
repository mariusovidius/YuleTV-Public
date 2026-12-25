// A native-size alpha plane keeps snowfall independent of browser capture latency.
// A softly feathered edge gives subpixel motion even at low speeds.
const width=1920,height=1080
export function makeSnow(){
  const flakes=Array.from({length:135},(_,i)=>{
    const layer=i<65?0:i<108?1:2
    return {x:Math.random()*width,y:Math.random()*height,r:.94+layer*.68+Math.random()*.65,
      speed:height/[56,34,22][layer],a:Math.random()*Math.PI*2,opacity:95+layer*35+Math.random()*55}
  })
  return seconds=>{
    const pixels=Buffer.alloc(width*height)
    for(const f of flakes){
      const x=f.x+Math.sin(seconds*.49+f.a)*18,y=((f.y+f.speed*seconds)%(height+14))-7
      const opacity=f.opacity*(x>290&&x<1630&&y<790?.36:1)
      const left=Math.max(0,Math.floor(x)-6),right=Math.min(width-1,Math.floor(x)+6)
      const top=Math.max(0,Math.floor(y)-6),bottom=Math.min(height-1,Math.floor(y)+6)
      for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
        const dist=((x-i)**2+(y-j)**2)/(f.r*f.r)
        if(dist>3)continue
        const value=opacity*Math.exp(-1.24*dist)
        const idx=j*width+i
        pixels[idx]=Math.max(pixels[idx],value)
      }
    }
    return pixels
  }
}

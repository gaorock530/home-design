// Measures synchronous change handlers, not time to visible paint.
const {chromium}=require('playwright')
const path=require('node:path')

async function benchmark(){
 const browser=await chromium.launch({args:['--disable-webgl']})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const file=path.resolve(process.argv[2]||'index.html')
  await p.route('**/*',r=>{
   const mod=require('./static.cjs')(r,null,true)
   if(mod)return mod
   const asset=new URL(r.request().url()).pathname.slice(1)
   return r.fulfill({path:/^assets\/materials\/[a-z0-9_-]+\.webp$/.test(asset)?path.resolve(asset):file})
  })
  await p.addInitScript(()=>{
   window.framesRequested=0
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>{window.framesRequested++;return raf(f)}
  })
  await p.goto('http://house.test/index.html?classic')
  await p.waitForTimeout(500)
  const n=await p.evaluate(()=>window.framesRequested)
  await p.waitForTimeout(1000)
  const idleFrames=await p.evaluate(()=>window.framesRequested)-n
  const timings=await p.evaluate(()=>{
   function median(fn,count=15){
    for(let i=0;i<3;i++)fn(i)
    const times=[]
    for(let i=0;i<count;i++){
     const start=performance.now()
     fn(i)
     times.push(performance.now()-start)
    }
    return times.sort((a,b)=>a-b)[Math.floor(count/2)]
   }
   const el=id=>document.getElementById(id)
   const lightMs=median(i=>{
    el('wl').selectedIndex=i%3
    el('wl').dispatchEvent(new Event('change'))
   })
   el('matWalk').click()
   const wallMs=median(i=>{
    el('pick0').value=i%4
    el('pick0').dispatchEvent(new Event('change'))
   })
   el('matDone').click()
   el('arrangeTour').click()
   const moveMs=median(i=>el(i%2?'moveLeft':'moveRight').click(),40)
   return {lightMs,wallMs,moveMs}
  })
  console.log({file,idleFrames,...timings})
 }finally{await browser.close()}
}
benchmark()

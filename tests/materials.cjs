// Run with the pre-P3 HTML as argument. Only the isolated browser sees these hooks.
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')

const hooks=`
window.captureTest={
 async ready(){
  if(typeof texturesReady!=='undefined')await texturesReady
  if(!gpu)throw Error('Expected WebGL')
  return [X,Y,Z,yaw,pitch,role,$('fov').value,theme,scene]
 },
 time(){
  const gl=gpu.canvas.getContext('webgl2'),pixel=new Uint8Array(4)
  function sync(){
   gl.readPixels(10,10,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  }
  function drawFrame(moving){
   // Resize and settle the target before measuring a frame at this quality.
   paint(moving);sync()
   const t=performance.now()
   paint(moving);sync()
   return performance.now()-t
  }
  sync()
  const t=performance.now()
  build()
  const buildMs=performance.now()-t
  return [buildMs,drawFrame(true),drawFrame(false)]
 },
 image(angle){
  yaw=angle*PI/180;pitch=angle===255?-.34:-.52
  paint(false)
  return gpu.canvas.toDataURL('image/png').split(',')[1]
 }
}
`
async function run(){
 const files=[process.argv[2],'index.html']
 if(!files[0])throw Error('Provide the original P2 HTML file')
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const errors=[],records=[],pages=[]
 const median=values=>{
  const a=values.sort((x,y)=>x-y)
  return +((a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2).toFixed(1)
 }
 try{
  for(const file of files){
   const p=await browser.newPage({viewport:{width:1100,height:780},deviceScaleFactor:1})
   pages.push(p)
   const patch=js=>js.replace("$('enter').click()",hooks+"\n$('enter').click()")
   let bytes=0
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',r=>{
    const mod=require('./static.cjs')(r,patch,true)
    if(mod)return mod
    const asset=new URL(r.request().url()).pathname.slice(1)
    if(/^assets\/materials\/[a-z0-9_-]+\.webp$/.test(asset)){
     bytes+=fs.statSync(asset).size
     return r.fulfill({path:path.resolve(asset)})
    }
    return r.fulfill({contentType:'text/html',body:patch(fs.readFileSync(file,'utf8'))})
   })
   await p.goto('http://house.test/?classic')
   const camera=await p.evaluate(()=>captureTest.ready())
   records.push({camera,bytes,rows:[]})
  }
  assert.deepEqual(records[0].camera,records[1].camera)
  assert.equal(records[0].bytes,0)
  assert.ok(records[1].bytes>0)
  for(let i=0;i<=6;i++){
   for(const k of i%2?[1,0]:[0,1]){
    const row=await pages[k].evaluate(()=>captureTest.time())
    if(i)records[k].rows.push(row)
   }
  }
  for(let k=0;k<2;k++){
   const {rows}=records[k]
   records[k].medianMs=['build','moving','still'].map((_,i)=>median(rows.map(r=>r[i])))
   if(process.argv.includes('--images')){
    fs.mkdirSync('docs/materials',{recursive:true})
    for(const angle of [255,209]){
     const png=await pages[k].evaluate(a=>captureTest.image(a),angle)
     fs.writeFileSync('docs/materials/'+(k?'p3':'p2')+'-'+angle+'.png',Buffer.from(png,'base64'))
    }
   }
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({version:browser.version(),records},null,2))
 }finally{await browser.close()}
}
run()

// Run from the project root. The injected hooks exist only in this isolated test page.
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')

async function benchmark(){
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const asset='assets/Sofa-2800-detail.glb'
 const errors=[]
 try{
  const page=await browser.newPage({viewport:{width:1100,height:780},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  const patch=js=>js.replace("$('enter').click()",`
  window.bench={
   async load(){
    const t=performance.now()
    await loadSofa()
    if(!sofaAsset)throw Error('failed to load GLB')
    return performance.now()-t
   },
   sample(fine){
    fineSofa=fine
    const camera=[X,Y,Z,yaw,pitch,role,$('fov').value,theme,scene]
    const begin=performance.now()
    build()
    const buildMs=performance.now()-begin
    const faces=mesh.filter(f=>f[7]?.type==='沙发')
    const triangles=faces.reduce((n,f)=>n+f[0].length-2,0)
    const all=mesh.reduce((n,f)=>n+f[0].length-2,0)
    return {buildMs,triangles,all,camera}
   },
   paint(){
    const gl=gpu.canvas.getContext('webgl2')
    const pixel=new Uint8Array(4)
    const t=performance.now()
    paint(false)
    gl.readPixels(550,390,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    return performance.now()-t
   },
   still(){
    paint(false)
    return gpu.canvas.toDataURL('image/png').split(',')[1]
   },
   bounds(r){
    const o=items.find(v=>v.type==='沙发')
    o.r=r;o.size=[850,2500,810];o.tint=hides[r]
    fineSofa=true;pref.hideRug=!!(r%2)
    applyPieces();build()
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
    for(const face of mesh)if(face[7]===o){
     for(const p of face[0])for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k])
     }
    }
    const [x,y,u,v]=foot(o),z=elevation(o)
    return {actual:[...lo,...hi].map(Math.round),expected:[x,y,z,u,v,z+810]}
   }
  }
  $('enter').click()`)
  await page.route('**/*',r=>{
   const mod=require('./static.cjs')(r,patch,true)
   if(mod)return mod
   const file=new URL(r.request().url()).pathname.slice(1)
   if(/^assets\/materials\/[a-z0-9_-]+\.webp$/.test(file))return r.fulfill({path:path.resolve(file)})
   if(r.request().url()==='http://home.test/'+asset)return r.fulfill({path:path.resolve(asset)})
   return r.fulfill({contentType:'text/html',body:patch(fs.readFileSync('index.html','utf8'))})
  })
  await page.goto('http://home.test/?classic')
  assert.match(await page.textContent('#engine'),/GPU/)
  const loadMs=await page.evaluate(()=>bench.load())
  const summary={version:browser.version(),loadMs,bytes:fs.statSync(asset).size}
  const results=[[],[]]
  for(let i=0;i<6;i++){
   for(const mode of (i%2?[1,0]:[0,1])){
    const {buildMs,triangles,all,camera,frames}=await page.evaluate(fine=>{
     const result=bench.sample(fine)
     return {...result,frames:[bench.paint(),bench.paint()]}
    },!!mode)
    const name=mode?'detail':'original'
    if(i===0){
     summary[name]={triangles,all,camera}
     const png=await page.evaluate(()=>bench.still())
     if(process.argv.includes('--images'))fs.writeFileSync('docs/sofa-'+name+'.png',Buffer.from(png,'base64'))
    }else results[mode].push({buildMs,frames})
   }
  }
  assert.deepEqual(summary.original.camera,summary.detail.camera)
  assert.equal(summary.detail.triangles,40320)
  for(let r=0;r<4;r++){
   const {actual,expected}=await page.evaluate(r=>bench.bounds(r),r)
   assert.deepEqual(actual,expected)
  }
  const median=a=>{a.sort((x,y)=>x-y);return +((a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2).toFixed(1)}
  for(const [i,name] of ['original','detail'].entries()){
   const rows=results[i]
   summary[name].buildMs=median(rows.map(r=>r.buildMs))
   summary[name].paintReadMs=median(rows.flatMap(r=>r.frames))
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(summary,null,2))
 }finally{await browser.close()}
}
benchmark()

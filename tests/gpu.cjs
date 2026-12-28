// NODE_PATH=... node tests/gpu.cjs path/to/P3.html [--images]
// Use --p5 instead of the P3 path to measure the bundled P4 baseline against P5.
// Use --p6 for a paired P5/P6 run including both fully furnished routes.
// Replay the same orbit on hardware. No readPixels or screenshot in the timed loop.
const {chromium}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const p6=process.argv.includes('--p6'),p5=process.argv.includes('--p5')
const dir=p6?'docs/p6/':p5?'docs/p5/':'docs/gpu/',large=process.argv.includes('--large')
const hook=`
window.bench=async (mode,count)=>{
 await texturesReady
 if(!gpu)throw Error('WebGL unavailable')
 const gl=gpu.canvas.getContext('webgl2'),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 if(!ext||/swiftshader|software|llvmpipe/i.test(renderer))throw Error('Hardware GPU timer unavailable on '+renderer)
 if(mode==='demo'||mode==='full'){
  fineRoom=true
  const camera=[X,Y,Z,yaw,pitch]
  items=items.filter(o=>getRoom(o.x,o.y)!==9&&!products.has(o.type))
  items.push({type:piano,x:4680,y:4720,r:0,mat:0,tint:null},
             {type:gaming,x:5990,y:3940,r:0,mat:0,tint:null})
  applyPieces()
  for(const o of items.slice(-2))if(!allowed(o,obstacleList(o)))throw Error('Invalid product layout '+o.type)
  await Promise.all([loadBundle('products'),loadBundle('room')])
  if(!bundles.products.asset)throw Error('Missing products')
  if(!count){
   build()
   const examples=[]
   for(const [x,y,z,a,p] of [[5270,2200,1440,-2,-.33],[5390,3020,1170,-24,-.36],[5480,2600,1100,21,-.31]]){
    X=x;Y=y;Z=z;yaw=a*PI/180;pitch=p;paint(false)
    examples.push(gpu.canvas.toDataURL().split(',')[1])
   }
   ;[X,Y,Z,yaw,pitch]=camera
   return {examples,plan:snapshot()}
  }
  fineSet=true;fineSofa=true
  await Promise.all([loadSofa(),loadBundle('set')])
  if(!bundles.set.asset||!sofaAsset)throw Error('Incomplete model library')
  build()
 }
 if(mode==='room'){
  fineRoom=true
  await loadBundle('room')
  build()
  if(!bundles.room.asset)throw Error('Missing room pack')
 }
 if(mode==='detail'){
  fineSet=true
  await loadSet()
  if(!setAsset)throw Error('Missing Blender pack')
 }
 if(mode==='studio'){
  go(spots.findIndex(v=>v[0]==='工作室 · 窗边回看'))
  if(X!==5270||Y!==2200||!fineRoom||!fineSet||!fineSofa)throw Error('Studio view unavailable')
 }
 const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 while(tick)await raf()
 if(${large})frameBudget=1250000
 const camera=[X,Y,Z,yaw,pitch,role,$('fov').value,theme,scene,frameBudget]
 const images=[]
 if(mode==='showcase'){
  // Runs after timing with the same full model set on both pages.
  const chair=items.find(o=>o.type===gaming),originalX=chair.x
  const save=()=>{paint(false);images.push(gpu.canvas.toDataURL().split(',')[1])}
  X=5270;Y=2200;Z=1230;yaw=-2*PI/180;pitch=-.36
  save()
  const at=(i,j)=>4*(j*150+i)
  const sample=()=>typeof transfer==='undefined'?null:Array.from(transfer.slice(at(54,39),at(54,39)+4))
  const change=(x,tint)=>{
   chair.x=x;chair.tint=tint;applyPieces()
   if(!allowed(chair,obstacleList(chair)))throw Error('Chair overlap')
   build()
   return sample()
  }
  const neutral=sample(),baseAO=occlusion.slice()
  const red=change(originalX,'#bd412c')
  save()
  const blue=change(originalX,'#207caa')
  const moved=change(originalX-650,'#207caa')
  save()
  const changedAO=occlusion.some((v,i)=>Math.abs(v-baseAO[i])>.02)
  const reset=change(originalX,null)
  if(!changedAO||occlusion.some((v,i)=>v!==baseAO[i]))throw Error('Stale contact shadows')
  if(red&&(!(red[0]>blue[0]&&blue[2]>red[2])||blue[3]===moved[3]||String(neutral)!==String(reset)))
   throw Error('Unexpected transfer '+JSON.stringify({neutral,red,blue,moved,reset}))
  X=10040;Y=4370;Z=1550;yaw=255*PI/180;pitch=-.34;save()
  X=9630;Y=5530;yaw=331*PI/180;pitch=-.22
  $('scene').selectedIndex=2;lighting();build();save()
  if(red){
   $('scene').selectedIndex=0
   X=10040;Y=4370;Z=1550;yaw=215*PI/180;pitch=-.49
   for(const hour of [7,9,12,15,17,18]){
    pref.sunHour=hour;relight();save()
   }
  }
  return {images,checks:{neutral,red,blue,moved,reset,changedAO}}
 }
 if(!count){
  const views=${p5}?
   [[10040,4370,255,-.34],[9630,5530,331,-.22],[3330,3410,242,-.38],[9630,6180,103,-.15],[9600,5600,330,-.20,2]]:
   [[10040,4370,255,-.34],[10100,2220,315,-.55],[9750,5530,329,-.41]]
  for(const [x,y,a,p,light=0] of views){
   if(light!==scene){$('scene').selectedIndex=light;lighting();gpu.light()}
   X=x;Y=y;yaw=a*PI/180;pitch=p;paint(false)
   images.push(gpu.canvas.toDataURL().split(',')[1])
   paint(true)
   images.push(gpu.canvas.toDataURL().split(',')[1])
  }
  if(scene!==camera[8]){$('scene').selectedIndex=camera[8];lighting();gpu.light()}
  ;[X,Y,Z,yaw,pitch]=camera
  return images
 }
 const frames=[],queries=[]
 gl.getParameter(ext.GPU_DISJOINT_EXT)
 let prev
 for(let i=-20;i<=count;i++){
  const time=await raf()
  if(i>0)frames.push(time-prev)
  prev=time
  yaw=camera[3]+(mode==='studio'?17:63)*Math.sin(2*PI*i/count)*PI/180
  X=camera[0]+160*Math.sin(4*PI*i/count)
  if(i===count)break
  if(i>=0){queries.push(gl.createQuery());gl.beginQuery(ext.TIME_ELAPSED_EXT,queries[i])}
  paint(true)
  if(i>=0)gl.endQuery(ext.TIME_ELAPSED_EXT)
 }
 const size=[gl.drawingBufferWidth,gl.drawingBufferHeight]
 ;[X,Y,Z,yaw,pitch]=camera
 for(let i=0;!gl.getQueryParameter(queries[count-1],gl.QUERY_RESULT_AVAILABLE);i++){
  if(i>120)throw Error('GPU timer timeout')
  await raf()
 }
 if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU disjoint')
 const ms=queries.map(q=>{
  const value=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(q)
  return value
 })
 return {renderer,camera,size,frames,ms}
}
`
const percentile=(list,p)=>+list.slice().sort((a,b)=>a-b)[Math.ceil(list.length*p)-1].toFixed(2)
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const errors=[],pages=[],results=[],n=Number(process.env.FRAMES||120),runs=Number(process.env.RUNS||4)
 try{
  const frozen=id=>require('node:zlib').gunzipSync(fs.readFileSync('tests/fixtures/p'+id+'.html.gz')).toString()
  const pair=p6?[frozen(5),fs.readFileSync('index.html','utf8')]:p5?[frozen(4),frozen(5)]:[fs.readFileSync(process.argv[2],'utf8'),frozen(4)]
  for(const [i,file] of pair.entries()){
   const page=await browser.newPage({viewport:large?{width:1600,height:1000}:{width:1100,height:780},deviceScaleFactor:1})
   const html=file.replace(/\$\('enter'\).click\(\)\s*\}\)\(\);/,()=>hook+"\n$('enter').click()\n})();")
   let bytes=0
   const maps=[]
   page.on('pageerror',e=>{console.log('Page error',e.message);errors.push(e.message)})
   page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,280))})
   await page.route('**/*',r=>{
    const asset=new URL(r.request().url()).pathname.slice(1)
    if(asset==='assets/Room-indirect.png'||/^assets\/(materials\/[a-z0-9_-]+\.webp|[a-zA-Z0-9-]+\.glb)$/.test(asset)){
     bytes+=fs.statSync(asset).size
     maps.push(asset)
     return r.fulfill({path:asset})
    }
    return r.fulfill({contentType:'text/html',body:html})
   })
   await page.goto('http://house.test/')
   await page.waitForFunction(()=>window.bench&&document.querySelector('#textureStatus').textContent)
   pages.push(page)
   assert.equal(maps.length,p6?9:p5?8+i:i===0?16:8)
   if(p6||p5&&i)assert.ok(await page.evaluate(()=>document.getElementById('giInfo').textContent.includes('Cycles')))
   if(i)assert.ok(maps.slice(0,4).every(f=>!f.includes('-nr.')))
   results.push({name:'P'+((p6?5:p5?4:3)+i),bytes,maps,rounds:[]})
  }
  const run=async(i,mode,count)=>{
   await pages[i].bringToFront()
   return pages[i].evaluate(([m,n])=>window.bench(m,n),[mode,count])
  }
  for(let r=0;r<runs;r++)for(const i of r%2?[1,0]:[0,1]){
   const data=await run(i,'base',n)
   results[i].rounds.push(data)
   const first=results[0].rounds[0]
   for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],first[k])
   assert.ok(percentile(data.ms,.5)>0)
   console.log(r,results[i].name,data.renderer,data.size,percentile(data.ms,.5),percentile(data.frames,.95))
  }
  if(p5){
   const data=await run(1,'room',n)
   assert.deepEqual(data.camera,results[0].rounds[0].camera)
   results.push({name:'P5 + Blender',bytes:results[1].bytes+fs.statSync('assets/Residence-detail.glb').size,rounds:[data]})
   await pages[1].evaluate(()=>{document.getElementById('roomMode').selectedIndex=0
    document.getElementById('roomMode').dispatchEvent(new Event('change'))})
  }
  if(p6){
   for(const [mode,name] of [['full','全模型'],['studio','工作室近景']]){
    const start=results.length
    for(let i=0;i<2;i++){
     const data=await run(i,mode,n)
     const bytes=results[i].bytes+['Residence','Products','Furniture','Sofa-2800'].reduce((n,id)=>n+fs.statSync('assets/'+id+'-detail.glb').size,0)
     results.push({name:results[i].name+' · '+name,bytes,rounds:[data]})
     for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],results[start].rounds[0][k])
    }
   }
   if(!large&&process.argv.includes('--images'))for(let i=0;i<2;i++){
    const {images,checks}=await run(i,'showcase',0)
    assert.equal(new Set(images).size,i?11:5)
    results[i].checks=checks
    images.forEach((img,j)=>fs.writeFileSync(dir+'p'+(5+i)+'-'+j+'.png',Buffer.from(img,'base64')))
   }
  }else if(!large&&process.argv.includes('--images')){
   const checks=[]
   let reference
   for(const [i,mode] of [[0,'base'],[1,'base'],[1,p5?'room':'detail']]){
    const imgs=await run(i,mode,0)
    if(!i)reference=imgs
    if(i&&mode==='base')for(const [j,img] of imgs.entries()){
     const diff=await pages[i].evaluate(async pair=>{
      const pixels=await Promise.all(pair.map(async source=>{
       const el=new Image()
       el.src='data:image/png;base64,'+source
       await el.decode()
       const c=document.createElement('canvas')
       c.width=el.width;c.height=el.height
       const ctx=c.getContext('2d')
       ctx.drawImage(el,0,0)
       return ctx.getImageData(0,0,c.width,c.height).data
      }))
      let sum=0,max=0
      for(let j=0;j<pixels[0].length;j++)if(j%4!==3){
       const d=Math.abs(pixels[0][j]-pixels[1][j])
       sum+=d;max=Math.max(max,d)
      }
      return {max,mean:sum/(pixels[0].length*.75)}
     },[reference[j],img])
     checks.push({view:Math.floor(j/2),moving:!!(j%2),...diff})
    }
    imgs.forEach((img,j)=>{
     if(j%2===0)fs.writeFileSync(dir+(mode==='base'?results[i].name.toLowerCase():mode)+'-'+j/2+'.png',Buffer.from(img,'base64'))
    })
   }
   results[1].checks=checks
   console.log(checks)
   if(p5){
    const {examples,plan}=await run(1,'demo',0)
    fs.writeFileSync(dir+'studio.json',JSON.stringify(plan,null,2)+'\n')
    examples.forEach((img,i)=>fs.writeFileSync(dir+'product-'+i+'.png',Buffer.from(img,'base64')))
   }else results.push({name:'P4 + Blender',bytes:results[1].bytes+fs.statSync('assets/Furniture-detail.glb').size,rounds:[await run(1,'detail',n)]})
  }
  if(p5){
   const data=await run(1,'full',n)
   assert.deepEqual(data.camera,results[0].rounds[0].camera)
   const bytes=results[1].bytes+['Residence','Products','Furniture','Sofa-2800'].reduce((n,id)=>n+fs.statSync('assets/'+id+'-detail.glb').size,0)
   results.push({name:'P5 · 全部模型',bytes,rounds:[data]})
   const close=await run(1,'studio',n)
   assert.deepEqual(close.size,data.size)
   results.push({name:'P5 · 工作室近景',bytes,rounds:[close]})
  }
  for(const entry of results){
   const ms=entry.rounds.flatMap(r=>r.ms),dt=entry.rounds.flatMap(r=>r.frames)
   entry.summary={gpu50:percentile(ms,.5),gpu95:percentile(ms,.95),frame50:percentile(dt,.5),frame95:percentile(dt,.95),fps:+(dt.length*1000/dt.reduce((a,b)=>a+b)).toFixed(1)}
   console.log(entry.name,entry.bytes,entry.summary)
  }
  assert.deepEqual(errors,[])
  if(large||process.argv.includes('--images'))fs.writeFileSync(dir+(large?'large.json':'benchmark.json'),JSON.stringify({chrome:browser.version(),results},null,1)+'\n')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

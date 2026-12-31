// Run at the project root with Playwright and GPU-enabled Chrome. Assets stay on disk.
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {gunzipSync}=require('node:zlib')
const recent=process.argv.includes('--p22.4')
const compare=process.argv.includes('--p22.6')
const dims=compare||process.argv.includes('--p22.5')
const dir=compare?'docs/p22.6':dims?'docs/p22.5':recent?'docs/p22.4':'docs/p22.2'
const frames=Number(process.env.FRAMES||120)
const measure=async (view,count,enabled)=>{
 const walk=view==='walk'||view==='fine'
 if(walk){
  await texturesReady
  await Promise.all([indirectRequest,sofaRequest,...Object.values(bundles).map(b=>b.request)])
  if(!gpu)throw Error('No hardware walkthrough')
 }
 const gl=walk?gpu.canvas.getContext('webgl2'):view==='iso'&&typeof plate!=='undefined'?plate.gl:null
 const ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2')
 const device=gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 if(gl&&(!ext||/swiftshader|software|llvmpipe/i.test(device)))throw Error('No hardware timer on '+device)
 const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 if(walk)while(tick)await raf()
 const camera=walk?[X,Y,Z,yaw,pitch,frameBudget]:[a,p,zoom]
 const intervals=[],queries=[],js=[],labels=[]
 const annotate=enabled===null?null:sizeLabels
 let labelTime=0
 if(enabled!==null)sizeLabels=(...args)=>{
  const start=performance.now()
  annotate(...args)
  labelTime+=performance.now()-start
 }
 if(enabled!==null){
  if(measureKeys.length!==6||measureKeys.some(k=>measurements[k]!==enabled))throw Error('Dimension switches changed')
  if(view==='iso'&&!gl)throw Error('No axon GPU')
 }
 if(!walk&&enabled===null)drag=[0,0,a,p,0,0]
 if(gl)gl.getParameter(ext.GPU_DISJOINT_EXT)
 let prev
 for(let i=-24;i<=count;i++){
  const now=await raf()
  if(i>0)intervals.push(now-prev)
  prev=now
  if(i===count)break
  const angle=2*Math.PI*i/count
  if(walk){
   yaw=camera[3]+1.1*Math.sin(angle)
   X=camera[0]+160*Math.sin(2*angle)
  }else if(view==='iso')a=camera[0]+.45*Math.sin(angle)
  else dx=50*Math.sin(angle)
  if(gl&&i>=0){
   queries.push(gl.createQuery())
   gl.beginQuery(ext.TIME_ELAPSED_EXT,queries[i])
  }
  const start=performance.now()
  labelTime=0
  if(walk)paint(true)
  else render()
  if(i>=0){js.push(performance.now()-start);labels.push(labelTime)}
  if(gl&&i>=0)gl.endQuery(ext.TIME_ELAPSED_EXT)
 }
 if(enabled!==null)sizeLabels=annotate
 const size=gl?[gl.drawingBufferWidth,gl.drawingBufferHeight]:[c.width,c.height]
 if(gl){
  for(let n=0;!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);n++){
   if(n>180||gl.isContextLost())throw Error('GPU interrupted')
   await raf()
  }
  if(gl.getParameter(ext.GPU_DISJOINT_EXT)||gl.getError()!==gl.NO_ERROR)throw Error('Invalid GPU timing')
 }
 const ms=queries.map(q=>{
  const value=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(q)
  return value
 })
 if(enabled!==null){
  if(walk){
   const layer=$('measureWalk')
   if(layer.hidden===enabled||enabled&&!layer.getContext('2d').getImageData(0,0,layer.width,layer.height).data.some(Boolean))throw Error('Missing walkthrough overlay')
  }else if(!!document.querySelector('#directTools button:not([hidden])')!==enabled)throw Error('Unexpected dimensions on '+view)
 }
 if(walk)[X,Y,Z,yaw,pitch]=camera
 else{drag=null;dx=0;a=camera[0];render()}
 return {view,device,camera,size,intervals,ms,js,labels}
}
const pct=(v,n)=>v.length?+v.slice().sort((a,b)=>a-b)[Math.ceil(v.length*n)-1].toFixed(2):null
async function main(){
 fs.mkdirSync(dir,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const rows=[],errors=[],viewport={width:1440,height:900}
 try{
  const current=fs.readFileSync('index.html','utf8')
  const baseline=dims&&require('./static.cjs').previous()
  const files=[dims?baseline.html:gunzipSync(fs.readFileSync(recent?'tests/fixtures/p22.3.html.gz':'tests/fixtures/p22.1.html.gz')).toString(),dims&&!compare?baseline.html:current]
  const pages=[]
  for(const [i,file] of files.entries()){
   const page=await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'reduce'})
   const marker=file.includes('app/studio.js')?'/* src/start.js */':"if(new URLSearchParams(location.search).has('classic')){"
   const patch=js=>js.replace(marker,()=> 'window.measureRoute='+measure.toString()+'\n'+
    (dims?'window.washerView=()=>{X=6270;Y=602;Z=1550;yaw=-PI/2;pitch=-.43;invalidate()}\n':'')+
    'window.loadFine=async()=>{fineRoom=fineSet=fineSofa=true;await Promise.all([loadSofa(),...requiredBundles(snapshot()).map(loadBundle)]);build()}\n'+marker)
   const assets=new Set()
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
   await page.route('**/*',r=>{
    if(dims&&(!compare||!i)){
     const file=new URL(r.request().url()).pathname
     if(file==='/app/studio.js')return r.fulfill({contentType:'application/javascript',body:patch(baseline.js)})
     if(file==='/app/workspace.css')return r.fulfill({contentType:'text/css',body:baseline.css})
    }
    const mod=require('./static.cjs')(r,patch)
    if(mod)return mod
    const path=new URL(r.request().url()).pathname.slice(1)
    if(/^assets\/(materials\/[a-z0-9_-]+\.webp|[a-zA-Z0-9-]+\.(glb|png))$/.test(path)){
     assets.add(path)
     return r.fulfill({path})
    }
    return r.fulfill({contentType:'text/html',body:patch(file)})
   })
   await page.goto('http://home.test/')
   await page.waitForFunction(()=>studio?.labels.length===8)
   if(i||dims){
    await page.waitForFunction(()=>!!axonPick&&!$('qualityNote').textContent)
    assert.ok(['Residence','Furniture','Sofa-2800'].every(f=>assets.has('assets/'+f+'-detail.glb')))
   }
   assert.equal(await page.evaluate(()=>localStorage.length),0)
   if(dims)await page.evaluate(enabled=>{
    for(const k of measureKeys)measurements[k]=enabled
    syncMeasures();render()
   },compare||!!i)
   pages.push(page)
  }
  async function paired(view){
   const raw=[[],[]]
   for(const i of [0,1,1,0]){
    const page=pages[i]
    await page.bringToFront()
    const data=await page.evaluate(args=>window.measureRoute(...args),[view,frames,dims?compare||!!i:null])
    raw[i].push(data)
   }
   assert.deepEqual(raw[0][0].camera,raw[1][0].camera)
   for(const run of raw.flat()){
    assert.deepEqual(run.camera,raw[0][0].camera)
    assert.deepEqual(run.size,raw[0][0].size)
    if(view==='walk'||view==='fine'||dims)assert.equal(run.device,raw[0][0].device)
   }
   for(const [i,samples] of raw.entries()){
    const {device,camera,size}=samples[0]
    const all=k=>samples.flatMap(s=>s[k])
    const times=all('intervals'),ms=all('ms'),js=all('js')
    const row={view,version:compare?(i?'P22.6':'P22.5'):dims?(i?'all-on':'all-off'):'P22.'+(i+(recent?3:1)),device,camera,size,frames:times.length,
     fps:+(times.length*1000/times.reduce((a,b)=>a+b)).toFixed(1),frameP95:pct(times,.95),
     labelMedian:pct(all('labels'),.5),labelP95:pct(all('labels'),.95),gpuMedian:pct(ms,.5),gpuP95:pct(ms,.95),jsMedian:pct(js,.5),jsP95:pct(js,.95)}
    console.log(JSON.stringify(row))
    rows.push(row)
   }
  }
  async function shots(name){
   for(const [i,page] of pages.entries()){
    await page.bringToFront()
    await page.waitForTimeout(300)
    await page.screenshot({path:dir+'/'+name+(i?'-after':'-before')+'.png'})
   }
  }
  await shots('iso')
  if(!dims){
   for(const p of pages)await p.evaluate(()=>{a=-.53;p=.82;render()})
   await shots('day')
   for(const page of pages)await page.click('#cycleScene')
   await shots('warm')
   for(const page of pages)await page.evaluate(()=>{$('scene').value='0';lighting();studio.syncView()})
  }
  await paired('iso')
  for(const page of pages)await page.click('[data-view-to=plan]')
  await shots('plan')
  await paired('plan')
  if(!dims){
   for(const page of pages)await page.evaluate(()=>{for(const k in measurements)measurements[k]=true;draw()})
   await shots('dimensions')
  }
  for(const page of pages){
   if(!dims)await page.evaluate(()=>{for(const k in measurements)measurements[k]=false})
   await page.click('[data-view-to=enter]')
   await page.waitForFunction(()=>$('textureStatus').textContent)
  }
  if(dims)await shots('walk')
  await paired('walk')
  for(const page of pages)await page.evaluate(()=>window.loadFine())
  await paired('fine')
  if(dims){
   const page=pages[compare?1:0]
   await page.bringToFront()
   await page.setViewportSize({width:834,height:960})
   await page.evaluate(()=>{for(const k of measureKeys)measurements[k]=false;syncMeasures();window.washerView()})
   await page.locator('#walkcanvas').click()
   await page.locator('.turnGrip').waitFor({state:'visible'})
   assert.equal(await page.innerText('#propTitle'),'洗衣机')
   await page.screenshot({path:dir+'/handle.png'})
   await page.getByRole('button',{name:/洗衣机 · 宽/}).click()
   await page.screenshot({path:dir+'/input.png'})
   if(compare){
    // Isolated geometry for a deterministic end-to-end clearance edit.
    await page.press('#measureValue','Escape')
    await page.keyboard.press('Escape')
    await page.setViewportSize({width:1000,height:760})
    await page.click('[data-view-to=plan]')
    await page.evaluate(()=>{
     items=[8200,9500].map(x=>({x,y:3400,type:'茶几',size:[500,450,380],r:0,mat:0,tint:null}))
     applyPieces();zoom=1.7;dx=-230;dy=-140
     inspectOverview({owner:items[0]})
    })
    await page.click('#gapLines')
    const gap=page.locator('#directTools button[title^="东侧 · 距 茶几"]:visible')
    await gap.waitFor()
    await page.screenshot({path:dir+'/gap.png'})
    await gap.click()
    await page.fill('#measureValue','650.25')
    await page.press('#measureValue','Enter')
    assert.deepEqual(await page.evaluate(()=>items.map(o=>o.x)),[8349.75,9500])
   }
  }
  assert.deepEqual(errors,[])
  fs.writeFileSync(dir+'/hardware.json',JSON.stringify({viewport,chrome:browser.version(),order:'ABBA',rows},null,2)+'\n')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})


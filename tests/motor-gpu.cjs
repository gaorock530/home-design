const {chromium}=require('playwright')
const fs=require('fs'),assert=require('node:assert/strict')
const out=process.argv[2],base=process.argv[3]||process.cwd()
if(out)fs.mkdirSync(out,{recursive:true})
const hook=`
window.smoke=async kind=>{
 const desk=kind==='Wing'
 const o={type:desk?activeNames.Wing:g513,x:8750,y:3900,mat:0,tint:null,r:0}
 items=[o];dress=blankDress();palette(theme)
 window.liftSamples=[]
 if(desk){
  const book={type:'书籍',x:8750,y:3900,z:0,power:100,angle:0}
  if(fitOrnament(book,null,'table').issue||!book.mount)throw Error('Book not mounted')
  dress.added.push(book)
  palette(theme)
 }
 await Promise.all([loadBundle(desk?'activeSet':'recliners'),texturesReady])
 if(active){
  X=8400;Y=1900;Z=1320;yaw=.15;pitch=-.38
  build()
  gpu.render(1280,800,false)
 }else draw()
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 const view=active?gpu:plate,key=active?'render':'paint',original=view[key]
 const gl=active?gpu.canvas.getContext('webgl2'):plate.gl
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const device=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 if(!ext||/swiftshader|software|llvmpipe/i.test(device))throw Error('No hardware timer on '+device)
 const queries=[]
 gl.getParameter(ext.GPU_DISJOINT_EXT)
 view[key]=function(...args){
  if(!motorFrame||active&&!args[2])return original.apply(this,args)
  const query=gl.createQuery()
  gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
  try{return original.apply(this,args)}
  finally{gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(query)}
 }
 inspect(o)
 const set=(id,n)=>{const el=$(id);el.value=n;el.dispatchEvent(new window.Event('input',{bubbles:true}))}
 if(desk)set('deskHeight',1220)
 else{set('legL',92);set('legR',30);set('backR',70);set('backL',26)}
 let frames=0,samples=[]
 const time=[]
 do{
  time.push(await new Promise(r=>requestAnimationFrame(r)));frames++
  if(motorSample)samples.push(desk?motorSample.size[2]:motorSample.recline?.[0])
 }while(motorFrame&&frames<320)
 view[key]=original
 if(!queries.length)throw Error('No motor renders')
 for(let i=0;!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);i++){
  if(i>=120||gl.isContextLost())throw Error('GPU timer timeout')
  await new Promise(r=>requestAnimationFrame(r))
 }
 if(gl.getError()||gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Invalid GPU run')
 const gpuMs=queries.map(query=>{
  const t=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(query)
  return t
 }).sort((a,b)=>a-b)
 const delays=time.slice(1).map((t,i)=>t-time[i]).sort((a,b)=>a-b)
 return {device,gpuFrames:gpuMs.length,gpuMedian:gpuMs[Math.ceil(gpuMs.length*.5)-1],gpu95:gpuMs[Math.ceil(gpuMs.length*.95)-1],frames,loads:window.liftSamples.length,over25ms:delays.filter(ms=>ms>25).length,p95Ms:delays[Math.ceil(delays.length*.95)-1],medianMs:delays[Math.floor(delays.length/2)],maxMs:delays.at(-1),first:samples[0],last:samples.at(-1),view:!!sceneMotor,info:$('motorInfo').textContent,gpu:!!gpu,mode}
}
window.isRestored=()=>!sceneMotor&&!motorFrame&&!motorSample&&!localStorage.getItem('tianqiong.floor2.plan.v1')
window.shot=()=>{gpu.render(1280,800,false);return gpu.canvas.toDataURL().split(',')[1]}
`
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  const p=await b.newPage({viewport:{width:1340,height:1050},reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>{console.error(e.stack.slice(0,520));errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,165))})
  await p.route('**/*',r=>{
   const name=new URL(r.request().url()).pathname.slice(1)||'index.html'
   if(!/^(index\.html|(?:app|assets)\/[\w./-]+)$/.test(name))return r.abort()
   const file=require('node:path').join(base,name)
   if(name!=='app/studio.js')return r.fulfill({path:file})
   const js=fs.readFileSync(file,'utf8').replace('/* src/start.js */',()=>hook+'\n;')
    .replace('const data=pos.data','if(window.liftSamples)window.liftSamples.push([dz,pos.getZ(first)-span.z[0]]);const data=pos.data')
   return r.fulfill({contentType:'text/javascript',body:js})
  })
  await p.goto('http://home.test/',{timeout:90000})
  await p.waitForSelector('#roomList button')
  await p.waitForFunction(()=>document.querySelector('#viewLoad').getAttribute('aria-busy')==='false')
  console.log('readyMs',await p.evaluate(()=>performance.now()))
  await p.click('[data-view-to=iso]')
  await p.waitForTimeout(1200)
  for(const mode of ['iso','walk']){
   if(mode==='walk'){
    await p.click('[data-view-to=enter]')
    await p.waitForFunction(()=>document.body.classList.contains('walking'))
    await p.waitForTimeout(1200)
   }
   for(const kind of ['sofa','Wing']){
    const state=await p.evaluate(k=>smoke(k),kind)
    console.log(kind,state)
    assert.ok(state.gpuFrames>0&&state.gpuMedian>0&&state.gpu95>=state.gpuMedian)
    await p.waitForTimeout(370)
    if(out&&mode==='walk'){
     fs.writeFileSync(out+'/'+kind+'-live.png',Buffer.from(await p.evaluate(()=>shot()),'base64'))
     await p.locator('#property').screenshot({path:out+'/'+kind+'-property.png'})
    }
    await p.click('#propClose')
    await p.waitForFunction(()=>isRestored())
    if(kind==='Wing'&&(!process.argv[3]||state.loads)){
     const heights=await p.evaluate(()=>liftSamples)
     assert.ok(heights.length>10&&heights.every(([dz,z])=>Math.abs(dz-z)<.001),'mounted vertex drift')
     assert.ok(heights.some(([dz])=>dz>0&&dz<470)&&heights.some(([dz])=>dz===470)&&heights.at(-1)[0]===0)
    }
    assert.ok(state.view&&state.first<state.last&&state.frames>10&&state.last===(kind==='Wing'?1220:92))
   }
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

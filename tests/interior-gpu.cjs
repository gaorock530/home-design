// Reproduce with a local preview, Chrome on macOS and Playwright.
// Both builds use the same camera path and fixed drawing buffer.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const out=process.argv[2]||'docs/p22.14'
const base=process.env.BASE||'5fa67db'
fs.mkdirSync(out,{recursive:true})
const hook=`
window.testCase=()=>{
 items=[{type:'定制橱柜',x:8660,y:4600,r:0,mat:1,tint:null,size:[3260,620,900],
  cabinet:{bays:['洗碗机','水槽 780','烤箱','燃气灶'],shelves:1}}]
 dress=blankDress()
 dress.ceilings=[{room:getRoom(8440,3320),style:'回形吊顶',kind:'筒灯',edge:300,drop:150,rows:2,cols:3,kelvin:4000,power:75,strip:40}]
 palette(theme);draw()
}
window.walkPosition=()=>[X,Y]
window.testLeaves=()=>{
 const o=items[0]
 o.cabinet.bays=['柜门','抽屉','柜门']
 palette(theme);build();inspect(o)
 const frames=window.openFrames=[]
 const swing=gpu.swing
 gpu.swing=(owner,amount)=>{
  const rig=M.B.find(b=>b.rig).rig
  frames.push(amount(rig))
  return swing(owner,amount)
 }
}
window.testCamera=(ceiling=false)=>{
 X=8660;Y=ceiling?2130:2550;Z=ceiling?1560:1510;yaw=0;pitch=ceiling?.34:-.41
 invalidate()
}
window.runWalk=async()=>{
 if(!gpu)throw Error("Walkthrough lost hardware acceleration")
 const gl=gpu.canvas.getContext('webgl2'),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const device=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 if(!ext||/swiftshader|software|llvmpipe/i.test(device))throw Error('No hardware timer on '+device)
 const queries=[],times=[],frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 await texturesReady
 while(tick)await frame()
 gl.getParameter(ext.GPU_DISJOINT_EXT)
 for(let i=-24;i<=96;i++){
  const time=await frame()
  const angle=i*Math.PI/48
  X=8660+600*Math.sin(angle);Y=2440+140*Math.cos(angle);Z=1510;yaw=-.22*Math.sin(angle);pitch=-.4
  if(i>=0)times.push(time)
  if(i===96)break
  if(i>=0){
   const q=gl.createQuery()
   gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
   queries.push(q)
  }
  gpu.render(960,600,true)
  if(i>=0)gl.endQuery(ext.TIME_ELAPSED_EXT)
 }
 for(let n=0;!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);n++){
  if(n>200)throw Error('GPU timer timeout')
  await frame()
 }
 if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU disjoint')
 const gpuMs=queries.map(q=>{
  const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(q);return ms
 })
 const frameMs=times.slice(1).map((t,i)=>t-times[i])
 return {device,gpuMs,frameMs,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],faces:mesh.length}
}
`
const read=(build,file)=>build==='before'?execFileSync('git',['show',base+':'+file],{maxBuffer:16000000}):fs.readFileSync(file)
function summarize(entries){
 const all=name=>entries.flatMap(e=>e[name]).sort((a,b)=>a-b)
 const quant=(name,p=.5)=>+all(name)[Math.ceil(p*all(name).length)-1].toFixed(2)
 const a=all('frameMs')
 return {openMs:quant('openMs'),enterMs:quant('enterMs'),repeatMs:quant('repeatMs'),gpuMs:quant('gpuMs'),gpu95:quant('gpuMs',.95),
 frame95:quant('frameMs',.95),fps:+(1000*a.length/a.reduce((s,t)=>s+t)).toFixed(2)}
}
async function sample(browser,build,capture){
 const p=await browser.newPage({viewport:{width:1220,height:820}})
 try{
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  for(const [file,contentType] of [['index.html','text/html'],['app/ui/controls.js','text/javascript'],['app/render/interior.js','text/javascript'],['app/studio.js','text/javascript'],['app/workspace.css','text/css'],['assets/Fittings-detail.glb','model/gltf-binary']]){
   let body=read(build,file)
   if(file==='app/studio.js')body=body.toString().replace('/* src/start.js */',()=>hook+'\n;')
   await p.route('**/'+file+'*',r=>r.fulfill({contentType,body}))
  }
  const ready=()=>p.waitForFunction(()=>getComputedStyle(document.querySelector('#viewLoad')).visibility==='hidden',undefined,{timeout:60000})
  const tick=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await p.goto('http://127.0.0.1:8186/index.html',{waitUntil:'domcontentloaded',timeout:60000})
  await ready()
  const openMs=await p.evaluate(()=>performance.now())
  await p.evaluate(()=>testCase())
  await tick();await ready()
  const enter=()=>p.evaluate(()=>{document.querySelector('[data-view-to=enter]').click();return performance.now()})
  const start=await enter()
  await ready()
  const enterMs=await p.evaluate(t=>performance.now()-t,start)
  const stats=await p.evaluate(()=>runWalk())
  assert.deepEqual(stats.buffer,[960,600])
  assert.ok(stats.gpuMs.every(n=>n>0))
  await p.click('[data-view-to=iso]');await ready()
  const repeat=await enter()
  await ready()
  const repeatMs=await p.evaluate(t=>performance.now()-t,repeat)
  if(capture){
   await p.evaluate(()=>testCamera());await tick()
   await p.screenshot({path:out+'/'+build+'.png'})
   if(build==='after'){
    const [x,y]=await p.evaluate(()=>walkPosition())
    await p.keyboard.press('w')
    await p.waitForFunction(([x,y])=>Math.hypot(walkPosition()[0]-x,walkPosition()[1]-y)>1,[x,y])
    await p.click('[data-view-to=iso]');await ready()
    await p.click('[data-tool=sun]')
    await p.click('#manualLights')
    await p.selectOption('#lightScene',{index:2})
    await p.locator('#lightLevel').evaluate(el=>{el.value=37;el.dispatchEvent(new Event('input',{bubbles:true}))})
    await p.click('#ceilingPlan button[type=submit]')
    await p.selectOption('#lightScene',{index:2})
    await p.locator('#ceilingPlan').evaluate(el=>el.scrollIntoView({block:'start'}))
    await tick();await p.screenshot({path:out+'/lighting.png'})
    await enter();await ready()
    await p.evaluate(()=>testCamera(true));await tick()
    await p.screenshot({path:out+'/ceiling.png'})
    await p.evaluate(()=>{testCamera();testLeaves()})
    await p.locator('.openBay').first().click()
    await p.waitForFunction(()=>openFrames.at(-1)===1)
    assert.ok(await p.evaluate(()=>openFrames.some(t=>t>0&&t<1)))
    await p.locator('.travel').nth(1).evaluate(el=>{el.value=70;el.dispatchEvent(new Event('input',{bubbles:true}))})
    await tick()
    await p.locator('#caseDrawing').scrollIntoViewIfNeeded()
    await p.screenshot({path:out+'/cabinet.png'})
    await p.click('#propClose')
    await p.waitForFunction(()=>openFrames.at(-1)===0)
   }
  }
  assert.deepEqual(errors,[])
  return {build,openMs,enterMs,repeatMs,...stats}
 }finally{await p.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  const runs=[]
  for(const build of ['before','after','after','before','before','after','after','before','after','before']){
   const r=await sample(browser,build,runs.length<2)
   runs.push(r);console.log(build,r.device,summarize([r]))
  }
  assert.equal(new Set(runs.map(r=>r.device)).size,1)
  const before=summarize(runs.filter(r=>r.build==='before')),after=summarize(runs.filter(r=>r.build==='after'))
  console.log({before,after})
  fs.writeFileSync(out+'/gpu.json',JSON.stringify({base,chrome:browser.version(),before,after,runs},null,2)+'\n')
 }finally{await browser.close()}
})()

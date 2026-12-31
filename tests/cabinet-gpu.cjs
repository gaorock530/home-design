// With tools/preview.py running, exercise the real renderer with a cold, delayed model pack.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const hook=`
const firstFrames=[],originalPaint=paint
paint=function(...args){
 firstFrames.push({room:fineRoom,set:fineSet,sofa:fineSofa&&!!sofaAsset,
  models:requiredBundles(snapshot(true)).every(k=>!!bundles[k].asset),
  maps:currentMaps().every(m=>m?.images[1]),gpu:!!gpu})
 return originalPaint(...args)
}
window.readScene=()=>({active,accelerated:!!gpu,firstFrames,axon:!!axonPick,requests:!!entering,meshCount:mesh.filter(f=>f[7]?.type==='定制橱柜').length})
window.changeCase=()=>{
 items=[{type:'定制橱柜',x:8660,y:4600,r:0,mat:1,tint:null,size:[3260,620,900],
  cabinet:{bays:['洗碗机','水槽 780','烤箱','燃气灶'],shelves:1}}]
 palette(theme)
 if(active)build()
 else draw()
}
window.focusCase=()=>{X=8660;Y=2230;Z=1580;yaw=0;pitch=-.35;invalidate()}
window.rendererName=()=>plate.gl.getParameter(plate.gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
`
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  const p=await b.newPage({viewport:{width:1220,height:820}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/app/studio.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('app/studio.js','utf8').replace('/* src/start.js */',()=>hook+'\n;')}))
  let release
  const gate=new Promise(resolve=>release=resolve)
  await p.route('**/Sofa-2800-detail.glb',async r=>{await gate;await r.continue()})
  const busy=()=>p.locator('#viewLoad').getAttribute('aria-busy')
  const ready=()=>p.waitForSelector('#viewLoad',{state:'hidden'})
  const click=id=>p.click('[data-view-to='+id+']')
  await p.goto('http://127.0.0.1:8186/',{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.readScene&&document.body.classList.contains('studio'))
  assert.equal(await busy(),'true')
  assert.equal(await p.evaluate(()=>readScene().axon),false)
  await click('enter')
  await p.waitForFunction(()=>readScene().requests)
  await click('plan')
  await ready()
  assert.ok(await p.isVisible('.blueprint #cv'))
  await click('enter')
  await p.waitForFunction(()=>readScene().requests)
  const bar=()=>p.evaluate(()=>getComputedStyle($('viewLoad').querySelector('i'),'::after').transform)
  const a=await bar()
  await p.waitForTimeout(230)
  assert.notEqual(a,await bar())
  assert.equal(await busy(),'true')
  assert.deepEqual(await p.evaluate(()=>readScene().firstFrames),[])
  if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/loader.png'})
  release()
  await ready()
  const renderer=await p.evaluate(()=>rendererName())
  assert.doesNotMatch(renderer,/swiftshader|software|llvmpipe/i)
  const result=await p.evaluate(()=>readScene())
  assert.ok(result.active&&result.accelerated&&result.firstFrames.length&&Object.values(result.firstFrames[0]).every(Boolean))
  await p.evaluate(()=>changeCase())
  await ready()
  await p.evaluate(()=>focusCase())
  await p.waitForFunction(()=>readScene().meshCount>1000)
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/case.png'})
  assert.ok(await p.evaluate(()=>readScene().accelerated))
  const count=await p.evaluate(()=>readScene().meshCount)
  await click('iso')
  await ready()
  assert.equal(await p.evaluate(()=>readScene().axon),true)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({renderer,firstFrame:result.firstFrames[0],caseFaces:count,errors}))
 }finally{await b.close()}
})()

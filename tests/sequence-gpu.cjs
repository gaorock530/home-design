const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
// Run with tools/preview.py on port 8186. The profile belongs to Playwright.
const hook=`
window.runSteps=async()=>{
 const pair=[3800,2400].map((y,i)=>({type:activeNames.ChillDesk,x:8750,y,r:0,mat:0,tint:null,size:[1400,750,750],
 presets:[{linked:true,name:'依次升起',value:i?950:1050,timing:{step:i?1:2,delay:i?250:0,speed:i?200:100}}]}))
 items=pair;palette(theme)
 await loadBundle('activeSet')
 if(active)build();else draw()
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 const view=active?gpu:plate
 const gl=active?gpu.canvas.getContext('webgl2'):plate.gl
 const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 const frames=[],original=view.pose
 view.pose=function(o,draft,running){
  const done=original.call(view,o,draft,running)
  if(done&&running&&draft.size[2]>750)frames.push(pair.indexOf(o))
  return done
 }
 inspect(pair[0]);$('poseLibrary').open=true
 $('poseList').querySelector('button').click()
 await new Promise(resolve=>{function poll(){if(motorFrame)requestAnimationFrame(poll);else resolve()}poll()})
 view.pose=original
 return {renderer,sequence:[...new Set(frames)],phaseOne:frames.filter(i=>i===1).length,phaseTwo:frames.filter(i=>!i).length,
 result:items.map(o=>o.size[2]),status:$('motorInfo').textContent}
}
`
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  const p=await b.newPage({viewport:{width:1340,height:1050},reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/app/studio.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('app/studio.js','utf8').replace('/* src/start.js */',()=>hook+'\n;')}))
  for(const mode of ['iso','walk']){
   await p.goto('http://127.0.0.1:8186/')
   await p.waitForSelector('#roomList button')
   if(mode==='walk'){
    await p.click('[data-view-to=enter]')
    await p.waitForFunction(()=>document.body.classList.contains('walking'))
   }
   const data=await p.evaluate(()=>runSteps())
   console.log(mode,data)
   assert.doesNotMatch(data.renderer,/swiftshader|software|llvmpipe/i)
   assert.deepEqual(data.sequence,[1,0])
   assert.ok(data.phaseOne>0&&data.phaseTwo>0)
   assert.deepEqual(data.result,[1050,950])
   assert.match(data.status,/已联动/)
  }
  await p.goto('http://127.0.0.1:8186/docs/p22.11/index.html')
  const tabs=await p.locator('nav button').all()
  assert.equal(tabs.length,5)
  for(const button of tabs){
   await button.click()
   assert.equal(await p.evaluate(async()=>{await Promise.all(Array.from(document.images,el=>el.decode()));return document.images.length}),2)
  }
  await p.locator('input').press('ArrowRight')
  assert.equal(await p.locator('figure').evaluate(el=>el.style.getPropertyValue('--cut')),'51%')
  const {x,y,width,height}=await p.locator('input').boundingBox()
  await p.mouse.move(x+width*.51,y+height/2)
  await p.mouse.down()
  await p.mouse.move(x+width*.8,y+height/2,{steps:5})
  await p.mouse.up()
  assert.ok(await p.locator('figure').evaluate(el=>parseFloat(el.style.getPropertyValue('--cut'))>75))
  assert.deepEqual(errors,[])
  console.log('5 image pairs decoded, slider OK')
 }finally{await b.close()}
})()

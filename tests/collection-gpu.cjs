// Run from the project root with a saved copy of app/, assets/ and index.html.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const base=process.argv[2],capture=process.argv[3]
if(capture)fs.mkdirSync(capture,{recursive:true})
const hook=`
window.captureCollection=()=>{
 const images=[]
 for(const [y,z,heading,tilt] of [[2310,1390,0,-.4],[3790,1320,PI,-.38]]){
  X=8750;Y=y;Z=z;yaw=heading;pitch=tilt
  gpu.render(1280,800,false)
  images.push(gpu.canvas.toDataURL().split(',')[1])
 }
 // Isolate the oven for a close-up after all timings have been collected.
 items=[{...items.find(o=>o.type===fittingNames.Oven),x:8750,y:4100}]
 palette(theme);build()
 X=8840;Y=3240;Z=1200;yaw=-.13;pitch=-.12
 gpu.render(1280,800,false)
 images.push(gpu.canvas.toDataURL().split(',')[1])
 return images
}
window.measureCollection=async()=>{
 const names=[g513,...Object.values(activeNames),...Object.values(fittingNames)]
 const positions=[[8750,4290],[2100,4000],[7650,1950],[9950,1950],[5400,3000],
  [2400,8000],[3200,8000],[4250,8000],[5000,8000],[5900,8000]]
 items=names.map((type,i)=>({type,x:positions[i][0],y:positions[i][1],r:i===2||i===3?2:0,mat:0,tint:null}))
 dress=blankDress();palette(theme)
 await Promise.all([texturesReady,...requiredBundles(snapshot()).map(loadBundle)])
 build()
 const gl=gpu.canvas.getContext('webgl2'),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 if(!ext||/swiftshader|software|llvmpipe/i.test(renderer))throw Error('No hardware timer on '+renderer)
 const faces=items.map(o=>mesh.filter(f=>f[7]===o).length)
 const queries=[],frames=[],raf=()=>new Promise(r=>requestAnimationFrame(r))
 gl.getParameter(ext.GPU_DISJOINT_EXT)
 let prev
 const count=120
 for(let i=-30;i<=count;i++){
  const t=await raf()
  if(i>0)frames.push(t-prev)
  prev=t
  if(i===count)break
  const angle=2*PI*i/count
  X=8750+200*Math.sin(angle);Y=2960;Z=1460;yaw=angle;pitch=-.44
  if(i>=0){queries.push(gl.createQuery());gl.beginQuery(ext.TIME_ELAPSED_EXT,queries[i])}
  gpu.render(960,600,true)
  if(i>=0)gl.endQuery(ext.TIME_ELAPSED_EXT)
 }
 for(let i=0;!gl.getQueryParameter(queries[count-1],gl.QUERY_RESULT_AVAILABLE);i++){
  if(i>120||gl.isContextLost())throw Error('GPU query timeout')
  await raf()
 }
 if(gl.getError()||gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Invalid GPU run')
 const gpuMs=queries.map(q=>{
  const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(q)
  return ms
 })
 return {renderer,faces,...window.stats,gpuMs,frames}
}
`
async function measure(browser,version){
 const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion:'reduce'})
 try{
  const root=version==='before'?base:process.cwd()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
   const name=new URL(r.request().url()).pathname.slice(1)||'index.html'
   if(!/^(index\.html|(?:app|assets)\/[\w./-]+)$/.test(name))return r.abort()
   const file=path.join(root,name)
   if(name!=='app/studio.js')return r.fulfill({path:file})
   let js=fs.readFileSync(file,'utf8')
   if(version==='flat'){
    const webgl=/\/\* src\/render\/webgl.js \*\/[\s\S]+?(?=\/\* src\/lighting\/shadows.js)/
    js=js.replace(webgl,()=>fs.readFileSync(path.join(base,name),'utf8').match(webgl)[0])
   }
   js=js.replace('world.add(combined)', 'world.add(combined);window.stats={vertices:packed.count,bytes:packed.array.byteLength+(geo.index?.array.byteLength||0)}')
   return r.fulfill({contentType:'text/javascript',body:js.replace('/* src/start.js */',()=>hook+'\n;')})
  })
  await page.goto('http://home.test/')
  await page.waitForSelector('#roomList button')
  await page.click('[data-view-to=enter]')
  await page.waitForFunction(()=>document.body.classList.contains('walking'))
  const result=await page.evaluate(()=>measureCollection())
  if(capture){
   const images=await page.evaluate(()=>captureCollection())
   images.forEach((image,i)=>fs.writeFileSync(path.join(capture,version+'-'+i+'.png'),Buffer.from(image,'base64')))
  }
  assert.deepEqual(errors,[])
  assert.ok(result.bytes&&result.faces.every(n=>n>32)&&result.gpuMs.every(t=>t>0))
  return {version,...result}
 }finally{await page.close()}
}
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const runs=[]
 try{
  const order=capture?['before','after','after','before']:['before','flat','after','after','flat','before']
  for(const version of order){
   const result=await measure(browser,version)
   runs.push(result)
   console.error(version,result.vertices,result.bytes,result.renderer)
  }
  console.log(JSON.stringify({chrome:browser.version(),size:[960,600],runs},null,1))
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

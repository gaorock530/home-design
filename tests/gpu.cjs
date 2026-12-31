// NODE_PATH=... node tests/gpu.cjs path/to/P3.html [--images]
// Use --p5 instead of the P3 path to measure the bundled P4 baseline against P5.
// Use --p6 for a paired P5/P6 run including both fully furnished routes.
// --p7 replays frozen P6/P7. --p8 replays P7/P8.
// --p9 includes matching demolished layouts and a live-atlas isolation check.
// Replay the same orbit on hardware. No readPixels or screenshot in the timed loop.
const {chromium}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
// --p10 pairs P9/P10, with a separate angled wall and light stress scene.
// --p11 compares both layouts, including the furnished eight-building stress case.
// --p18 compares frozen P17 and P18. Add --family for the matched appliance and strip-light scene. --services compares the kitchen after activation. --salon compares both Blender packs. Add --linked for a moved tabletop.
// --p21 replays P20 and the current version with identical cameras and plate layouts.
const p21=process.argv.includes('--p21')
const p20=p21||process.argv.includes('--p20')
const p19=p20||process.argv.includes('--p19')
const p18=p19||process.argv.includes('--p18')
const p17=p18||process.argv.includes('--p17')
const channels=p19&&process.argv.includes('--channels')
const family=p17&&process.argv.includes('--family')
const p16=p17||process.argv.includes('--p16')
const p15=p16||process.argv.includes('--p15')
const p14=p15||process.argv.includes('--p14')
const p13=p14||process.argv.includes('--p13')
const salon=p14&&process.argv.includes('--salon')
const services=p15&&!salon&&process.argv.includes('--services')
const linked=!services&&!salon&&p13&&process.argv.includes('--linked')
const p12=p13||process.argv.includes('--p12')
const p11=p12||process.argv.includes('--p11'),p10=p11||process.argv.includes('--p10'),p9=p10||process.argv.includes('--p9'),p8=process.argv.includes('--p8'),p7=process.argv.includes('--p7'),p6=process.argv.includes('--p6'),p5=process.argv.includes('--p5')
const dir=p21?'docs/p21/':p20?'docs/p20/':p19?'docs/p19/':p18?'docs/p18/':p17?'docs/p17/':p16?'docs/p16/':p15?'docs/p15/':p14?'docs/p14/':p13?'docs/p13/':p12?'docs/p12/':p11?'docs/p11/':p10?'docs/p10/':p9?'docs/p9/':p8?'docs/p8/':p7?'docs/p7/':p6?'docs/p6/':p5?'docs/p5/':'docs/gpu/',large=process.argv.includes('--large')
const hook=`
window.bench=async (mode,count)=>{
 await texturesReady
 if(!gpu)throw Error('WebGL unavailable')
 const gl=gpu.canvas.getContext('webgl2'),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 if(!ext||/swiftshader|software|llvmpipe/i.test(renderer))throw Error('Hardware GPU timer unavailable on '+renderer)
 const geo=${p9||p8||p7}&&typeof siteSun==='function'
 if(geo&&!solar){
  solar={latitude:31.2304,longitude:121.4737,utc:8,bearing:180,date:'2026-12-21',minute:780}
  relight()
 }
 let placed
 if(mode==='channels'){
  // Replay identical cut geometry to isolate walking cost from path search.
  dress.utilities=Array.from({length:12},(_,i)=>{
   const x=7740+140*i,y=4430,x2=x,y2=5620
   return {type:'电线',auto:true,x,y,z:350,x2,y2,z2:350,dia:25,
    via:[[x,y,-20],[x2,y2,-20]],groove:{kind:'floor',w:60,d:40},
    track:{points:[[x,y,-20],[x2,y2,-20]]}}
  })
  build()
  placed=mesh.filter(f=>f.channel).length
  if(placed<36)throw Error('Missing channel surfaces')
  X=8560;Y=3690;Z=1430;yaw=0;pitch=-.72
 }
 if(mode==='family'){
  if(!window.proxy){
   await loadBundle('family')
   if(bundles.family.asset?.size!==4)throw Error('Missing Family GLB')
  }
  const add=(type,x,y,r=0,size)=>({type,x,y,r,mat:0,tint:null,size})
  function stage(list){items=list;palette(theme);build()}
  if(!count){
   return (${p18}&&typeof stripLevel==='function'?[fridge,vanity,studyDesk,studyChair,vanity,studyDesk]:[fridge,vanity,studyDesk,studyChair]).map((type,i)=>{
    const list=[add(type,8770,5120)]
    if(i===2||i===5)list.push(add(studyChair,8770,4430,2))
    if(i>3){list[0].strip=0;i-=3}
    stage(list)
    const distance=[2160,1900,2460,1310][i],angle=[.36,.22,.41,-.53][i]
    X=8770+distance*Math.sin(angle);Y=5120-distance*Math.cos(angle)
    Z=[1270,1340,1380,926][i];yaw=-angle;pitch=[-.15,-.14,-.24,-.34][i]
    paint(false)
    if(!gpu||gl.getError()!==gl.NO_ERROR)throw Error('Family render failed')
    return gpu.canvas.toDataURL().split(',')[1]
   })
  }
  stage([add(fridge,7550,5020),add(vanity,8600,5020),add(studyDesk,9770,5020),add(studyChair,9770,4330,2)])
  placed=items.map(o=>[o.type,o.x,o.y,o.r])
  X=8530;Y=2580;Z=1480;yaw=.05;pitch=-.22
 }
 if(mode==='services'){
  if(typeof enableServices==='function'){
   if(!enableServices()||items.filter(o=>kit.get(o.type).service).length!==15)throw Error('Missing editable fixtures')
   if(bundles.services){
    await loadBundle('services')
    if(bundles.services.asset?.size!==14)throw Error('Missing services pack')
   }
   build()
  }
  placed=M.B.filter(b=>b[0].startsWith('厨卫/')).map(b=>b.slice(1,8)).sort()
  X=6650;Y=7330;Z=1490;yaw=-.26;pitch=-.48
  if(!count){
   return [[X,Y,Z,yaw,pitch],[1870,5680,1160,-1.17,-.19],[4610,1420,1030,-2.54,-.58],[1980,5300,1500,-.28,-.53]].map(pose=>{
    ;[X,Y,Z,yaw,pitch]=pose
    paint(false)
    return gpu.canvas.toDataURL().split(',')[1]
   })
  }
 }
 if(mode==='salon'){
  const fine=mode==='salon'&&!window.proxy
  if(fine){
   await loadBundle('salon')
   if(bundles.salon.asset?.size!==8)throw Error('Salon pack unavailable')
  }
  const product=(type,x,y,r=0,size)=>({type,x,y,r,mat:0,tint:null,size})
  const stage=list=>{items=list;palette(theme);build()}
  if(!count){
   const pictures=[]
   for(const [type,range,height,angle,size] of [
    [sofa513,3270,1390,-.26],[solo8001,1440,943,-.31],[walnutTV,2160,970,-.34],
    [sideTea,1510,930,-.44],[smartmi,1110,787,-.45],[sofa513,2800,1240,-.27,[2830,1090,920]]]){
    stage([product(type,8770,5120,0,size)])
    const view=type===sofa513?.16:type===walnutTV?.23:.54
    X=8770+range*Math.sin(view);Y=5120-range*Math.cos(view);Z=height;yaw=-view;pitch=angle
    paint(false)
    if(!gpu||gl.getError()!==gl.NO_ERROR)throw Error('Product render failed')
    pictures.push(gpu.canvas.toDataURL().split(',')[1])
   }
   return pictures
  }
  const layout=[product(sofa513,8790,4780),product(sideTea,8480,3160),
   product(solo8001,9780,3020,3),product(walnutTV,8430,2060,2),product(smartmi,1370,5870)]
  stage(layout)
  placed=layout.map(o=>[o.type,o.x,o.y,o.r])
  X=8650;Y=2320;Z=1240;yaw=.08;pitch=-.29
 }
 if(mode==='linked'&&!dress.added.length){
  const table=items.find(o=>o.type==='茶几')
  const book={type:'书籍',x:8350,y:3350,z:0,angle:0,power:100}
  const fit=fitOrnament(book,null,'table')
  if(fit.issue)throw Error(fit.issue)
  dress.added.push(book)
  table.x+=60;table.r=1
  if(typeof followSurfaces==='function'){
   if(!book.mount)throw Error('Book not linked')
   const error=followSurfaces()
   if(error)throw Error(error)
  }else{
   // P12 requires the same placement to be set manually.
   Object.assign(book,{x:8620,y:3225,angle:90})
  }
  await loadBundle('studio')
  palette(theme);build()
 }
 if(mode==='linked'){
  const book=dress.added[0]
  placed=[book.x,book.y,book.z,book.angle]
  X=10040;Y=4370;Z=1400;yaw=255*PI/180;pitch=-.5
 }
 if(mode==='demo'||mode==='full'){
  fineRoom=true
  const camera=[X,Y,Z,yaw,pitch]
  items=items.filter(o=>getRoom(o.x,o.y)!==9&&!products.has(o.type))
  items.push({type:piano,x:4680,y:4720,r:0,mat:0,tint:null},
             {type:gaming,x:5990,y:3940,r:0,mat:0,tint:null})
  applyPieces()
  for(const o of items.slice(-2))if(!allowed(o,obstacleList(o)))throw Error('Invalid product layout '+o.type)
  await Promise.all([loadBundle('products'),loadBundle('room')])
  if(${p12}&&bundles.studio){
   await loadBundle('studio')
   if(!bundles.studio.asset)throw Error('Missing Studio pack')
  }
  if(${p13}&&bundles.atelier){
   await loadBundle('atelier')
   if(!bundles.atelier.asset)throw Error('Missing Atelier pack')
  }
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
 if(mode==='altered'||mode==='district'&&${p9}){
  shell={removed:['墙体/CAD34'],frames:{}}
  if(mode==='district'){
   if(${p11}&&typeof partitionFloor==='function'){
    await loadBundle('decor')
    if(!bundles.decor.asset)throw Error('Missing Blender decor')
   }
   if(${p10}){
    shell.angles={'墙体/隔墙1':18}
    dress.added.push({type:'落地灯',x:7220,y:5320,z:0,angle:0,power:92})
   }
   shell.walls={'墙体/隔墙1':[8000,5535,0,9600,5645,2450]}
   shell.windows={'新窗1':{host:'墙体/隔墙1',width:900,height:1000,offset:150,sill:840}}
  }
  if(shellIssue(shell))throw Error(shellIssue(shell))
  palette(theme);build()
 }
 if(mode==='district'){
  outside.blocks=Array.from({length:8},(_,i)=>({x:(i%4-1.5)*23,y:i<4?-28:35,width:21,depth:12,height:18+i*4}))
  if(!validSite(outside))throw Error('Invalid neighboring buildings')
  relight()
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
 if(mode==='annual'){
  const records=[]
  shell=blankShell()
  outside=defaultSite()
  palette(theme);build()
  for(const name of ['clear','neighbor']){
   if(name==='neighbor'){
    outside.blocks=[{x:0,y:-28,width:24,depth:12,height:32}]
    relight()
   }
   const start=performance.now()
   showYear()
   while(annualJob)await raf()
   if($('heatBody').hidden)throw Error('Annual analysis failed')
   records.push({name,ms:performance.now()-start,peak:$('heatPeak').textContent,
    rooms:Array.from($('heatRows').rows,row=>Array.from(row.cells,cell=>cell.textContent)),
    png:$('heatMap').toDataURL().split(',')[1]})
   $('heatDialog').close()
   await raf()
  }
  return records
 }
 if(mode==='alterationImages'){
  const live=${p10}?typeof identifyRooms==='function':typeof updateTopology==='function',checks=[]
  function shoot(angle,tilt,x=10040,y=4370,z=1550){
   X=x;Y=y;Z=z;yaw=angle*PI/180;pitch=tilt
   paint(false)
   if(!gpu||gl.getError()!==gl.NO_ERROR)throw Error('Invalid GPU frame')
   images.push(gpu.canvas.toDataURL().split(',')[1])
   checks.push({direct:sunFloor.reduce((a,b)=>a+b,0),gi:$('giInfo').textContent})
  }
  const change=next=>{
   if(shellIssue(next))throw Error(shellIssue(next))
   shell=next;palette(theme);build()
  }
  outside=defaultSite()
  $('scene').selectedIndex=0
  if(${p10}&&live)dress=blankDress()
  solar.minute=780;change(blankShell())
  shoot(202,-.18);shoot(240,-.46)
  change({removed:['墙体/CAD34'],frames:{}})
  shoot(255,-.29)
  if(live){
   if(!permeability||!checks[2].gi.includes('动态'))throw Error('Old atlas still bound')
   const old=indirectMap
   indirectMap=null;gpu.bind();paint(false)
   if(gpu.canvas.toDataURL().split(',')[1]!==images[2])throw Error('Static atlas leaked after demolition')
   indirectMap=old;gpu.bind()
  }
  $('scene').selectedIndex=2;relight();shoot(255,-.29)
  $('scene').selectedIndex=0;solar.minute=900;relight();shoot(210,-.48)
  if(live){
   solar.minute=780
   change(blankShell());shoot(202,-.18)
   if(images.pop()!==images[0])throw Error('Restored wall pixels did not match')
   checks.pop()
   change({...blankShell(),windows:{阳台:{host:'阳台',width:2200,height:1800,offset:200,sill:470}}})
   shoot(202,-.18)
   if(checks[5].direct>=checks[0].direct)throw Error('Window reduction failed')
   const partition={...blankShell(),removed:['墙体/CAD34'],walls:{'墙体/隔墙1':[6658,1464,0,6784,5229.67,2800]}}
   if(${p10}){
    partition.angles={'墙体/隔墙1':6}
    partition.walls['墙体/隔墙1']=[6480,1800,0,6600,5020,2680]
   }
   if(${p10}&&wallConflict(partition,'墙体/隔墙1'))throw Error(wallConflict(partition,'墙体/隔墙1'))
   change(partition);shoot(255,-.29)
   if(${p10})dress.added.push({type:'落地灯',x:7220,y:5320,z:0,angle:0,power:92})
   change({...partition,windows:{新窗1:{host:'墙体/隔墙1',width:2200,height:1250,offset:670,sill:970}}})
   shoot(255,-.29)
   if(${p11}){
    dress.added.push({type:'艺术摆件',x:8350,y:3370,z:410,angle:0,power:100})
    change(blankShell())
    shoot(309,-.35,9030,2590,970)
    shoot(273,-.16,8870,5170,1150)
    if(${p12}){
     dress.added=[{type:'绿植',x:7220,y:5320,z:0,angle:0,power:100}]
     change(blankShell())
     shoot(270,-.31,8380,5400,770)
     shoot(270,-.3,1830,3430,975)
     if(${p13}){
      shoot(90,-.28,8750,2930,925)
      shoot(0,-1.28,9280,5660,1320)
      dress.added=[{type:'线性灯',x:8700,y:5550,z:2735,angle:0,power:85}]
      change(blankShell())
      shoot(0,.63,8700,3940,1590)
     }
    }
   }
  }
  return {images,checks}
 }
 if(mode==='districtImages'){
  const modern=typeof defaultSite==='function',checks=[]
  const shoot=()=>{
   paint(false)
   if(!gpu||gl.getError()!==gl.NO_ERROR)throw Error('Invalid GPU frame')
   images.push(gpu.canvas.toDataURL().split(',')[1])
   checks.push({direct:sunFloor.reduce((a,b)=>a+b,0),hour:solar.minute/60})
  }
  const windowView=()=>{X=10040;Y=4370;Z=1550;yaw=202*PI/180;pitch=-.18}
  if(modern){outside=defaultSite();relight()}
  windowView();shoot()
  yaw=237*PI/180;pitch=-.42;shoot()
  X=5270;Y=2200;Z=1230;yaw=-2*PI/180;pitch=-.36;shoot()
  X=9630;Y=5530;Z=1550;yaw=331*PI/180;pitch=-.22
  $('scene').selectedIndex=2;relight();shoot()
  $('scene').selectedIndex=0;solar.minute=900;relight();windowView();pitch=-.45;shoot()
  if(modern){
   solar.minute=720;windowView()
   outside.cloud=0;relight();shoot()
   outside.blocks=[{x:0,y:-28,width:24,depth:12,height:32}];relight();shoot()
   if(checks[6].direct>=checks[5].direct*.5)throw Error('Neighbor failed to shade room')
   outside.blocks=[];outside.glass=30;relight();shoot()
   if(Math.abs(checks[7].direct/checks[5].direct-30/78)>.01)throw Error('Transmission mismatch')
   outside.glass=78;outside.cloud=100;relight();shoot()
   if(sun.beam!==0)throw Error('Overcast direct light')
   outside=defaultSite();yaw=255*PI/180;pitch=-.29;relight();shoot()
   shell.removed=['墙体/CAD34'];palette(theme);build();shoot()
  }
  return {images,checks}
 }
 if(mode==='seasons'){
  const samples=[]
  const save=()=>{
   paint(false)
   if(!gpu||gl.getError()!==gl.NO_ERROR)throw Error('Invalid GPU frame')
   images.push(gpu.canvas.toDataURL().split(',')[1])
  }
  const studio=()=>{X=5270;Y=2200;Z=1230;yaw=-2*PI/180;pitch=-.36}
  const living=()=>{X=10040;Y=4370;Z=1550;yaw=215*PI/180;pitch=-.49}
  living();save()
  X=10040;Y=4370;Z=1550;yaw=255*PI/180;pitch=-.34;save()
  studio();save()
  X=9630;Y=5530;Z=1550;yaw=331*PI/180;pitch=-.22
  $('scene').selectedIndex=2;relight();save()
  $('scene').selectedIndex=0
  if(geo)solar=null
  relight();X=10100;Y=2220;yaw=315*PI/180;pitch=-.55;save()
  if(geo){
   living()
   solar={latitude:31.2304,longitude:121.4737,utc:8,bearing:180,date:'2026-03-20',minute:720}
   for(const md of ['03-20','06-21','09-23','12-21']){
    solar.date='2026-'+md
    for(const hour of [9,12,15]){
     solar.minute=hour*60
     relight();save()
     const area=sunFloor.reduce((sum,x)=>sum+x,0)*.0025
     samples.push({date:solar.date,hour,azimuth:sun.azimuth,altitude:sun.apparent,daylight:$('dayHours').textContent,area})
    }
   }
   solar.minute=720
   for(const bearing of [180,0]){
    solar.bearing=bearing;relight()
    const south=sunFloor.slice(0,300*116).some(v=>v>.55)
    const north=sunFloor.slice(300*116).some(v=>v>.55)
    if(south!==(bearing===180)||north!==(bearing===0))throw Error('Facade projection reversed')
   }
   solar.minute=0;relight()
   if(sunFloor.some(v=>v!==0)||sun.z!==0)throw Error('Direct sun after dark')
  }
  return {images,checks:samples}
 }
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
  if(!gpu||gl.isContextLost())throw Error('Hardware rendering interrupted: '+mode+' frame '+i)
  if(i>=0){queries.push(gl.createQuery());gl.beginQuery(ext.TIME_ELAPSED_EXT,queries[i])}
  paint(true)
  if(i>=0)gl.endQuery(ext.TIME_ELAPSED_EXT)
 }
 const size=[gl.drawingBufferWidth,gl.drawingBufferHeight]
 ;[X,Y,Z,yaw,pitch]=camera
 for(let i=0;!gl.getQueryParameter(queries[count-1],gl.QUERY_RESULT_AVAILABLE);i++){
  if(gl.isContextLost())throw Error('Context lost while reading '+mode+' timer')
  if(i>120)throw Error('GPU timer timeout')
  await raf()
 }
 if(!gpu||gl.getError()!==gl.NO_ERROR)throw Error('Invalid hardware run: '+mode)
 if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU disjoint')
 const ms=queries.map(q=>{
  const value=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
  gl.deleteQuery(q)
  return value
 })
 return {renderer,camera,size,frames,ms,placed}
}
`
const percentile=(list,p)=>+list.slice().sort((a,b)=>a-b)[Math.ceil(list.length*p)-1].toFixed(2)
async function main(){
 fs.mkdirSync(dir,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const errors=[],pages=[],results=[],n=Number(process.env.FRAMES||120),runs=Number(process.env.RUNS||4)
 try{
  const frozen=id=>require('node:zlib').gunzipSync(fs.readFileSync('tests/fixtures/p'+id+'.html.gz')).toString()
  const pair=p21?[frozen(20),fs.readFileSync('index.html','utf8')]:p20?[frozen(19),frozen(20)]:p19?[frozen(18),frozen(19)]:p18?[frozen(17),frozen(18)]:p17?[family?frozen(17):frozen(16),frozen(17)]:p16?[frozen(15),frozen(16)]:p15?[frozen(14),frozen(15)]:p14?[frozen(13),frozen(14)]:p13?[frozen(12),frozen(13)]:p12?[frozen(11),frozen(12)]:p11?[frozen(10),frozen(11)]:p10?[frozen(9),frozen(10)]:p9?[frozen(8),frozen(9)]:p8?[frozen(7),frozen(8)]:p7?[frozen(6),frozen(7)]:p6?[frozen(5),frozen(6)]:p5?[frozen(4),frozen(5)]:[fs.readFileSync(process.argv[2],'utf8'),frozen(4)]
  if(salon&&!p15)pair[0]=pair[1]
  for(const [i,file] of pair.entries()){
   const page=await browser.newPage({viewport:large?{width:1600,height:1000}:{width:1100,height:780},deviceScaleFactor:1})
   const adapt=file=>family&&!p18&&!i?file.replace("keys.push('family')","window.proxy=true"):salon&&!p15&&!i?file.replace("keys.push('salon')","window.proxy=true"):file
   const patch=js=>adapt(js).replace("$('enter').click()",()=>hook+"\n$('enter').click()")
   let bytes=0
   const maps=[]
   page.on('pageerror',e=>{console.log('Page error',e.stack);errors.push(e.message)})
   page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,280))})
   await page.route('**/*',r=>{
    const mod=require('./static.cjs')(r,patch,true)
    if(mod)return mod
    const asset=new URL(r.request().url()).pathname.slice(1)
    if(asset==='assets/Room-indirect.png'||/^assets\/(materials\/[a-z0-9_-]+\.webp|[a-zA-Z0-9-]+\.glb)$/.test(asset)){
     bytes+=fs.statSync(asset).size
     maps.push(asset)
     return r.fulfill({path:asset})
    }
    return r.fulfill({contentType:'text/html',body:patch(file)})
   })
   if((family&&!p18||salon&&!p15)&&!i)await page.addInitScript(()=>{window.proxy=true})
   await page.goto('http://house.test/?classic')
   await page.waitForFunction(()=>window.bench&&document.querySelector('#textureStatus').textContent)
   pages.push(page)
   assert.equal(maps.length,p9||p8||p7||p6?9:p5?8+i:i===0?16:8)
   if(p9||p8||p7||p6||p5&&i)assert.ok(await page.evaluate(()=>document.getElementById('giInfo').textContent.includes('Cycles')))
   if(i)assert.ok(maps.slice(0,4).every(f=>!f.includes('-nr.')))
   results.push({name:'P'+((p21?20:p20?19:p19?18:p18?17:p17?16:p16?15:p15?14:p14?13:p13?12:p12?11:p11?10:p10?9:p9?8:p8?7:p7?6:p6?5:p5?4:3)+i),bytes,maps,rounds:[]})
  }
  const run=async(i,mode,count)=>{
   await pages[i].bringToFront()
   return pages[i].evaluate(([m,n])=>window.bench(m,n),[mode,count])
  }
  for(let r=0;r<runs;r++)for(const i of r%2?[1,0]:[0,1]){
   const data=await run(i,channels?'channels':family?'family':services?'services':salon?'salon':linked?'linked':'base',n)
   results[i].rounds.push(data)
   const first=results[0].rounds[0]
   for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],first[k])
   if(channels){
    assert.equal(data.placed,first.placed)
    results[i].name='P'+((p21?20:p20?19:18)+i)+' · 12 条地槽'
   }
   if(family){
    assert.deepEqual(data.placed,first.placed)
    results[i].name=p21?(i?'P21 · 家具':'P20 · 家具'):p20?(i?'P20 · 家具':'P19 · 家具'):p19?(i?'P19 · 家具':'P18 · 家具'):p18?(i?'P18 · 新品':'P17 · 新品'):i?'P17 · Blender':'P17 · 简化'
    results[i].bytes=results[i].maps.reduce((sum,f)=>sum+fs.statSync(f).size,0)
    assert.equal(results[i].maps.includes('assets/Family-detail.glb'),p19?false:p18?!i:!!i)
    if(p18)assert.equal(results[i].maps.includes('assets/FamilyFine-detail.glb'),p20?false:p19?!i:!!i)
    if(p19)assert.equal(results[i].maps.includes('assets/FamilyStudio-detail.glb'),p21?false:p20?!i:!!i)
    if(p20)assert.equal(results[i].maps.includes('assets/FamilyCraft-detail.glb'),p21?!i:!!i)
    if(p21)assert.equal(results[i].maps.includes('assets/FamilyPlus-detail.glb'),!!i)
   }
   if(services){
    results[i].bytes=results[i].maps.reduce((sum,f)=>sum+fs.statSync(f).size,0)
    assert.equal(results[i].maps.includes('assets/Services-detail.glb'),p16&&!!i)
    assert.ok(data.placed.length>30)
    assert.deepEqual(data.placed,first.placed)
   }
   if(salon){
    assert.deepEqual(data.placed,first.placed)
    if(!p15)results[i].name=i?'P14 · Blender':'P14 · 简化'
    results[i].bytes=results[i].maps.reduce((sum,f)=>sum+fs.statSync(f).size,0)
    assert.equal(results[i].maps.includes(p15&&i?'assets/SalonFine-detail.glb':'assets/Salon-detail.glb'),p15||!!i)
   }
   if(linked){
    assert.deepEqual(data.placed,[8620,3225,410,90])
    results[i].bytes=results[i].maps.reduce((sum,f)=>sum+fs.statSync(f).size,0)
   }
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
  if(family){
   if(process.argv.includes('--images'))for(const i of [0,1]){
    const images=await run(i,'family',0)
    images.forEach((image,j)=>fs.writeFileSync(dir+(p18?'family'+((p21?20:p20?19:p19?18:17)+i):i?'model':'proxy')+'-'+j+'.png',Buffer.from(image,'base64')))
   }
  }else if(services){
   if(process.argv.includes('--images'))for(const i of [0,1]){
    const images=await run(i,'services',0)
    const views=p16?['kitchen','bath','washer','basin']:['kitchen']
    views.forEach((name,j)=>fs.writeFileSync(dir+name+((p16?15:14)+i)+'.png',Buffer.from(images[j],'base64')))
   }
  }else if(salon&&process.argv.includes('--images')){
   for(const i of [0,1]){
    const photos=await run(i,'salon',0)
    assert.equal(new Set(photos).size,6)
    photos.forEach((img,j)=>fs.writeFileSync(dir+(p15?'salon'+((p16?15:14)+i):i?'fine':'proxy')+'-'+j+'.png',Buffer.from(img,'base64')))
   }
  }else if(!channels&&!salon&&!linked&&(p9||p8||p7||p6)){
   for(const [mode,name] of [['full','全模型'],['studio','工作室近景']]){
    const start=results.length
    for(let i=0;i<2;i++){
     const data=await run(i,mode,n)
     const bytes=results[i].bytes+[...(p13||i&&p12?['Studio']:[]),...(p14||p13&&i?['Atelier']:[]),'Residence','Products','Furniture','Sofa-2800'].reduce((n,id)=>n+fs.statSync('assets/'+id+'-detail.glb').size,0)
     results.push({name:results[i].name+' · '+name,bytes,rounds:[data]})
     for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],results[start].rounds[0][k])
    }
   }
   if(p9){
    for(const i of [0,1]){
     await pages[i].evaluate(()=>document.getElementById('backhome').click())
     const data=await run(i,'altered',n)
     for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],results[3].rounds[0][k])
     results.push({name:results[i].name+' · 拆墙后',bytes:results[2+i].bytes,rounds:[data]})
    }
   }
   if(p11){
    for(const i of [0,1]){
     await pages[i].evaluate(()=>document.getElementById('backhome').click())
     const data=await run(i,'district',n)
     for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],results[3].rounds[0][k])
     const bytes=results[2+i].bytes+(i||p12?fs.statSync('assets/Decor-detail.glb').size:0)
     results.push({name:results[i].name+' · 斜墙 + 内窗 + 灯具 + 8 栋',bytes,rounds:[data]})
    }
   }else if(p9||p8){
    await pages[1].evaluate(()=>document.getElementById('backhome').click())
    const data=await run(1,'district',n)
    for(const k of ['renderer','camera','size'])assert.deepEqual(data[k],results[3].rounds[0][k])
    results.push({name:p10?'P10 · 斜墙 + 内窗 + 灯具 + 8 栋':p9?'P9 · 拆改 + 内窗 + 8 栋':'P8 · 全模型 + 8 栋',bytes:results[3].bytes,rounds:[data]})
   }
   if(!large&&process.argv.includes('--images'))for(let i=0;i<2;i++){
    const {images,checks}=await run(i,p9?'alterationImages':p8?'districtImages':p7?'seasons':'showcase',0)
    assert.equal(new Set(images).size,p13?15:p12?12:p11?10:i?(p9?8:p7?17:11):5)
    if(p8&&i){
     const records=await run(1,'annual',0)
     const living=r=>+r.rooms.find(([name])=>name==='客厅')[1]
     assert.ok(living(records[0])>living(records[1]))
     for(const r of records){
      fs.writeFileSync(dir+'heat-'+r.name+'.png',Buffer.from(r.png,'base64'))
      delete r.png
     }
     results[i].annual=records
    }
    results[i].checks=checks
    images.forEach((img,j)=>fs.writeFileSync(dir+'p'+((p21?20:p20?19:p19?18:p18?17:p17?16:p16?15:p15?14:p14?13:p13?12:p12?11:p11?10:p10?9:p9?8:p8?7:p7?6:5)+i)+'-'+j+'.png',Buffer.from(img,'base64')))
   }
  }else if(!channels&&!large&&process.argv.includes('--images')){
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
   const bytes=results[1].bytes+[...(i&&p12?['Studio']:[]),'Residence','Products','Furniture','Sofa-2800'].reduce((n,id)=>n+fs.statSync('assets/'+id+'-detail.glb').size,0)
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
  if(channels||family||services||salon||linked||large||process.argv.includes('--images'))fs.writeFileSync(dir+(channels?'channels.json':family?'family.json':services?'services.json':salon?'salon.json':linked?'linked.json':large?'large.json':'benchmark.json'),JSON.stringify({chrome:browser.version(),results},null,1)+'\n')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

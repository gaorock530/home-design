function netValues(id){
 return Object.fromEntries(Object.keys(netFields[id]).map(k=>[k,netInput(k).valueAsNumber]))
}
function netDraft(){
 const type=netType.value
 const u={type,...netValues('netStart'),...netValues(pipeKind({type})?'netPipe':'netPlate')}
 captureRoute(u)
 if(netLink)u.link=netLink
 return u
}
function markUtility(ctx,u,chosen){
 const color=netColors[utilityKinds.indexOf(u.type)]
 ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap='round'
 if(pipeKind(u)){
  ctx.beginPath();ctx.moveTo(u.x,u.y);for(const p of u.via||[])ctx.lineTo(p[0],p[1]);ctx.lineTo(u.x2,u.y2)
  ctx.lineWidth=Math.max(u.dia,chosen?75:42);ctx.stroke()
 }else{
  traceBox(ctx,outletBox(u));ctx.lineWidth=40;ctx.stroke()
 }
 for(const suffix of pipeKind(u)?['','2']:['']){
  ctx.beginPath();ctx.arc(u['x'+suffix],u['y'+suffix],chosen?92:54,0,PI*2)
  ctx.fill()
  if(chosen){ctx.strokeStyle='#fff';ctx.lineWidth=24;ctx.stroke()}
 }
}
let netLink,continuing=false,inScene=false,looking=false,netDrag,netLegs=[],netHits=[],directNet=false
let savedCamera
const netBackdrop=document.createElement('canvas')
function cameraScale(){
 return Math.max(netMap.height,netMap.width*.58)*.5/Math.tan(+$('fov').value*PI/360)
}
function netDepth([x,y,z]){
 return ((x-X)*Math.sin(yaw)+(y-Y)*Math.cos(yaw))*Math.cos(pitch)+(z-Z)*Math.sin(pitch)
}
function projectNet([x,y,z]){
 if(!inScene){
  const v=planView(netMap)
  return [(x+200)*v.k/10+v.x*netMap.width,(10600-y)*v.k/10+v.y*netMap.height]
 }
 const dx=x-X,dy=y-Y,dz=z-Z,forward=dx*Math.sin(yaw)+dy*Math.cos(yaw)
 const depth=netDepth([x,y,z])
 if(depth<24)return null
 const f=cameraScale()/depth
 return [netMap.width/2+f*(dx*Math.cos(yaw)-dy*Math.sin(yaw)),netMap.height/2-f*(dz*Math.cos(pitch)-forward*Math.sin(pitch))]
}
function worldNet([x,y],z){
 if(!inScene){
  const v=planView(netMap)
  return [10*(x-v.x*netMap.width)/v.k-200,10600-10*(y-v.y*netMap.height)/v.k,z]
 }
 const side=(x-netMap.width/2)/cameraScale(),up=(netMap.height/2-y)/cameraScale()
 const fw=Math.cos(pitch)-up*Math.sin(pitch),t=(z-Z)/(Math.sin(pitch)+up*Math.cos(pitch))
 if(!(t>=24&&t<23000))return null
 return [X+t*(fw*Math.sin(yaw)+side*Math.cos(yaw)),Y+t*(fw*Math.cos(yaw)-side*Math.sin(yaw)),z]
}
function captureNet(){
 paint(looking)
 const source=gpu?.canvas||cv
 netBackdrop.width=netMap.width=1440
 netBackdrop.height=netMap.height=Math.round(1440*source.height/source.width)
 netBackdrop.getContext('2d').drawImage(source,0,0,1440,netMap.height)
}
function setLook(on){
 looking=on
 $('netLook').setAttribute('aria-pressed',String(on))
 netMap.style.cursor=on?'grab':'crosshair'
}
function setScene(on){
 inScene=on;setLook(false)
 if(netMap.nextElementSibling?.classList.contains('planZoom'))netMap.nextElementSibling.hidden=on
 $('netScene').setAttribute('aria-pressed',String(on))
 $('netScene').textContent=on?'切回平面图':'三维视角'
 $('netAim').hidden=$('netDown').hidden=$('netLook').hidden=!on
 if(on){
  screen.hidden=false
  build()
  if(X===undefined)go(0)
  savedCamera=[X,Y,Z,yaw,pitch]
  captureNet()
 }else{
  ;[X,Y,Z,yaw,pitch]=savedCamera
  screen.hidden=!active;netMap.height=1080
  netBackdrop.width=0
 }
 netMode()
}
$('netScene').onclick=()=>setScene(!inScene)
$('netLook').onclick=()=>{setLook(!looking);captureNet();previewNet()}
$('netDown').onclick=()=>{pitch=-1.15;setLook(false);captureNet();previewNet()}
$('netAim').onclick=()=>{
 const u=netDraft()
 if(!validUtilities({utilities:[...(dress.utilities||[]).slice(0,+netList.value),u]}))return
 const [x,y,z]=terminal(u,+!!netEnd.value)
 yaw=0
 X=x;Y=y-600;Z=clamp(z+1700,250,2660)
 pitch=Math.atan2(z-Z,600)
 setLook(false);captureNet();previewNet()
}
$('netWalk').onclick=()=>{
 directNet=true;openLayout();$('openUtilities').click();setScene(true)
}
$('utilities').onclose=()=>{
 netDrag=null
 if(inScene)setScene(false)
 if(directNet){directNet=false;if(editor.open)editor.close();else editor.onclose()}
 if(active)invalidate()
}
let netDisplay
function renderNet(lines,selected,checks){
 netDisplay=[lines,selected,checks]
 const ctx=netMap.getContext('2d')
 if(inScene)ctx.drawImage(netBackdrop,0,0)
 else{
  planBase(netMap)
  ctx.fillStyle='#dce4df'
  for(const b of M.B)if(b.owner||b.service){traceBox(ctx,b);ctx.fill()}
  planWalls(ctx,wallBases)
  ctx.strokeStyle='#b34128';ctx.lineWidth=40
  for(const {box} of checks){traceBox(ctx,box);ctx.stroke()}
  for(const u of lines)if(!pipeKind(u))markUtility(ctx,u,false)
  ctx.resetTransform()
 }
 netHits=[];netLegs=[]
 function stroke(a,b,color,size){
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke()
 }
 function line(u,i){
  const color=netColors[utilityKinds.indexOf(u.type)],chosen=i===selected
  const pts=(pipeKind(u)?[0,1]:[0]).map(k=>projectNet(terminal(u,k)))
  const [a,b]=pts
  netHits.push({i,u,a,b})
  for(const track of channels(u))drawGroove(ctx,{...u,track},chosen)
  if(chosen&&u.mode)for(const {p} of crossingPoints(u,routeWalls())){
   const point=projectNet(p)
   if(point){ctx.beginPath();ctx.arc(...point,14,0,2*PI);ctx.strokeStyle='#bb5716';ctx.lineWidth=6;ctx.stroke()}
  }
  for(const part of pipeKind(u)?pieces(u):[]){
   const a=projectNet(terminal(part,0)),b=projectNet(terminal(part,1))
   if(a&&b)netLegs.push({i,a,b,part})
   if(inScene&&!!a!==!!b){
   const front=terminal(part,!a),back=terminal(part,!!a)
   const k=(netDepth(front)-24.01)/(netDepth(front)-netDepth(back))
   const cut=projectNet(front.map((n,j)=>n+k*(back[j]-n)))
   if(cut)stroke(a||b,cut,color,chosen?10:6)
  }
  if(a&&b){
   ctx.lineCap='round'
   stroke(a,b,'#ffffffcd',chosen?16:10);stroke(a,b,color,chosen?10:6)
  }
  }
  if(u.parent!=null&&a){
   ctx.strokeStyle='#17473e';ctx.lineWidth=5;ctx.strokeRect(a[0]-22,a[1]-22,44,44)
  }
  if(u.link){
   const p=pts[u.link.end],q=projectNet(joint(u).target)
   if(p&&q){ctx.setLineDash([10,9]);stroke(p,q,'#ec7523',6);ctx.setLineDash([])}
  }
  for(const [k,p] of pts.entries())if(p){
   ctx.beginPath();ctx.arc(...p,chosen?18:12,0,2*PI)
   ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke()
   if(chosen){
    ctx.textAlign='center';ctx.font='bold 21px system-ui';ctx.fillStyle='white'
    ctx.fillText(pipeKind(u)?(k?'终':'起'):'电',p[0],p[1]+7)
   }
  }
 }
 lines.forEach((u,i)=>{if(i!==selected)line(u,i)})
 if(lines[selected])line(lines[selected],selected)
}

function nearestFeed(u){
 if(!pipeKind(u)||u.link?.end===0)return
 const target=u.link?joint(u).target:terminal(u,1)
 let best,dist=Infinity
 for(const [i,main] of (dress.utilities||[]).entries()){
  if(i>=+netList.value)break
  if(!compatibleFeed(u,main))continue
  const p=branchPoint(main,target),d=distance3(p,target)
  if(d>=1&&d<dist){dist=d;best=i}
 }
 return best
}
function connectFeed(i){
 branchParent=i
 $('netAuto').checked=true
 $('netPort').value='1';netEnd.value='2'
 writePoint(0,branchPoint(dress.utilities[i],terminal(netDraft(),1)))
 $('netForm').oninput()
}
$('netConnect').onclick=()=>{
 const i=nearestFeed(netDraft())
 if(i!=null)connectFeed(i)
}
function previewNet(dragging=false){
 syncTools()
 const lines=structuredClone(dress.utilities||[]),i=+netList.value,u=netDraft()
 const valid=netDirty&&validUtilities({utilities:[...lines.slice(0,i),u]})
 if(valid){
  for(const v of lines)if(v.parent===i&&!compatibleFeed(v,u))delete v.parent
  // Earlier automatic routes cannot depend on a later automatic branch.
  const start=u.auto&&(!lines[i]||lines[i].auto)?i:0
  lines[i]=u
  if(!dragging){
   planNetwork(lines,start)
   if(u.auto){
    if(u.parent!=null)writePoint(0,terminal(u,0))
    if(u.slope&&(!u.groove||u.groove.kind==='wall')&&!(u.link?.end===1&&u.parent!=null))netInput(u.link?.end===1?'z':'z2').value=Number((u.link?.end===1?u.z:u.z2).toFixed(4))
    if(u.link)writePoint(u.link.end,terminal(u,u.link.end))
   }
  }
 }
 if(dragging){
  renderNet(lines,i,[])
  $('netSummary').textContent='松手后复核连接、走向和安装空间'
  return
 }
 const space=netValues('netSpace')
 const checks=installChecks(lines,validUtilities({install:space})?space:undefined)
 renderNet(lines,i,checks)
 showTakeoff(lines)
 checks.unshift(...routeChecks(lines))
 $('netGap').textContent=u.auto?'自动对接设备，起点可接已有线路。':u.link&&(!netDirty||valid)?'距关联点 '+Math.round(joint(u).gap)+' mm · 偏离超过 1 mm 提醒。对接后点保存。':'手绘线路固定，接口跟随设备。'
 $('netSummary').textContent=(!netDirty?'已保存的管线 '+lines.length+' 项':valid?'预览':'输入无效，显示已保存结果')+' · '+checks.length+' 项待复核'
 $('netWarnings').replaceChildren(...checks.map(({text,i})=>{
  const row=document.createElement(i===undefined?'div':'button')
  if(i!==undefined)row.onclick=()=>{loadNet(i);if(inScene)$('netAim').click()}
  row.textContent=text;return row
 }))
}

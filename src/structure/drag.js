function* dragTargets(){
 for(const [name,w] of panesByName){
  const g=windowHosts.get(w.host)
  yield {mode:'window',name,w,g,box:orientHost(['',...winCut(g,w)],g)}
 }
 for(const [name,g] of frameGroups){
  const frame=shell.frames[name]||(!g.host&&frameDefault(g))
  if(frame&&frame.mode!=='fill')yield {mode:true,name,frame,g,box:orientHost(['',...opening(g,frame)],g)}
 }
 for(const [name,b] of [...currentWalls].reverse())if(!shell.removed.includes(name))yield {mode:false,name,b,box:twist(b,b,shell.angles?.[name])}
 for(const o of items.slice().reverse().sort(topFirst))if(!rug(o)||!pref.hideRug&&!muted('客厅地毯',o))yield {o,name:o.type,box:footprint(o)}
}
function shellSheetTarget(x,y){
 const matches=[...dragTargets()].filter(t=>inBox(t.box,x,y,t.o?0:55/planView(shellSheet).k))
 return matches.find(t=>!t.b||!t.b[3])||matches[0]
}
function walkTarget(hit){
 if(typeof hit==='string'&&hit.startsWith('装饰/')){
  const dec=accessories.get(hit.slice(3))
  if(dec)return {dec,name:dec.label,box:decorBox(decorPose(dec),dec)}
 }
 const name=surfaceCatalog.get(hit)?.b[0]
 return [...dragTargets()].find(t=>t.o?t.o===hit:t.g?(t.w?isPane(hit):isFrame(hit))&&t.name===hit.slice(3):name===t.name)
}
function anchors(t){
 const axes=[[],[]]
 for(const q of dragTargets()){
  if(t.o?q.o===t.o:q.name===t.name||q.g?.host===t.b)continue
  for(let i=0;i<2;i++){
   const a=q.box[i+1],b=q.box[i+4]
   axes[i].push(a,b,(a+b)/2)
  }
 }
 return axes
}
function alignMove(box,delta,axes,guides=[]){
 return delta.map((d,i)=>{
  const a=box[i+1],b=box[i+4],mid=(a+b)/2
  let gap=46,offset=Math.round((mid+d)/50)*50-mid
  for(const v of axes[i])for(const x of [a,b,mid]){
   const shift=v-x-d
   if(Math.abs(shift)<gap){gap=Math.abs(shift);offset=v-x;guides[i]=v}
  }
  return offset
 })
}
function dragSeat(o,box,delta,snap,t,guides=[]){
 const [dx,dy]=snap?alignMove(box,delta,t.axes,guides):delta
 const fit=furnitureSeat(o,mm(o.x+dx),mm(o.y+dy),snap,t.obs)
 // A short pull away from a wall must be able to break the old snap.
 const [x,y]=delta
 if(snap&&!o.lift&&!wallAppliance(o.type)&&
    (fit.issue||x*(fit.candidate.x-o.x)+y*(fit.candidate.y-o.y)<.25*(x*x+y*y))){
  const free=furnitureSeat(o,mm(o.x+x),mm(o.y+y),false,t.obs)
  if(!free.issue){guides.length=0;return free}
 }
 return fit
}
function proposal(t,dx,dy,snap){
 const {b,o,name,box,g,w,frame}=t
 const guides=[]
 let next,issue='',text
 if(g){
  const dim=g.vertical?1:0,angle=((g.angle||0)+90*dim)*PI/180
  const start=w?w.offset:g.start+frame.shift-g.lo,max=g.hi-g.lo-(w||frame).width
  let offset=start+dx*Math.cos(angle)+dy*Math.sin(angle)
  if(snap)offset=Math.abs(offset-max/2)<65?max/2:Math.round(offset/50)*50
  offset=clamp(Math.round(offset),0,max)
  dx=(offset-start)*Math.cos(angle);dy=(offset-start)*Math.sin(angle)
  next=structuredClone(shell)
  if(w)(next.windows??={})[name]={...w,offset:Math.round(offset)}
  else next.frames[name]={...frame,shift:g.lo+offset-g.start}
  text='距墙端 '+gapMM(offset)+' mm'
 }else{
  if(o){
   const fit=dragSeat(o,box,[dx,dy],snap,t,guides)
   dx=fit.candidate.x-o.x;dy=fit.candidate.y-o.y
   const lift=elevation(fit.candidate)
   return {dx,dy,guides,issue:fit.issue,candidate:fit.candidate,lift,
    text:name+' · '+(fit.issue||fit.label+'　'+Math.round(o.x+dx)+' × '+Math.round(o.y+dy)+' mm')}
  }else{
   if(snap)[dx,dy]=alignMove(box,[dx,dy],t.axes,guides)
   dx=mm(dx);dy=mm(dy)
   next=structuredClone(shell)
   ;(next.walls??={})[name]=[b[1]+dx,b[2]+dy,b[3],b[4]+dx,b[5]+dy,b[6]]
  }
  text='ΔX '+Math.round(dx)+'　ΔY '+Math.round(dy)+' mm'
 }
 if(next){
  issue=shellIssue(next)
  if(!issue&&b)issue=wallConflict(next,name)
 }
 return {next,issue,dx,dy,guides,text:name+' · '+(issue||text)}
}
function wallConflict(next,name){
 const names=typeof name==='string'?new Set([name]):name
 const proposed=shellBoxes(next,wallLayout(next)).filter(b=>names.has(b[0]))
 function follows(p){
  for(let i=0;i<items.length&&p?.mount?.kind==='table';i++)p=items[p.mount.host]
  return p?.mount?.kind==='wall'&&(p.mount.lost||names.has('墙体/'+p.mount.name))
 }
 const collision=placed.find(({boxes,o})=>!follows(o)&&boxes.some(b=>proposed.some(w=>collides(b,w))))
 if(collision)return '墙段碰到'+collision.o.type+'，请先移开家具或调整墙体。'
 const item=M.B.find(b=>b.customDecor&&!follows(accessories.get(b.accessory)?.value)&&proposed.some(w=>collides(b,w)))
 return item?'墙段碰到'+item[0].slice(3)+'，请先移开。':''
}
function previewMove(t){
 const {issue,dx,dy,text,outlines}=t.move,q=outline(outlines?.[0]||t.box).map(([x,y])=>[x+dx,y+dy])
 const color=issue?'#dc452a':'#00a390'
 t.status.toggleAttribute('data-error',!!issue)
 t.status.textContent=text
 if(!t.walk){
  drawShell()
  const ctx=shellSheet.getContext('2d')
  ctx.save();ctx.setLineDash([80,50]);ctx.lineWidth=26;ctx.strokeStyle='#ad611a'
  t.move.guides.forEach((v,i)=>{
   ctx.beginPath();ctx.moveTo(i?0:v,i?v:0);ctx.lineTo(i?14046:v,i?v:10420);ctx.stroke()
  })
  ctx.restore()
  for(const box of outlines?.length?outlines:[{quad:q}]){
   traceBox(ctx,box);ctx.strokeStyle=color;ctx.lineWidth=48;ctx.stroke();ctx.fillStyle=color+'55';ctx.fill()
  }
  if(t.move.point)pin(ctx,...t.move.point,pinRadius())
  return
 }
 ghost.hidden=false;ghost.width=cv.clientWidth;ghost.height=cv.clientHeight
 const ctx=ghost.getContext('2d'),sa=Math.sin(yaw),ca=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
 const project=([x,y],z)=>{
  x-=X;y-=Y;z+= (t.move.lift||0)-Z
  const f=x*sa+y*ca,k=t.f/Math.max(24,f*cp+z*sp)
  return [ghost.width/2+k*(x*ca-y*sa),ghost.height/2-k*(z*cp-f*sp)]
 }
 ctx.strokeStyle=color;ctx.lineWidth=3;ctx.fillStyle=color+'44'
 for(const box of outlines?.length?outlines:[Object.assign(t.box.slice(),{quad:q})])for(let i=0;i<4;i++){
  const ring=outline(box),a=ring[i],b=ring[(i+1)%4]
  ctx.beginPath();ctx.moveTo(...project(a,box[3]));ctx.lineTo(...project(b,box[3]))
  ctx.lineTo(...project(b,box[6]));ctx.lineTo(...project(a,box[6]));ctx.closePath();ctx.fill();ctx.stroke()
 }
}
for(const canvas of [shellSheet,cv]){
 const walk=canvas===cv
 canvas.addEventListener('pointerdown',e=>{
  if(!walk)suppressTap=false
  if(!walk&&(wallPicking||shellSheet.classList.contains("planHand")))return
  if(grab||e.button!==0||(walk?$('dragPanel').hidden:$('locateWall').getAttribute('aria-pressed')==='true'))return
  const hit=walk&&pickWalk(e,true)
  let t=walk?walkTarget(hit.target):planEndTarget(...mapPoint(canvas,e))||shellSheetTarget(...mapPoint(canvas,e))
  if(walk&&poseTool==='end'){
   t=walkEndTarget(e,hit,t)
   if(t){pinWall=t.name;showPins();dragHint.textContent=t.name.slice(3)+' · 拖动 A / B 或靠近端点的墙面'}
  }
  const transform=walk&&(poseTool==='rotate'||poseTool==='scale')
  if(walk&&(!t||transform&&!t.o&&!t.dec||poseTool==='end'&&t.end==null)){
   dragHint.textContent=transform?'请按住家具、饰品或灯具左右拖动':poseTool==='end'?'点墙显示端点，再拖 A 或 B':'未选中可移动物件 · 拖空白处环视'
   if(transform)e.stopImmediatePropagation()
   return
  }
  if(!t)return
  if(walk){
   if(studio&&!studio.canLeave())return
   if(properties.open)properties.close()
   dragHint.removeAttribute('data-error')
   dragHint.textContent=t.name+' · '+(transform?'左右拖动':'按住并拖动')+' · Esc 取消'
  }
  const id=t.o?'f'+items.indexOf(t.o):t.dec?'d'+t.dec.id:null
  if(id&&e.shiftKey){e.stopImmediatePropagation();openBatch(id);return}
  const grouped=t.o?.group||t.dec?.value?.group
  if(id&&(grouped||transform&&t.o)){
   t.team=grouped?groupIds(id):new Set([id])
   t.tool=transform?poseTool:'move'
   t.rows=batchRows().filter(r=>t.team.has(r.id))
   if(t.tool==='rotate'&&t.o&&!grouped&&!t.o.lift)t.contact=faceSeat(t.box,0,t.box[6],false,.1)
  }
  e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
  grab={...t,walk,canvas,status:walk?dragHint:$('shellFeedback'),id:e.pointerId,x:e.clientX,y:e.clientY,axes:anchors(t),
   obs:t.o&&obstacleList(t.o),f:hit?.f,scale:walk?(t.depth||hit.depth)/hit.f:14400/shellSheet.getBoundingClientRect().width/planView(shellSheet).k}
 },true)
 function update(e){
  const t=grab
  if(!t||t.canvas!==canvas||t.id!==e.pointerId)return
  const u=e.clientX-t.x,v=t.y-e.clientY
  if(!t.move&&Math.hypot(u,v)<4)return
  const [dx,dy]=rotated(u*t.scale,v*t.scale,0,0,walk?-yaw*180/PI:0)
  if(t.team){
   const snap=snapEnabled&&!e.altKey,delta=snap?Math.round(u/5)*5:u
   const angle=t.tool==='rotate'?delta:0,scale=t.tool==='scale'?clamp(1+delta/100,.25,3):1
   let [x,y]=t.tool!=='move'?[0,0]:snap?snapBatch(t.rows,mm(dx),mm(dy)):[mm(dx),mm(dy)]
   if(snap&&angle&&t.contact)[x,y]=turnOffset(t.o,angle,t.contact)
   const value=t.tool==='rotate'?angle+'°':t.tool==='scale'?Math.round(scale*100)+'%':mm(x)+' / '+mm(y)+' mm'
   t.move={dx:0,dy:0,guides:[],outlines:transformedBoxes(t.rows,x,y,angle,scale),x,y,angle,scale,snap,
    text:t.rows.length+' 件 · '+value+(angle&&(x||y)?' · 贴墙':'')+' · 松手检查'}
  }else if(t.end!=null)t.move=endpointProposal(t,dx,dy,snapEnabled&&!e.altKey)
  else if(t.dec){
   t.move=poseProposal(t.dec,u,dx,dy,snapEnabled&&!e.altKey)
   t.box=decorBox(t.move.next,t.dec)
  }else{
   const snap=snapEnabled&&!e.altKey
   t.move=proposal(t,dx,dy,snap)
   if(t.o&&!t.move.issue)t.valid=t.move
  }
  previewMove(t)
 }
 canvas.addEventListener('pointermove',update)
 function finish(e){
  const t=grab
  if(!t||t.canvas!==canvas||e.pointerId!==t.id)return
  const end=e.type==='pointerup'
  if(end)update(e)
  grab=null;ghost.hidden=true
  if(!walk)drawShell()
  if(!end){t.status.textContent='已取消移动';return}
  if(t.team){
   if(!walk)suppressTap=true
   if(!t.move&&walk&&t.team.size===1)return pickWalk(e)
   if(!t.move)return openBatch([...t.team][0])
   const {x,y,angle,scale,snap}=t.move
   if(!x&&!y&&!angle&&scale===1)return choosePose(poseTool)
   const result=batchTransform(t.team,x,y,angle,false,snap,{scale})
   t.status.toggleAttribute('data-error',!!result.error)
   t.status.textContent=t.team.size===1&&result.error?result.error.replace('整组保持原位','请先移开再试'):result.error||result.text
   if(!walk)drawShell()
   return
  }
  if(!t.move){if(t.end!=null){if(!walk){suppressTap=true;showShell(false,t.name)}return}if(t.dec)openDecor(t.dec.id);else if(walk)pickWalk(e);return}
  if(!walk)suppressTap=true
  if(t.o&&t.move.issue&&t.valid)t.move={...t.valid,text:t.move.issue+' · 停在上个有效位置'}
  const {issue,dx,dy,next}=t.move
  if(t.dec){
   if(!issue)t.status.textContent=saveDecor('replace',t.dec,next)?t.move.text+' · 已保存':'保存失败，请备份'
   return
  }
  if(t.end!=null){
   if(!issue){commitShell(next,false,t.name);t.status.textContent=t.move.text+' · '+$('shellFeedback').textContent}
   return
  }
  if(issue||(!dx&&!dy))return
  if(t.o){
   const before=copyState()
   moveFurniture(t.o,t.move.candidate)
   const error=confirmMove(before)
   if(error){t.status.textContent=error;return}
   palette(theme)
   if(active)build()
   if(!active)draw()
   if(!walk)drawShell()
   t.status.textContent=savePlan()?[t.move.text,'已保存',fitWarning(t.o)].filter(Boolean).join(' · '):'本地写入失败，请下载备份。'
  }else{
   commitShell(next,t.mode,t.name)
   if(walk)t.status.textContent=$('shellFeedback').textContent
  }
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finish)
}
let suppressTap=false
shellSheet.onclick=e=>{
 if(wallPicking||suppressTap)return
 const [x,y]=mapPoint(shellSheet,e)
 if(!frameMode&&$('locateWall').getAttribute('aria-pressed')==='true'){
  $('wallX').value=gapMM(x);$('wallY').value=gapMM(y)
  positionMode(false);drawShell();return
 }
 const t=shellSheetTarget(x,y)
 if(t?.o)inspect(t.o,e)
 else if(t)showShell(t.mode,t.name)
}

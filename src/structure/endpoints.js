function planBase(c,focus=[]){
 const ctx=c.getContext('2d')
 ctx.resetTransform()
 ctx.clearRect(0,0,c.width,c.height)
 if(focus.length){
  const [a,b,,u,v]=bounds(focus.map(r=>r.box))
  const k=Math.max(.1,Math.min(.88,1050/(u-a),780/(v-b)))
  ctx.setTransform(k,0,0,-k,720-k*(a+u)/2,540+k*(b+v)/2)
 }else ctx.setTransform(c.width/14400,0,0,-c.height/10800,c.width/72,c.height*10600/10800)
 const {k,x,y}=planView(c),m=ctx.getTransform()
 ctx.setTransform(k*m.a,0,0,k*m.d,k*m.e+x*c.width,k*m.f+y*c.height)
 ctx.fillStyle='#fffdf6'
 for(const [,x,y,,u,v] of rooms)ctx.fillRect(x,y,u-x,v-y)
 return ctx
}
function mapPoint(canvas,e){
 const r=canvas.getBoundingClientRect(),m=canvas.getContext('2d').getTransform()
 return [((e.clientX-r.left)*canvas.width/r.width-m.e)/m.a,((e.clientY-r.top)*canvas.height/r.height-m.f)/m.d]
}
function planWalls(ctx,boxes){
 ctx.fillStyle='#214741'
 for(const b of boxes){traceBox(ctx,b);ctx.fill()}
}
let frameMode=false,shellHistory=[],wallPicking=null,wallRect=null
const frameDefault=g=>({width:+g.width.toFixed(3),height:g.height,shift:0,mode:'frame'})
function currentGroup(){return frameGroups.get($('frameSelect').value)}
function frameInput(){
 return {width:$('frameW').valueAsNumber,height:$('frameH').valueAsNumber,shift:$('frameShift').valueAsNumber,mode:$('frameMode').value}
}
// Keep the original wall's local axes so doors, windows and side finishes
// stay on the same side even when the free end is dragged past the fixed end.
function endpoints(b,angle=shell.angles?.[b[0]]||0){
 const [,x,y,,u,v]=b,cx=(x+u)/2,cy=(y+v)/2
 const q=v-y>u-x?[[cx,y],[cx,v]]:[[x,cy],[u,cy]]
 return q.map(p=>rotated(...p,cx,cy,angle))
}
const distance2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function endpointWalls(){
 return [...currentWalls.values()].filter(b=>b[3]===0&&!shell.removed.includes(b[0])&&Math.max(b[4]-b[1],b[5]-b[2])>=100)
}
function closestJoint(point,skip,limit=170){
 let best
 const walls=endpointWalls().filter(b=>!skip.has(b[0]))
 function consider(p,b,kind){
  const d=distance2(p,point)
  if(d>=limit)return
  best={point:p,name:b[0],kind};limit=d
 }
 for(const b of walls)for(const p of endpoints(b))consider(p,b,'接端点')
 if(best)return best
 for(const b of walls){
  const [a,c]=endpoints(b),dx=c[0]-a[0],dy=c[1]-a[1]
  const t=((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy)
  if(t>0&&t<1)consider([a[0]+t*dx,a[1]+t*dy],b,'接墙身')
 }
 return best
}
function setEndpoint(next,b,end,point){
 const pair=endpoints(b)
 pair[end]=point
 const [[x,y],[u,v]]=pair,len=distance2(...pair),cx=(x+u)/2,cy=(y+v)/2
 const w=b[4]-b[1],d=b[5]-b[2],vertical=d>w,thick=Math.min(w,d)
 if(len<Math.max(100,thick+.001))return '墙长至少 100 mm 且须大于厚度'
 const a=(vertical?thick:len)/2,c=(vertical?len:thick)/2
 const turn=wrapAngle(Math.atan2(v-y,u-x)*180/PI-(vertical?90:0)+180)-180
 ;(next.walls??={})[b[0]]=[cx-a,cy-c,b[3],cx+a,cy+c,b[6]]
 if(Math.abs(turn)>1e-8)(next.angles??={})[b[0]]=turn
 else if(next.angles)delete next.angles[b[0]]
 return ''
}
function endpointProposal(t,dx,dy,snap){
 const {b,end,name}=t,points=endpoints(b),[x,y]=points[end],other=points[1-end]
 const next=structuredClone(shell),moving=[[b,end]]
 const guides=[],skip=new Set([name])
 let joint,point=[x+dx,y+dy],issue=''
 if(snap){
  for(const wall of endpointWalls()){
   if(wall===b)continue
   const i=endpoints(wall).findIndex(p=>distance2(p,points[end])<.01)
   if(i>=0){moving.push([wall,i]);skip.add(wall[0])}
  }
  joint=closestJoint(point,skip)
  if(joint)point=joint.point
  else point=point.map((v,i)=>{
   if(Math.abs(v-other[i])<80)return guides[i]=other[i]
   return Math.round(v/25)*25
  })
 }
 const outlines=[]
 for(const [wall,i] of moving){
  issue=setEndpoint(next,wall,i,point)
  if(issue)break
  const local=[wall[0],...next.walls[wall[0]]]
  outlines.push(twist(local,local,next.angles?.[wall[0]]))
 }
 issue||=shellIssue(next)
 if(!issue)issue=wallConflict(next,skip)
 const angle=wrapAngle(Math.atan2(point[1]-other[1],point[0]-other[0])*180/PI+(end?0:180))
 const label=joint?joint.kind+' '+joint.name.slice(3):moving.length>1?'联动 '+moving.length+' 段':'墙端'
 return {next,dx:0,dy:0,guides,point,outlines,issue,text:issue||label+' · '+gapMM(distance2(other,point))+' mm · '+mm(angle)+'°'}
}
const endMode=()=>$('endPlan').getAttribute('aria-pressed')==='true'
function pin(ctx,x,y,r,label){
 ctx.beginPath();ctx.arc(x,y,r,0,2*PI)
 ctx.fillStyle='#075a55';ctx.fill();ctx.lineWidth=r*.21;ctx.strokeStyle='white';ctx.stroke()
 if(label){
  ctx.fillStyle='white';ctx.font='bold '+r*1.25+'px system-ui'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y)
 }
}
// Keep handles legible on narrow touch screens. Coordinates in the plan are mm.
function pinRadius(){
 return clamp(144000/($('shellMap').clientWidth||475),195,440)/planView(shellSheet).k
}
function planEndpoints(ctx){
 if(frameMode!==false)return
 const current=$('wallSelect').value,r=pinRadius()
 ctx.save();ctx.scale(1,-1)
 for(const b of endpointWalls()){
  if(b[0]===current||!endMode())continue
  for(const [x,y] of endpoints(b))pin(ctx,x,-y,r*.44)
 }
 if(currentWalls.has(current)&&!shell.removed.includes(current)&&!currentWalls.get(current)[3])
  endpoints(currentWalls.get(current)).forEach(([x,y],i)=>pin(ctx,x,-y,r,i?'B':'A'))
 ctx.restore()
}
function planEndTarget(x,y){
 if(frameMode!==false)return
 const current=$('wallSelect').value
 let best,limit=pinRadius()*1.4
 for(const b of endpointWalls()){
  if(!endMode()&&b[0]!==current)continue
  endpoints(b).forEach((p,end)=>{
   const dist=distance2([x,y],p)
   if(dist>limit||dist===limit&&b[0]!==current)return
   best={b,name:b[0],mode:false,end,box:twist(b,b,shell.angles?.[b[0]])};limit=dist
  })
 }
 return best
}
let pinWall=null,screenPins=[]
function showPins(){
 const overlay=$('wallPins')
 screenPins=[]
 overlay.hidden=!pinWall||$('dragPanel').hidden||poseTool!=='end'
 if(overlay.hidden)return
 const b=currentWalls.get(pinWall)
 if(!b||shell.removed.includes(pinWall)){overlay.hidden=true;return}
 const w=overlay.width=cv.clientWidth,h=overlay.height=cv.clientHeight,ctx=overlay.getContext('2d')
 const f=Math.max(h,w*.58)*.5/Math.tan(+$('fov').value*PI/360)
 const z=clamp(Z-240,b[3]+5,b[6]-5)-Z
 endpoints(b).forEach(([x,y],end)=>{
  x-=X;y-=Y
  const fw=x*Math.sin(yaw)+y*Math.cos(yaw),depth=fw*Math.cos(pitch)+z*Math.sin(pitch)
  if(depth<24)return
  const u=w/2+f*(x*Math.cos(yaw)-y*Math.sin(yaw))/depth,v=h/2-f*(z*Math.cos(pitch)-fw*Math.sin(pitch))/depth
  if(v<0||v>h)return
  // On phones, a wall can be wider than the whole field of view.
  const px=clamp(u,28,w-28)
  if(px!==u){
   ctx.beginPath();ctx.moveTo(px,v);ctx.lineTo(u,v)
   ctx.strokeStyle='#075a55';ctx.lineWidth=5;ctx.stroke()
  }
  pin(ctx,px,v,16,end?'B':'A')
  screenPins.push({x:px,y:v,b,name:pinWall,end,depth,box:twist(b,b,shell.angles?.[pinWall]),mode:false})
 })
}
function walkEndTarget(e,hit,t){
 const rect=cv.getBoundingClientRect()
 const handle=!$('wallPins').hidden&&screenPins.find(q=>Math.hypot(q.x+rect.left-e.clientX,q.y+rect.top-e.clientY)<22)
 if(handle)return handle
 if(t?.dec&&/画/.test(t.dec.label)){
  const seat=faceSeat(t.box,t.box[3],t.box[6]-t.box[3])
  if(seat)t=[...dragTargets()].find(q=>q.b&&q.name==='墙体/'+seat.name)
 }
 if(!t?.b||t.b[3]||t.mode!==false)return
 const [a,b]=endpoints(t.b)
 const p=[X+hit.dir.x*hit.range,Y+hit.dir.y*hit.range]
 return {...t,end:distance2(p,a)<=distance2(p,b)?0:1}
}

$('endPlan').onclick=()=>{
 const on=!endMode()
 $('endPlan').setAttribute('aria-pressed',String(on))
 $('endPlan').textContent=on?'只看选中墙端':'显示全部墙端'
 if(frameMode!==false)showShell(false)
 else drawShell()
}
const wallFields=['X','Y','Length','Depth','Height']

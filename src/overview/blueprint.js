function hinge(door){
 const mode=swings[door[0]]??defaultSwing(door),dx=mode%2?-1:1,dy=mode<2?1:-1
 const vertical=verticalDoor(door),a=vertical?2:1,b=3-a
 const local=door.local||door,angle=frameGroups.get(door[0].slice(3)).angle||0
 const r=local[a+3]-local[a],mid=(door[1]+door[4])/2,cy=(door[2]+door[5])/2
 const [x,y]=rotated(mid-(vertical?0:dx*r/2),cy-(vertical?dx*r/2:0),mid,cy,angle)
 return {x,y,dx,dy,r,angle,a,b}
}
function linePlan(project,d,s){
 ctx.save()
 ctx.lineJoin='round';ctx.lineCap='round'
 function path(points,stroke,width,fill){
  ctx.beginPath()
  for(const [j,[x,y]] of points.entries()){
   const [u,v]=project(x,y,0)
   if(j)ctx.lineTo(u,v);else ctx.moveTo(u,v)
  }
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width*d;ctx.stroke()}
 }
 const boxes=M.B.filter(visible)
 for(const b of boxes)if(b[0].startsWith('地面/'))path(outline(b),null,0,b[7]===26?'#29333a':'#282d33')
 for(const b of boxes.filter(b=>!/^地面|^墙体|^玻璃|^房门|^窗框/.test(b[0])).sort((a,b)=>a[6]-b[6])){
  if(b[3]>=2200||b.patch)continue
  const soft=b.owner&&rug(b.owner)
  if(soft)ctx.setLineDash([4*d,3*d])
  path(outline(b),soft?'#646c70':'#9ca9ac',.8,soft?'#31373b':'#343c42')
  ctx.setLineDash([])
 }
 for(const b of boxes)if(b[0].startsWith('墙体/')&&b[3]<1150){
  const cut=b[6]>=1150
  path(outline(b),cut?'#e0ded4':'#adb4b2',cut?1.1:.7,cut?'#bcbebc':'#424a50')
 }
 for(const b of boxes){
  if(b[0].startsWith('窗框/')&&b[3]<=1150&&b[6]>=1150)path(outline(b),'#abcac7',1,'#363e44')
  if(b[7]!==5)continue
  const q=outline(b),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const i=len(q[0],q[1])>=len(q[1],q[2])?0:1
  const [x,y]=q[i],u=q[i+1][0]-x,v=q[i+1][1]-y,L=Math.hypot(u,v)||1
  const point=(t,n)=>[x+u*t-v*n/L,y+v*t+u*n/L]
  path([point(0,-37),point(1,-37),point(1,37),point(0,37)],'#85d8cb',1,'#295456')
  path([point(0,0),point(1,0)],'#77b2af',.7)
  const symbol=shell.symbols?.[b[0].slice(3)]
  if(symbol==='fixed')path([point(.45,-85),point(.55,85),point(.55,-85),point(.45,85)],'#d4efea',1)
  if(symbol==='left'||symbol==='right'){
   const side=symbol==='left'?1:-1
   path([point(0,0),point(0,L*side)],'#98e7d7',1.35)
   ctx.setLineDash([3*d,3*d])
   path(Array.from({length:17},(_,i)=>point(Math.cos(i*Math.PI/32),side*L*Math.sin(i*Math.PI/32))),'#98e7d7',1)
   ctx.setLineDash([])
  }
  if((symbol==='slide'||b[0].includes('移门'))&&L*s>18*d){
   const k=120/L
   path([point(.22,-145),point(.78,-145)],'#98e7d7',1)
   path([point(.78-k,-210),point(.78,-145),point(.78-k,-80)],'#98e7d7',1)
  }
 }
 for(const door of doors){
  const {x,y,dx,dy,r,angle,a}=hinge(door)
  const arc=Array.from({length:25},(_,i)=>{
   const u=r*dx*Math.cos(i*Math.PI/48),v=r*dy*Math.sin(i*Math.PI/48)
   return rotated(x+(a===1?u:v),y+(a===1?v:u),x,y,angle)
  })
  ctx.setLineDash([3*d,3*d]);path(arc,'#b8b4a7',1);ctx.setLineDash([])
  path([[x,y],arc.at(-1)],'#ecd3ab',1.7)
  if($('door').checked)path([[x,y],arc[0]],'#dfc396',1)
 }
 ctx.restore()
}
function roomLabels(project,d,fast){
 const used=[],bounds=c.getBoundingClientRect()
 for(const id of ['cue','dock']){
  const rect=$(id).getBoundingClientRect()
  if(rect.width)used.push([(rect.left-bounds.left)*d,(rect.top-bounds.top)*d,(rect.right-bounds.left)*d,(rect.bottom-bounds.top)*d])
 }
 if(studio.piece()||!$('tag').checked&&!measurements.houseDims)return used
 const small=W/d<600
 for(const [x,y] of marks)used.push([(x-36)*d,(y-12)*d,(x+36)*d,(y+12)*d])
 const obstacles=[]
 if(!fast&&$('fur').checked)for(const o of items){
  if(rug(o))continue
  const ring=outline(footprint(o)),top=elevation(o)+dimensions(o)[2]
  const pts=ring.flatMap(q=>[project(...q,0),project(...q,top)])
  const xx=pts.map(p=>p[0]),yy=pts.map(p=>p[1])
  obstacles.push([Math.min(...xx),Math.min(...yy),Math.max(...xx),Math.max(...yy)])
 }
 ctx.save()
 const font=(small?11:13)*d
 ctx.font='550 '+font+'px system-ui'
 const focus=studio.selection()
 for(const zone of [...zones].sort((a,b)=>(a===focus?-1:b===focus?1:b.area-a.area))){
  const area=measurements.houseDims||focus===zone,r=(area&&!small?20:12)*d
  const name=studio.title(zone),size=zone.area.toFixed(2)+' m²'
  const half=Math.max(ctx.measureText(name).width/2+8*d,area&&!small?36*d:0)
  const [x,y]=project(zone.x,zone.y,mode===1?0:600)
  if(x<0||y<0||x>W||y>H)continue
  const candidates=[[x,y]]
  if(!fast){
   for(const ox of [0,-650,650,-1250,1250])for(const oy of [0,660,-660,1200,-1200]){
    const u=zone.x+ox,v=zone.y+oy
    if([[0,0],[330,0],[-330,0],[0,280],[0,-280]].every(([i,j])=>zoneAt(u+i,v+j)===zone))candidates.push(project(u,v,mode===1?0:300))
   }
   for(const pt of candidates){
    const [u,v]=pt
    pt.score=Math.hypot(x-u,y-v)+(obstacles.some(b=>overlap(b,[u-half,v-r,u+half,v+r]))?100*d:0)
   }
   candidates.sort((a,b)=>a.score-b.score)
  }
  for(const off of [-1,1,-2,2])candidates.push([x,y+off*(r*2+5*d)],[x+off*(half+8*d),y])
  for(const [u,v] of candidates){
   const box=[u-half-3*d,v-r-3*d,u+half+3*d,v+r+3*d]
   if(box[0]<0||box[1]<(area?(small?100:34)*d:0)||box[2]>W||box[3]>H||used.some(b=>overlap(b,box)))continue
   used.push(box)
   studio.labels.push({zone,x:u/d,y:v/d,w:half/d,h:r/d})
   if(Math.hypot(u-x,v-y)>half&&focus===zone){
    ctx.strokeStyle='#bee9e2';ctx.lineWidth=d
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
   }
   ctx.fillStyle=studio.selection()===zone?'#155449':'#11181ee0'
   ctx.beginPath();ctx.roundRect(u-half,v-r,half*2,r*2,5*d);ctx.fill()
   ctx.fillStyle='#fcf6ea';ctx.fillText(name,u,v-(area&&!small?7*d:0))
   if(area&&!small){
    ctx.save();ctx.font='500 '+11*d+'px system-ui';ctx.fillStyle='#9cdad0';ctx.fillText(size,u,v+8*d);ctx.restore()
   }
   break
  }
 }
 ctx.restore()
 return used
}
// Use the same transformed polygons as the drawing. Narrow openings get a
// small pick tolerance so they remain usable with the whole house in view.
function planHit(x,y){
 let id=-1,highest=-Infinity
 M.B.forEach((b,i)=>{
  if(!visible(b)||!inBox(b,x,y,b[7]===5?42:b.owner?12:0))return
  const wall=/^(墙体|窗框|房门)/.test(b[0])
  if(wall&&b[3]>=1150||b[3]>=2200)return
  const height=b[7]===5?1250:wall?Math.min(1150,b[6]):b[6]
  if(height>=highest){id=i;highest=height}
 })
 for(const door of doors){
  const {x:a,y:b,r,angle,dy,dx}=hinge(door)
  const [u,v]=rotated(x-a,y-b,0,0,-angle)
  const [along,across]=verticalDoor(door)?[v*dx,u*dy]:[u*dx,v*dy]
  if(Math.abs(along)<42&&across>=0&&across<=r)return M.B.findIndex(part=>part[0]===door[0]&&part[3]===door[3])
 }
 return id
}

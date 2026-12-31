const swingLabels=['西铰向北','东铰向北','西铰向南','东铰向南']
const verticalDoor=b=>{const p=b.local||b;return p[5]-p[2]>p[4]-p[1]}
const swingOptions=b=>verticalDoor(b)?['南铰向东','北铰向东','南铰向西','北铰向西']:swingLabels
const defaultSwing=b=>['房门/主卫','房门/公卫','房门/儿童房'].includes(b[0])?0:2
const gapMM=n=>+n.toFixed(2)
const sizeText=(values,format=Math.round)=>values.map(format).join(' × ')
const componentType={'墙体':'wallDims','玻璃':'glassDims','房门':'doorDims','灯具':'lightDims'}
function componentRows(all=false,geometryOnly=false){
 const rows=[]
 for(const b of M.B){
  const [name,x,y,z,u,v,t,m]=b,key=componentType[name.split('/')[0]]
  if(!key||(!all&&(!measurements[key]||!visible(b))))continue
  const lamp=key==='lightDims',door=key==='doorDims'
  if(lamp&&m!==16||door&&z!==12)continue
  if(lamp&&name.endsWith('餐桌纸灯')&&(b.original||b)[3]!==1810)continue
  if(geometryOnly){rows.push({box:b,key,x,y,z,u,v,t});continue}
  const q=b.quad
  const width=q?Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]):u-x
  const depth=q?Math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1]):v-y
  const size=lamp?sizeText([width+epsilonMM,depth+epsilonMM])+' · 底高 '+Math.round(z):sizeText([Math.max(width,depth),t-z,Math.min(width,depth)],key==='wallDims'?gapMM:Math.round)
  const info=door?swingOptions(b)[swings[name]??defaultSwing(b)]:lamp?'发光面':'底高 '+Math.round(z)
  const title=name.slice(3).replace(/^CAD(\d+)$/,'墙段 $1')+(door?'门':key==='glassDims'&&!name.includes('移门')?'玻璃':'')
  rows.push({box:b,key,title,size,info,x,y,z,u,v,t})
 }
 return rows
}
// applyPieces replaces M.B on a geometry change. Camera movement only
// needs to project the retained geometry, not rebuild every solid.
let dimensionCache
function measurementGeometry(){
 const mask=measureKeys.map(k=>+measurements[k]).join('')+ +$('fur').checked+ +$('fixtures').checked+ +!!pref.hideRug
 if(dimensionCache?.model===M.B&&dimensionCache.mask===mask)return dimensionCache
 const parts=measureKeys.slice(2).some(k=>measurements[k])?componentRows(false,true):[]
 const objects=[]
 if(measurements.objectDims&&$('fur').checked){
  const list=dress.services?items:items.concat(serviceKits().map(({type,x,y,z})=>({type,x,y,r:0,lift:z})))
  for(const o of list){
   if(rug(o)&&(pref.hideRug||muted('客厅地毯',o)))continue
   const z=elevation(o)
   objects.push({o,z,top:z+dimensions(o)[2],box:footprint(o),room:getRoom(o.x,o.y)})
  }
 }
 return dimensionCache={model:M.B,mask,parts,objects}
}
function sizeLabels(pen,project,w,h,d,walkRoom=-1,used=[],selected=studio?.piece()){
 const editor=pen.canvas===c||pen.canvas===$('measureWalk')?directEdit:null
 if(!selected&&!measureKeys.some(k=>measurements[k])){editor?.clear();return}
 editor?.begin(pen.canvas)
 pen.save()
 const walk=walkRoom>=0
 if(walk){
  const base=pen.canvas.getBoundingClientRect()
  for(const id of ['mapbox','opts','dragPanel','pad','property','finishes','how','eyeLabel']){
   const r=$(id)?.getBoundingClientRect()
   if(r?.width)used.push([(r.left-base.left)*d,(r.top-base.top)*d,(r.right-base.left)*d,(r.bottom-base.top)*d])
  }
  used.push([0,0,w,(w/d<=540?125:72)*d])
 }
 const ruler=dimensionLayer(pen,w,h,d,used,walk)
 // A selection replaces the overview, including any global dimensions.
 if(selected&&$('fur').checked){
  const o=selected,z=elevation(o),top=z+dimensions(o)[2],box=footprint(o)
  editor?.drawGaps(o,project,ruler,d,'piece')
  ruler.draw(outline(box),z,top,project,undefined,editor?.fields(box,o,{project,d}))
  if(editor){
   const center=project(o.x,o.y,(z+top)/2)
   const pt=project(o.x,o.y,top)
   const grip=ruler.handle(center,Math.min(110*d,Math.max(26*d,Math.abs(pt[1]-center[1]))))
   if(grip)editor.grip(o,center,grip,project,d)
   editor.drawGaps(o,project,ruler,d,'wall')
   editor.end()
  }
  pen.restore()
  return
 }
 if(measurements.houseDims){
  const width=14045.49,depth=10419.84
  if(!walk){
   ruler.draw(rectPoints(['',0,0,0,width,depth]),0,2800,project)
   if(!studio)for(const zone of zones){
    const [x,y]=project(zone.x,zone.y,80)
    const title=zone.name+' '+zone.area.toFixed(2)+' m²',r=pen.measureText(title).width/2+5*d
    const box=[x-r,y-10*d,x+r,y+10*d]
    if(used.some(b=>overlap(b,box)))continue
    used.push(box);pen.fillStyle='#12242bf5';pen.fillRect(x-r,y-10*d,2*r,20*d)
    pen.fillStyle='white';pen.fillText(title,x,y)
   }
  }else{
   // Both ends of the apartment normally lie outside a first-person view.
   const left=26*d,top=(w/d<=540?176:140)*d,s=Math.min(136*d/width,(h-top-28*d)/depth)
   if(s>0&&!used.some(b=>overlap(b,[left-19*d,top-25*d,left+width*s+29*d,top+depth*s+9*d]))){
    const map=(x,y)=>[left+x*s,top+(depth-y)*s,100]
    pen.fillStyle='#10202be8';pen.beginPath();pen.roundRect(left-19*d,top-25*d,width*s+48*d,depth*s+34*d,8*d);pen.fill()
    for(const room of rooms){
     const [x,y]=map(room[1],room[5])
     pen.fillStyle=room===rooms[walkRoom]?'#3c897b':'#46585f'
     pen.fillRect(x,y,(room[4]-room[1])*s-d,(room[5]-room[2])*s-d)
    }
    ruler.span(map(0,depth),map(width,depth),width,-14*d)
    ruler.span(map(width,depth),map(width,0),depth,-15*d)
    used.push([0,top-25*d,left+width*s+30*d,top+depth*s+10*d])
   }
   ruler.draw(outline(rooms[walkRoom]),0,2800,project,[2])
  }
 }
 const targets=[]
 function add(box,z,top,key,o){
  const [,x,y,,u,v]=box
  const [a,b,depth]=project((x+u)/2,(y+v)/2,(z+top)/2)
  if(walk&&(depth<24||a<0||b<0||a>w||b>h))return
  const score=Math.max(u-x,v-y)/(walk?depth:1)/(1+Math.hypot(a/w-.5,b/h-.5))
  targets.push({box,z,top,key,score,o})
 }
 const {parts,objects}=measurementGeometry(),room=rooms[walkRoom]
 const measuredWalls=new Set(),focus=studio?.wall()
 for(const part of parts){
  let {box,x,y,z,u,v,t,key}=part
  if(key==='wallDims'&&currentWalls.has(box[0])){
   if(measuredWalls.has(box[0]))continue
   measuredWalls.add(box[0])
   const host=currentWalls.get(box[0])
   box=twist(host,host,shell.angles?.[host[0]])
   ;[,x,y,z,u,v,t]=box
  }
  if(walk&&(x>room[4]+150||u<room[1]-150||y>room[5]+150||v<room[2]-150))continue
  add(box,z,t,key)
 }
 for(const item of objects){
  if(!rug(item.o)&&(!walk||item.room===walkRoom))add(item.box,item.z,item.top,'objectDims',item.o)
 }
 // One representative per enabled category. Never use the thin edge
 // of a wall, pane or door as a substitute for a hidden length.
 const planWallsOnly=pen.canvas===c&&mode===1&&measurements.wallDims&&measureKeys.filter(k=>measurements[k]).length===1
 const shown=new Set(),overview=measureKeys.filter(k=>measurements[k]).length>1
 // In perspective the wall behind a sofa can project across its seat.
 // Use only one visible subject and prefer furniture over the structure.
 targets.sort((a,b)=>Number(b.box[0]===focus)-Number(a.box[0]===focus)||(walk&&!!a.o!==!!b.o?(a.o?-1:1):b.score-a.score))
 for(const {box,z,top,key,o} of targets){
  if(shown.has(key)&&!planWallsOnly)continue
  const ring=outline(box)
  const long=verticalDoor(box)?1:0
  const axes=box[0]===focus&&key==='wallDims'?[long,1-long,2]:overview&&!walk?[long]:o?[0,1,2]:key==='lightDims'?[0,1]:[long,2]
  if(ruler.draw(ring,z,top,project,axes,editor?.fields(box,o)))shown.add(key)
  if(walk&&shown.size)break
 }
 editor?.end()
 pen.restore()
}
// Share the hinge and the local axes with the door-clearance check.

function tableSeat(box,owner,maxGap=95,target=null){
 let best
 for(const b of M.B){
  if(target&&b.owner!==target||owner&&b.owner===owner||b.accessory||b[6]<200||b[6]>1550||
     !b.owner?.type.includes('床头柜')&&!/^(北橱柜|西橱柜|南橱柜|主卫洗手台|公卫洗手台)$/.test(b.owner?.type)&&!products.get(b.owner?.type)?.rise&&b.owner?.type!==studyDesk&&b.owner?.type!==walnutTV&&b.owner?.type!==sideTea&&!/^(家具\/(茶几|餐桌|工作室电脑桌|儿童学习桌|电视柜|.*床头柜)|柜体\/.*床头柜|厨卫\/.*台面)$/.test(b[0]))continue
  if(b.owner&&kit.get(b.owner.type)?.service&&b.source[3]!==840)continue
  if(products.get(b.owner?.type)?.rise&&b.source[6]!==750)continue
  if(b.owner?.type===studyDesk&&b.source[6]!==740)continue
  if(b.owner?.type===sideTea&&![360,380].includes(b.source[6]))continue
  const ring=outline(b),a=ring[0]
  let dx=0,dy=0,fit=true
  for(const i of [1,3]){
   const length=distance2(a,ring[i])
   if(length<160){fit=false;break}
   const x=(ring[i][0]-a[0])/length,y=(ring[i][1]-a[1])/length
   const values=outline(box).map(p=>(p[0]-a[0])*x+(p[1]-a[1])*y)
   const lo=Math.min(...values),hi=Math.max(...values)
   if(hi-lo>length+.001){fit=false;break}
   const slide=lo<0?-lo:hi>length?length-hi:0
   dx+=slide*x;dy+=slide*y
  }
  const gap=Math.hypot(dx,dy)
  if(fit&&gap<=maxGap&&(!best||gap<best.gap||gap===best.gap&&b[6]>best.z))
   best={dx,dy,gap,z:b[6],owner:b.owner,name:b.owner?.type||b[0].slice(3)}
 }
 return best
}
function faceSeat(box,z,height,turn=false,reach=115,host=null){
 let best
 const cx=(box[1]+box[4])/2,cy=(box[2]+box[5])/2,points=outline(box)
 for(const wall of wallBases){
  if(host&&wall[0]!==host||wall[6]<=z||wall[3]>=z+height)continue
  const ring=outline(wall)
  for(let i=0;i<4;i++){
   const a=ring[i],b=ring[(i+1)%4],len=distance2(a,b)
   if(len<100)continue
   const tx=(b[0]-a[0])/len,ty=(b[1]-a[1])/len
   const along=(cx-a[0])*tx+(cy-a[1])*ty
   if(along<0||along>len)continue
   const d=(cx-a[0])*ty-(cy-a[1])*tx
   if(d<0)continue
   const half=turn?Math.min(distance2(points[0],points[1]),distance2(points[0],points[3]))/2:
    Math.max(...points.map(([x,y])=>(cx-x)*ty-(cy-y)*tx))
   const gap=d-half
   if(Math.abs(gap)>reach||best&&Math.abs(gap)>=best.gap)continue
   const angle=wrapAngle(Math.atan2(ty,tx)*180/PI-(distance2(points[0],points[1])<distance2(points[0],points[3])?90:0))
   best={dx:-gap*ty,dy:gap*tx,gap:Math.abs(gap),name:wall[0].slice(3),angle,host:wall[0],side:i}
  }
 }
 return best
}
// Attachment coordinates are relative to the host, never to a temporary room number.
// A table reference uses the plan's own item order, remapped on removal.
function mountLabel(m){
 if(!m)return '独立放置'
 if(m.lost)return '待重新吸附 · '+m.name
 return m.kind==='floor'?'跟随地面':'跟随 '+m.name
}
function tableLink(p,seat){
 const o=seat?.owner
 if(!o)return
 const [w,d]=dimensions(o),[x,y]=rotated(p.x-o.x,p.y-o.y,0,0,-90*o.r)
 return {kind:'table',host:items.indexOf(o),name:o.type,u:x/w,v:y/d,turn:(p.angle??90*p.r)-90*o.r}
}
function edgeFrame(name,side){
 const b=currentWalls.get(name)
 if(!b||shell.removed.includes(name))return
 const ring=outline(twist(b,b,shell.angles?.[name]))
 const [x,y]=ring[side],[u,v]=ring[(side+1)%4],len=Math.hypot(u-x,v-y)
 return {x,y,len,tx:(u-x)/len,ty:(v-y)/len,h:b[6],angle:Math.atan2(v-y,u-x)*180/PI}
}
function wallLink(p,wall){
 const f=edgeFrame(wall.host,wall.side)
 if(!f)return
 return {kind:'wall',name:wall.name,side:wall.side,u:clamp(((p.x-f.x)*f.tx+(p.y-f.y)*f.ty)/f.len,0,1),
  v:(p.z||0)/f.h,turn:(p.angle??90*p.r)-f.angle}
}
function setTurn(p,angle){
 if(p.r!=null)p.r=wrapAngle(angle)/90
 else if(Math.abs(wrapAngle(angle-p.angle+180)-180)>1e-8)p.angle=wrapAngle(angle)
}
function floorZ(box){
 const mat=items.find(o=>rug(o)&&!pref.hideRug&&!muted('客厅地毯',o)&&planarOverlap(box,footprint(o)))
 return mat?dimensions(mat)[2]:0
}
function alignAttached(p,e){
 const m=p.mount,prop=p.r==null
 const box=()=>prop?decorBox(p,e):footprint(p)
 if(m.kind==='floor'){
  if(prop)p.z=p.type==='地毯'?0:floorZ(box())
  return ''
 }
 if(m.kind==='table'){
  const o=items[m.host]
  if(!o||o===p||o.type!==m.name)return '找不到原台面'
  const [w,d]=dimensions(o),[x,y]=rotated(w*m.u,d*m.v,0,0,90*o.r)
  p.x=o.x+x;p.y=o.y+y;setTurn(p,m.turn+90*o.r)
  const seat=tableSeat(box(),p,Infinity,o)
  if(!seat)return '台面过小'
  p.x+=seat.dx;p.y+=seat.dy
  if(prop)p.z=seat.z
  else p.lift=seat.z
  return ''
 }
 const f=edgeFrame('墙体/'+m.name,m.side)
 if(f){
  setTurn(p,f.angle+m.turn)
  const b=box(),q=outline(b)
  const width=Math.max(...q.map(([x,y])=>Math.abs((x-p.x)*f.tx+(y-p.y)*f.ty)))
  const depth=Math.max(...q.map(([x,y])=>Math.abs((x-p.x)*f.ty-(y-p.y)*f.tx)))
  const height=b[6]-b[3]
  if(width*2>f.len+.01||m.v&&height>f.h)return '墙面空间不足'
  const along=clamp(m.u*f.len,width,f.len-width)
  p.x=f.x+along*f.tx+depth*f.ty;p.y=f.y+along*f.ty-depth*f.tx
  if(prop)p.z=m.v?Math.min(f.h-height,m.v*f.h):floorZ(box())
  const z=prop?p.z:elevation(p)
  const support=faceSeat(box(),z,height,false,.1,'墙体/'+m.name)
  if(support&&support.side===m.side){delete m.lost;return ''}
 }
 // Missing wall or an opening at the anchor. Seek a neighbouring face on the
 // same side of the room. Never drop a wall light or picture onto the floor.
 const b=box(),wall=faceSeat(b,prop?p.z:elevation(p),b[6]-b[3],prop&&/画|窗帘|层板/.test(p.type),450)
 if(wall){
  p.x+=wall.dx;p.y+=wall.dy
  if(prop&&/画|窗帘|层板/.test(p.type))p.angle=wall.angle
  p.mount=wallLink(p,wall)
 }else m.lost=true
 return ''
}
function mountedObjects(){
 const list=items.filter(o=>o.mount).map(p=>({p,name:p.type}))
 for(const e of accessories.values()){
  const p=e.index!=null?dress.added[e.index]:(e.owner?e.owner.decor:dress.overrides)?.[e.key]
  if(p?.mount)list.push({p,id:e.id,name:e.label})
 }
 return list
}
function dependsOn(p,host){
 for(let i=0;i<items.length&&p?.mount?.kind==='table';i++){
  p=items[p.mount.host]
  if(p===host)return true
 }
 return false
}
function followSurfaces(){
 if(!items.some(o=>o.mount)&&!hasDress())return ''
 applyPieces()
 const queue=mountedObjects(),visited=new Set(),checking=new Set()
 function place(node){
  const {p,id,name}=node
  if(visited.has(p))return ''
  if(checking.has(p))return '不能循环关联台面'
  checking.add(p)
  if(p.mount.kind==='table'){
   const parent=queue.find(n=>n.p===items[p.mount.host])
   const error=parent&&place(parent)
   if(error)return error
  }
  const error=alignAttached(p,accessories.get(id))
  if(error)return name+' · '+error
  visited.add(p)
  if(!id&&queue.some(n=>n.p.mount.kind==='table'&&items[n.p.mount.host]===p))applyPieces()
  return ''
 }
 for(const node of queue){
  const error=place(node)
  if(error)return error
 }
 if(queue.length)applyPieces()
 for(const e of accessories.values()){
  if(!e.value?.anchorSize)continue
  if(!fitsPose(e.value,e))return e.label+' · 跟随家具后超出房屋范围'
  const error=decorConflict(decorBox(e.value,e),e,e.value.type==='原件'?e.label:e.value.type)
  if(error)return e.label+' · '+error
 }
 for(const {p,id,name} of queue){
  const e=accessories.get(id)
  if(id&&!e)continue
  if(e){
   const error=!fitsPose(p,e)?'高度或位置超限':decorConflict(decorBox(p,e),e,p.type==='原件'?name:p.type)
   if(error)return name+' · '+error
  }else{
   const parts=solids(p),hit=obstacleList(p).find(b=>parts.some(a=>collides(a,b)))
   if(!supported(p)||parts.some(a=>a[6]>2800.01)||hit)return name+' · '+(hit?'碰到'+(hit.owner?.type||hit[0].slice(3)):'超出房屋范围')
  }
 }
 return ''
}
function restoreObjects(state){
 const data=JSON.parse(state)
 items=data.items;dress=data.dress
 applyPieces()
}
function confirmMove(before,edited){
 pruneGroups()
 const issue=followSurfaces()||(edited&&updateCaseLines(edited))
 if(!issue){checkpoint(before);return ''}
 const index=items.indexOf(focusPiece),selected=items.indexOf(picked)
 restoreObjects(before)
 if(index>=0)focusPiece=items[index]
 if(selected>=0)picked=items[selected]
 return issue+'，已保留原位置'
}

function integralParts(o){
 return items.filter(p=>serviceHosts[p.type]&&kit.get(o.type)?.service&&p.mount?.kind==='table'&&items[p.mount.host]===o)
}
function deleteLabel(o){
 const n=integralParts(o).length
 return n?'删除 '+(n+1)+' 件':'删除'
}
$('deleteService').onclick=()=>{
 if(!items.includes(picked))return
 const before=copyState()
 removeHost(picked)
 const issue=confirmMove(before)
 if(issue){$('propError').textContent=issue;return}
 properties.close()
 focusPiece=items.find(q=>roomOf(q)===roomOf(picked))||null
 savePlan()
 if(editor.open)refresh()
 else{
  palette(theme)
  if(active)build()
  else draw()
 }
}
function removeHost(o){
 // Integral sink and hob inserts leave with the cabinet. Freestanding
 // tabletop objects keep the ordinary floor fallback.
 for(const part of integralParts(o))removeHost(part)
 const index=items.indexOf(o)
 updateCaseLines(o,true)
 for(const p of planObjects(items,dress)){
  if(p?.mount?.kind!=='table')continue
  if(p.mount.host===index){
   p.mount={kind:'floor'}
   if(p.r==null)p.z=0
   else delete p.lift
  }else if(p.mount.host>index)p.mount.host--
 }
 for(const u of dress.utilities||[]){
  if(u.link?.host===index)delete u.link
  else if(u.link?.host>index)u.link.host--
 }
 items.splice(index,1)
}


function furnitureSeat(o,x,y,snap,obs){
 const candidate={...o,x,y}
 delete candidate.lift;delete candidate.mount
 let label=''
 const box=footprint(candidate)
 const seat=!rug(o)&&!cabinetTypes[o.type]&&!products.get(o.type)?.wall&&snap&&tableSeat(box,o)
 if(seat){
  candidate.x+=seat.dx;candidate.y+=seat.dy;candidate.lift=seat.z
  candidate.mount=tableLink(candidate,seat)
  label=seat.name+' 台面 '+Math.round(seat.z)+' mm'
 }else if(snap){
  const wall=faceSeat(box,elevation(candidate),box[6])
  if(wall){
   candidate.x+=wall.dx;candidate.y+=wall.dy;candidate.mount=wallLink(candidate,wall);label='贴墙 '+wall.name
  }else{candidate.mount={kind:'floor'};label=elevation(candidate)?'地毯':'地面'}
 }
 const parts=solids(candidate)
 const hit=obs.find(b=>parts.some(a=>collides(a,b)))
 const issue=seat?.owner&&dependsOn(seat.owner,o)?'不能循环关联台面':!supported(candidate)?'超出地面':parts.some(a=>a[6]>2800.001)?'超过层高':
  hit?'碰到'+(hit.owner?.type||hit[0].split('/').pop()):''
 return {candidate,label,issue}
}
function moveFurniture(o,candidate){
 o.x=candidate.x;o.y=candidate.y
 if(candidate.mount)o.mount=candidate.mount
 else delete o.mount
 if(candidate.lift)o.lift=candidate.lift
 else delete o.lift
}
// Scripted originals (such as tableware) don't have a CAD solid.
function extraSolids(){
 const modeled=new Set(M.B.map(b=>b.accessory))
 const out=[]
 for(const e of accessories.values()){
  if(e.value===false||modeled.has(e.id))continue
  const box=decorBox(decorPose(e),e)
  box[0]='饰品/'+e.label;box.accessory=e.id;box.owner=e.owner;out.push(box)
 }
 return out
}
function decorConflict(box,e,name){
 if(!onFloor(box))return '轮廓超出地面'
 for(const b of [...M.B,...extraSolids()]){
  if(b[3]<0||e&&b.accessory===e.id||b[0].includes('地毯')&&!name.includes('地毯'))continue
  if(b[0].startsWith('房门/')&&b[3]!==0)continue
  if(!collides(box,b))continue
  // Some original soft goods deliberately intersect their own upholstery.
  if(e?.owner&&b.owner===e.owner&&!b.accessory&&/枕|被|毯/.test(name))continue
  return '碰到'+(accessories.get(b.accessory)?.label||b.owner?.type||b[0].split('/').pop())
 }
 return ''
}
function fitOrnament(p,e,mode){
 const name=p.type==='原件'?e.label:p.type,box=decorBox(p,e),height=box[6]-box[3]
 const hanging=/吊灯|吸顶|筒灯|线性灯|顶灯|轨道|纸灯|洗墙灯/.test(name)||p.type==='原件'&&e.light&&box[6]>=2600
 const wallPiece=/画|层板|窗帘|挂|搁板|灯带/.test(name)
 const low=p.type!=='原件'||/花|摆件|绿植|餐盘|书册|落地灯|台灯/.test(name)
 let label=''
 if(mode==='retain'&&p.mount){
  p.mount={...p.mount}
  if(p.mount.kind!=='floor')p.mount.turn=wrapAngle(p.mount.turn+p.angle-e.value.angle)
  const error=alignAttached(p,e)
  if(error)return {issue:error}
  label=mountLabel(p.mount)
 }else delete p.mount
 if(mode!=='manual'&&mode!=='retain'){
  const table=mode==='table'||mode==='auto'&&!hanging&&!wallPiece&&low&&!/落地灯|地毯/.test(name)
  const seat=table&&tableSeat(box)
  if(seat){
   p.x+=seat.dx;p.y+=seat.dy;p.z=seat.z
   p.mount=tableLink(p,seat)
   label=seat.name+' 台面 '+Math.round(p.z)+' mm'
  }else if(mode==='table')return {issue:'请移到足够大的桌面内'}
  else{
   if(mode==='floor'||mode==='auto'&&low&&!hanging&&!wallPiece){
    p.z=name==='地毯'?0:floorZ(box);label=p.z?'地毯':'地面'
    p.mount={kind:'floor'}
   }
   if(mode==='wall'||mode==='auto'&&!hanging){
    const wall=faceSeat(box,p.z,height,wallPiece,mode==='wall'?450:115)
    if(wall){
     p.x+=wall.dx;p.y+=wall.dy
     if(wallPiece)p.angle=wall.angle
     p.mount=wallLink(p,wall)
     label='贴墙 '+wall.name+(label?' · '+label:'')
    }else if(mode==='wall')return {issue:'移至墙边 450 mm 以内再贴墙'}
   }
  }
 }
 if(p.mount){delete p.anchor;delete p.anchorSize}
 const issue=!fitsPose(p,e)?'中心超出户型或高度超过 2800 mm':decorConflict(decorBox(p,e),e,name)
 return {label,issue}
}

function obstacleList(o){
 let list=M.B.filter(b=>!b.owner&&b[3]>=0&&b[6]>0&&(!b[0].startsWith('房门/')||b[3]===0)&&(!b[0].includes('移门')||b[0].startsWith('墙体/')||b[0].startsWith('窗框/')&&walkVisible(b))&&!b[0].includes('地毯'))
 for(let {o:q,boxes} of placed)if(o!==q&&rug(q)===rug(o))list.push(...boxes)
 for(const b of extraSolids())if(b.owner!==o&&!rug(o))list.push(b)
 for(let i=list.length-1;i>=0;i--){
  const b=list[i],e=accessories.get(b.accessory)
  if(b.customDecor&&e?.owner===o||dependsOn(b.owner,o)||dependsOn(e?.value,o))list.splice(i,1)
 }
 if($('persons').checked)for(let [,h,x,y] of people)list.push(['人物',x-205,y-150,0,x+205,y+150,h,0])
 return list
}
function supported(o){
 if(!Number.isInteger(o.r))return onFloor(footprint(o))
 let [x,y,u,v]=foot(o),area=0
 for(let [,a,b,,d,e] of rooms)area+=Math.max(0,Math.min(u,d)-Math.max(x,a))*Math.max(0,Math.min(v,e)-Math.max(y,b))
 return area>=(u-x)*(v-y)-.1
}
function solids(o){
 let k=kit.get(o.type),dz=elevation(o)-k.z
 return pieceParts(o,k).filter(b=>!muted(originalDecoration(b),o)).map(b=>partBox(o,b,dz))
}
function collides(a,b){
 return a[3]<b[6]-.001&&a[6]>b[3]+.001&&planarOverlap(a,b)
}
function allowed(o,obs){
 if(!supported(o)||o.lift&&Math.abs((tableSeat(footprint(o),o,.01)?.z||0)-o.lift)>.01)return false
 let parts=solids(o)
 return !obs.some(b=>parts.some(a=>collides(a,b)))
}
function slide(o,axis,d,obs){
 if(!d)return
 let i=axis==='x'?1:2,j=3-i,limit=d
 for(let a of solids(o))for(let b of obs){
  if(a.quad||b.quad)continue
  if(a[j]>=b[j+3]||b[j]>=a[j+3]||a[3]>=b[6]||b[3]>=a[6])continue
  if(d>0&&b[i]>=a[i+3]-.001)limit=Math.min(limit,b[i]-a[i+3])
  if(d<0&&a[i]>=b[i+3]-.001)limit=Math.max(limit,b[i+3]-a[i])
 }
 const angled=!Number.isInteger(o.r)||obs.some(b=>b.quad)
 let start=o[axis]
 for(let s=1,count=Math.max(1,Math.ceil(Math.abs(limit)/30));s<=count;s++){
  let prev=o[axis];o[axis]=start+limit*s/count
  if(angled?!allowed(o,obs):!supported(o)){o[axis]=prev;break}
 }
 if(!allowed(o,obs))o[axis]=start
 if(Math.abs(o[axis]-start-d)>.1)hoverMsg='已停在障碍物或地面边界，可沿边拖动'
}
let boardFrame=0
function moveTo(o,x,y,obs){
 hoverMsg=''
 slide(o,'x',x-o.x,obs);slide(o,'y',y-o.y,obs)
 if(gesture)queueBoard()
}
function queueBoard(){
 if(boardFrame)return
 boardFrame=requestAnimationFrame(()=>{
  boardFrame=0
  if(gesture){applyPieces();info()}
  paintBoard()
 })
}

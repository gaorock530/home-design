function projectScalePivot(work,pivot){
  const planes=[]
  for(const {p} of work){
   const m=p.mount
   if(m?.kind!=='wall'||m.lost)continue
   const face=edgeFrame('墙体/'+m.name,m.side)
   if(!face)continue
   const {x,y,tx,ty}=face
   const gap=(pivot[0]-x)*ty-(pivot[1]-y)*tx
   if(planes.some(n=>Math.abs(n.tx*ty-n.ty*tx)<1e-6))continue
   if(planes.length&&Math.abs(planes[0].tx*tx+planes[0].ty*ty)>1e-6)continue
   pivot[0]-=gap*ty;pivot[1]+=gap*tx
   planes.push(face)
  }
}
function batchTransform(ids,dx,dy,angle,copy=false,snap=false,options={}){
 const all=batchRows(),rows=all.filter(r=>ids.has(r.id))
 if(!rows.length)return {error:'请先选择物件'}
 const {scale=1,offsets,pivot=batchPivot(rows),before=copyState()}=options
 if(copy)return insertModel(portable(rows,all),dx,dy,angle,snap,scale)
 const focus=items.indexOf(focusPiece),work=payload(rows,all)
 const moving=new Set(work.filter(r=>!r.e).map(r=>r.p))
 // Scaling about the projection of the centre onto the support plane
 // preserves wall contact without moving individual members independently.
 if(scale!==1){
  projectScalePivot(work,pivot)
 }
 const reject=message=>({error:batchResult(before,message,focus)})
 for(const row of work){
  const e=row.e,p=e?structuredClone(row.p):row.p
  if(e){
   delete p.anchor;delete p.anchorSize
   writeProp(e,p)
  }
  row.target=p
  const linked=p.mount?.kind==='table'&&moving.has(items[p.mount.host])
  if(scale!==1){
   if(e){
    const top=row.box[6]
    p.scale=(p.scale??1)*scale
    if(!linked&&!p.mount&&top>=2600)p.z=top-decorDimensions(p,e)[2]
   }else{
    const size=dimensions(p)
    for(const d of Object.values(p.decor||{}))if(d?.anchor&&!d.mount){
     d.anchorSize??=[...size,elevation(p)]
     if(d.type!=='原件')d.scale=(d.scale??1)*scale
    }
    p.size=size.map(n=>n*scale)
    if(!validSize(p.size))return reject(row.label+' · 尺寸超限')
   }
  }
  if(linked)continue
  const [x,y]=rotated(p.x-pivot[0],p.y-pivot[1],0,0,angle)
  const [a,b]=offsets?.get(row.id)||[dx,dy]
  p.x=pivot[0]+x*scale+a;p.y=pivot[1]+y*scale+b
  setTurn(p,(e?p.angle:p.r*90)+angle)
  row.oldMount=p.mount
  if(p.mount?.kind==='wall'||p.mount?.kind==='table'){
   if(!e)delete p.lift
   delete p.mount
  }
 }
 applyPieces()
 for(const {target:p,oldMount,id,e:prop,label} of work){
  if(p.mount?.kind==='table')continue
  const e=prop&&accessories.get(id.slice(1))
  const b=e?decorBox(p,e):footprint(p)
  const fixed=oldMount?.kind==='table'
  const seat=(snap||fixed)&&tableSeat(b,p,.01)
  if(seat?.owner&&!dependsOn(seat.owner,p)&&!moving.has(seat.owner)&&
     !rug(p)&&!['地毯','落地灯','装饰画','窗帘','层板'].includes(p.type)&&
     (fixed||(e?p.z<1550:dimensions(p)[2]<550))){
   p.mount=tableLink(p,seat)
   continue
  }
  if(fixed&&e)p.mount={kind:'floor'}
  const face=(snap||oldMount?.kind==='wall')&&faceSeat(b,b[3],b[6]-b[3],false,.1)
  if(face)p.mount=wallLink(p,face)
  if(scale!==1&&oldMount?.kind==='wall'&&!oldMount.lost&&face?.name!==oldMount.name)
   return reject(label+' · 缩放后无法保持贴墙')
  if(!e&&!p.mount)p.mount={kind:'floor'}
  if(e&&oldMount?.kind==='wall'&&!face&&/画|帘|层板/.test(label))
   return reject(label+' · 请贴墙放置或先解除吸附')
 }
 let error=followSurfaces()
 if(!error)applyPieces()
 for(const {target:p,id,e:prop,label} of work){
  if(error)break
  if(prop){
   const e=accessories.get(id.slice(1))
   const reason=!e||!fitsPose(p,e)?'高度或位置超限':decorConflict(decorBox(p,e),e,label)
   if(reason)error=label+' · '+reason
  }else if(!allowed(p,obstacleList(p)))error=label+' · 碰到障碍物或超出地面'
 }
 if(!error&&options.verify)error=options.verify()
 if(!error&&!validLinks({items,dress}))error='不支持循环关联或超过嵌套上限'
 if(!error&&(!validItems(items)||!validDress(dress)))error='尺寸或安装位置超限'
 if(error)return reject(error)
 return {ids,text:batchResult(before,'',focus)}
}

function arrangeSelection(action){
 const rows=selectedRows(),units=new Map()
 // Union current-level subgroups and supports, even when one table spans
 // two different subgroups. No child can receive a second displacement.
 const parts=new Map(rows.map(r=>[r,[r]]))
 for(const a of rows)for(const b of rows){
  const left=parts.get(a),right=parts.get(b)
  if(left===right)continue
  if(layer(a)&&layer(a)===layer(b)||!a.e&&(a.p===b.e?.owner||dependsOn(b.p,a.p))){
   left.push(...right)
   for(const r of right)parts.set(r,left)
  }
 }
 const axis=action[0]==='x'?0:1,op=action.slice(1),offsets=new Map()
 for(const unit of parts.values())if(!units.has(unit)){
  const box=bounds(unit.map(r=>r.box))
  units.set(unit,{unit,min:box[axis],max:box[axis+3]})
 }
 const list=[...units.values()].sort((a,b)=>a.min-b.min)
 const distribute=op==='gap'
 if(list.length<(distribute?3:2))return batchPanel('请选择至少 '+(distribute?3:2)+' 个独立物件或子组，承托件与台面合计一项。',true)
 const lo=list[0].min,hi=Math.max(...list.map(u=>u.max))
 const gap=(hi-lo-list.reduce((sum,u)=>sum+u.max-u.min,0))/(list.length-1)
 if(distribute&&gap<-.001)return batchPanel('净空不足，请先拉开两端再分布。',true)
 let cursor=lo
 for(const {unit,min,max} of list){
  const d=distribute?cursor-min:op==='min'?lo-min:op==='max'?hi-max:(lo+hi-min-max)/2
  for(const r of unit)offsets.set(r.id,axis?[0,d]:[d,0])
  cursor+=max-min+gap
 }
 const r=batchTransform(selection,0,0,0,false,snapEnabled,{offsets})
 batchPanel(r.error||((distribute?'净距 '+mm(gap)+' mm':'已对齐')+' · '+r.text),!!r.error)
}

function groupIds(id){
 const rows=batchRows(),row=rows.find(r=>r.id===id)
 return new Set(row&&inScope(row)?cohort(rows,row).map(r=>r.id):[])
}
function selectedRows(){
 return batchRows().filter(r=>selection.has(r.id))
}
function toggleRow(id){
 const remove=selection.has(id)
 for(const key of groupIds(id))remove?selection.delete(key):selection.add(key)
}
function transformedBoxes(rows,dx,dy,angle,scale=1){
 const pivot=batchPivot(rows)
 if(scale!==1)projectScalePivot(rows,pivot)
 return rows.map(({box})=>{
  const result=orientedBox(box,outline(box).map(([x,y])=>{
   const [a,b]=rotated(x,y,...pivot,angle)
   return [pivot[0]+(a-pivot[0])*scale+dx,pivot[1]+(b-pivot[1])*scale+dy]
  }))
  const height=(box[6]-box[3])*scale
  if(box[6]>=2600&&box[3]>0)result[3]=box[6]-height
  else result[6]=box[3]+height
  return result
 })
}
let placing=false,modelGhost
const modelKey='tianqiong.floor2.models.v1'

function drawBatch(){
 const rows=batchRows(),chosen=rows.filter(r=>selection.has(r.id))
 const focus=focusLayer?(editPath.length?rows.filter(inScope):chosen):[]
 const ctx=planBase(batchMap,focus)
 const pixel=.1/ctx.getTransform().a
 planWalls(ctx,wallBases)
 for(const r of rows){
  const picked=selection.has(r.id)
  ctx.globalAlpha=inScope(r)?1:.26
  if(r.e&&!picked&&(!focus.length||!inScope(r))){
   ctx.beginPath();ctx.arc(r.p.x,r.p.y,73*pixel,0,2*PI)
   ctx.fillStyle=r.kind==='灯具'?'#ad6915':'#366c95';ctx.fill()
   ctx.lineWidth=13*pixel;ctx.strokeStyle='#fff';ctx.stroke()
   continue
  }
  traceBox(ctx,r.box)
  ctx.fillStyle=picked?'#1596747a':rug(r.p)?'#b29a7822':'#b29a7866'
  ctx.fill();ctx.strokeStyle=picked?'#005b47':'#927f69'
  ctx.lineWidth=pixel*(picked?42:12);ctx.stroke()
  if(r.e){
   ctx.beginPath();ctx.arc(r.p.x,r.p.y,76*pixel,0,2*PI);ctx.fillStyle=picked?'#006950':r.kind==='灯具'?'#af6613':'#325e92';ctx.fill()
  }
 }
 ctx.globalAlpha=1
 const labels=[]
 for(const r of chosen){
  let y=r.p.y+218*pixel
  while(labels.some(([a,b])=>Math.abs(b-y)<258*pixel&&Math.abs(a-r.p.x)<1090*pixel))y+=270*pixel
  if(y>10480)continue
  labels.push([r.p.x,y])
  ctx.fillStyle='#004636';ctx.font='bold 187px system-ui';ctx.textAlign='center'
  ctx.save();ctx.translate(r.p.x,y);ctx.scale(pixel,-pixel)
  ctx.strokeStyle='#fff';ctx.lineWidth=50;ctx.strokeText(r.label,0,0);ctx.fillText(r.label,0,0);ctx.restore()
 }
 if(chosen.length){
  const [x,y]=batchPivot(chosen)
  ctx.fillStyle='#ab3616';ctx.save();ctx.translate(x,y);ctx.scale(pixel,pixel)
  ctx.fillRect(-157,-17,314,34);ctx.fillRect(-17,-157,34,314);ctx.restore()
 }
 if(placing&&modelGhost?.point){
  ctx.save()
  ctx.translate(modelGhost.point[0]-modelGhost.center[0],modelGhost.point[1]-modelGhost.center[1])
  ctx.strokeStyle='#035649';ctx.fillStyle='#06a67b55';ctx.lineWidth=29;ctx.setLineDash([94,40])
  for(const box of modelGhost.boxes){traceBox(ctx,box);ctx.fill();ctx.stroke()}
  ctx.restore()
 }
 const t=batchDrag
 if(!t?.move)return
 ctx.strokeStyle='#007359';ctx.lineWidth=34*pixel;ctx.setLineDash([92*pixel,58*pixel])
 if(t.rect)ctx.strokeRect(t.x,t.y,t.dx,t.dy)
 else for(const b of transformedBoxes(chosen,t.dx,t.dy,0)){traceBox(ctx,b);ctx.stroke()}
}
function batchPanel(message='',error=false){
 const list=$('batchList'),top=list.scrollTop,rows=batchRows(),chosen=rows.filter(r=>selection.has(r.id))
 const filter=$('batchKind').value,word=$('batchSearch').value.trim().toLowerCase()
 list.replaceChildren()
 for(const r of rows){
  if(!inScope(r))continue
  const on=selection.has(r.id),id=layer(r)
  const room=zoneAt(r.p.x,r.p.y)?.name||rooms[getRoom(r.p.x,r.p.y)]?.[0].slice(3)||'室内'
  const label=r.label+' · '+room
  if(!label.toLowerCase().includes(word)||!(filter==='全部'||filter===r.kind||filter==='已选'&&on||filter==='已组合'&&id))continue
  const line=document.createElement('label'),box=document.createElement('input'),tag=document.createElement('small')
  box.type='checkbox';box.checked=on;box.value=r.id
  box.onchange=()=>{toggleRow(r.id);batchPanel();list.querySelector('input[value="'+CSS.escape(r.id)+'"]')?.focus({preventScroll:true})}
  tag.textContent=id?'组 '+id+(chain(r.p).length>editPath.length+1?' ›':''):r.kind
  line.append(box,label,tag);list.append(line)
 }
 if(!list.children.length)list.textContent='没有匹配的物件'
 list.scrollTop=top
 const n=chosen.length
 $('batchCount').textContent='已选 '+n+' 件'
 updateLayer(chosen,rows)
 for(const k of ['Apply','Rotate','Copy','Clear'])$('batch'+k).disabled=!n
 $('batchUndo').disabled=!undo.length;$('batchRedo').disabled=!redo.length
 $('batchStatus').toggleAttribute('data-error',error)
 $('batchStatus').textContent=message||'选中组合后可进入组内。复制时偏移和角度都为 0 会自动找空位。'
 drawBatch()
}
function openBatch(id){
 release();$('opts').hidden=true
 editPath=[];focusLayer=false
 if(id)selection=groupIds(id)
 else selection.clear()
 $('batchKind').selectedIndex=0;$('batchSearch').value=''
 for(const k of ['X','Y','Angle'])$('batch'+k).value=0
 $('batchScale').value=100;showTool('Move')
 batch.showModal();batchPanel()
}
function editBatch(dx,dy,angle,copy=false,snap=snapEnabled){
 let move
 if(!dx&&!dy&&!angle){
  if(!copy)return batchPanel('请输入偏移或角度，或直接拖动选中物件。',true)
  const [x,y,,u,v]=bounds(selectedRows().map(r=>r.box)),w=u-x+90,d=v-y+90
  for(const [a,b] of [[w,0],[-w,0],[0,d],[0,-d]]){
   move=batchTransform(selection,a,b,0,true,snap)
   if(!move.error)break
  }
  if(move.error)return batchPanel('附近没有可用位置，请指定复制偏移量。',true)
 }else move=batchTransform(selection,dx,dy,angle,copy,snap)
 if(move.ids)selection=move.ids
 batchPanel(move.error||move.text,!!move.error)
}
$('batchJoin').onclick=()=>changeLayer(true)
$('batchSplit').onclick=()=>changeLayer(false)
for(const id of ['Apply','Copy'])$('batch'+id).onclick=()=>{
 const fields=['X','Y','Angle'].map(k=>$('batch'+k))
 if(fields.every(f=>f.reportValidity()))editBatch(...fields.map(f=>f.valueAsNumber),id==='Copy')
}
$('batchRotate').onclick=()=>editBatch(0,0,90)
$('batchSearch').oninput=$('batchKind').onchange=()=>batchPanel()
$('batchClear').onclick=()=>{selection.clear();batchPanel()}
$('batchDone').onclick=()=>batch.close()
$('batchRoom').onclick=()=>openBatch(focusPiece?'f'+items.indexOf(focusPiece):null)
$('batchDecor').onclick=()=>openBatch($('decorList').value?'d'+$('decorList').value:null)
$('batchPlan').onclick=$('batchWalk').onclick=()=>openBatch()
batch.onclose=()=>{stopPlacing();batchDrag=null;editPath=[];selection.clear()}
$('batchUndo').onclick=()=>restore(undo,redo)
$('batchRedo').onclick=()=>restore(redo,undo)
batch.onkeydown=e=>{
 if(e.key==='Escape'&&placing){stopPlacing();batchPanel('已取消放置');e.preventDefault();return}
 if(e.key==='Escape'&&batchDrag){batchDrag=null;drawBatch();e.preventDefault();return}
 if(e.target.matches('input:not([type=checkbox]),select'))return
 const step=e.shiftKey?100:10
 const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowDown:[0,-step],ArrowUp:[0,step]}[e.key]
 if(delta&&selection.size){e.preventDefault();editBatch(...delta,0)}
 if(e.key==='z'&&(e.metaKey||e.ctrlKey)){e.preventDefault();$(e.shiftKey?'batchRedo':'batchUndo').click()}
}
function snapBatch(rows,dx,dy){
 let best=66,offset
 for(const r of rows){
  const b=transformedBoxes([r],dx,dy,0)[0]
  if(r.e&&r.p.mount?.kind==='table'&&!rows.some(q=>!q.e&&dependsOn(r.p,q.p))){
   const seat=tableSeat(b,r.p,best,items[r.p.mount.host])
   if(seat&&seat.gap<best){best=seat.gap;offset=seat}
  }
  const wall=faceSeat(b,b[3],b[6]-b[3],false,best)
  if(wall&&wall.gap<best){best=wall.gap;offset=wall}
 }
 return offset?[dx+offset.dx,dy+offset.dy]:[dx,dy]
}
batchMap.onpointerdown=e=>{
 if(batchDrag||e.button!==0)return
 const [x,y]=batchPoint(e)
 if(placing)return addModel([x,y])
 const row=batchRows().filter(r=>inScope(r)&&inBox(r.box,x,y,4.5/batchMap.getContext('2d').getTransform().a)).sort((a,b)=>b.box[6]-a.box[6])[0]
 batchDrag={x,y,id:e.pointerId,row,rect:!row}
 batchMap.setPointerCapture(e.pointerId)
}
batchMap.onpointerleave=()=>{if(placing){modelGhost.point=null;drawBatch()}}
batchMap.onpointermove=e=>{
 if(placing){modelGhost.point=batchPoint(e);drawBatch();return}
 const t=batchDrag
 if(!t||e.pointerId!==t.id)return
 const [x,y]=batchPoint(e)
 let dx=mm(x-t.x),dy=mm(y-t.y)
 if(!t.move&&Math.hypot(dx,dy)*batchMap.getContext('2d').getTransform().a<8.5)return
 if(!t.move&&t.row&&!selection.has(t.row.id)){
  if(focusLayer&&!editPath.length)return
  selection=groupIds(t.row.id)
 }
 if(t.row&&snapEnabled&&!e.altKey)[dx,dy]=snapBatch(selectedRows(),dx,dy)
 Object.assign(t,{move:true,dx,dy})
 $('batchStatus').textContent=t.rect?'框选中心在框内的物件':'平移 '+mm(dx)+' / '+mm(dy)+' mm，松手检查碰撞'
 drawBatch()
}
batchMap.onpointerup=batchMap.onpointercancel=batchMap.onlostpointercapture=e=>{
 const t=batchDrag
 if(!t||t.id!==e.pointerId)return
 if(e.type==='pointerup')batchMap.onpointermove(e)
 batchDrag=null
 if(e.type!=='pointerup')return batchPanel('已取消')
 if(!t.move){
  if(t.row)toggleRow(t.row.id);else selection.clear()
 }else if(t.rect){
  const rows=batchRows().filter(inScope)
  for(const r of rows)if((r.p.x-t.x)*(r.p.x-t.x-t.dx)<=0&&(r.p.y-t.y)*(r.p.y-t.y-t.dy)<=0){
   for(const q of cohort(rows,r))selection.add(q.id)
  }
 }else return editBatch(t.dx,t.dy,0,false,snapEnabled&&!e.altKey)
 batchPanel()
}

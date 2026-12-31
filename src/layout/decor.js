const libraryPanel=$('decorDialog')
let decorFilter='all'
function inCategory(e){
 if(decorFilter==='all')return true
 if(e.value===false)return decorFilter==='removed'
 return decorFilter===(decorDimensions(decorPose(e),e)[3]?'light':'item')
}
for(const button of $('decorFilter').children)button.onclick=()=>{
 decorFilter=button.dataset.filter
 refreshDecor('')
}
function formDecor(){
 return {type:$('decorType').value,scale:+$('decscale').value/100,...Object.fromEntries(['x','y','z','angle','power'].map(k=>[k,$('dec'+k).valueAsNumber]))}
}
function selectDecor(id){
 const entry=accessories.get(id),value=entry&&decorPose(entry)
 $('decorList').value=entry?id:''
 $('decorLine').hidden=!entry||entry.value===false
 $('decorLine').toggleAttribute('data-lost',!!value?.mount?.lost)
 $('decorMount').textContent=(value?.group?'组 '+value.group+' · ':'')+(entry?.owner&&!value?.mount&&(!entry.value||value.anchor)?'随家具 · '+entry.owner.type:mountLabel(value?.mount))
 $('detachDecor').hidden=!value?.mount&&!value?.anchor
 $('supportMode').value='auto'
 const type=$('decorType')
 type.querySelector('[value="原件"]')?.remove()
 if(entry&&entry.value!==false&&entry.index==null&&value.type==='原件')type.add(new Option('保留原件 · '+entry.label,'原件'),0)
 type.value=entry?.value===false?(entry.light?'吸顶灯':'陶瓷花器'):value?.type||'陶瓷花器'
 setPose(value||{x:8800,y:5550,z:0,angle:0,power:100})
 $('decorReset').hidden=!entry||entry.index!=null||entry.value===undefined
 $('decorDelete').hidden=!entry||entry.value===false
 $('decorReplace').disabled=!entry
 $('decorHint').removeAttribute('data-error')
 $('decorHint').textContent=entry?'拖动预览或输入精确数值。选择其他款式即可替换。':'点击平面图设置中心，再选择款式。'
 drawDecor()
}
function setPose(p){
 for(const k of ['x','y','z','angle','power'])$('dec'+k).value=mm(p[k])
 $('decscale').value=mm((p.scale??1)*100)
}
function drawDecor(){
 const ctx=planBase($('decorMap'))
 for(const {o} of placed){traceBox(ctx,footprint(o));ctx.fillStyle='#deddd2';ctx.fill()}
 planWalls(ctx,wallBases)
 for(const e of accessories.values()){
  if(e.value===false||!inCategory(e))continue
  const p=decorPose(e)
  ctx.fillStyle=decorDimensions(p,e)[3]?'#bc7621':'#30679c'
  ctx.beginPath();ctx.arc(p.x,p.y,115,0,2*PI);ctx.fill()
 }
 const p=formDecor(),{type,x,y,angle}=p,entry=accessories.get($('decorList').value)
 if(!type||!p.scale)return
 const [w,h,isTall,light]=decorDimensions(p,entry)
 const m=entry?.value?.mount
 if(m&&m.kind!=='floor'){
  const host=m.kind==='table'?items[m.host]:currentWalls.get('墙体/'+m.name)
  if(host&&!m.lost){
   const box=m.kind==='table'?footprint(host):twist(host,host,shell.angles?.[host[0]])
   ctx.save();traceBox(ctx,box);ctx.fillStyle='#189a7030';ctx.fill()
   ctx.strokeStyle='#0d664f';ctx.lineWidth=40;ctx.stroke()
   ctx.setLineDash([68,52]);ctx.beginPath();ctx.moveTo(x,y)
   ctx.lineTo((box[1]+box[4])/2,(box[2]+box[5])/2);ctx.stroke();ctx.restore()
  }
 }
 $('decorReplace').textContent=entry?.index!=null||type==='原件'?'应用':'替换'
 $('decorAdd').disabled=type==='原件'
 $('decpower').disabled=!light
 $('decorSize').textContent='宽 × 深 × 高　'+[w,h,isTall].map(Math.round).join(' × ')+' mm'
 if(!Number.isFinite(x+y+angle))return
 const b=['',x-w/2,y-h/2,0,x+w/2,y+h/2]
 traceBox(ctx,twist(b,b,angle));ctx.strokeStyle='#bf4520';ctx.lineWidth=52;ctx.stroke()
 ctx.beginPath();ctx.arc(x,y,218,0,2*PI);ctx.stroke()
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(...rotated(x+Math.max(350,w/2),y,x,y,angle));ctx.stroke()
}
function refreshDecor(id){
 const select=$('decorList'),item=accessories.get(id)
 if(item&&!inCategory(item))decorFilter='all'
 for(const button of $('decorFilter').children)button.setAttribute('aria-pressed',String(button.dataset.filter===decorFilter))
 select.replaceChildren(new Option('新物件 · 点平面图定位',''))
 let lights=0,count=0
 for(const a of accessories.values()){
  const p=decorPose(a),light=decorDimensions(p,a)[3]
  if(a.value!==false){count++;if(light)lights++}
  if(!inCategory(a))continue
  const name=(p.mount?.lost?'⚠ 待吸附 · ':'')+(a.owner?a.owner.type+' '+(items.indexOf(a.owner)+1)+' · ':'')+a.label
  const text=(a.value===false?'已移除':light?'灯':'饰')+' · '+name+(a.value&&p.type!=='原件'&&a.index==null?' → '+p.type:'')+' · '+(zoneAt(p.x,p.y)?.name||rooms[getRoom(p.x,p.y)]?.[0].slice(3)||'室内')
  select.add(new Option(text,a.id))
 }
 $('decorSummary').textContent=lights+' 件灯具及配件 · '+(count-lights)+' 件装饰 · '+lamps.length+' 个光源'
 selectDecor(id)
}
function openDecor(id=''){
 release();$('opts').hidden=true
 $('supportMode').value='auto';decorFilter='all';choosePose('move');refreshDecor(id);libraryPanel.showModal()
}
$('decorOpen').onclick=$('decorPlan').onclick=()=>openDecor()
$('decorType').replaceChildren(...Object.entries(decorTypes).map(([name,v])=>new Option((v[3]?'灯 · ':'饰 · ')+name,name)))
$('decorType').onchange=()=>{
 const type=$('decorType').value
 if(type==='原件')return selectDecor($('decorList').value)
 $('decscale').value=100
 const [,,h,light]=decorTypes[type]
 const defaultZ=({'台灯':730,'吊灯':1790,'落地灯':0,'装饰画':1300,'层板':1300})[type]??(light?2800-h:0)
 if(!$('decorList').value||+$('decz').value+h>2800||light&&+$('decz').value===0)$('decz').value=defaultZ
 drawDecor()
}
$('decorList').onchange=e=>selectDecor(e.target.value)
let poseTool='move'
function choosePose(tool){
 poseTool=tool
 $('dragHint').removeAttribute('data-error')
 if(tool!=='end')$('wallPins').hidden=true
 else if(pinWall)showPins()
 for(const button of document.querySelectorAll('[data-pose]'))UI.pressed(button,button.dataset.pose===tool)
 if(!$('dragPanel').hidden)$('dragHint').textContent=tool==='end'?'点墙显示 A / B · 拖动一端改墙长和方向':tool==='move'?'拖动物件 · Alt 暂停吸附':tool==='rotate'?'按住家具、饰品或灯具左右拖动 · 每格 5°':'按住物件左拖缩小、右拖放大 · 宽深高同步'
}
UI.actions(document,'data-pose',choosePose)
choosePose('move')
function fitsPose(p,e){
 return validDecor(p,!!e)&&p.z+decorDimensions(p,e)[2]<=2800.01
}
function poseProposal(e,u,dx,dy,snap){
 const p={...decorPose(e)},delta=snap?Math.round(u/5)*5:u
 let text
 if(poseTool==='rotate'){
  p.angle=mm(wrapAngle(p.angle+delta))
  text=p.angle+'°'
 }else if(poseTool==='scale'){
  const top=p.z+decorDimensions(p,e)[2]
  p.scale=clamp(Math.round(100*(p.scale??1)+delta)/100,.25,3)
  if(top>=2660)p.z=Math.max(0,top-decorDimensions(p,e)[2])
  text=Math.round(p.scale*100)+'%'
 }else{
  const quantize=a=>snap?Math.round(a/25)*25:mm(a)
  if(Math.abs(dx)>.1)p.x=quantize(p.x+dx)
  if(Math.abs(dy)>.1)p.y=quantize(p.y+dy)

 }
 const mode=poseTool!=='move'?'retain':snap?(libraryPanel.open?$('supportMode').value:'auto'):'manual'
 const {issue,label}=fitOrnament(p,e,mode)
 if(poseTool==='move')text=mm(p.x)+' × '+mm(p.y)+' mm'
 return {next:p,dx:0,dy:0,issue,text:e.label+' · '+(issue||(label?label+' · ':'')+text)}
}
const decorMap=$('decorMap')
let poseDrag
decorMap.onpointerdown=e=>{
 if(e.button!==0||poseDrag)return
 const [x,y]=mapPoint(decorMap,e)
 let best,d=Math.max(185,11*14400/decorMap.clientWidth)/planView(decorMap).k
 for(const item of accessories.values()){
  if(item.value===false||!inCategory(item))continue
  const p=decorPose(item),delta=Math.hypot(p.x-x,p.y-y)
  if(delta<d||delta===d&&item.id===$('decorList').value){best=item;d=delta}
 }
 if(!best){
  if(getRoom(x,y)>=0){$('decx').value=Math.round(x);$('decy').value=Math.round(y);drawDecor()}
  return
 }
 if(e.shiftKey||best.value?.group)return openBatch('d'+best.id)
 if($('decorList').value!==best.id)selectDecor(best.id)
 poseDrag={entry:best,x,y,start:e.clientX,id:e.pointerId}
 decorMap.setPointerCapture(e.pointerId)
}
decorMap.onpointermove=e=>{
 const t=poseDrag
 if(!t||t.id!==e.pointerId)return
 const [x,y]=mapPoint(decorMap,e)
 if(!t.move&&Math.hypot(x-t.x,y-t.y)*planView(decorMap).k<65)return
 t.move=poseProposal(t.entry,e.clientX-t.start,x-t.x,y-t.y,snapEnabled&&!e.altKey)
 setPose(t.move.next);drawDecor()
 $('decorHint').toggleAttribute('data-error',!!t.move.issue)
 $('decorHint').textContent=t.move.text
}
decorMap.onpointerup=decorMap.onpointercancel=decorMap.onlostpointercapture=e=>{
 const t=poseDrag
 if(!t||t.id!==e.pointerId)return
 if(e.type==='pointerup')decorMap.onpointermove(e)
 poseDrag=null
 if(e.type==='pointerup'&&t.move&&!t.move.issue)saveDecor('replace',t.entry,t.move.next,t.entry.id,t.move.text)
 else{
  selectDecor(t.entry.id)
  if(t.move?.issue){$('decorHint').setAttribute('data-error','');$('decorHint').textContent=t.move.issue}
 }
}

$('decorForm').oninput=e=>{
 if(e.target.id==='decz')$('supportMode').value='manual'
 drawDecor()
}
$('supportMode').onchange=()=>{
 if(!snapEnabled&&$('supportMode').value!=='manual')$('snapDecor').click()
 const entry=accessories.get($('decorList').value),p=formDecor()
 if(!$('decorForm').checkValidity())return
 const fit=fitOrnament(p,entry,$('supportMode').value)
 if(!fit.issue){setPose(p);drawDecor()}
 $('decorHint').toggleAttribute('data-error',!!fit.issue)
 $('decorHint').textContent=fit.issue||fit.label||'手动设置离地高度，仍检查碰撞'
}
$('detachDecor').onclick=()=>{
 const item=accessories.get($('decorList').value)
 const draft={...item.value}
 delete draft.mount;delete draft.anchor;delete draft.anchorSize
 saveDecor('detach',item,draft,item.id,'保留当前位置')
 $('supportMode').value='manual'
}
function changeDecor(action){
 const item=accessories.get($('decorList').value),draft=formDecor()
 let id=item?.id
 if(action==='add'||action==='replace'){
  if(!$('decorForm').reportValidity())return
  const mode=snapEnabled?$('supportMode').value:'manual'
  const old=item?.value
  if(action==='replace'&&old?.group&&(Math.hypot(draft.x-old.x,draft.y-old.y)>.15||Math.abs(draft.angle-old.angle)>.1)){
   $('decorHint').textContent='此物件在组 '+old.group+' 中，请用多选组合移动或旋转。';return
  }
  if(action==='replace'&&old?.type===draft.type&&old.replica)Object.assign(draft,{replica:old.replica,template:old.template})
  const retain=action==='replace'&&mode==='auto'&&old?.mount&&draft.type===old.type&&
   Math.hypot(draft.x-old.x,draft.y-old.y)<.15&&Math.abs(draft.z-old.z)<.1
  if(retain)draft.mount=old.mount
  const fit=fitOrnament(draft,action==='add'?null:item,retain?'retain':mode)
  $('decorHint').toggleAttribute('data-error',!!fit.issue)
  if(fit.issue){$('decorHint').textContent=fit.issue+'，未更改。';return}
  saveDecor(action,item,draft,id,fit.label);return
 }
 saveDecor(action,item,draft,id)
}
function saveDecor(action,item,draft,id=item?.id,label=''){
 const before=copyState()
 if(draft&&action!=='add'&&item?.value){
  assignPath(draft,chain(item.value))
  if(item.value.replica&&item.value.type===draft.type)Object.assign(draft,{replica:item.value.replica,template:item.value.template})
 }
 if(action==='add'){
  if(dress.added.length>=200){$('decorHint').textContent='最多新增 200 件。';return}
  id='+'+dress.added.length;dress.added.push(draft)
 }else if(item?.index!=null){
  if(action==='delete'){dress.added.splice(item.index,1);id=''}
  else dress.added[item.index]=draft
 }else if(item){
  if(item.owner){
   if(action!=='detach'&&!draft.mount&&action!=='delete'&&action!=='reset'){
    draft.anchor=[item.owner.x,item.owner.y,item.owner.r]
    draft.anchorSize=[...dimensions(item.owner),elevation(item.owner)]
   }
  }
  const changes=item.owner?(item.owner.decor??={}):dress.overrides
  if(action==='reset'){
   delete changes[item.key]
   if(item.owner&&!Object.keys(changes).length)delete item.owner.decor
  }
  else changes[item.key]=action==='delete'?false:draft
 }
 palette(theme)
 const issue=confirmMove(before)
 if(issue){
  palette(theme)
  if(libraryPanel.open)$('decorHint').textContent=issue
  else storageStatus(issue,true)
  return false
 }
 if(active)build()
 else draw()
 const saved=savePlan()
 if(!libraryPanel.open)return saved
 refreshDecor(id)
 $('decorHint').textContent=saved?(label?label+' · ':'')+'已应用并保存到本地方案。':'已应用，写入失败，请备份。'
}
for(const action of ['Add','Replace','Delete','Reset'])$('decor'+action).onclick=()=>changeDecor(action.toLowerCase())


// The selection is transient. Membership lives on plan objects so reordering
// a list never changes a group. Built-in props acquire an override on first edit.

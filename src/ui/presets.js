// Store a scene's coordinates with each participant, so reordering furniture
// cannot redirect a saved movement to another instance.
const scenePreset=(o,name)=>o.presets?.find(p=>p.linked&&p.name===name)
function presetControls(enabled){
 const panel=$('poseLibrary'),peers=$('posePeers'),list=$('poseList')
 panel.hidden=!enabled
 list.replaceChildren();peers.replaceChildren()
 $('poseName').value=''
 if(!enabled)return
 for(const [i,o] of items.entries()){
  if(o===picked||o.type!==g513&&!products.get(o.type)?.rise)continue
  const label=document.createElement('label'),check=document.createElement('input')
  check.type='checkbox';check.value=i
  label.append(check,pieceName(o));peers.append(label)
 }
 $('saveLinked').hidden=!peers.childElementCount
 for(const p of picked.presets||[]){
  const row=document.createElement('div'),recall=document.createElement('button'),remove=document.createElement('button')
  recall.type=remove.type='button'
  const label=(p.linked?'联动 · ':'姿态 · ')+p.name
  recall.textContent=label
  recall.title=p.linked?items.filter(o=>scenePreset(o,p.name)).map(pieceName).join('、'):poseLabel(p.value)
  recall.onclick=()=>p.linked?recallScene(p.name):recallPose(p.value)
  remove.textContent='删除';remove.setAttribute('aria-label','删除'+label)
  remove.onclick=()=>writePreset(p.linked,p.name,true)
  row.append(recall,remove);list.append(row)
 }
}
$('poseName').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('savePose').click()}
}
$('poseName').oninput=()=>{
 const name=$('poseName').value.trim()
 if(items.some(o=>scenePreset(o,name))){
  for(const field of $('posePeers').querySelectorAll('input'))field.checked=!!scenePreset(items[+field.value],name)
 }
}
$('savePose').onclick=()=>writePreset(false,$('poseName').value.trim())
$('saveLinked').onclick=()=>writePreset(true,$('poseName').value.trim())
function writePreset(linked,name,remove=false){
 const info=$('motorInfo')
 if(linkedMotion)cancelMotor()
 if(!name){info.textContent='请先输入名称';$('poseName').focus();return}
 const members=new Set([picked])
 if(linked&&!remove){
  for(const el of $('posePeers').querySelectorAll('input:checked'))members.add(items[+el.value])
  if(members.size<2){info.textContent='请勾选一起切换的家具';return}
 }
 const changes=[]
 for(const o of items){
  if(!members.has(o)&&!(linked&&scenePreset(o,name)))continue
  const presets=(o.presets||[]).filter(p=>p.linked!==linked||p.name!==name)
  if(!remove&&members.has(o)){
   const value=o===picked?(o.type===g513?motorFields.map(id=>+$(id).value):+$('sizeZ').value):poseValue(o)
   presets.push({name,linked,value})
   if(!validPresets({...o,presets})){info.textContent='请检查行程，每件家具最多保存 32 组';return}
  }
  changes.push({o,presets,old:o.presets})
 }
 const before=copyState()
 for(const {o,presets} of changes){
  if(presets.length)o.presets=presets
  else delete o.presets
 }
 if(!savePlan()){
  for(const {o,old} of changes){
   if(old)o.presets=old
   else delete o.presets
  }
  info.textContent='记忆保存失败，请检查本地存储';return
 }
 if(editing)checkpoint(before)
 presetControls(true)
 info.textContent=(remove?'已删除 · ':'已保存 · ')+name
}
function recallScene(name){
 const info=$('motorInfo')
 const draft={...picked,mat:+$('propMaterial').value,tint:customTint,size:Array.from('XYZ',k=>+$('size'+k).value)}
 if(picked.type===g513)Object.assign(draft,{rests:pendingRests,recline:pendingPose})
 if(!canApplyMemory(draft)){info.textContent='请先应用其他修改再联动';return}
 const targets=[]
 for(const host of [picked,...items.filter(o=>o!==picked)]){
  const preset=scenePreset(host,name)
  if(!preset)continue
  const target={...host,size:dimensions(host).slice()}
  if(host.type!==g513&&!integer(preset.value,...deskRange(host.type,target.size[0]))){
   info.textContent=pieceName(host)+' 超出当前升降范围';return
  }
  targets.push({host,target:poseAt(host,target,[preset.value].flat())})
 }
 cancelMotor()
 drive(targets,true,name)
}
function commitScene(paths,name){
 const before=copyState(),index=items.indexOf(picked),focus=items.indexOf(focusPiece)
 cancelMotor()
 for(const {host,end} of paths){
  host.size=end.size.slice()
  if(host.type===g513)Object.assign(host,{x:end.x,y:end.y,recline:end.recline,rests:end.rests})
 }
 const error=followSurfaces()
 if(error||!savePlan()){
  restoreObjects(before)
  picked=items[index]
  if(focus>=0)focusPiece=items[focus]
  loadProperty()
  $('propError').textContent=error||'场景保存失败，已恢复';return
 }
 if(editing){checkpoint(before);refresh()}
 else{palette(theme);if(active)build();else draw()}
 loadProperty()
 $('motorInfo').textContent='已联动 '+paths.length+' 件 · '+name
}

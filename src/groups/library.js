function readModels(){
 const raw=localStorage.getItem(modelKey)
 const models=raw===null?[]:JSON.parse(raw)
 if(!Array.isArray(models)||!models.every(m=>m&&typeof m.name==='string'&&m.name.trim()&&m.name.length<=32&&
    Array.isArray(m.center)&&m.center.length===2&&m.center.every(Number.isFinite)&&validItems(m.items)&&
    validDress(m.dress)&&!Object.keys(m.dress.overrides).length&&m.items.length+m.dress.added.length>0&&validLinks(m)))
  throw Error('模型库数据无效')
 return models
}
function refreshModels(name=$('models').value){
 const list=$('models')
 let entries=[]
 try{entries=readModels()}catch{
  $('batchStatus').textContent='本地模型库不可读，未覆盖原数据。'
 }
 list.replaceChildren(...entries.map(m=>new Option(m.name+' · '+(m.items.length+m.dress.added.length)+' 件',m.name)))
 if(entries.some(m=>m.name===name))list.value=name
 if(!entries.length)list.add(new Option('尚未保存组合',''))
 for(const k of ['placeModel','autoModel','dropModel','models'])$(k).disabled=!entries.length
}
function modifyModels(remove){
 const name=remove?$('models').value:$('modelName').value.trim()
 if(!name)return batchPanel('请填写组合名称。',true)
 try{
  const entries=readModels(),index=entries.findIndex(m=>m.name===name)
  if(remove){
   if(index<0)return batchPanel('模型已被移除，请重新打开模型库。',true)
   if(!confirm('从本地模型库删除「'+name+'」？已放置的副本会保留。'))return
   entries.splice(index,1)
  }else{
   if(index>=0)return batchPanel('已有同名模型，请使用其他名称。',true)
   const all=batchRows(),rows=all.filter(r=>selection.has(r.id))
   if(!rows.length)return batchPanel('请先选择要保存的物件。',true)
   const data=portable(rows,all)
   if(!validItems(data.items)||!validDress(data.dress)||!validLinks(data))return batchPanel('无法保存，请检查尺寸、数量及组合层数。',true)
   entries.push({...data,name})
  }
  localStorage.setItem(modelKey,JSON.stringify(entries))
 }catch{return batchPanel('模型库写入失败，请检查本地存储空间或数据。',true)}
 $('modelName').value=''
 stopPlacing();refreshModels(name)
 batchPanel((remove?'已从库中删除 · ':'已保存到本机模型库 · ')+name)
}
function stopPlacing(){
 placing=false;modelGhost=null;$('placeModel').setAttribute('aria-pressed','false')
 $('placeModel').textContent='点图放置'
}
function addModel(point){
 stopPlacing()
 let data
 try{data=readModels().find(m=>m.name===$('models').value)}catch{}
 if(!data)return batchPanel('模型不可用，请重新打开模型库。',true)
 const [x,y]=data.center
 const positions=point?[point]:[data.center]
 if(!point){
  for(const room of rooms){
   const [,a,b,,u,v]=room
   positions.push([(a+u)/2,(b+v)/2])
  }
 }
 let result
 for(const [a,b] of positions){
  result=insertModel(data,a-x,b-y,0,snapEnabled)
  if(!result.error)break
 }
 if(result.ids)selection=result.ids
 batchPanel(result.error?(point?result.error:'原位及房间中心放不下，请点图指定位置。'):data.name+' · '+result.text,!!result.error)
}
$('saveModel').onclick=()=>modifyModels(false)
$('dropModel').onclick=()=>modifyModels(true)
$('autoModel').onclick=()=>addModel()
$('placeModel').onclick=()=>{
 if(placing){stopPlacing();batchPanel();return}
 let template
 try{template=readModels().find(m=>m.name===$('models').value)}catch{return batchPanel('模型库不可读。',true)}
 if(!template)return batchPanel('模型已移除，请重新打开模型库。',true)
 modelGhost={center:template.center,boxes:[...template.items.map(footprint),...template.dress.added.map(p=>decorBox(p))]}
 focusLayer=false;placing=true;$('placeModel').setAttribute('aria-pressed','true');$('placeModel').textContent='取消放置'
 batchPanel('点击平面图指定中心位置，Esc 取消。')
}
$('models').onchange=()=>{stopPlacing();batchPanel()}
const toolsList=['Move','Layout','Shelf']
function showTool(key){
 stopPlacing()
 for(const t of toolsList){
  $('tool'+t).setAttribute('aria-pressed',String(key===t))
  $('pane'+t).hidden=key!==t
 }
 if(key==='Shelf')refreshModels()
}
for(const k of toolsList)$('tool'+k).onclick=()=>{batchPanel();showTool(k)}
let focusLayer=false
$('layerFocus').onclick=()=>{focusLayer=!focusLayer;planView(batchMap).reset?.();batchPanel()}
function batchPoint(e){
 const r=batchMap.getBoundingClientRect(),m=batchMap.getContext('2d').getTransform()
 return [((e.clientX-r.left)*batchMap.width/r.width-m.e)/m.a,((e.clientY-r.top)*batchMap.height/r.height-m.f)/m.d]
}
$('memberApply').onclick=()=>{
 const row=selectedRows()[0]
 if(!row||row.e&&!$('memberPower').reportValidity())return
 const before=copyState()
 if(row.e){
  const p={...row.p,power:$('memberPower').valueAsNumber}
  if(p.anchor)p.anchor=[row.e.owner.x,row.e.owner.y,row.e.owner.r]
  if(p.anchorSize)p.anchorSize=[...dimensions(row.e.owner),elevation(row.e.owner)]
  writeProp(row.e,p)
 }else row.p.tint=$('memberColor').value
 batchPanel(row.label+' · '+batchResult(before,''))
}
function updateLayer(chosen,rows){
 const member=chosen.length===1?chosen[0]:null
 $('memberBar').hidden=!member||member.kind==='饰品'
 if(member){
  $('memberName').textContent=member.label
  $('memberPowerField').hidden=!member.e
  $('memberColorField').hidden=!!member.e
  if(member.e)$('memberPower').value=member.p.power
  else $('memberColor').value=baseColor(member.p)
 }
 if(placing||!chosen.length&&!editPath.length)focusLayer=false
 $('layerFocus').disabled=placing||!editPath.length&&!chosen.length
 $('layerFocus').setAttribute('aria-pressed',String(focusLayer))
 $('layerFocus').textContent=focusLayer?'全屋视图':'聚焦'
 const id=chosen.length&&layer(chosen[0]),same=id&&chosen.every(r=>layer(r)===id)
 $('layerBack').disabled=!editPath.length
 $('layerEnter').disabled=!same
 $('batchJoin').disabled=chosen.length<2||!!same
 $('batchSplit').disabled=!chosen.some(layer)
 $('applyScale').disabled=$('saveModel').disabled=!chosen.length
 $('layerLabel').textContent=['全屋',...editPath.map(n=>'组 '+n)].join('  ›  ')
 $('layerInfo').textContent=chosen.length?(()=>{
  const [x,y,,u,v]=bounds(chosen.map(r=>r.box))
  return mm(u-x)+' × '+mm(v-y)+' mm'
 })():rows.filter(inScope).length+' 件可选'
 for(const b of $('paneLayout').querySelectorAll('button'))b.disabled=chosen.length<(b.dataset.align.endsWith('gap')?3:2)
}
function navigateLayer(back){
 const id=back?editPath.pop():layer(selectedRows()[0])
 if(!back)editPath.push(id)
 focusLayer=!!editPath.length
 selection=new Set(back?batchRows().filter(r=>layer(r)===id).map(r=>r.id):[])
 $('batchKind').selectedIndex=0;$('batchSearch').value=''
 $('batchList').scrollTop=0
 showTool('Move')
 batchPanel(back?'已返回上层，保留组合选择。':'请选择组内物件，移动、旋转或缩放不会拆组。')
}
$('layerBack').onclick=()=>navigateLayer(true)
$('layerEnter').onclick=()=>navigateLayer(false)
$('applyScale').onclick=()=>{
 const el=$('batchScale')
 if(!el.reportValidity())return
 const r=batchTransform(selection,0,0,0,false,snapEnabled,{scale:el.valueAsNumber/100})
 if(!r.error)el.value=100
 batchPanel(r.error||r.text,!!r.error)
}
for(const b of $('paneLayout').querySelectorAll('button'))b.onclick=()=>arrangeSelection(b.dataset.align)

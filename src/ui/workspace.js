function createWorkspace(){
 const body=document.body,compact=matchMedia('(max-width:940px)')
 body.classList.add('studio')
 body.append($('workspaceTemplate').content)
 const panel=$('workPanel'),rail=$('rail'),main=c.parentElement
 main.append($('cue'),$('dock'))
 // Reuse original inputs, validation and listeners, including the dimension checklist.
 const moveLabels=(to,...ids)=>ids.forEach(id=>$(to).append($(id).closest('label')))
 moveLabels('customColors','wc','fc','cc')
 moveLabels('sceneTools','power','fixtures')
 moveLabels('peopleTools','persons')
 moveLabels('doorTools','door')
 moveLabels('furTools','fur')
 $('finishStyle').append($('stylepick'),$('desc'))
 $('sceneTools').prepend($('scene'))
 $('sceneNote').textContent='光照仅为示意。漫游设置可调整时刻、画质和视角。'
 $('peopleTools').append(...['p0','p1','p2','home'].map($))
 $('dimPane').append(document.querySelector('[data-view="Plan"]'))
 $('matPane').append($('finishes'))
 $('opts').append($('matWalk'),$('arrangeTour'),document.querySelector('#tour .top button[onclick]'))
 $('peopleTools').append($('reset'))
 const {icon,pressed,entry}=UI
 const loadCeiling=ceilingPanel()
 UI.icons(document)
 const names={space:'空间',wall:'结构',furniture:'家具',mat:'选材',pipe:'水电',sun:'灯光'}
 const headings={space:'全屋概览',wall:'墙体与门窗',furniture:'家具与软装',mat:'材料与纹理',pipe:'水电与燃气',sun:'灯光与吊顶',dim:'尺寸标注',export:'导出与备份'}
 const panes=[...panel.children].filter(el=>el.id.endsWith('Pane'))
 let tool='space',zone=null,dirty=false,lastScene,returnFocus
 const labels=[]
 function hitLabel(e){
  const tag=labels.find(t=>Math.abs(t.x-e.offsetX)<t.w&&Math.abs(t.y-e.offsetY)<t.h)
  if(tag)openTool('room',tag.zone)
  return !!tag
 }
 const title=z=>z.name.replace('客厅＋玄关＋餐厅','客餐厅').replace('次卧东＋东次卧窗前区','东次卧')
 function listPieces(target,filter){
  target.replaceChildren()
  for(const o of items)if(filter(o))entry(target,o.type,dimensions(o).map(Math.round).join(' × '),'furniture',()=>inspect(o))
  if(!target.childElementCount){
   const note=document.createElement('small')
   note.textContent=target.id==='roomPieces'?'本区暂无独立家具':'没有匹配的家具，请更换关键词或添加家具。'
   target.append(note)
   if(target.id==='roomPieces')entry(target,'添加与布置家具','','plus',openLayout)
  }
 }
 function furnitureList(){
  const query=$('findFurniture').value.trim().toLowerCase()
  listPieces($('workPieces'),o=>!query||pieceName(o).toLowerCase().includes(query))
 }
 $('findFurniture').oninput=furnitureList
 function spaces(){
  const stats=[[zones.reduce((n,z)=>n+z.area,0).toFixed(2),'识别净面积'],[items.length,'家具'],[zones.length,'连通空间']]
  $('stats').innerHTML=stats.map(([value,key],i)=>'<div><b>'+value+'</b>'+(i?'':'<em> m²</em>')+'<small>'+key+'</small></div>').join('')
  const list=$('roomList')
  list.replaceChildren()
  for(const z of [...zones].sort((a,b)=>b.area-a.area)){
   const glyph=/卫/.test(z.name)?'bath':/卧|儿童/.test(z.name)?'bed':/工作/.test(z.name)?'desk':/阳台/.test(z.name)?'plant':'furniture'
   entry(list,title(z),z.area.toFixed(2)+' m²',glyph,()=>openTool('room',z))
  }
  if(!zones.length)entry(list,'检查墙体与开口','','wall',()=>openShell())
  const samples=$('samples')
  samples.replaceChildren()
  for(const [id,label,pattern] of [[25,'通铺',0],[9,'柜门',1],[0,'墙漆',2]]){
   const el=document.createElement('button')
   el.innerHTML='<i></i>'+label
   const swatch=el.firstChild.style
   swatch.backgroundColor=M.P[id]
   if(id!==25||!plainTile()){
    swatch.backgroundImage='url("assets/materials/'+patterns[pattern][1+(pref['pattern'+pattern]||0)][0]+'.webp")'
    swatch.backgroundBlendMode='soft-light'
   }
   el.onclick=()=>{openTool('mat');$('pick'+id).focus()}
   samples.append(el)
  }
 }
 function pipes(){
  const list=$('workChecks'),lines=dress.utilities||[]
  const checks=[...routeChecks(lines),...installChecks(lines)]
  list.replaceChildren()
  const heading=text=>{const h=document.createElement('h3');h.textContent=text;list.append(h)}
  const edit=i=>()=>{openNetwork(false);loadNet(i)}
  heading(checks.length+' 项待复核')
  for(const {text,i} of checks)entry(list,text,'','pipe',i==null?null:edit(i))
  heading(lines.length+' 条管线与点位')
  lines.forEach((u,i)=>entry(list,'#'+(i+1)+' '+u.type+' · '+(routeRooms(u)||'未识别空间'),'','pipe',edit(i)))
  if(!lines.length)entry(list,'绘制第一条管线','','plus',edit(0))
 }
 const heightButton=$('wallPane').querySelector('[data-command=full]')
 $('returnCut').onclick=heightView
 function syncView(){
  const current=active||entering?'enter':mode===1?'plan':'iso'
  $('qualityNote').hidden=mode===1||active
  const full=!active&&mode===2
  const label=full?(originView?.walk?'返回漫游':originView?.mode===1?'返回平面图':'返回剖切视图'):'查看完整墙高'
  heightButton.textContent=$('returnCut').textContent=label
  $('returnCut').hidden=!full
  pressed(heightButton,full)
  body.classList.toggle('walking',active)
  body.classList.toggle('blueprint',!active&&mode===1)
  for(const b of $('viewTabs').children)pressed(b,b.dataset.viewTo===current)
  $('workView').textContent=['剖切轴测 / 3D','平面布局 / 2D','完整墙高 / 3D'][mode]
  $('workFocus').textContent=properties.open?$('propTitle').textContent:zone?title(zone):'全屋视图'
  $('fitView').textContent=Math.round(zoom*100)+'%'
  $('fitView').setAttribute('aria-label',$('fitView').textContent+'，适配窗口')
  pressed($('workTags'),$('tag').checked)
  pressed($('workDims'),measureKeys.some(k=>measurements[k]))
  pressed($('focusView'),body.classList.contains('wide'))
  pressed($('workSnap'),snapEnabled)
  $('workSnap').textContent=snapEnabled?'自动吸附 · 开':'自动吸附 · 关'
  if(lastScene!==scene){
   lastScene=scene
   const name=['日光','傍晚','夜晚'][scene]
   $('cycleScene').innerHTML=icon(scene?'moon':'sun')+'<span>'+name+'</span>'
   $('cycleScene').setAttribute('aria-label',name+'，切换光线场景')
  }
 }
 function refreshPanel(){
  if(zone&&!zones.includes(zone)){
   zone=zones.find(z=>z.name===zone.name)||null
   if(!zone)tool='space'
   draw()
  }
  $('activeName').textContent=library?.plans[library.active].name||'初始方案'
  $('workScope').textContent=zone?zone.area.toFixed(2)+' m²  /  识别净面积':'户型摘要  /  '+(names[tool]||'全屋')
  $('workTitle').textContent=zone?title(zone):headings[tool]
  for(const el of panes)el.hidden=el.id!==tool+'Pane'
  for(const b of rail.children)pressed(b,b.dataset.tool===(zone?'space':tool))
  if(tool==='sun')loadCeiling()
  if(tool==='space')spaces()
  if(tool==='room')listPieces($('roomPieces'),o=>zoneAt(o.x,o.y)===zone)
  if(tool==='furniture')furnitureList()
  if(tool==='pipe')pipes()
  if(tool==='mat'&&(!active||body.classList.contains('overlay'))&&$('finishes').hidden&&!document.querySelector('dialog:modal')){
   $('finishes').hidden=false;finishRows()
  }
  syncView()
 }
 function canLeave(){
  if(!dirty||!properties.open)return true
  $('propError').textContent='有未应用的修改。请先应用，或点关闭放弃修改。'
  $('propApply').focus()
  return false
 }
 function openTool(name,z=null){
  if(!canLeave())return
  if(active)release()
  if(properties.open)properties.close()
  if(selected>=0&&name!=='space')select(-1)
  if(body.classList.contains('wide'))toggleFocus()
  body.classList.remove('panelOff')
  body.classList.toggle('overlay',active)
  $('opts').hidden=true
  if(name!=='mat')$('finishes').hidden=true
  const hadZone=!!zone
  tool=name;zone=z;panel.scrollTop=0
  refreshPanel();if(zone||hadZone)draw()
 }
 for(const [name,label] of Object.entries(names)){
  const button=document.createElement('button')
  button.dataset.tool=name;button.innerHTML=icon(name)+label
  button.onclick=()=>openTool(name)
  rail.append(button)
 }
 function collapse(){
  if(properties.open){properties.close();return}
  openTool('space')
  body.classList.remove('overlay')
  if(compact.matches||active)body.classList.add('panelOff')
 }
 $('collapsePanel').onclick=$('matDone').onclick=$('matClose').onclick=collapse
 $('allRooms').onclick=()=>openTool('space')
 $('roomFloor').onclick=()=>inspect(zone.key)
 $('startWhole').onclick=$('exportHouse').onclick=()=>{openNetwork(false);$('houseOpen').click()}
 $('batchWalls').onclick=()=>{if(canLeave()){openShell();setPicking(true)}}
 $('workSnap').onclick=()=>$('snapPlan').click()
 $('workTags').onclick=()=>$('tag').click()
 $('workDims').onclick=()=>openTool('dim')
 $('workExport').onclick=()=>openTool('export')
 $('fitView').onclick=()=>view(mode)
 $('cycleScene').onclick=()=>{$('scene').selectedIndex=(scene+1)%3;$('scene').dispatchEvent(new window.Event('change'))}
 $('project').onclick=$('saveState').onclick=()=>{if(canLeave()){if(properties.open)properties.close();$('draftPlan').click()}}
 $('matWalk').onclick=()=>openTool('mat')
 const lighting=document.createElement('button')
 lighting.textContent=headings.sun
 lighting.onclick=()=>openTool('sun')
 $('matWalk').after(lighting)
 for(const id of ['more','editDrag','kidBtn'])$(id).addEventListener('click',e=>{
  if(!canLeave()){e.stopImmediatePropagation();return}
  body.classList.remove('overlay')
  if(properties.open)properties.close()
 },true)
 $('stylepick').addEventListener('change',()=>{if(active){$('ws').selectedIndex=theme;build();if(!free(X,Y)&&!warp(X,Y))go(0)}})
 for(const id of ['wc','fc','cc'])$(id).addEventListener('change',()=>{if(active)build()})
 function toggleFocus(){
  body.classList.toggle('wide');syncView();draw()
 }
 $('focusView').onclick=()=>{
  if(!canLeave())return
  if(properties.open)properties.close()
  toggleFocus()
 }
 UI.actions(document,'data-command',id=>{
  if(id==='cadSheet')$('cadSheet').showModal()
  else $(id).click()
 })
 function switchView(id){
  if(entering&&id!=='enter'){
   entering=null;screen.hidden=true
   viewLoad.overview(id==='plan'?1:0)
  }
  if(id==='enter'){
   if(!active){body.classList.remove('wide','overlay');$(id).click()}
  }else{
   if(active)leave()
   if(mode===2&&id==='iso'){
    originView=null
    heightView()
   }else if(mode===2&&originView?.mode===1&&!originView.walk)heightView()
   else $(id).click()
  }
  syncView()
 }
 UI.actions($('viewTabs'),'data-view-to',switchView)
 for(const id of ['propArrange','netFromPiece','propShell','deleteService'])$(id).addEventListener('click',e=>{
  if(!canLeave())e.stopImmediatePropagation()
 },true)
 $('propReset').addEventListener('click',()=>{dirty=true})
 properties.addEventListener('input',e=>{if(!e.target.closest('#propStrip,#poseLibrary,#directSize')&&e.target.id!=='faceSide')dirty=true})
 properties.addEventListener('close',()=>{
  if(properties.open)return
  if(active)invalidate()
  dirty=false
  if(returnFocus?.isConnected&&!document.querySelector('dialog:modal'))returnFocus.focus({preventScroll:true})
  returnFocus=null
  if(compact.matches&&!zone&&tool==='space')body.classList.add('panelOff')
  draw()
 })
 function showProperty(){
  if(body.classList.contains('wide'))toggleFocus()
  body.classList.remove('overlay')
  if(!properties.open){
   returnFocus=document.activeElement
   properties.show()
  }
  properties.scrollTop=0
  syncView();if(active)invalidate();else draw()
 }
 // Save only the active scheme in the session history, never the library.
 const past=[],future=[]
 let current,replaying=false
 function historyButtons(){
  const blocked=$('saveState').classList.contains('warn')
  $('workUndo').disabled=blocked||!past.length;$('workRedo').disabled=blocked||!future.length
 }
 function record(data){
  if(replaying)return
  const text=library?JSON.stringify(data):savedText
  if(text===current)return
  past.push(current)
  if(past.length>30)past.shift()
  current=text;future.length=0;historyButtons()
 }
 function resetHistory(){
  if(properties.open)properties.close()
  past.length=future.length=0;current=JSON.stringify(snapshot());historyButtons()
 }
 function replay(from,to){
  if(!canLeave()||grab||gesture||poseDrag||document.querySelector('dialog:modal'))return
  flushSave()
  if(!from.length||$('saveState').classList.contains('warn'))return
  if(properties.open)properties.close()
  to.push(current);current=from.pop()
  replaying=true
  try{
   applyPlan(JSON.parse(current));savePlan()
   if(tool==='mat')finishRows()
   historyButtons();refreshPanel()
  }finally{replaying=false}
 }
 $('workUndo').onclick=()=>replay(past,future)
 $('workRedo').onclick=()=>replay(future,past)
 function status(message,warning){
  const el=$('saveState')
  el.textContent=warning?'保存异常':message.startsWith('已保存')?'已保存 · '+new Date().toTimeString().slice(0,5):message.startsWith('已恢复')?'已恢复':'本地方案'
  el.classList.toggle('warn',warning);el.title=message;historyButtons()
  $('activeName').textContent=library?.plans[library.active].name||'初始方案'
  syncView()
 }
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||(e.key!=='Escape'&&e.key.toLowerCase()!=='z')||document.querySelector('dialog:modal'))return
  if(e.key==='Escape'){
   if(active&&body.classList.contains('overlay')){
    e.stopImmediatePropagation();collapse();return
   }
   if(active&&!properties.open)return
   if(properties.open)properties.close()
   else if(body.classList.contains('wide'))toggleFocus()
   else collapse()
   return
  }
  if(e.target.matches('input,select,textarea,[contenteditable]'))return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
   e.preventDefault();replay(...(e.shiftKey?[future,past]:[past,future]))
  }
 },true)
 document.addEventListener('close',e=>{
  if(e.target.tagName==='DIALOG'&&!document.querySelector('dialog[open]'))refreshPanel()
 },true)
 compact.onchange=()=>body.classList.toggle('panelOff',compact.matches)
 compact.onchange()
 new window.ResizeObserver(draw).observe(c)
 new window.MutationObserver(()=>{
  $('personState').textContent=selected>=0?$('read').textContent:''
 }).observe($('read'),{childList:true})
 if(savedText===null)$('tag').checked=true
 current=JSON.stringify(snapshot())
 if(!modelChoice)fineSofa=fineSet=fineRoom=true
 refreshPanel()
 const saved=document.querySelector('[data-storage]')
 status(saved.textContent,saved.classList.contains('warning'))
 return {get entering(){return entering},axon,drawMotorGap,record,status,title,labels,hitLabel,showProperty,canLeave,clearDirty(){dirty=false},syncView,
  resetting(){if(!replaying)resetHistory()},
  left(){body.classList.remove('overlay');body.classList.toggle('panelOff',compact.matches);refreshPanel()},
  selection(){return zone},
  wall(){return properties.open&&surfaceCatalog.get(picked)?.b?.[0]},
  piece(){return properties.open&&items.includes(picked)?picked:null},
  blank(){if(!canLeave())return;if(properties.open)properties.close();else if(zone)collapse()}}
}

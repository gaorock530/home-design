const editor=$('layoutEdit'),board=$('floorEdit'),pen=board.getContext('2d')
let beforeEdit,focusPiece,undo=[],redo=[],gesture=null,projection,editRoom=-1,hoverMsg='',editing=false
const copyState=()=>JSON.stringify({items,dress})
function checkpoint(state=copyState()){
 undo.push(state);if(undo.length>50)undo.shift();redo=[]
}
$('draftPlan').onclick=$('draftWalk').onclick=()=>{
 release();flushSave();$('finishes').hidden=$('opts').hidden=true
 planControls();$('draft').showModal()
}
$('draftClose').onclick=()=>$('draft').close()
$('backup').onclick=()=>{
 let link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}))
 link.download=library?'天穹-2楼-'+library.plans[library.active].name+'.json':'天穹-2楼方案.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('restoreFile').onclick=()=>$('planFile').click()
$('planFile').onchange=async e=>{
 let file=e.target.files[0];e.target.value=''
 if(!file)return
 let data
 try{
  if(file.size>512*1024)throw Error('size')
  data=JSON.parse(await file.text())
  if(!validPlan(data))throw Error('format')
 }catch{
  $('draftError').textContent='文件无效或不属于天穹 2 楼。当前方案未改变。'
  $('draftError').hidden=false;return
 }
 if(!$('draft').open||!confirm('导入将替换当前方案并清空家具撤销记录。确认导入 '+file.name+'？'))return
 applyPlan(data);savePlan()
 $('draftError').hidden=true
 if(!$('draft').querySelector('.warning'))storageStatus('已导入备份并保存到本机浏览器')
}
function applyPlan(data){
 shellHistory=[];undo=[];redo=[];select(-1);restorePlan(structuredClone(data));studio?.resetting();if(active)requestMaps()
 if(active){
  $('ws').selectedIndex=theme;$('wl').selectedIndex=scene
  $('wp').checked=$('persons').checked;$('wf').checked=$('fur').checked
  build();if(!free(X,Y)&&!warp(X,Y))go(0)
 }
 planControls()
}
function draftError(message){
 $('draftError').textContent=message;$('draftError').hidden=false
 $('draftError').scrollIntoView({block:'nearest'})
}
function planControls(){
 $('draftError').hidden=true
 $('currentName').textContent='当前 · '+(library?.plans[library.active].name||'初始方案')
 $('planName').value=''
 let list=$('planList')
 list.replaceChildren()
 library?.plans.forEach(({name},i)=>{if(i!==library.active)list.add(new Option(name,i))})
 $('others').hidden=!list.length
 $('sofaMode').selectedIndex=+fineSofa
 $('roomMode').selectedIndex=+fineRoom
 $('setMode').selectedIndex=+fineSet;setStatus()
 $('compareSofa').hidden=!active
 sofaStatus()
}
function commitLibrary(next,switching=false){
 if(!store(next))return
 library=next
 storageStatus('已保存到本机浏览器')
 if(switching){
  applyPlan(next.plans[next.active].data)
  $('draft').close()
 }else planControls()
}
function namePlan(duplicate){
 const next=updatedLibrary(),name=$('planName').value.trim()
 if(!name||next.plans.some(p=>p.name===name))return draftError('请输入尚未使用的方案名称。')
 const current=next.plans[next.active]
 if(duplicate){
  next.active=next.plans.length
  next.plans.push({name,data:structuredClone(current.data)})
 }else current.name=name
 commitLibrary(next,duplicate)
}
$('duplicatePlan').onclick=()=>namePlan(true)
$('renamePlan').onclick=()=>namePlan(false)
$('switchPlan').onclick=()=>{
 let next=updatedLibrary();next.active=+$('planList').value
 commitLibrary(next,true)
}
$('deletePlan').onclick=()=>{
 let next=updatedLibrary(),i=+$('planList').value
 if(i===next.active||!confirm('永久删除「'+next.plans[i].name+'」？'))return
 next.plans.splice(i,1)
 if(i<next.active)next.active--
 commitLibrary(next)
}
function splitAt(value){
 $('split').value=value
 $('pair').style.setProperty('--split',$('split').value+'%')
}
$('split').oninput=e=>splitAt(e.target.value)
$('pair').onpointerdown=e=>{
 $('pair').setPointerCapture(e.pointerId)
 $('pair').onpointermove(e)
}
$('pair').onpointermove=e=>{
 if(!$('pair').hasPointerCapture(e.pointerId))return
 let box=$('pair').getBoundingClientRect()
 splitAt(100*(e.clientX-box.left)/box.width)
}
$('compareClose').onclick=()=>$('compare').close()
$('compare').onclose=()=>{
 for(let id of ['imageA','imageB'])$(id).width=$(id).height=1
}
function capture(side,label){
 if(active)paint(false)
 else render()
 const source=active?(gpu?.canvas||cv):c,out=$('image'+side)
 out.width=source.width;out.height=source.height
 out.getContext('2d').drawImage(source,0,0)
 $('compare'+side).textContent=side+' · '+label
}
async function compareViews(models){
 const other=library?.plans[+$('planList').value],original=library
 const saved=snapshot(true),originalChoice=modelChoice
 if(models&&(!saved.visible.fur||!items.some(o=>o.type==='沙发')))return draftError('请先在当前方案中显示沙发，并将视角移到沙发前。')
 const valid=()=>$('draft').open&&library===original&&items===saved.items&&fineSofa===saved.fineSofa&&fineSet===saved.fineSet&&fineRoom===saved.fineRoom&&
  (models||other===library.plans[+$('planList').value])
 if(active){
  await texturesReady
  if(!valid())return
  if(!models)await stageMaps(finishIDs(other.data.materials))
  if(!valid())return
  const keys=new Set([...requiredBundles(saved),...(models?[]:requiredBundles(displayPlan(other.data)))])
  await Promise.all([...keys].map(loadBundle))
  if(!valid())return
  if([...keys].some(key=>!bundles[key].asset))return draftError('家具模型无法加载，请检查本地 GLB 文件。')
 }
 if(!active&&plate&&mode!==1&&!models){
  await Promise.all([saved,other.data].map(data=>plateAssets(detailedPlan(data))))
  if(!valid())return
 }
 const needsAsset=plan=>plan.fineSofa&&plan.visible.fur&&plan.items.some(o=>o.type==='沙发')
 if(active&&(models||needsAsset(saved)||needsAsset(displayPlan(other.data)))&&!sofaAsset){
  $('comparePlan').disabled=$('compareSofa').disabled=true
  await loadSofa()
  $('comparePlan').disabled=$('compareSofa').disabled=false
  if(!valid())return
  if(!sofaAsset)return draftError('精细模型无法加载，已取消对比。请通过本机静态站点打开并检查 GLB 文件。')
 }
 try{
  // Render both frames synchronously without switching the library or moving the camera.
  if(models&&fineSofa){fineSofa=false;build()}
  capture('A',models?'轻量':library.plans[library.active].name)
  if(models)fineSofa=true
  else restorePlan(structuredClone(other.data),true)
  if(active)build()
  capture('B',models?'Blender 精细':other.name)
  splitAt(50);$('compare').showModal()
 }catch{draftError('对比画面生成失败，已恢复当前方案。')}
 finally{
  if(models)fineSofa=saved.fineSofa
  else{restorePlan(saved);modelChoice=originalChoice}
  if(active)build()
 }
}
$('compareSofa').onclick=()=>compareViews(true)
$('comparePlan').onclick=()=>compareViews(false)
for(const key of ['set','room'])$(key+'Mode').onchange=e=>{
 modelChoice=true
 const enabled=!!e.target.selectedIndex
 if(key==='set')fineSet=enabled
 else fineRoom=enabled
 savePlan()
 if(bundles[key].failed)bundles[key].request=null
 setStatus()
 if(active)build()
}
$('sofaMode').onchange=e=>{
 modelChoice=true
 fineSofa=!!e.target.selectedIndex;savePlan()
 if(sofaFailed)sofaRequest=null
 sofaStatus()
 if(active)build()
}
// The same triangles drive both renderers. Test only on a tap, never during a pan.

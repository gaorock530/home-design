function pickWalk(e,probeOnly=false){
 const rect=cv.getBoundingClientRect(),w=rect.width,h=rect.height
 const f=Math.max(h,w*.58)*.5/Math.tan(+$('fov').value*PI/360)
 const side=(e.clientX-rect.left-w/2)/f,up=(rect.top+h/2-e.clientY)/f
 const fw=Math.cos(pitch)-up*Math.sin(pitch),sa=Math.sin(yaw),ca=Math.cos(yaw)
 const V=THREE.Vector3,dir=new V(fw*sa+side*ca,fw*ca-side*sa,Math.sin(pitch)+up*Math.cos(pitch))
 const near=24*dir.length(),ray=new THREE.Ray(new V(X,Y,Z),dir.normalize())
 const a=new V(),b=new V(),c=new V(),point=new V()
 let target=null,best=Infinity
 for(let face of mesh){
  if(face[5]===4+role||dir.x*face[2]+dir.y*face[3]+dir.z*face[4]>=0)continue
  const verts=face[0]
  a.fromArray(verts[0]);b.fromArray(verts[1])
  for(let j=2;j<verts.length;j++){
   c.fromArray(verts[j])
   if(ray.intersectTriangle(a,b,c,false,point)){
    let d=point.distanceTo(ray.origin)
    if(d>=near&&d<best){target=probeOnly&&face[8]?'装饰/'+face[8]:face[7];best=d}
   }
   b.copy(c)
  }
 }
 // Clear interior panes are not drawn as outdoor sky. Hit-test their glass on tap.
 for(const box of M.B){
  const [name,x,y,z,u,v,t,m]=box
  if(!(m===5&&interiorPane(name))&&!(probeOnly&&isFrame(name)&&z===12))continue
  if(box.quad){
   for(let i=0;i<4;i++){
    const l=box.quad[i],r=box.quad[(i+1)%4]
    if(!ray.intersectTriangle(a.set(...l,z),b.set(...r,z),c.set(...l,t),false,point)&&
       !ray.intersectTriangle(a.set(...l,t),b.set(...r,z),c.set(...r,t),false,point))continue
    const d=point.distanceTo(ray.origin)
    if(d>=near&&d<best){target=name;best=d}
   }
  }else if(ray.intersectBox(new THREE.Box3(a.set(x,y,z),b.set(u,v,t)),point)){
   const d=point.distanceTo(ray.origin)
   if(d>=near&&d<best){target=name;best=d}
  }
 }
 if(typeof target==='string'&&target.startsWith('厨卫/'))target=serviceFromHit(target.slice(3))
 if(probeOnly)return {target,depth:best*24/near,f,dir,range:best}
 if(e.shiftKey){
  const hit=walkTarget(pickWalk(e,true).target)
  if(hit?.o||hit?.dec)return openBatch(hit.o?'f'+items.indexOf(hit.o):'d'+hit.dec.id)
 }
 if(target)inspect(target,e)
}
const properties=$('property')
let picked,customTint
const setColor=color=>{$('propColor').value=color}
function stripControls(el,o){
 el.hidden=!hasStrip(o)
 if(el.hidden)return
 const button=document.createElement('button'),input=document.createElement('input'),value=document.createElement('output')
 button.type='button';input.type='range';input.min=0;input.max=100
 input.setAttribute('aria-label',o.type+'灯带亮度')
 function sync(level){
  input.value=level;value.textContent=level+'%'
  button.textContent=level?'关闭灯带':'开启灯带'
  button.setAttribute('aria-pressed',String(!!level))
 }
 function apply(level){
  if(!items.includes(o)||level===stripLevel(o))return
  checkpoint();o.strip=level;sync(level)
  applyPieces();lighting()
  if(properties.open&&picked===o)updateSample()
  if(active)build()
  else draw()
  if(editing){$('undoPiece').disabled=false;$('redoPiece').disabled=true;queueBoard()}
  if(!savePlan())value.textContent='未保存'
 }
 input.oninput=()=>sync(+input.value)
 input.onchange=()=>apply(+input.value)
 button.onclick=()=>apply(stripLevel(o)?0:75)
 sync(stripLevel(o));el.replaceChildren(button,input,value)
}
function loadProperty(){
 studio?.clearDirty()
 const piece=typeof picked!=='string',o=piece?picked:null
 const material=$('propMaterial')
 $('propError').textContent=$('propResult').textContent=''
 showProductSpec('propProduct',piece?o.type:null)
 stripControls($('propStrip'),o)
 if(!piece){productControls(null);builtInControls(null)}
 $('pieceFields').hidden=!piece;$('propDegrees').disabled=!piece
 for(let k of 'XYZ')$('size'+k).disabled=!piece
 $('faceField').hidden=piece||surfaceCatalog.get(picked).id!==0
 $('propShell').hidden=$('faceField').hidden||editing
 $('netFromPiece').hidden=!piece
 $('propArrange').hidden=!piece||editing
 const service=piece&&isService(o)
 $('propArrange').textContent=service?'移动、替换与管线检查':'查看距墙与通道'
 $('deleteService').hidden=!service
 if(service)$('deleteService').textContent=integralParts(o).length?'删除柜体和关联配套':'删除 '+o.type
 material.replaceChildren()
 if(piece){
  syncPlace('prop',o)
  $('propTitle').textContent=o.type
  $('propScope').textContent=pieceName(o)+' · '+ +(o.r*90).toFixed(4)+'° · '+mountLabel(o.mount)
  if(studio)directEdit.listGaps(o)
  else $('propGaps').textContent=gapSummary(o)
  dimensions(o).forEach((n,i)=>$('size'+'XYZ'[i]).value=+n.toFixed(4))
  for(let option of $('finishPiece').options)material.add(new Option(option.text,material.length))
  material.selectedIndex=o.mat;customTint=o.tint;setColor(baseColor(o))
  productControls(o)
  const attached=integralParts(o)
  $('propHint').textContent=attached.length?'随柜体移动和删除 · '+attached.map(p=>p.type).join('、')+'。可先单独移开。':o.type===gaming?'总高 1190–1270 mm 时按气压杆调节，范围外按比例缩放。':
   '仅修改这一件。若超出地面或与其他物体相撞，尺寸将保持原值。'
 }else{
  const {b,id,label}=surfaceCatalog.get(picked),value=surfaces[picked]
  $('propTitle').textContent=id?label:'墙面 · '+label
  $('propScope').textContent=zoneKey(picked)?zones[+picked.slice(3)-1].area.toFixed(2)+' m² · 淋浴湿区单独选材':id?'仅应用到这个地面分区。':'墙段长 × 高 × 厚　'+sizeText([Math.max(b[4]-b[1],b[5]-b[2]),b[6]-b[3],Math.min(b[4]-b[1],b[5]-b[2])],gapMM)+' mm · 背面独立'
  if(!id){
   $('faceSide').replaceChildren(...sides.map(s=>new Option('朝'+s,wallKey(b,s))))
   $('faceSide').value=picked
  }
  material.add(new Option('跟随全屋','-1'))
  surfaceOptions(id).forEach(([name,,size],i)=>material.add(new Option(name+(size?' · '+size+' mm':''),i)))
  material.value=String(value?.index??-1)
  customTint=value?.tint;setColor(surfaceLook(picked).color)
  $('propHint').textContent='选择材质后可以再调颜色。还原并应用后，重新跟随全屋。'
 }
}
function isFrame(name){
 return typeof name==='string'&&(name.startsWith('房门/')||name.startsWith('窗框/')&&name.endsWith('移门'))&&frameGroups.has(name.slice(3))
}
function inspect(target,event){
 if(studio&&!studio.canLeave())return
 if(typeof target==='string'&&target.startsWith('装饰/'))return openDecor(target.slice(3))
 if(isPane(target))return openShell(null,null,target.slice(3))
 if(isFrame(target))return openShell(null,target.slice(3))
 release();$('opts').hidden=$('finishes').hidden=true
 const fromShell=$('shellDialog').open
 if(fromShell)$('shellDialog').close()
 $('returnShell').hidden=!fromShell
 picked=target
 const dot=$('pickDot')
 dot.hidden=!event
 if(event){dot.style.left=event.clientX+'px';dot.style.top=event.clientY+'px'}
 properties.classList.toggle('leftSide',!!event&&event.clientX>innerWidth*.6)
 properties.classList.toggle('upper',!!event&&event.clientY>innerHeight*.58)
 loadProperty()
 if(studio&&!document.querySelector('dialog:modal'))studio.showProperty()
 else{properties.showModal();properties.scrollTop=0}
}
inspectOverview=(b,side,e)=>{
 if(b.service){
  const o=serviceFromHit(b.service)
  if(o)inspect(o,e)
  return
 }
 if(studio&&!studio.canLeave())return
 if(b.accessory&&!b.owner)return openDecor(b.accessory)
 if(isPane(b[0]))openShell(null,null,b[0].slice(3))
 else if(isFrame(b[0]))openShell(null,b[0].slice(3))
 else if(b.owner)inspect(b.owner,e)
 else if(b[3]===-120)inspect(b[0],e)
 else if(b[0].startsWith('墙体/'))inspect(wallKey(b,side||((b[4]-b[1])>(b[5]-b[2])?'南':'东')),e)
}
$('returnShell').onclick=()=>{
 if(studio&&!studio.canLeave())return
 properties.close()
 $('shellDialog').showModal()
 drawShell()
}
$('propClose').onclick=()=>properties.close()
$('faceSide').onchange=e=>{picked=e.target.value;$('pickDot').hidden=true;loadProperty()}
$('propColor').oninput=e=>customTint=e.target.value
$('propMaterial').onchange=e=>{
 if(typeof picked!=='string')return
 const id=surfaceCatalog.get(picked).id
 customTint=null;setColor(surfaceOptions(id)[+e.target.value]?.[1]||M.P[id])
}
$('propReset').onclick=()=>{
 $('propMaterial').selectedIndex=0;customTint=null
 if(typeof picked==='string')setColor(M.P[surfaceCatalog.get(picked).id])
 else{
  dimensions({type:picked.type}).forEach((n,i)=>$('size'+'XYZ'[i]).value=+n.toFixed(4))
  setColor(baseColor({...picked,tint:null}))
  productControls({type:picked.type,rests:picked.type===g513?0:undefined})
 }
 $('propResult').textContent='已填入默认值，点击应用修改生效。'
 $('propError').textContent=''
}
$('resizePiece').onclick=()=>inspect(focusPiece)
$('propArrange').onclick=()=>{
 properties.close();openLayout();focusPiece=picked;editRoom=roomOf(picked);$('zone').value=String(editRoom)
 if(isService(picked)){refresh();return}
 $('roomChecks').open=true;syncChecks();refresh();$('roomChecks').scrollIntoView({block:'nearest'})
}
$('propForm').onsubmit=e=>{
 e.preventDefault()
 if(linkedMotion){$('motorInfo').textContent='请先停止场景联动';return}
 $('propResult').textContent=''
 if(typeof picked==='string'){
  const index=+$('propMaterial').value
  if(index===-1&&!customTint){
   delete surfaces[picked]
   if(zoneMode()&&zoneKey(picked))delete surfaces[rooms[zones[+picked.slice(3)-1].source][0]]
  }
  else surfaces[picked]={index,tint:customTint||null}
 }else{
  const size=Array.from('XYZ',k=>+$('size'+k).value)
  const same=(a,b)=>a.every((n,i)=>Math.abs(n-b[i])<.0001)
  const before=copyState()
  const setup=builtInDraft(picked)
  if(picked.group&&(setup?.face||Math.abs(wrapAngle(+$('propDegrees').value)/90-picked.r)>1e-8||+$('propRoom').value!==roomOf(picked))){
   $('propError').textContent='此家具在组 '+picked.group+' 中，请在多选组合内整体移动或旋转。';return
  }
  if(!validSize(size)){$('propError').textContent='请核对家具尺寸。';return}
  const rests=picked.type===g513?pendingRests:undefined
  const changed=picked.type===g513&&JSON.stringify(pendingPose)!==JSON.stringify(picked.recline)
  if(setup||changed||rests!==picked.rests||!same(size,dimensions(picked))||Math.abs(wrapAngle(+$('propDegrees').value)/90-picked.r)>1e-8||+$('propRoom').value!==roomOf(picked)){
   const {candidate,error}=placeCandidate(picked,'prop',size,null,rests,pendingPose,setup)
   if(error){$('propError').textContent=error;return}
   if(setup?.cabinet){
    const hit=caseSweep(picked,picked,candidate)(0,1)
    if(hit){$('propError').textContent=hit;return}
    resetLeaves()
   }
   if((changed||rests!==picked.rests||products.get(picked.type)?.rise&&size[2]!==dimensions(picked)[2])&&
     candidate.r===picked.r&&roomOf(picked)===roomOf(candidate)){
    const issue=motionIssue(picked,picked,candidate,motionScene(picked))
    if(issue){$('propError').textContent='运动途中'+issue+'，未应用。';return}
   }
   if(!candidate.recline)delete picked.recline
   Object.assign(picked,candidate);moveFurniture(picked,candidate)
   if(editing)followRoom(picked)
  }
  if(same(size,dimensions({type:picked.type})))delete picked.size
  else picked.size=size
  picked.tint=customTint||null;picked.mat=+$('propMaterial').value
  if(before!==copyState()){
   const error=confirmMove(before,picked)
   if(error){$('propError').textContent=error;return}
  }
  if(editing)refresh()
  else palette(theme)
 }
 const geometry=zoneKey(picked)&&!zoneMode()
 if(geometry)palette(theme)
 savePlan()
 if(!editing){
  if(!active)draw()
  else if(geometry)build()
  else if(typeof picked==='string')refreshSurface(picked)
  else{build();if(!free(X,Y)&&!warp(X,Y))go(0)}
  if($('shellDialog').open)drawShell()
 }
 loadProperty();$('propResult').textContent='已应用，可继续调整。'+(items.includes(picked)?fitWarning(picked):'')
}
// Keep the existing quarter-turn storage unit, allowing fractional turns.
for(const prefix of ['prop','move']){
 $(prefix+'Angle').replaceChildren(...[0,90,180,270].map((angle,i)=>new Option(angle+'°',i)))
 const angle=$(prefix+'Angle'),input=$(prefix+'Degrees')
 angle.add(new Option('自定','custom'))
 angle.onchange=()=>{if(angle.value!=='custom')input.value=+angle.value*90;else input.focus()}
 input.oninput=()=>angle.value=input.valueAsNumber%90?'custom':String(wrapAngle(+input.value)/90)

}

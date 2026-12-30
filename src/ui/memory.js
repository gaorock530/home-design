function memoryControls(o){
 const row=$('poseMemory'),sofa=o?.type===g513
 row.hidden=!sofa&&!products.get(o?.type)?.rise
 row.replaceChildren()
 presetControls(!row.hidden)
 if(row.hidden)return
 for(const i of [0,1]){
  const pose=picked.memories?.[i],name='记忆 '+(i+1)
  const recall=document.createElement('button'),save=document.createElement('button')
  recall.type=save.type='button'
  recall.disabled=pose==null
  recall.textContent=pose==null?name:sofa?'记忆 '+(i+1)+' ✓':'M'+(i+1)+' · '+pose+' mm'
  recall.title=pose==null?'空记忆位':name+' · '+(sofa?'左右脚托、左右靠背 '+pose.join('% / ')+'%':pose+' mm')+' · 切换并应用'
  recall.setAttribute('aria-label',name+' · '+recall.title)
  save.textContent=pose==null?'保存':'覆盖'
  save.setAttribute('aria-label',save.textContent+name)
  save.onclick=()=>{
   const v=sofa?motorFields.map(id=>+$(id).value):+$('sizeZ').value
   const range=!sofa&&deskRange(picked.type,+$('sizeX').value)
   if(range&&!integer(v,...range)){$('motorInfo').textContent='请将桌高调到升降范围内';return}
   const old=picked.memories,slots=old?old.slice():[null,null]
   slots[i]=v
   const before=copyState()
   picked.memories=slots
   if(!savePlan()){
    if(old)picked.memories=old
    else delete picked.memories
    $('motorInfo').textContent='记忆保存失败，请检查本地存储'
    return
   }
   if(editing)checkpoint(before)
   memoryControls(picked)
   $('motorInfo').textContent='已保存目标到'+name
  }
  recall.onclick=()=>recallPose(pose)
  row.append(recall,save)
 }
}
// Never silently apply an unrelated colour, room, rotation or size draft.
function canApplyMemory(o){
 const [w,d,h]=dimensions(picked)
 return o.mat===picked.mat&&(o.tint||null)===(picked.tint||null)&&o.size[0]===w&&
  (o.type===g513?o.size[2]===h&&Math.abs(o.size[1]/sofaSpan(sofaPose(o)).depth-d/sofaSpan(sofaPose(picked)).depth)<1e-6:o.size[1]===d)&&
  +$('propRoom').value===roomOf(picked)&&wrapAngle(+$('propDegrees').value)===picked.r*90
}
function recallPose(pose){
 const sofa=picked.type===g513
 if(sofa){
  const depth=$('sizeY'),p=motorFields.map(id=>+$(id).value)
  depth.value=+(+depth.value*sofaSpan(pose).depth/sofaSpan(p).depth).toFixed(4)
  pendingPose=pose.slice();pendingRests=restMask(pose)
 }else{
  const range=deskRange(picked.type,+$('sizeX').value)
  if(!integer(pose,...range)){$('motorInfo').textContent='该记忆高度超出当前规格';return}
  $('sizeZ').value=pose
 }
 $('propError').textContent=''
 updateSample(true)
}

// Motor motion is a draft. The property submit path rechecks the entire sweep
// even if Apply is clicked before the first animation frame or motion is reduced.
let linkedMotion=null,motorFrame=0,motorSample,sceneMotor
function restoreMotor(){
 if(!sceneMotor)return
 const {view,owner}=sceneMotor
 sceneMotor=null
 if(items.includes(owner)&&view===(active?gpu:plate))view.pose(owner,owner)
}
const motorFields=['legL','legR','backL','backR']
function cancelMotor(){
 if(linkedMotion){
  const {view,paths}=linkedMotion
  linkedMotion=null
  $('stopMotor').textContent='停止'
  $('propApply').disabled=false
  if(view&&view===(active?gpu:plate))for(const {host} of paths)if(items.includes(host))view.pose(host,host)
 }
 $('motorLimit').hidden=$('useSafe').hidden=true
 $('useSafe').onclick=null
 showMotorGap(null)
 restoreMotor()
 cancelAnimationFrame(motorFrame)
 motorFrame=0;motorSample=null
 $('motorInfo').textContent=''
 $('stopMotor').hidden=true
}
properties.addEventListener('close',cancelMotor)
properties.addEventListener('input',e=>{
 if(linkedMotion&&!e.target.closest('#poseLibrary')){
  cancelMotor()
  productPreview(selectedView,picked)
 }
},true)
function motionPose(host,target,pose){
 const scale=target.size[1]/sofaSpan(sofaPose(target)).depth
 const v={...target,recline:pose,rests:restMask(pose),size:target.size.slice()}
 v.size[1]=scale*sofaSpan(pose).depth
 const [dx,dy]=turnVec(0,sofaShift(host,v),host.r)
 v.x=host.x+dx;v.y=host.y+dy
 return v
}
function motionScene(host){
 const obs=obstacleList(host),loads=[]
 if(products.get(host.type).rise){
  for(const b of [...M.B,...extraSolids()]){
   if(dependsOn(b.owner,host)||dependsOn(accessories.get(b.accessory)?.value,host))loads.push(b)
  }
 }
 return {obs,loads}
}
function motionIssue(host,from,to,scene){
 const {obs,loads}=scene
 let volumes
 if(host.type===g513){
  // Each arm moves in its own strip. Union of both extrema covers the
  // sweep, including a change of the side with the largest extension.
  const end=sofaPose(to),max=sofaPose(from).map((v,i)=>Math.max(v,end[i]))
  const whole=motionPose(host,to,max)
  volumes=solids(whole)
  if(!supported(whole)){scene.hit=null;return '超出地面'}
 }else{
  const a=dimensions(from)[2],b=dimensions(to)[2],origin=dimensions(host)[2]
  const initial=solids({...to,size:[to.size[0],to.size[1],a]})
  volumes=solids(to)
  for(const [i,box] of volumes.entries()){
   box[3]=Math.min(box[3],initial[i][3]);box[6]=Math.max(box[6],initial[i][6])
  }
  for(const box of loads){
   const raised=box.slice()
   raised.quad=box.quad
   raised[3]+=Math.min(a,b)-origin;raised[6]+=Math.max(a,b)-origin
   volumes.push(raised)
  }
 }
 scene.sweep=volumes
 for(const box of volumes){
  if(box[6]>2800.001){
   const at=[(box[1]+box[4])/2,(box[2]+box[5])/2,2800]
   scene.hit={from:at,to:at,gap:0,label:'顶面',blocked:true}
   return '超过层高'
  }
  const hit=(scene.candidates||obs).find(b=>collides(box,b))
  if(hit){
   scene.hit=contactMark(box,hit)
   return '碰到'+obstacleName(hit)
  }
 }
 return ''
}
// Reference speeds in mm/s. Run desks at 10x so the full stroke fits in a short preview.
function deskDuration(o,travel){
 const speed=o.type===activeNames.Wing?36:o.type===activeNames.XD?(o.size[0]===1400?20:28):25
 return Math.abs(travel)*100/speed
}
function motorPreview(o,recall){
 if(o.type!==g513&&!products.get(o.type).rise)return productPreview(selectedView,o)
 if(linkedMotion)cancelMotor()
 drive([{host:picked,target:o}],recall)
}
function drive(targets,recall,name=''){
 cancelAnimationFrame(motorFrame)
 const info=$('motorInfo'),limit=$('motorLimit'),apply=$('useSafe'),owner=picked
 apply.hidden=limit.hidden=true;apply.onclick=null
 const paths=targets.map(({host,target})=>motorPath(host,target,name?host:motorSample||host))
 const o=targets[0].target,sofa=owner.type===g513
 const moving=paths.some(p=>p.a.some((v,i)=>v!==p.b[i]))
 const route=name&&sequencePlan(paths,targets)
 const hit=route?route.hit:moving&&travelLimit(paths)
 if(!moving&&!route)for(const p of paths){p.end=p.at(1);p.delta=p.a.map(()=>0);p.sample=()=>p.end}
 const duration=route?route.duration:strokeTime(owner,paths[0].end,paths[0].delta)
 const view=active?gpu:mode!==1&&plate
 if(name){
  linkedMotion={view,paths,route}
  $('stopMotor').textContent='取消联动'
  $('propApply').disabled=true
 }
 if(moving||name){
  limit.hidden=false
  limit.textContent=(route&&route.order?(route.adjusted?'自动让位 ':'顺序 ')+route.order+' · ':'')+'预检 · '+(hit?'安全上限':'可达')+' · '+paths.map(p=>
   (name?'#'+(items.indexOf(p.host)+1)+' ':'')+poseLabel(poseValue(p.end))).join('，')
 }
 const measures=paths.map(({host,end,scene,delta})=>host.type===g513?
   sofaClearances(host,end,scene,delta):deskClearances(host,end,scene,delta[0]>=0))
 const first=performance.now()
 let previous=first,elapsed=0,previewTime=-Infinity,from=paths.map(p=>p.start)
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 function last(){motorFrame=0;$('stopMotor').hidden=true}
 function finishScene(){
  if(!linkedMotion||picked!==owner||!properties.open)return
  for(const p of paths)p.scene=motionScene(p.host)
  sceneObstacles(paths)
  const blocked=route.verify()||travelIssue(paths,paths.map(p=>p.end),paths.map(p=>p.end))
  if(blocked){cancelMotor();info.textContent='已停止 · '+blocked.issue;return}
  commitScene(paths,name)
  if(route.adjusted)info.textContent+=' · 自动让位 '+route.order
 }
 function tick(now){
  if(picked!==owner||!properties.open&&now>first)return cancelMotor()
  const lastTime=elapsed
  elapsed=reduce?duration:Math.min(duration,elapsed+clamp(now-previous,0,75))
  previous=Math.max(now,previous)
  const t=!duration||reduce?1:Math.min(1,elapsed/duration)
  const frames=route?route.sample(elapsed):paths.map(p=>p.sample(t*t*(3-2*t))),next=frames[0]
  const changed=frames.some((o,i)=>o!==from[i])
  if(!changed&&t<1&&lastTime>0){
   motorFrame=requestAnimationFrame(tick)
   return
  }
  const blocked=duration&&(route?route.verify(lastTime,elapsed,from,frames):travelIssue(paths,from,frames))
  if(blocked){
   last();showMotorGap(blocked.mark);info.textContent='已停止 · '+blocked.issue
   if(name)$('stopMotor').hidden=false
   return
  }
  let nearest=route&&peerClearance(paths,frames)
  for(const [i,p] of paths.entries()){
   const mark=measures[i](frames[i])
   if(mark&&(!nearest||mark.gap<nearest.gap))nearest=mark
   const [w,d]=dimensions(p.host)
   if((t===1||frames[i]!==from[i])&&(moving||name)&&(!editing||name)&&view&&w===frames[i].size[0]&&
     (p.host.type===g513||d===frames[i].size[1])){
    if(active)settle=now+120
    if(view.pose(p.host,frames[i],t<1)&&!name)sceneMotor={view,owner}
   }
  }
  showMotorGap(t===1&&hit?hit.mark:nearest)
  motorSample=next
  if(!sceneMotor&&(duration||hit)){if(active)invalidate();else draw()}
  if(t===1||next!==from[0]&&now-previewTime>=(sceneMotor||name?64:32)){
   previewTime=now;productPreview(selectedView,next)
  }
  from=frames
  if(t===1){
   last()
   if(hit){
    info.textContent='已停止 · '+(name?pieceName(hit.host)+' ':'')+hit.issue
    apply.hidden=!duration
    apply.onclick=name?finishScene:()=>recallPose(poseValue(paths[0].end))
    if(name)$('stopMotor').hidden=false
    $('motorStatus').scrollIntoView({block:'nearest'})
    return
   }
   if(name)return finishScene()
   info.textContent=duration?'预览完成 · 点应用修改保存':''
   if(recall){
    if(canApplyMemory(o))$('propForm').requestSubmit()
    else info.textContent='已调到记忆姿态 · 其他修改需一起应用'
   }
  }else{
   info.textContent=(name?'场景联动':sofa?'电机运行':'升降演示 10×')+' · '+(sofa||name?Math.round(100*t)+'%':Math.round(next.size[2])+' mm')
   $('stopMotor').hidden=false
   motorFrame=requestAnimationFrame(tick)
  }
 }
 tick(first)
 if(name&&motorFrame)$('motorStatus').scrollIntoView({block:'nearest'})
}
$('stopMotor').onclick=()=>{
 if(linkedMotion){cancelMotor();loadProperty();$('motorInfo').textContent='已取消联动';return}
 if(!motorSample)return
 const sample=motorSample
 cancelMotor()
 if(sample.type===g513){
  pendingPose=sofaPose(sample).map(Math.round);pendingRests=restMask(pendingPose)
  $('sizeY').value=+(sample.size[1]*sofaSpan(pendingPose).depth/sofaSpan(sofaPose(sample)).depth).toFixed(4)
 }else $('sizeZ').value=Math.round(sample.size[2])
 motorSample=sample
 updateSample()
 $('motorInfo').textContent='已停止 · 点应用修改保存'
}
motorFields.forEach((id,i)=>$(id).oninput=e=>changeChannel(i,+e.target.value))

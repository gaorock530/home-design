// Motor motion is a draft. The property submit path rechecks the entire sweep
// even if Apply is clicked before the first animation frame or motion is reduced.
let motorFrame=0,motorSample,sceneMotor
function restoreMotor(){
 if(!sceneMotor)return
 const {view,owner}=sceneMotor
 sceneMotor=null
 if(items.includes(owner)&&view===(active?gpu:plate))view.pose(owner,owner)
}
const motorFields=['legL','legR','backL','backR']
function cancelMotor(){
 showMotorGap(null)
 restoreMotor()
 cancelAnimationFrame(motorFrame)
 motorFrame=0;motorSample=null
 $('motorInfo').textContent=''
 $('stopMotor').hidden=true
}
properties.addEventListener('close',cancelMotor)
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
 for(const box of volumes){
  if(box[6]>2800.001){
   const at=[(box[1]+box[4])/2,(box[2]+box[5])/2,2800]
   scene.hit={from:at,to:at,gap:0,label:'顶面',blocked:true}
   return '超过层高'
  }
  const hit=obs.find(b=>collides(box,b))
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
 const sofa=o.type===g513,info=$('motorInfo')
 if(!sofa&&!products.get(o.type).rise)return productPreview(selectedView,o)
 cancelAnimationFrame(motorFrame)
 const start=motorSample||picked
 const a=sofa?sofaPose(start):[dimensions(start)[2]]
 const b=sofa?sofaPose(o):[o.size[2]]
 const delta=b.map((v,i)=>v-a[i])
 const duration=sofa?Math.max(...delta.map((v,i)=>Math.abs(v)*(i<2?17:21))):deskDuration(o,delta[0])
 const scene=motionScene(picked)
 const clearance=sofa?sofaClearances(picked,o,scene,delta):deskClearances(picked,o,scene,delta[0]>=0)
 const owner=picked
 let previewTime=-Infinity
 const changed=sofa?sofaPose(picked).some((v,i)=>v!==b[i]):dimensions(picked)[2]!==b[0]
 const first=performance.now()
 let previous=first,elapsed=0
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 const last=()=>{motorFrame=0;$('stopMotor').hidden=true}
 function tick(now){
  if(picked!==owner||!properties.open&&now>first)return cancelMotor()
  // Limit catch-up after a hidden tab or a slow initial shader compilation.
  elapsed+=clamp(now-previous,0,75)
  previous=Math.max(now,previous)
  const t=!duration||reduce?1:Math.min(1,elapsed/duration)
  const f=t*t*(3-2*t)
  const pos=a.map((v,i)=>t===1?b[i]:v+f*delta[i])
  const at=values=>sofa?motionPose(picked,o,values):{...o,size:[o.size[0],o.size[1],values[0]]}
  const next=at(pos),from=motorSample||start
  let issue=duration&&motionIssue(picked,from,next,scene)
  if(issue){
   // Refine the first contact even when reduced motion skips the whole stroke.
   const initial=sofa?sofaPose(from):[dimensions(from)[2]]
   let lo=0,hi=1
   for(let i=0;i<12;i++){
    const mid=(lo+hi)/2
    const probe=at(initial.map((x,j)=>x+mid*(pos[j]-x)))
    const error=motionIssue(picked,from,probe,scene)
    if(error){hi=mid;issue=error}
    else lo=mid
   }
   showMotorGap(scene.hit)
   if(active)invalidate();else draw()
   last();info.textContent='已停止 · '+issue+'，请回调或移动障碍物'
   return
  }
  showMotorGap(clearance(next))
  const view=active?gpu:mode!==1&&plate
  if((duration||changed)&&!editing&&view&&dimensions(picked)[0]===next.size[0]&&
    (sofa||dimensions(picked)[1]===next.size[1])){
   if(active)settle=now+120
   if(view.pose(picked,next,t<1))sceneMotor={view,owner:picked}
  }else if(!duration&&sceneMotor)restoreMotor()
  motorSample=next
  if(!sceneMotor&&duration){if(active)invalidate();else draw()}
  // Keep the 3D scene at display cadence. Throttle the smaller duplicate preview.
  if(t===1||now-previewTime>=(sceneMotor?64:32)){
   previewTime=now
   productPreview(selectedView,next)
  }
  if(t===1){
   last();info.textContent=duration?'预览完成 · 点应用修改保存':''
   if(recall){
    if(canApplyMemory(o))$('propForm').requestSubmit()
    else info.textContent='已调到记忆姿态 · 其他修改需一起应用'
   }
  }else{
   info.textContent=sofa?'电机运行 · '+Math.round(100*t)+'%':'升降演示 10× · '+Math.round(pos[0])+' mm'
   $('stopMotor').hidden=false
   motorFrame=requestAnimationFrame(tick)
  }
 }
 tick(first)
}
$('stopMotor').onclick=()=>{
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

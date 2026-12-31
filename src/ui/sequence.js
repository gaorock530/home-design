// The stage clock uses the slowest original stroke as its 100% duration.
// This preserves the common progress of plans saved before timing controls.
function strokeTime(host,target,delta){
 return host.type===g513?Math.max(...delta.map((v,i)=>Math.abs(v)*(i<2?17:21))):deskDuration(target,delta[0])
}
function sceneObstacles(paths){
 // Peers and their loads are checked at their actual stage position below.
 const hosts=new Set(paths.map(p=>p.host))
 function staticBox(box){
  let o=accessories.get(box.accessory)?.value||box.owner
  if(hosts.has(box.owner))return false
  for(let i=0;i<items.length&&o?.mount?.kind==='table';i++){
   o=items[o.mount.host]
   if(hosts.has(o))return false
  }
  return true
 }
 for(const p of paths){
  p.scene.obs=p.scene.obs.filter(staticBox)
  if(p.scene.candidates)p.scene.candidates=p.scene.candidates.filter(staticBox)
 }
}
function sequencePlan(paths,targets){
 sceneObstacles(paths)
 const moves=paths.map((p,i)=>{
  const delta=p.b.map((v,j)=>v-p.a[j])
  return {i,...targets[i].timing,ms:strokeTime(p.host,targets[i].target,delta)}
 }).filter(m=>m.ms).sort((a,b)=>a.step-b.step)
 const start=paths.map(p=>p.start)
 const stages=[]
 for(const m of moves){
  if(stages.at(-1)?.[0].step!==m.step)stages.push([])
  stages.at(-1).push(m)
 }
 for(const group of stages){
  const base=Math.max(...group.map(m=>m.ms))
  for(const m of group)m.ms=base*100/m.speed
 }
 function stage(from,group){
  const duration=Math.max(...group.map(m=>m.delay+m.ms))
  let end,caps
  function sample(time,round=false){
   const frame=from.slice()
   for(const {i,delay,ms} of group){
    if(time<=delay)continue
    if(end&&time>=delay+ms){frame[i]=end[i];continue}
    const t=Math.min((time-delay)/ms,1)
    frame[i]=paths[i].at(t*t*(3-2*t),round,caps?.[i])
   }
   return frame
  }
  end=sample(duration)
  // A union covering the whole stage can intersect even if the two
  // actuators never share that space at the same time. Split only on demand.
  function check(a,b,low,high,depth=0){
   const hit=travelIssue(paths,a,b)
   if(!hit||!hit.peer||depth>=9)return hit
   const mid=(low+high)/2,frame=sample(mid)
   return check(a,frame,low,mid,depth+1)||check(frame,b,mid,high,depth+1)
  }
  // Cap individual channels at their rounded stop. A final draft must
  // never move backwards by a fraction of a millimetre to reach that stop.
  function truncate(time){
   end=sample(Math.max(0,time-.1),true)
   caps=end.map(o=>[poseValue(o)].flat())
   return {from,group,duration:time,sample,end,check}
  }
  return {from,group,duration,sample,end,check,truncate}
 }
 const parts=[]
 let from=start,hit,failed
 for(const group of stages){
  const part=stage(from,group)
  hit=part.check(from,part.end,0,part.duration)
  if(hit){failed=part;break}
  parts.push(part);from=part.end
 }
 // A folded footrest may free space for a second one. Try safe individual
 // strokes in requested priority order before accepting a partial route.
 let adjusted=false
 if(hit?.peer){
  const pending=moves.slice(),alternate=[]
  let state=start
  while(pending.length){
   const index=pending.findIndex(m=>{
    const part=stage(state,[m])
    if(travelIssue(paths,state,part.end))return false
    alternate.push(part);state=part.end
    return true
   })
   if(index<0)break
   pending.splice(index,1)
  }
  if(!pending.length){
   parts.splice(0,parts.length,...alternate)
   adjusted=true;hit=null;from=state
  }
 }
 if(hit){
  let low=0,high=failed.duration
  for(let j=0;j<27;j++){
   const mid=(low+high)/2
   const blocked=failed.check(from,failed.sample(mid),0,mid)
   if(blocked){hit=blocked;high=mid}
   else low=mid
  }
  // Exclude contact itself, even at a whole mm or percentage point.
  const partial=failed.truncate(low)
  if(!partial.check(from,partial.end,0,low)&&partial.end.some((o,i)=>String(poseValue(o))!==String(poseValue(from[i])))){
   parts.push(partial)
   from=partial.end
  }
 }
 let duration=0
 for(const part of parts){
  part.begin=duration;duration+=part.duration
 }
 paths.forEach((p,i)=>{
  p.end=from[i];p.delta=[poseValue(p.end)].flat().map((v,j)=>v-p.a[j])
 })
 function sample(time){
  const part=parts.find(p=>time<p.begin+p.duration)
  return part?part.sample(time-part.begin):from
 }
 function verify(low=0,high=duration,previous,current){
  for(const part of parts){
   const a=Math.max(0,low-part.begin),b=Math.min(high-part.begin,part.duration)
   if(b<=a)continue
   const first=a?previous||part.sample(a):part.from
   const last=b===part.duration?part.end:current||part.sample(b)
   const blocked=part.check(first,last,a,b)
   if(blocked)return blocked
  }
 }
 const order=parts.map(p=>p.group.map(m=>'#'+(items.indexOf(paths[m.i].host)+1)).join(' + ')).join(' → ')
 return {sample,verify,duration,hit,order,adjusted}
}

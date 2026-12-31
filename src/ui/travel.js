function poseValue(o){return o.type===g513?sofaPose(o):dimensions(o)[2]}
function poseLabel(value){
 return Array.isArray(value)?'脚托 '+value.slice(0,2).join('% / ')+'% · 靠背 '+value.slice(2).join('% / ')+'%':value+' mm'
}
function poseAt(host,target,values){
 return host.type===g513?motionPose(host,target,values):{...target,size:[target.size[0],target.size[1],values[0]]}
}
function motorPath(host,target,start){
 const a=[poseValue(start)].flat(),b=[poseValue(target)].flat()
 const at=(t,round=false,cap)=>poseAt(host,target,b.map((v,i)=>{
  if(t===1)return cap?cap[i]:v
  if(!t||v===a[i])return a[i]
  const x=a[i]+(v-a[i])*t
  if(cap)return v>a[i]?Math.min(x,cap[i]):Math.max(x,cap[i])
  return round?(v>a[i]?Math.floor(x):Math.ceil(x)):x
 }))
 const scene=motionScene(host)
 if(a.some((v,i)=>v!==b[i])){
  // Only obstacles intersecting the entire travel envelope can block a
  // shorter step. Keep the complete list for distance annotations.
  motionIssue(host,start,at(1),scene)
  if(scene.sweep)scene.candidates=scene.obs.filter(box=>scene.sweep.some(v=>collides(v,box)))
 }
 return {host,start,scene,at,a,b}
}
// Check entire swept volumes, including carried loads, not just end positions.
// For simultaneous movements also compare each pair's travel envelopes.
function travelIssue(paths,from,to){
 for(const [i,p] of paths.entries()){
  const issue=motionIssue(p.host,from[i],to[i],p.scene)
  if(issue)return {issue,mark:p.scene.hit,host:p.host}
  for(let j=0;j<i;j++){
   const other=paths[j]
   for(const box of p.scene.sweep){
    const hit=other.scene.sweep.find(b=>collides(box,b))
    if(hit)return {peer:other.host,issue:'碰到'+pieceName(other.host),mark:contactMark(box,hit),host:p.host}
   }
  }
 }
}
function travelLimit(paths){
 const from=paths.map(p=>p.start)
 function probe(t){
  return travelIssue(paths,from,paths.map(p=>p.at(t)))
 }
 let hit=probe(1),lo=hit?0:1,hi=1
 if(hit){
  // The sweep grows monotonically. Leave contact itself outside the
  // reachable range before rounding inwards to whole actuator steps.
  for(let i=0;i<20;i++){
   const mid=(lo+hi)/2,blocked=probe(mid)
   if(blocked){hi=mid;hit=blocked}
   else lo=mid
  }
  const stroke=Math.max(...paths.flatMap(p=>p.b.map((v,i)=>Math.abs(v-p.a[i]))))
  lo=Math.max(0,lo-.01/stroke)
 }
 for(const p of paths){
  p.end=p.at(lo,true)
  const b=[poseValue(p.end)].flat()
  p.delta=b.map((v,i)=>v-p.a[i])
  p.sample=t=>t===1?p.end:poseAt(p.host,p.end,p.a.map((v,i)=>v+t*p.delta[i]))
 }
 return hit
}

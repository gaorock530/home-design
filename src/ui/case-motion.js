function writeLeaves(ranges,owner,amount,geo){
 if(!geo)return false
 const {position:p,normal,norm}=geo.attributes,n=normal||norm
 let lo=Infinity,hi=0
 for(const range of ranges){
  const {rig,start,end}=range
  if(owner!==rig.owner)continue
  const move=leafTransform(rig,amount(rig)-rig.base)
  range.home??=Array.from({length:end-start},(_,k)=>[p.getX(start+k),p.getY(start+k),n.getX(start+k),n.getY(start+k)])
  for(let i=start;i<end;i++){
   const [x,y,a,b]=range.home[i-start]
   p.setXY(i,...move(x,y));n.setXY(i,...move(a,b,true))
  }
  lo=Math.min(lo,start);hi=Math.max(hi,end)
 }
 if(lo>=hi)return false
 for(const a of new Set([p.data||p,n.data||n])){
  const stride=a.stride||3
  a.addUpdateRange(lo*stride,(hi-lo)*stride)
  a.needsUpdate=true
 }
 return true
}
function leafPath(from,to,m,t){
 const a=leafAmount(from,m),b=leafAmount(to,m)
 if(m.drawer&&from.cabinet?.opened?.[m.bay]&&to.cabinet.opened?.[m.bay]&&
  from.cabinet.opened[m.bay]!==to.cabinet.opened[m.bay])
  return a*Math.max(0,1-2*t)+b*Math.max(0,2*t-1)
 return a+(b-a)*t
}
// Bound each interval by the midpoint rectangle expanded by the maximum
// corner travel. Refine only potential contacts, down to 0.25 mm.
function sweepLeaf(m,a,b,obs){
 if(a===b||!obs.length)return
 const mid=(a+b)/2,box=leafBox(m,mid),q=box.quad
 const speed=m.drawer?m.reach:Math.max(...q.map(([x,y])=>Math.hypot(x-m.x,y-m.y)))*Math.PI/2
 const pad=speed*Math.abs(b-a)/2
 const broad=obs.filter(e=>e[3]<box[6]&&e[6]>box[3]&&e[1]<box[4]+pad&&e[4]>box[1]-pad&&e[2]<box[5]+pad&&e[5]>box[2]-pad)
 if(!broad.length)return
 const outer=orientedBox(box,q.map(([x,y],i)=>{
  let u=x,v=y
  for(const j of [(i+1)%4,(i+3)%4]){
   const dx=x-q[j][0],dy=y-q[j][1],k=pad/Math.hypot(dx,dy)
   u+=dx*k;v+=dy*k
  }
  return [u,v]
 }))
 const hits=broad.filter(e=>collides(outer,e))
 if(!hits.length)return
 if(pad<=.25)return hits[0]
 return sweepLeaf(m,a,mid,hits)||sweepLeaf(m,mid,b,hits)
}
function caseSweep(host,from,to){
 const parts=solids(to).filter(b=>b.rig),obs=obstacleList(host)
 return (start,end)=>{
  for(const {rig:m} of parts){
   const a=leafPath(from,to,m,start),b=leafPath(from,to,m,end)
   const hit=sweepLeaf(m,a,b,obs)
   if(hit)return '第 '+(m.bay+1)+' 格运动途中碰到'+(hit.owner?.type||hit[0].split('/').pop())+'，请减小开度或移开障碍。'
  }
 }
}
let caseFrame,caseView
function resetLeaves(){
 cancelAnimationFrame(caseFrame)
 if(caseView){
  const {view,owner}=caseView
  caseView=null
  if(view===(active?gpu:plate))view.swing(owner,m=>m.base)
 }
}
properties.addEventListener('close',resetLeaves)
function animateLeaves(from,to,direct){
 const boards=casePreviewParts(to)
 const check=caseSweep(picked,from,to),view=active?gpu:plate,owner=picked
 const canShow=view?.swing&&dimensions(owner).every((v,i)=>v===to.size[i])&&
  ['bays','spans','left'].every(k=>JSON.stringify(owner.cabinet?.[k])===JSON.stringify(to.cabinet[k]))
 if(canShow)caseView={view,owner}
 const start=performance.now(),duration=direct||matchMedia('(prefers-reduced-motion: reduce)').matches?0:650
 let last=0
 function frame(now){
  if(!properties.open||picked!==owner)return
  const time=duration?Math.min(1,Math.max(0,(now-start)/duration)):1
  const next=time*time*(3-2*time),hit=check(last,next)
  if(!hit)last=next
  const amount=m=>leafPath(from,to,m,last)
  paintCase(to,amount,boards)
  if(canShow)view.swing(owner,amount)
  if(hit){previousCase=from;$('caseIssue').textContent=hit;return}
  if(time<1)caseFrame=requestAnimationFrame(frame)
 }
 frame(start)
}

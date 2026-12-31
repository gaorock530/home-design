function outletBox(u){
 const b=['',u.x-u.w/2,u.y-u.d/2,u.z-u.h/2,u.x+u.w/2,u.y+u.d/2,u.z+u.h/2]
 return twist(b,b,u.angle)
}
// Clip a finite 3-D segment against the oriented envelope expanded by its radius.
// The square expansion at corners deliberately errs on the side of review.
function lineHit(u,o,w,d,h,z){
 if(u.via?.length)return pieces(u).some(v=>lineHit(v,o,w,d,h,z))
 return !!clipLine(u,o,w,d,h,z)
}
function clipLine(u,o,w,d,h,z){
 const a=rotated(u.x-o.x,u.y-o.y,0,0,-o.r*90),b=rotated(u.x2-o.x,u.y2-o.y,0,0,-o.r*90)
 let lo=0,hi=1
 for(const [p,q,span] of [[a[0],b[0],w],[a[1],b[1],d],[u.z-z-h/2,u.z2-z-h/2,h]]){
  const half=(span+u.dia)/2,v=q-p
  if(Math.abs(v)<1e-8){if(Math.abs(p)>half)return false;continue}
  const t=(-half-p)/v,k=(half-p)/v
  lo=Math.max(lo,Math.min(t,k));hi=Math.min(hi,Math.max(t,k))
  if(lo>hi)return false
 }
 return [lo,hi]
}
const terminal=(u,end)=>end?[u.x2,u.y2,u.z2]:[u.x,u.y,u.z]
function equipmentLink(u,o,end){
 const [x,y,z]=terminal(u,end),[w,d,h]=dimensions(o)
 const [a,b]=rotated(x-o.x,y-o.y,0,0,-90*o.r)
 return {host:items.indexOf(o),name:o.type,end,a:clamp(a/w,-.5,.5),b:clamp(b/d,-.5,.5),c:clamp((z-elevation(o))/h,0,1)}
}
function joint(u){
 const l=u.link,o=items[l.host],[w,d,h]=dimensions(o)
 const port=l.bay==null?l:cabinetPorts(o).find(p=>p.bay===l.bay&&p.type===u.type)||l
 const [dx,dy]=rotated(port.a*w,port.b*d,0,0,90*o.r)
 const target=[o.x+dx,o.y+dy,elevation(o)+port.c*h],point=terminal(u,l.end)
 return {target,point,gap:Math.hypot(...point.map((v,i)=>v-target[i]))}
}
// Closest points are either on a boundary or the unconstrained minimum
// inside both finite segments. Work in mm, including vertical risers.
function pipeDistance(u,v){
 if(u.via?.length||v.via?.length){
  let min=Infinity
  for(const a of pieces(u))for(const b of pieces(v))min=Math.min(min,pipeDistance(a,b))
  return min
 }
 const a=terminal(u,0),b=terminal(v,0)
 const sub=(x,y)=>x.map((n,i)=>n-y[i]),dot=(x,y)=>x.reduce((s,n,i)=>s+n*y[i],0)
 const r=sub(a,b),p=sub(terminal(u,1),a),q=sub(terminal(v,1),b)
 const A=dot(p,p),B=dot(p,q),C=dot(q,q),D=dot(p,r),E=dot(q,r),det=A*C-B*B
 const dist=(s,t)=>Math.hypot(...r.map((n,i)=>n+clamp(s,0,1)*p[i]-clamp(t,0,1)*q[i]))
 let best=Math.min(dist(0,E/(C||1)),dist(1,(E+B)/(C||1)),dist(-D/(A||1),0),dist((B-D)/(A||1),1))
 if(det>A*C*1e-12)best=Math.min(best,dist((B*E-C*D)/det,(A*E-B*D)/det))
 return best
}
// A route owns its endpoints. Interior bends are regenerated on commit,
// never in the animation loop. Parent indices always precede their branches.
const pipePoints=u=>[terminal(u,0),...u.via||[],terminal(u,1)]
const distance3=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
const segment=(u,[x,y,z],[x2,y2,z2])=>({type:u.type,dia:u.dia,x,y,z,x2,y2,z2})
function pieces(u){
 if(!u.via?.length)return [u]
 const points=pipePoints(u)
 return points.slice(1).map((p,i)=>segment(u,points[i],p))
}
function nearestPoint(p,a,b){
 const v=b.map((n,i)=>n-a[i]),dot=v.reduce((s,n,i)=>s+n*(p[i]-a[i]),0)
 const t=clamp(dot/(v.reduce((s,n)=>s+n*n,0)||1),0,1)
 return a.map((n,i)=>n+t*v[i])
}
function branchPoint(main,target){
 if(!pipeKind(main))return terminal(main,0)
 let best,dist=Infinity
 for(const part of pieces(main)){
  const p=nearestPoint(target,terminal(part,0),terminal(part,1)),d=distance3(p,target)
  if(d<dist){best=p;dist=d}
 }
 return best
}
function setTerminal(u,end,[x,y,z]){
 if(end)Object.assign(u,{x2:x,y2:y,z2:z})
 else Object.assign(u,{x,y,z})
}
function simplifyPath(points){
 const path=[]
 for(const q of points){
  const p=path.at(-1),a=path.at(-2)
  if(p&&distance3(p,q)<.001)continue
  if(a&&Math.abs(distance3(a,p)+distance3(p,q)-distance3(a,q))<.0001)path.pop()
  path.push(q)
 }
 return path
}
function routeWalls(){
 return M.B.filter(b=>b[0].startsWith('墙体/')).map(b=>{
  const [a,c,d]=outline(b),dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  return [b,{x:(a[0]+d[0])/2,y:(a[1]+d[1])/2,r:Math.atan2(c[1]-a[1],c[0]-a[0])*2/PI},dist(a,c),dist(c,d)]
 })
}
function routeUnits(){
 const list=items.filter(o=>!rug(o))
 if(!dress.services)for(const {type,x,y,z} of serviceKits())list.push({type,x,y,lift:z,r:0})
 return list
}
function wallTrack(a,b,groove,walls){
 let best,cost=Infinity
 for(const [box,,w,d] of walls){
  if(box[6]-box[3]<groove.w||Math.min(w,d)<groove.d)continue
  const ring=outline(box)
  for(const side of w>=d?[0,2]:[1,3]){
   const p=ring[side],q=ring[(side+1)%4]
   const shift=[(box[1]+box[4]-p[0]-q[0])/2,(box[2]+box[5]-p[1]-q[1])/2]
   function project(v){
    const xy=nearestPoint([v[0],v[1],0],[...p,0],[...q,0])
    return [...shift.map((n,i)=>xy[i]+n*groove.d/Math.min(w,d)),clamp(v[2],box[3]+groove.w/2,box[6]-groove.w/2)]
   }
   const start=project(a),end=project(b)
   if(distance3(start,end)<1)continue
   const score=distance3(a,start)+distance3(b,end)
   if(score<cost){
    cost=score
    best={wall:box[0],normal:[...shift.map(n=>n*2/Math.min(w,d)),0],points:simplifyPath([start,[end[0],end[1],start[2]],end])}
   }
  }
 }
 return best
}
function channels(u){return u.track?[u.track,...u.moreTracks||[]]:[]}
function runLength(path){
 let sum=0
 for(let i=1;i<path.length;i++)sum+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
 return sum
}
// Orthogonal A* with exact terminal axes. Index expanded obstacles once per
// route, then test the whole edge (thin, rotated partitions included).

function gradeRoute(u,path){
 if(!u.slope)return path
 const original=path,bed=channels(u).find(t=>!t.wall)
 const start=path[0],end=path.at(-1),fall=runLength(path)*u.slope/1000
 const lockEnd=u.link?.end===1
 const fixed=lockEnd&&u.parent!=null
 let high=lockEnd&&!fixed?end[2]+fall:start[2]
 if(bed){
  path=bed.points
  high=path[0][2]
 }
 const graded=[]
 let z=high
 for(const [i,p] of path.entries()){
  if(i)z-=Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1])*u.slope/1000
  graded.push([p[0],p[1],z])
 }
 if(high>5000||z< -2000)return original
 if(bed){
  const legs=u.moreTracks||[]
  const anchor=i=>legs.find(t=>distance3([...t.points[0].slice(0,2),path[i][2]],path[i])<.01)?.points[0]
  return simplifyPath([start,anchor(0),...graded,anchor(path.length-1),end].filter(Boolean))
 }
 let previous=start,level=high
 for(const track of channels(u))track.points=track.points.map(p=>{
  level-=runLength([previous,p])*u.slope/1000
  previous=p
  return [p[0],p[1],level]
 })
 if(u.house&&drainage(u))graded.push(end)
 else if(!lockEnd)setTerminal(u,1,graded.at(-1))
 else if(!fixed)setTerminal(u,0,graded[0])
 else graded.push(end)
 return simplifyPath(graded)
}
function crossingPoints(u,walls){
 const cuts=channels(u),points=[]
 for(const v of pieces(u))for(const [b,o,w,d] of walls){
  const p=terminal(v,0),q=terminal(v,1)
  // Locate the centre of the clipped portion, also for an oblique partition.
  const edge=u.mode&&u.groove&&v.z<0&&v.z2<0?{...v,z:1,z2:1}:v
  const span=clipLine(edge,o,w,d,b[6]-b[3],b[3])
  if(!span)continue
  const k=(span[0]+span[1])/2
  const centre=p.map((x,i)=>x+k*(q[i]-x))
  // A channel may touch this wall at a terminal and pierce it elsewhere.
  if(cuts.some(t=>t.wall===b[0]&&t.points.some((end,i)=>i&&
   distance3(centre,nearestPoint(centre,t.points[i-1],end))<=(u.groove.d+u.dia)/2+.01)))continue
  points.push({wall:b[0],p:centre})
 }
 return points
}
function autoPath(u,env,prior){
 const a=terminal(u,0),b=terminal(u,1),[x,y,z]=a,[r,s,t]=b
 const g=u.groove
 delete u.track
 if(g?.kind==='wall'){
  const track=wallTrack(a,b,g,env.walls)
  if(track){u.track=track;return simplifyPath([a,...track.points,b])}
 }
 const floor=g?.kind==='floor'
 const levels=floor?[-g.d/2]:[...new Set([z,t])]
 let best,score=Infinity,bed
 const obstacles=env.blocks.filter(([box])=>box[1]<Math.max(x,r)+1500&&box[4]>Math.min(x,r)-1500&&
  box[2]<Math.max(y,s)+1500&&box[5]>Math.min(y,s)-1500)
 const margin=u.dia/2+12
 // Cull remote segments before the finite 3-D distance check.
 const nearby=prior.flatMap(pieces).filter(v=>{
  const pad=1500+(u.dia+v.dia)/2
  return Math.max(v.x,v.x2)>=Math.min(x,r)-pad&&Math.min(v.x,v.x2)<=Math.max(x,r)+pad&&
   Math.max(v.y,v.y2)>=Math.min(y,s)-pad&&Math.min(v.y,v.y2)<=Math.max(y,s)+pad
 })
 function tryPath(points){
  const route=simplifyPath([a,...points,b])
  if(route.length<2)return
  let cost=55*(route.length-2)
  for(let i=1;i<route.length;i++){
   const p=route[i-1],q=route[i],v=segment(u,p,q)
   cost+=distance3(p,q)
   if(cost>=score)return
   if(getRoom((p[0]+q[0])/2,(p[1]+q[1])/2)<0)cost+=200000
   for(const [box,o,w,d] of obstacles){
    if(items[u.link?.host]===o&&(u.link.end?i===route.length-1:i===1))continue
    if(lineHit(v,o,w,d,box[6]-box[3],box[3]))cost+=50000
   }
   for(const other of nearby){
    if(pipeDistance(v,other)>(u.dia+other.dia)/2)continue
    if(other.type===u.type&&[p,q].some(pt=>distance3(pt,branchPoint(other,pt))<=1))continue
    cost+=30000
   }
  }
  if(cost<score){best=route;score=cost;bed=points}
 }
 for(const h of levels){
  const start=[x,y,h],end=[r,s,h]
  tryPath([start,[r,y,h],end])
  tryPath([start,[x,s,h],end])
  if(score<30000)continue
  const xs=new Set(),ys=new Set()
  for(const [box] of obstacles){
   if(box[3]>h+margin||box[6]<h-margin)continue
   if(box[1]>Math.max(x,r)+margin||box[4]<Math.min(x,r)-margin||box[2]>Math.max(y,s)+margin||box[5]<Math.min(y,s)-margin)continue
   xs.add(Math.floor(box[1]-margin));xs.add(Math.ceil(box[4]+margin))
   ys.add(Math.floor(box[2]-margin));ys.add(Math.ceil(box[5]+margin))
  }
  for(const k of xs)if(k>0&&k<14045)tryPath([start,[k,y,h],[k,s,h],end])
  for(const k of ys)if(k>0&&k<10420)tryPath([start,[x,k,h],[r,k,h],end])
 }
 // If a crossing remains, also try changing elevation at both terminals.
 if(score>=30000&&!g&&nearby.length&&u.type!=='下水'&&u.type!=='排污'){
  const offset=Math.ceil(margin+Math.max(...nearby.map(v=>v.dia/2)))
  for(const h of [Math.min(z,t)-offset,Math.max(z,t)+offset]){
   if(h<margin||h>2800-margin)continue
   tryPath([[x,y,h],[r,y,h],[r,s,h]])
   tryPath([[x,y,h],[x,s,h],[r,s,h]])
  }
 }
 if(floor&&bed&&distance3(bed[0],bed.at(-1))>=1)u.track={points:simplifyPath(bed)}
 return best||[a,b]
}

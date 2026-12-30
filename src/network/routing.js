function roomRoute(u,a,b,{blocks},prior,h){
 function axis(i,max){
  const marks=new Set([a[i],b[i]])
  for(let x=0;x<=max;x+=100)marks.add(x)
  return [...marks].sort((x,y)=>x-y)
 }
 const xs=axis(0,14100),ys=axis(1,10500),w=xs.length,size=w*ys.length
 const id=p=>xs.indexOf(p[0])+w*ys.indexOf(p[1]),start=id(a),goal=id(b)
 const buckets=new Map(),key=(x,y)=>Math.floor(x/500)+64*Math.floor(y/500)
 function register(x,y,r,s,pad,test){
  for(let i=Math.floor((x-pad)/500);i<=Math.floor((r+pad)/500);i++)
   for(let j=Math.floor((y-pad)/500);j<=Math.floor((s+pad)/500);j++){
    const k=i+64*j
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(test)
   }
 }
 for(const [box,o,dx,dy] of blocks){
  const wall=String(box[0]).startsWith('墙体/'),z=wall?Math.max(1,h):h
  if(box[3]>z+u.dia/2||box[6]<z-u.dia/2)continue
  register(box[1],box[2],box[4],box[5],u.dia/2+101,(v,k,j)=>{
   if(!wall&&items[u.link?.host]===o&&(u.link.end?j===goal:k===start))return 0
   const edge=z===h?v:{...v,z,z2:z}
   return lineHit(edge,o,dx,dy,box[6]-box[3],box[3])?wall?(u.mode==='cross'?180:18000):40000:0
  })
 }
 for(const main of prior)for(const v of pieces(main)){
  const gap=(v.dia+u.dia)/2
  if(h+gap<Math.min(v.z,v.z2)||h-gap>Math.max(v.z,v.z2))continue
  const x=Math.min(v.x,v.x2),y=Math.min(v.y,v.y2),r=Math.max(v.x,v.x2),s=Math.max(v.y,v.y2)
  const parallel=(x===r||y===s)&&(v.z===v.z2||x===r&&y===s)
  const dz2=Math.max(0,Math.min(v.z,v.z2)-h,h-Math.max(v.z,v.z2))**2
  const joins=compatibleFeed(u,main)
  register(x,y,r,s,gap+101,(edge,k,j)=>{
   if(joins&&(k===start||j===goal))return 0
   // Exact distance between two axis-aligned segments, including risers.
   if(!parallel)return pipeDistance(edge,v)<=gap?25000:0
   const dx=Math.max(0,x-Math.max(edge.x,edge.x2),Math.min(edge.x,edge.x2)-r)
   const dy=Math.max(0,y-Math.max(edge.y,edge.y2),Math.min(edge.y,edge.y2)-s)
   return dx*dx+dy*dy+dz2<=gap*gap?25000:0
  })
 }
 const dist=new Float64Array(size).fill(Infinity),prev=new Int32Array(size).fill(-1),heap=[]
 const pos=k=>[xs[k%w],ys[Math.floor(k/w)],h]
 function push(k,cost){
  const [x,y]=pos(k),entry=[cost+Math.abs(b[0]-x)+Math.abs(b[1]-y),k,cost]
  dist[k]=cost
  let i=heap.length
  while(i&&heap[(i-1)>>1][0]>entry[0]){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
  heap[i]=entry
 }
 push(start,0)
 while(heap.length){
  const [,k,cost]=heap[0],last=heap.pop()
  if(heap.length){
   let i=0
   while(2*i+1<heap.length){
    let child=2*i+1
    if(heap[child+1]?.[0]<heap[child][0])child++
    if(heap[child][0]>=last[0])break
    heap[i]=heap[child];i=child
   }
   heap[i]=last
  }
  if(cost>dist[k])continue
  if(k===goal){
   const points=[]
   for(let i=k;i>=0;i=prev[i])points.push(pos(i))
   const path=simplifyPath(points.reverse())
   return path.length<=100?path:null
  }
  const p=pos(k),tests=buckets.get(key(p[0],p[1]))
  for(const j of [k-1,k+1,k-w,k+w]){
   if(j<0||j>=size||Math.abs(j%w-k%w)>1||dist[j]<=cost)continue
   const q=pos(j)
   let next=cost+distance3(p,q)+(prev[k]>=0&&k-prev[k]!==j-k?55:0)
   if(next>=dist[j])continue
   if(getRoom(q[0],q[1])<0)next+=90000
   if(tests){
    const v=segment(u,p,q)
    for(const test of tests)next+=test(v,k,j)
   }
   if(next<dist[j]){prev[j]=k;push(j,next)}
  }
 }
 return null
}
function wallFaces(g,walls){
 const faces=[]
 for(const [box,,w,d] of walls){
  if(box[6]-box[3]<g.w||Math.min(w,d)<g.d)continue
  const ring=outline(box)
  for(const i of w>=d?[0,2]:[1,3]){
   const p=ring[i],q=ring[(i+1)%4]
   const normal=[(box[1]+box[4]-p[0]-q[0])/Math.min(w,d),(box[2]+box[5]-p[1]-q[1])/Math.min(w,d),0]
   const inset=v=>[v[0]+normal[0]*g.d/2,v[1]+normal[1]*g.d/2,0]
   faces.push({wall:box[0],normal,p:inset(p),q:inset(q),low:box[3]+g.w/2,high:box[6]-g.w/2})
  }
 }
 return faces
}
function wallAnchor(v,faces){
 let result,best=Infinity
 for(const face of faces){
  const p=nearestPoint(v,face.p,face.q)
  p[2]=clamp(v[2],face.low,face.high)
  const d=distance3(v,p)
  if(d<best){best=d;result={face,p}}
 }
 return result
}
// Connect inset wall faces only at real joints, never across a door gap.
function wallJoint(a,b,z){
 if(z<b.low||z>b.high||a.wall===b.wall)return
 const [x,y]=a.p,dx=a.q[0]-x,dy=a.q[1]-y
 const [r,s]=b.p,dr=b.q[0]-r,ds=b.q[1]-s,det=dx*ds-dy*dr
 if(Math.abs(det)<.001){
  if(a.normal[0]*b.normal[0]+a.normal[1]*b.normal[1]<.999)return
  for(const p of [a.p,a.q,b.p,b.q])if(distance3(p,nearestPoint(p,a.p,a.q))<1&&distance3(p,nearestPoint(p,b.p,b.q))<1)return [p[0],p[1],z]
 }else{
  const t=((r-x)*ds-(s-y)*dr)/det,k=((r-x)*dy-(s-y)*dx)/det
  if(t>=0&&t<=1&&k>=0&&k<=1)return [x+t*dx,y+t*dy,z]
 }
}
function wallChain(first,last,faces){
 const queue=[first],seen=new Set([first.face])
 for(const entry of queue){
  const {face,p}=entry
  if(face===last.face){
   const tracks=[]
   let end=last.p
   for(let node=entry;node;node=node.prev){
    const {wall,normal}=node.face
    const points=simplifyPath([node.p,[end[0],end[1],node.p[2]],end])
    if(points.length>1)tracks.unshift({wall,normal,points})
    end=node.p
   }
   if(tracks.length<=33)return tracks
   break
  }
  for(const next of faces)if(!seen.has(next)){
   const joint=wallJoint(face,next,p[2])
   if(joint){queue.push({face:next,p:joint,prev:entry});seen.add(next)}
  }
 }
 return []
}
function acrossRooms(u,env,prior,level=null){
 delete u.track;delete u.moreTracks
 const a=terminal(u,0),b=terminal(u,1),g=u.groove
 let from=a,to=b
 const legs=[]
 if(g&&g.kind!=='floor'){
  const faces=wallFaces(g,env.walls),start=wallAnchor(a,faces),end=wallAnchor(b,faces)
  if(start&&end){
   if(g.kind==='wall'){
    const chain=wallChain(start,end,faces)
    if(chain.length){
     u.track=chain[0]
     if(chain.length>1)u.moreTracks=chain.slice(1)
     return simplifyPath([a,...chain.flatMap(t=>t.points),b])
    }
    // Preserve the single-wall projection when two surfaces are disconnected.
    const single=wallTrack(a,b,g,env.walls)
    if(single){
     u.track={...single,partial:true}
     return simplifyPath([a,...single.points,b])
    }
   }else{
    from=start.p;to=end.p
    for(const {p,face} of [start,end]){
     const {wall,normal,low}=face
     if(low<=g.w/2&&p[2]>0)legs.push({wall,normal,points:[p,[p[0],p[1],0]]})
    }
   }
  }
 }
 if(u.house&&u.link&&!g){
  // Leave room for the riser outside the appliance footprint.
  const o=items[u.link.host],k=u.link.end,p=k?b:a
  const [dx,dy]=rotated(0,u.dia/2+12,0,0,(o.r+serviceTurn(o.type))*90)
  const stub=[clamp(Math.round(p[0]+dx),-2000,16000),clamp(Math.round(p[1]+dy),-2000,13000),p[2]]
  if(k)to=stub
  else from=stub
 }
 const buried=g&&g.kind!=='wall',h=buried?-g.d/2:(level??a[2])
 const path=roomRoute(u,from,to,env,prior,h)
 if(!path)return autoPath({...u,groove:undefined},env,prior)
 if(buried&&path.length>1){
  u.track={points:path}
  if(legs.length)u.moreTracks=legs
 }
 return simplifyPath([a,from,...path,to,b])
}

// Positive per-mille fall applies to horizontal distance only. Never silently
// move a linked appliance or a branch inlet to make an impossible run fit.

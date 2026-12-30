function onFloor(box){
 // Split the convex footprint at CAD zone boundaries, including concave exterior notches.
 const ys=[box[2],box[5],...rooms.flatMap(b=>[b[2],b[5]]),...outline(box).map(p=>p[1])]
 const cuts=[...new Set(ys.filter(y=>y>=box[2]&&y<=box[5]))].sort((a,b)=>a-b)
 for(let i=1;i<cuts.length;i++)for(const y of [cuts[i-1]+.0001,cuts[i]-.0001]){
  const span=spanAt(box,0,y)
  if(!span)continue
  let left=span[0]
  for(const r of floorOrder)if(r[2]<=y&&r[5]>=y&&r[1]<=left+.001)left=Math.max(left,r[4])
  if(left<span[1]-.001)return false
 }
 return true
}
const floorOrder=[...rooms].sort((a,b)=>a[1]-b[1])
// A door separates spaces even with its leaf open. Frameless passages join them.
// Split the floor at every vertex and edge crossing. Within each open strip
// the left/right boundaries are linear, so each free piece is a trapezoid.
let zones=[],zoneStamp,zoneBands=[],zoneCells
const epsilonMM=1e-6
const zoneMode=()=>zones.length>0&&hasChanges(shell)
const zoneKey=k=>typeof k==='string'&&/^分区\/[1-9]\d*$/.test(k)
function zoneAt(x,y){
 let lo=0,hi=zoneBands.length
 while(lo<hi){
  const i=(lo+hi)>>1
  if(y>=zoneBands[i].top)lo=i+1
  else hi=i
 }
 const band=zoneBands[lo]
 if(band&&y>=band.y)for(const p of band.parts)if(x>=p.left(y)&&x<=p.right(y))return p.zone
}
function partitionFloor(floors,walls){
 const edges=[],cuts=[],eps=epsilonMM
 for(const [list,solid] of [[floors,false],[walls,true]])for(const b of list){
  const q=outline(b)
  for(let i=0;i<4;i++){
   const [x,y]=q[i],[u,v]=q[(i+1)%4]
   cuts.push(y)
   if(Math.abs(v-y)<eps)continue
   const m=(u-x)/(v-y),at=h=>x+(h-y)*m
   edges.push({at,m,lo:Math.min(y,v),hi:Math.max(y,v),solid,sign:v<y?1:-1})
  }
 }
 for(let i=0;i<edges.length;i++){
  const a=edges[i]
  for(let j=0;j<i;j++){
   const b=edges[j],lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi)
   if(lo>=hi||a.m===b.m)continue
   const h=lo+(b.at(lo)-a.at(lo))/(a.m-b.m)
   if(h>lo&&h<hi)cuts.push(h)
  }
 }
 cuts.sort((a,b)=>a-b)
 const bands=[],components=new Map()
 function root(a){
  while(a.parent!==a){a.parent=a.parent.parent;a=a.parent}
  return a
 }
 let y=cuts[0]
 for(const top of cuts){
  if(top-y<eps)continue
  const mid=(y+top)/2,parts=[]
  const active=edges.filter(e=>e.lo<mid&&mid<e.hi).sort((a,b)=>a.at(mid)-b.at(mid))
  let floor=0,wall=0,left
  for(const edge of active){
   const open=floor>0&&!wall
   if(edge.solid)wall+=edge.sign
   else floor+=edge.sign
   if(!open&&floor>0&&!wall)left=edge.at
   if(!open||floor>0&&!wall)continue
   const right=edge.at,w=right(mid)-left(mid)
   if(w<eps)continue
   const part={left,right,y,top,area:w*(top-y)}
   part.parent=part
   for(const p of bands.at(-1)?.parts||[]){
    if(Math.min(right(y),p.right(y))-Math.max(left(y),p.left(y))>eps)root(p).parent=root(part)
   }
   const previous=parts.at(-1)
   if(previous&&Math.abs(previous.right(mid)-left(mid))<eps)root(previous).parent=root(part)
   parts.push(part)
  }
  bands.push({y,top,parts});y=top
 }
 for(const band of bands)for(const part of band.parts){
  const key=root(part)
  if(!components.has(key))components.set(key,[])
  components.get(key).push(part)
 }
 return {bands,groups:[...components.values()]}
}
// Integrate the common width, splitting at every change of limiting edge.
function sharedArea(a,b){
 const lo=Math.max(a.y,b.y),hi=Math.min(a.top,b.top)
 if(hi<=lo)return 0
 const cuts=[lo,hi]
 for(const f of [a.left,a.right])for(const g of [b.left,b.right]){
  const p=f(lo)-g(lo),q=f(hi)-g(hi)
  if(p*q<0)cuts.push(lo+(hi-lo)*p/(p-q))
 }
 cuts.sort((x,y)=>x-y)
 let area=0
 for(let i=1;i<cuts.length;i++){
  const y=(cuts[i-1]+cuts[i])/2
  area+=(cuts[i]-cuts[i-1])*Math.max(0,Math.min(a.right(y),b.right(y))-Math.max(a.left(y),b.left(y)))
 }
 return area
}
function identifyRooms(boxes){
 const key=JSON.stringify(shell)
 if(zoneStamp===key)return
 const barriers=boxes.filter(b=>b[0].startsWith('墙体/')&&b[3]===0||b[0].startsWith('窗框/')&&b[3]<100&&b[6]>300)
 for(const [label,g] of frameGroups){
  const f=shell.frames[label]||(!g.host&&{...g,shift:0,mode:'frame'})
  if(f?.mode==='frame'){
   const cut=opening(g,f)
   // The original east jamb meets the slightly tapered CAD47–50 return.
   // Close just its 2–4 mm survey gap, never a newly edited passage.
   if(label==='东次卧'&&f.shift===0&&f.width===g.width){
    for(const b of barriers.slice())if(/^墙体\/CAD(4[789]|50)$/.test(b[0])&&!shell.walls?.[b[0]]&&!shell.angles?.[b[0]]){
     const top=Math.min(cut[4],b[5])
     if(top>b[2]&&cut[0]>b[4])barriers.push(['',b[4],b[2],0,cut[0],top])
    }
   }
   barriers.push(orientHost(['',...cut],g))
  }
 }
 for(const w of panesByName.values()){
  const g=windowHosts.get(w.host)
  barriers.push(orientHost(['',...winCut(g,w)],g))
 }
 const {bands,groups}=partitionFloor(rooms,barriers)
 for(const z of zones)surfaceCatalog.delete(z.key)
 zoneBands=bands;zones=[];zoneStamp=key
 const references=rooms.map(([name,x,y,,u,v])=>({name,y,top:v,left:()=>x,right:()=>u}))
 for(const parts of groups){
  const area=parts.reduce((s,p)=>s+p.area,0)
  // Ignore only the two isolated survey scraps under the original sills.
  const start=parts[0],sx=start.left(start.y)
  if(area<5000&&((sx===3171&&start.y===0)||(sx===11511.36&&start.y===794)))continue
  const scores=references.map((b,i)=>({i,name:b.name.slice(3),area:parts.reduce((s,p)=>s+sharedArea(p,b),0)})).sort((a,b)=>b.area-a.area)
  const title=scores.filter(b=>b.area>=area*.13).slice(0,3).map(b=>b.name).join('＋')||scores[0].name
  const suffix=zones.filter(z=>z.title===title).length+1,id=zones.length+1
  const z={id,key:'分区/'+id,area:area/1e6,title,name:title+(suffix>1?' '+suffix:''),parts,source:scores[0].i}
  let x=Infinity,u=-Infinity,cx=0,cy=0
  for(const p of parts){
   p.zone=z;delete p.parent
   const {y,top,left:l,right:r}=p
   p.quad=[[l(y),y],[r(y),y],[r(top),top],[l(top),top]]
   x=Math.min(x,l(y),l(top));u=Math.max(u,r(y),r(top))
   cx+=p.area*(l((y+top)/2)+r((y+top)/2))/2;cy+=p.area*(y+top)/2
  }
  z.bounds=[z.key,x,parts[0].y,0,u,parts.at(-1).top,0,25]
  let best=Infinity
  for(const p of parts){
   const y=Math.min(p.top-.001,Math.max(p.y+.001,cy/area)),x=(p.left(y)+p.right(y))/2
   const score=Math.hypot(x-cx/area,y-cy/area)+Math.max(0,1800-p.right(y)+p.left(y))
   if(score<best){best=score;z.x=x;z.y=y}
  }
  surfaceCatalog.set(z.key,{id:25,b:z.bounds,label:z.name+'地面'})
  zones.push(z)
 }
 zoneCells=zoneMode()?Int16Array.from({length:300*230},(_,k)=>(zoneAt((k%300)*50-500,Math.floor(k/300)*50-500)?.id||0)-1):null
}
function transferFloors(old,wasEdited,previous){
 const oldFinish=old.map(o=>surfaces[o.key]||(!wasEdited&&surfaces[rooms[o.source][0]]))
 for(const key of Object.keys(surfaces))if(zoneKey(key))delete surfaces[key]
 if(previous){
  for(const k of Object.keys(surfaces))if(k.startsWith('地面/'))delete surfaces[k]
  for(const [k,v] of Object.entries(previous))if(zoneKey(k)||k.startsWith('地面/'))surfaces[k]=v
  return
 }
 for(const z of zones){
  let best=0,value
  old.forEach((o,i)=>{
   let area=0
   for(const a of z.parts)for(const b of o.parts)area+=sharedArea(a,b)
   if(area>best){best=area;value=oldFinish[i]}
  })
  if(value)surfaces[z.key]=value
 }
}

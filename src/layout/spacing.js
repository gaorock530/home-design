// Distances follow the same four plan directions as the wall schedule.
// Only project neighbours that overlap the selected piece in height.
function nearbyPieces(o){
 const z=elevation(o),top=z+dimensions(o)[2],boxes=[]
 const neighbors=dress.services?items:items.concat(serviceKits().map(k=>({type:k.type,x:k.x,y:k.y,lift:k.z,r:0})))
 for(const other of neighbors){
  if(other===o||rug(other)||o.group&&o.group===other.group||dependsOn(other,o)||dependsOn(o,other))continue
  const base=elevation(other),box=footprint(other)
  if(base>=top-.001||base+box[6]<=z+.001)continue
  box.owner=other
  boxes.push(box)
 }
 return boxes
}
let lastClearances
function pieceGaps(o){
 if(lastClearances?.model===M.B&&lastClearances.piece===o)return lastClearances.gaps
 const walls=wallDistances(o),others=directionalGaps(o,nearbyPieces(o))
 const gaps=[]
 for(const [kind,rows] of [['wall',walls],['piece',others]])rows.forEach((g,i)=>{
  if(!g.from||kind==='piece'&&g.gap>=(walls[i].gap??Infinity))return
  const name=kind==='wall'?g.box[0].slice(3):g.box.owner.type
  gaps.push({...g,kind,name,id:kind+'-'+i})
 })
 lastClearances={model:M.B,piece:o,gaps}
 return gaps
}

// Sweeping a convex rectangle along a vector covers the start/end shapes
// and the parallelograms traced by the leading edges. Final pose checks
// alone miss thin walls when a large numeric change jumps across them.
function pathBlocked(box,dx,dy,obstacles){
 const ring=outline(box)
 for(let i=0;i<4;i++){
  const a=ring[i],b=ring[(i+1)%4]
  if((b[0]-a[0])*dy-(b[1]-a[1])*dx>=0)continue
  const sweep=orientedBox(box,[b,a,[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy]])
  if(obstacles.some(q=>collides(sweep,q)))return true
 }
 return false
}
function adjustGap(o,g,value){
 const delta=g.sign*(g.gap-value),dx=g.axis?0:delta,dy=g.axis?delta:0
 const all=batchRows(),rows=all.filter(r=>o.group?r.p.group===o.group:r.p===o)
 const work=payload(rows,all),moving=new Set(work.map(r=>r.p))
 for(const row of work){
  const obs=obstacleList(row.p).filter(b=>!moving.has(b.owner)&&!(row.e&&b.accessory===row.e.id))
  const boxes=row.e?[row.box]:solids(row.p)
  if(boxes.some(b=>pathBlocked(b,dx,dy,obs)))return {error:'移动路径有障碍，无法穿过墙体或其他物件。'}
 }
 const verify=()=>{
  const next=pieceGaps(o).find(q=>q.id===g.id)
  const ref=g.box.owner
  if(!next||next.name!==g.name||ref&&items.includes(ref)&&next.box.owner!==ref||Math.abs(next.gap-value)>.01)
   return '净距受吸附或其他物件限制'
  return ''
 }
 return batchTransform(new Set(rows.map(r=>r.id)),dx,dy,0,false,false,{verify})
}

function resizeProposal(t,length,snap){
 const {o,axis,sign,size,obs}=t
 const current=size[axis],max=axis===2?2800:14045
 let value=clamp(Math.round(length),1,max),label=''
 const direction=rotated(axis===0?sign:0,axis===1?sign:0,0,0,o.r*90)
 const [ux,uy]=direction
 if(snap){
  // Align the moving face, not the centre. Compare only parallel faces
  // whose lateral spans overlap. Keep a small screen-independent tolerance.
  let best=21
  const test=(n,name)=>{
   const error=Math.abs(n-length)
   if(n>=1&&n<=max&&error<best){value=n;best=error;label=name}
  }
  for(const b of t.references){
   const ring=outline(b)
   if(axis===2){
    if(b.owner&&Math.hypot(b.owner.x-o.x,b.owner.y-o.y)<3000)
     test(elevation(b.owner)+b[6]-elevation(o),'顶面平齐')
    continue
   }
   const side=ring.map(([x,y])=>(x-o.x)*uy-(y-o.y)*ux)
   if(Math.min(...side)>size[1-axis]/2+100||Math.max(...side)<-size[1-axis]/2-100)continue
   const ext=ring.map(([x,y])=>(x-o.x)*ux+(y-o.y)*uy)
   for(let i=0;i<4;i++)if(Math.abs(ext[i]-ext[(i+1)%4])<.01)
    test(ext[i]+current/2,b.owner?'对齐 '+b.owner.type:'贴墙')
  }
  if(!label)value=clamp(Math.round(length/5)*5,1,max)
 }
 const next=size.slice()
 next[axis]=value
 const x=o.x+ux*(value-current)/2,y=o.y+uy*(value-current)/2
 const candidate={...o,x,y,size:next},box=footprint(candidate)
 box[3]=elevation(candidate);box[6]+=box[3]
 const blocked=box[6]>2800.001||!allowed(candidate,obs)
 return {value,size:next,box,anchor:{x,y,snap},label,blocked}
}

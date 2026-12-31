// Distances use the same oriented solids as the swept collision check.
let motorMark
const obstacleName=b=>b.owner?.type||b[0].split('/').pop()
function contactXY(a,b){
 if(!a.quad&&!b.quad)return [1,2].map(i=>(Math.max(a[i],b[i])+Math.min(a[i+3],b[i+3]))/2)
 let poly=outline(a)
 const q=outline(b)
 for(let i=0;i<4;i++){
  const next=[]
  for(let j=0;j<poly.length;j++){
   const p=poly[j],r=poly[(j+1)%poly.length]
   const u=cross2(q[i],q[(i+1)%4],p),v=cross2(q[i],q[(i+1)%4],r)
   if(u>=0)next.push(p)
   if((u<0)!==(v<0))next.push(p.map((x,k)=>x+(r[k]-x)*u/(u-v)))
  }
  poly=next
 }
 return [0,1].map(i=>poly.reduce((sum,p)=>sum+p[i],0)/poly.length)
}
function contactMark(a,b){
 const at=[...contactXY(a,b),(Math.max(a[3],b[3])+Math.min(a[6],b[6]))/2]
 return {from:at,to:at,gap:0,label:obstacleName(b),blocked:true}
}
// The XY overlap and the nearest overhead / lower obstacle are constant
// during a lift. Only the vertical separation changes between frames.
function deskClearances(host,target,scene,up){
 const dz=dimensions(target)[2]-dimensions(host)[2]
 const parts=solids(target),n=parts.length
 const start=solids({...target,size:[target.size[0],target.size[1],dimensions(host)[2]]})
 const measures=[]
 for(const [i,a] of parts.concat(scene.loads).entries()){
  const face=up?6:3
  if(i<n&&a[face]===start[i][face]&&dz)continue
  const z=i<n?start[i][face]:a[face]
  let dest=up?2800:0,hit
  for(const b of scene.obs){
   const edge=b[up?3:6]
   if((up?edge>=z&&edge<dest:edge<=z&&edge>dest)&&planarOverlap(a,b)){dest=edge;hit=b}
  }
  const xy=hit?contactXY(a,hit):[(a[1]+a[4])/2,(a[2]+a[5])/2]
  measures.push({xy,dest,i,label:(i>=n?'桌上物品':i?'桌架':'桌板')+' → '+(hit?obstacleName(hit):up?'顶面':'地面')})
 }
 return sample=>{
  const boxes=solids(sample),delta=dimensions(sample)[2]-dimensions(host)[2]
  let best
  for(const {i,xy,dest,label} of measures){
   const face=up?6:3,z=i<n?boxes[i][face]:scene.loads[i-n][face]+delta
   const gap=Math.abs(dest-z)
   if(!best||gap<best.gap)best={gap,from:[...xy,z],to:[...xy,dest],label}
  }
  return best
 }
}
// Clip each obstacle to the horizontal width of a single seat in sofa space.
function sofaClearances(host,target,scene,delta){
 const full=motionPose(host,target,[100,100,100,100])
 const k=kit.get(g513),[sx]=scaleFactors(full),measures=[]
 const sy=dimensions(full)[1]/sofaSpan(sofaPose(full)).depth
 const strips=pieceParts(full,k).slice(-4)
 for(const [j,strip] of strips.entries()){
  const i=[0,2,1,3][j]
  if(delta.some(Boolean)&&!delta[i])continue
  const sign=i<2?-1:1,base=sofaSpan([100,100,100,100]).offset*sy
  const left=strip[1]*sx,right=strip[4]*sx,box=partBox(full,strip,elevation(host)-k.z)
  let best
  for(const b of scene.obs){
   if(b[3]>=box[6]||b[6]<=box[3])continue
   const ring=outline(b).map(([x,y])=>turnVec(x-full.x,y-full.y,(4-full.r)%4))
   if(ring.every(p=>p[0]<=left)||ring.every(p=>p[0]>=right))continue
   for(let m=0;m<4;m++){
    const [x,y]=ring[m],[u,v]=ring[(m+1)%4]
    if(Math.max(x,u)<left||Math.min(x,u)>right)continue
    for(const a of [clamp(x,left,right),clamp(u,left,right)]){
     const d=sign*(y+(u===x?0:(v-y)*(a-x)/(u-x))-base)
     if(d<515*sy-.001||best&&d>=best.d)continue
     best={d,x:a,z:(Math.max(box[3],b[3])+Math.min(box[6],b[6]))/2,label:['左脚托','右脚托','左靠背','右靠背'][i]+' → '+obstacleName(b)}
    }
   }
  }
  if(best)measures.push({i,...best,sign,base})
 }
 return sample=>{
  let nearest
  const p=sofaPose(sample)
  for(const {i,d,x,z,label,sign,base} of measures){
   const front=(515+(i<2?5.3:1.85)*p[i])*sy,gap=Math.max(0,d-front)
   if(nearest&&nearest.gap<=gap)continue
   const at=y=>{const [dx,dy]=turnVec(x,base+sign*y,full.r);return [full.x+dx,full.y+dy,z]}
   nearest={gap,from:at(front),to:at(d),label}
  }
  return nearest
 }
}
// Scene peers leave the static obstacle list before planning. Measure
// current positions (including loads), never the whole swept envelope.
function peerClearance(paths,frames){
 const boxes=frames.map((o,i)=>{
  const parts=solids(o),p=paths[i]
  for(const b of p.scene.loads){
   const dz=dimensions(o)[2]-dimensions(p.host)[2],box=b.slice()
   box.quad=b.quad;box[3]+=dz;box[6]+=dz
   parts.push(box)
  }
  return parts
 })
 let nearest
 for(const [i,p] of paths.entries()){
  if(!p.delta.some(Boolean))continue
  const scene={loads:p.scene.loads,obs:boxes.filter((_,j)=>j!==i).flat()}
  const measure=p.host.type===g513?sofaClearances(p.host,p.end,scene,p.delta):
   deskClearances(p.host,p.end,scene,p.delta[0]>=0)
  const mark=measure(frames[i])
  if(mark&&(!nearest||mark.gap<nearest.gap))nearest=mark
 }
 return nearest
}
function showMotorGap(mark){
 const el=$('motorGap')
 motorMark=mark
 el.hidden=!mark
 if(!mark)return
 el.classList.toggle('blocked',!!mark.blocked)
 const pos=mark.blocked?' · XYZ '+mark.to.map(Math.round).join(' / ')+' mm':''
 const text=(mark.blocked?'碰撞':'净距')+' '+mm(mark.gap)+' mm · '+mark.label+pos
 if(el.textContent!==text)el.textContent=text
}
function drawMotorGap(ctx,project,d){
 if(!motorMark||!properties.open)return
 const {from,to,blocked,gap}=motorMark
 const [x,y,z]=project(...from),[a,b,c]=project(...to)
 if(active&&Math.min(z,c)<24)return
 ctx.save()
 ctx.lineWidth=2*d;ctx.strokeStyle=blocked?'#ff714d':'#49e4c1'
 ctx.fillStyle='#13282b';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
 for(const [u,v] of [[x,y],[a,b]]){
  ctx.beginPath();ctx.arc(u,v,(blocked?7:3)*d,0,2*PI);ctx.fill();ctx.stroke()
 }
 const label=blocked?'碰撞点':mm(gap)+' mm'
 ctx.font='bold '+12*d+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
 const w=ctx.measureText(label).width+16*d
 const u=clamp((a+x)/2,w/2,ctx.canvas.width-w/2),v=clamp((b+y)/2-18*d,12*d,ctx.canvas.height-12*d)
 ctx.beginPath();ctx.roundRect(u-w/2,v-11*d,w,22*d,5*d);ctx.fill()
 ctx.fillStyle=ctx.strokeStyle;ctx.fillText(label,u,v);ctx.restore()
}

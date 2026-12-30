// Oriented footprints. All coordinates are millimetres.
const Footprints=(()=>{
// All transformed solids retain both an oriented footprint and a broad-phase box.
const rectPoints=([,x,y,,u,v])=>[[x,y],[u,y],[u,v],[x,v]]
const outline=b=>b.quad||rectPoints(b)
function rotated(x,y,cx,cy,degrees){
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 return [cx+c*(x-cx)-s*(y-cy),cy+s*(x-cx)+c*(y-cy)]
}
function orientedBox(b,quad){
 const xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1])
 const out=[b[0],Math.min(...xs),Math.min(...ys),b[3],Math.max(...xs),Math.max(...ys),b[6],b[7]]
 out.quad=quad;out.local=b
 return out
}
function twist(box,base,degrees){
 if(!degrees)return box
 const cx=(base[1]+base[4])/2,cy=(base[2]+base[5])/2
 return orientedBox(box,rectPoints(box).map(([x,y])=>rotated(x,y,cx,cy,degrees)))
}
function orientHost(box,g){
 return g?.angle?twist(box,g.host,g.angle):box
}
function cross2(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
function inBox(b,x,y,margin=0){
 if(x<b[1]-margin||x>b[4]+margin||y<b[2]-margin||y>b[5]+margin)return false
 if(!b.quad)return true
 const q=b.quad
 for(let i=0;i<4;i++){
  const a=q[i],u=q[(i+1)%4]
  if(cross2(a,u,[x,y]) < -margin*Math.hypot(a[0]-u[0],a[1]-u[1])-.00001)return false
 }
 return true
}
function planarOverlap(a,b){
 if(!(a[1]<b[4]-.001&&a[4]>b[1]+.001&&a[2]<b[5]-.001&&a[5]>b[2]+.001))return false
 if(!a.quad&&!b.quad)return true
 const A=outline(a),B=outline(b)
 for(const q of [A,B])for(let i=0;i<4;i++){
  const p=q[i],u=q[(i+1)%4]
  if((q===A?B:A).every(v=>cross2(p,u,v)<=.001*Math.hypot(p[0]-u[0],p[1]-u[1])))return false
 }
 return true
}
function traceBox(ctx,b){
 const q=outline(b)
 ctx.beginPath();ctx.moveTo(...q[0])
 for(let i=1;i<4;i++)ctx.lineTo(...q[i])
 ctx.closePath()
}
function spanAt(b,axis,value){
 if(value<b[2-axis]||value>b[5-axis])return null
 if(!b.quad)return [b[axis+1],b[axis+4]]
 const xs=[]
 for(let i=0;i<4;i++){
  const a=b.quad[i],u=b.quad[(i+1)%4],dy=u[1-axis]-a[1-axis]
  if(!dy)continue
  const t=(value-a[1-axis])/dy
  if(t>=0&&t<=1)xs.push(a[axis]+t*(u[axis]-a[axis]))
 }
 return xs.length?[Math.min(...xs),Math.max(...xs)]:null
}

return {rectPoints,outline,rotated,orientedBox,twist,orientHost,cross2,inBox,planarOverlap,traceBox,spanAt}
})()

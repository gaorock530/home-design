// The witnesses start at the original projected corners. Never clip a
// dimension to a viewport edge, which would misrepresent its actual span.
const rulerWidths=new Map()
function dimensionLayer(pen,w,h,d,used,walk){
 const margin=5*d,lines=[]
 // Check the x/y ranges and the normal of the segment. A slanted line
 // should only reserve its stroke, not its entire bounding rectangle.
 function crosses([x,y,u,v],[a,b,c,e]){
  if(Math.max(x,u)<a||Math.min(x,u)>c||Math.max(y,v)<b||Math.min(y,v)>e)return false
  const dx=u-x,dy=v-y
  return Math.abs((a+c-2*x)*dy-(b+e-2*y)*dx)<=Math.abs(dy)*(c-a)+Math.abs(dx)*(e-b)
 }
 // Reject intersections between independent dimension baselines.
 function intersects([a,b,c,e],[x,y,u,v]){
  if(Math.max(a,c)<=Math.min(x,u)||Math.min(a,c)>=Math.max(x,u)||
     Math.max(b,e)<=Math.min(y,v)||Math.min(b,e)>=Math.max(y,v))return false
  const dx=c-a,dy=e-b,tx=u-x,ty=v-y,det=dx*ty-dy*tx
  if(Math.abs(det)<.001)return false
  const t=((x-a)*ty-(y-b)*tx)/det,s=((x-a)*dy-(y-b)*dx)/det
  return t>0&&t<1&&s>0&&s<1
 }
 const fits=([x,y,z])=>x>=margin&&y>=margin&&x<=w-margin&&y<=h-margin&&(!walk||z>24)
 pen.font='600 '+(walk?12:11)*d+'px system-ui'
 const font=pen.font
 if(!rulerWidths.has(font)){
  if(rulerWidths.size>=6)rulerWidths.clear()
  rulerWidths.set(font,new Map())
 }
 const widths=rulerWidths.get(font)
 if(widths.size>1024)widths.clear()
 pen.textBaseline='middle';pen.textAlign='center'
 function span(a,b,value,offset,vertical=false,record){
  if(!fits(a)||!fits(b)||value<.5)return false
  let [x,y]=a,[u,v]=b
  const L=Math.hypot(u-x,v-y)
  if(L<(record?.gap?1:record?8:13)*d)return false
  const text=record?.gap||+(value.toFixed(2))+' mm'
  if(!widths.has(text))widths.set(text,pen.measureText(text).width)
  const half=widths.get(text)/2+(record?8:5)*d,r=(record?12:9)*d
  const tx=(u-x)/L,ty=(v-y)/L
  // A short span gets a leader beyond the tick, never a floating number.
  const space=(record?.resize?16:9)*d
  const centers=L>=2*half+(record?.resize?32:10)*d?[L/2]:[L+half+space,-half-space]
  const color=record?'#f9fffd':vertical?'#ffdc9f':'#a4f6e2'
  for(const pos of centers){
   const cx=x+tx*pos-ty*offset,cy=y+ty*pos+tx*offset
   const rw=Math.abs(tx)*half+Math.abs(ty)*r,rh=Math.abs(ty)*half+Math.abs(tx)*r
   const box=[cx-rw-2*d,cy-rh-2*d,cx+rw+2*d,cy+rh+2*d]
   if(box[0]<0||box[1]<0||box[2]>w||box[3]>h||used.some(q=>overlap(q,box)))continue
   if(!fits([x-ty*offset,y+tx*offset,a[2]])||!fits([u-ty*offset,v+tx*offset,b[2]]))continue
   const left=Math.min(pos,0),right=Math.max(pos,L)
   const start=x-ty*offset,end=y+tx*offset
   const extra=Math.sign(offset)*3*d
   const strokes=[[start+tx*left,end+ty*left,start+tx*right,end+ty*right],
    [x,y,start-ty*extra,end+tx*extra],[u,v,u-ty*(offset+extra),v+tx*(offset+extra)]]
   if(lines.some(line=>crosses(line,box)||intersects(line,strokes[0]))||strokes.some(line=>used.some(q=>crosses(line,q))))continue
   lines.push(...strokes)
   used.push(box)
   pen.save();pen.translate(x,y);pen.rotate(Math.atan2(ty,tx))
   pen.beginPath()
   for(const end of [0,L]){
    pen.moveTo(end,0);pen.lineTo(end,offset+extra)
   }
   pen.moveTo(left,offset);pen.lineTo(right,offset)
   pen.lineWidth=3*d;pen.strokeStyle='#121c24ba';pen.stroke()
   pen.lineWidth=1.35*d;pen.strokeStyle=color;pen.stroke()
   pen.translate(pos,offset)
   if(tx<-.001||Math.abs(tx)<=.001&&ty>0)pen.rotate(Math.PI)
   pen.fillStyle=record?.fill||(record?.gap?'#814922':record?'#116459':'#12242bf5');pen.beginPath();pen.roundRect(-half,-r,2*half,2*r,5*d);pen.fill()
   if(record){
    pen.strokeStyle=record.gap&&!record.fill?'#ffd597':'#95efda';pen.lineWidth=d;pen.stroke()
    record(cx/d,cy/d,2*half/d,2*r/d,Math.atan2(ty,tx))
   }
   pen.fillStyle=color;pen.fillText(text,0,0)
   pen.restore()
   if(record?.resize){
    for(const [end,other,px,py] of [[b,a,u,v],[a,b,x,y]]){
     const cx=px-ty*offset,cy=py+tx*offset,r=11*d
     const bounds=[cx-r,cy-r,cx+r,cy+r]
     if(cx<r||cy<r||cx>w-r||cy>h-r||used.some(q=>overlap(q,bounds)))continue
     if(record.resize(end,other,cx/d,cy/d))used.push(bounds)
    }
   }
   return true
  }
  return false
 }
 function draw(ring,z,top,project,directions=[0,1,2],record){
  const pts=[z,top].flatMap(level=>ring.map(q=>project(...q,level)))
  // A witness starts at its corner. If the corner is already inside
  // a label or panel then every offset for that edge would be rejected.
  const exposed=pts.map(([x,y,z])=>fits([x,y,z])&&!used.some(q=>x>=q[0]&&y>=q[1]&&x<=q[2]&&y<=q[3]))
  const flat=pts[0][0]===pts[4][0]&&Math.abs(pts[0][1]-pts[4][1])<.01
  const axes=[[[0,1],[2,3],[4,5],[6,7]],[[1,2],[3,0],[5,6],[7,4]],[[0,4],[1,5],[2,6],[3,7]]]
  let total=0
  for(const i of directions){
   if(flat&&i===2)continue
   const pairs=axes[i]
   const n=i===2?top-z:Math.hypot(ring[i][0]-ring[i+1][0],ring[i][1]-ring[i+1][1])
   const visible=(flat?pairs.slice(0,2):pairs).filter(([a,b])=>exposed[a]&&exposed[b]).map(([a,b])=>[pts[a],pts[b]])
   const length=([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])
   if(!visible.length)continue
   visible.sort((a,b)=>length(b)-length(a))
   if(length(visible[0])<8*d)continue
   const register=record?.(i)
   if(register?.resize){
    const bind=register.resize
    register.resize=(p,q,x,y)=>{
     const index=pts.indexOf(p)
     const sign=i===2?index>=4:i===1?index%4>=2:[1,2].includes(index%4)
     if(i===2&&!sign)return false
     bind({axis:i,sign:sign?1:-1,x,y,vx:(p[0]-q[0])/d,vy:(p[1]-q[1])/d,near:walk?q[2]:1,far:walk?p[2]:1})
     return true
    }
   }
   const offsets=register?.resize?[21,-21,42,-42,64,-64,88,-88,112,-112]:register?[21,-21,42,-42,64,-64]:[16,-16,34,-34]
   if(offsets.some(off=>visible.some(([a,b])=>span(a,b,n,off*d,i===2,register))))total++
  }
  return total
 }
 function handle([x,y,depth],radius){
  if(!fits([x,y,depth]))return
  const r=20*d
  for(const gap of [radius+26*d,68*d,94*d])for(let j=0;j<32;j++){
   const a=-.5+(j%4)*.5+Math.floor(j/4)/16
   const u=x+Math.cos(a*Math.PI)*gap,v=y+Math.sin(a*Math.PI)*gap,box=[u-r,v-r,u+r,v+r]
   if(u<r||u>w-r||v<r||v>h-r||used.some(q=>overlap(q,box)||crosses([x,y,u,v],q))||lines.some(l=>crosses(l,box)))continue
   used.push(box);lines.push([x,y,u,v])
   pen.save();pen.strokeStyle='#12242b';pen.lineWidth=3*d;pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()
   pen.strokeStyle='#8df7db';pen.lineWidth=1.5*d;pen.stroke()
   pen.fillStyle='#8df7db';pen.beginPath();pen.arc(x,y,3*d,0,Math.PI*2);pen.fill();pen.restore()
   return [u/d,v/d]
  }
 }
 return {draw,span,handle,blocks:box=>used.some(q=>overlap(q,box))||lines.some(l=>crosses(l,box))}
}

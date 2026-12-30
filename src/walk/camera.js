const screen=$('tour'),cv=$('walkcanvas'),ctx=cv.getContext('2d',{alpha:false}),mini=$('mini'),mc=mini.getContext('2d'),PI=Math.PI,clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
const spots=[['客厅',10040,4370,255],['玄关',13000,5740,270],['餐厅',8070,6530,17],['厨房',6800,7880,292],['儿童房',2780,6970,344],['主卧',2900,4430,208],['工作室',6190,4320,240],['东次卧',13130,4490,212],['主卫',1770,5390,313],['公卫',4820,6650,336],['客厅阳台',9920,800,270],['餐厅阳台',8680,9770,180],['工作室 · 窗边回看',5270,2200,-2,-.38]]
let role=1,softBudget=100000,roleEye=[1760,1550,800],roleNames=["男人","女人","小孩"];let X,Y,Z=1550,yaw,pitch,mesh=[],blocks=[],shades,cache,depth,W,H,active=false,tick=0,last=0,dirty=true,keys=new Set(),stickX=0,stickY=0,pan=null,pad=null,quality=0
const jump=$('jump')
jump.innerHTML='<option value="">前往房间</option>'+spots.map(([n],i)=>'<option value="'+i+'">'+n+'</option>').join('')
let occlusion,colors
// The model's two exterior window bands are parallel to X. Work in the
// direction away from the illuminated facade, with absolute height in mm.
const sunFloor=new Float32Array(grid.length/3),sunSeat=new Float32Array(sunFloor.length)
const tableContact=new Float32Array(sunFloor.length)
const apertures=[]
// The dining balcony is open above its sill. Its railings cast separate shadows.
const balconyOpening=['餐厅阳台',7434,10321,110,10009,10321,2800]
// Rasterize window beams and projected box silhouettes onto the same mm grid.
// The annual worker uses a coarser grid with the same clipping math.
function projector(stride,rows,pitch,origin){
 const edge=x=>Math.max(0,Math.min(stride,Math.ceil((x-origin)/pitch)))
 function windows(mask,sun,panes,site){
  mask.fill(0)
  if(sun.z<=0||Math.abs(sun.y)<.0001)return
  for(const pane of panes){
   const [name,x,y,z,u,v,t]=pane
   if(pane.line){
    // Project the four corners of the glazing onto the receiving plane.
    const [a,b]=pane.line
    const corners=[a,b,b,a].map(([l,h],i)=>{
     const k=(i<2?z:t)/sun.z
     return [l-k*sun.x,h-k*sun.y]
    })
    for(let j=0;j<rows;j++){
     let left=Infinity,right=-Infinity
     const py=j*pitch+origin
     for(let i=0;i<4;i++){
      const p=corners[i],q=corners[(i+1)%4]
      if((p[1]<py)===(q[1]<py))continue
      const hit=p[0]+(py-p[1])*(q[0]-p[0])/(q[1]-p[1])
      left=Math.min(left,hit);right=Math.max(right,hit)
     }
     if(left<right)mask.fill(transmission(site,sun.y<0),j*stride+edge(left),j*stride+edge(right))
    }
    continue
   }
   if(v-y>u-x){
    if(Math.abs(sun.x)<.0001||((x+u)/2>7023)!==(sun.x>0))continue
    const value=transmission(site,sun.y<0)
    for(let i=0;i<stride;i++){
     const distance=((x+u)/2-(i*pitch+origin))/sun.x
     if(distance*sun.z<z||distance*sun.z>t)continue
     const shift=-sun.y*distance
     for(let j=edge(y+shift);j<Math.min(rows,edge(v+shift));j++)mask[j*stride+i]=value
    }
    continue
   }
   if((y>5300)!==(sun.y>0))continue
   const value=name==='餐厅阳台'?1:transmission(site,y<5300)
   for(let j=0;j<rows;j++){
    const distance=((y+v)/2-(j*pitch+origin))/sun.y
    if(distance*sun.z<z||distance*sun.z>t)continue
    const shift=-sun.x*distance
    mask.fill(value,j*stride+edge(x+shift),j*stride+edge(u+shift))
   }
  }
 }
 function shade(mask,sun,box,level=0){
  const [x,y,z,u,v,t]=box
  if(t<=level||sun.z<=0||Math.abs(sun.y)<.0001)return
  const near=Math.max(0,z-level)/sun.z,far=(t-level)/sun.z
  const j0=Math.max(0,Math.ceil((y-Math.max(sun.y*near,sun.y*far)-origin)/pitch))
  const end=Math.min(rows,(v-Math.min(sun.y*near,sun.y*far)-origin)/pitch)
  for(let j=j0;j<=end&&j<rows;j++){
   const row=j*pitch+origin
   const entry=(y-row)/sun.y,exit=(v-row)/sun.y
   const a=-sun.x*Math.max(near,Math.min(entry,exit)),b=-sun.x*Math.min(far,Math.max(entry,exit))
   const l=edge(x+Math.min(a,b)),r=edge(u+Math.max(a,b))
   if(l<r)mask.fill(0,j*stride+l,j*stride+r)
  }
 }
 return {windows,shade}
}
const lightGrid=projector(300,230,50,-500)
function softenSun(mask){
 for(let shift of [1,300]){
  for(let k=300;k<mask.length-300;k++)mask[k]=.74*mask[k]+.26*mask[k-shift]
  for(let k=mask.length-301;k>=300;k--)mask[k]=.74*mask[k]+.26*mask[k+shift]
 }
}
let settle=0,softBuffers=[],gpu=null,attempt=false,mapLayer=null,frameBudget=620000,stats=0,frames=0

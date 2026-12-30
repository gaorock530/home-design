// Keep local tile pitches separate from palette IDs. The shader decodes
// dry pitch directly and wet pitch as 1000 + pitch (all presets are < 1000 mm).
function applySurface(face,key){
 const {id}=surfaceCatalog.get(key),override=surfaces[key]
 face[7]=key;face[6]=id;face[1]=colors[id]
 if(override){
  const look=surfaceLook(key)
  face[1]=rgb(look.color)
  if(look.pitch&&override.index>=0)face[6]=look.pitch+(id===26?1000:0)
 }
}
function refreshSurface(key){
 const changed=new Set()
 for(let face of mesh)if(face[7]===key){
  applySurface(face,key)
  changed.add(face[1])
 }
 gpu?.recolor(changed);invalidate()
}
function walkBoxes(){return M.B}
function refreshLight(){
 shades??=new Float32Array(grid.length)
 const weight=(pref.contact??100)/100
 for(let i=0;i<grid.length;i++)shades[i]=grid[i]*(1-weight*(1-occlusion[Math.floor(i/3)]))
}
function rgb(hex){return hex.slice(1).match(/../g).map(v=>parseInt(v,16))}
function recolor(){
 // Keep the colour arrays referenced by the existing faces. Upholstery shading stays baked.
 let changed=new Set()
 M.P.forEach((hex,i)=>{
  let color=colors[i],next=rgb(hex)
  if(next.some((v,j)=>v!==color[j])){color.splice(0,3,...next);changed.add(color)}
 })
 gpu?.recolor(changed);invalidate()
}
function walkVisible(b){
 const [n,x,,z,u,,t,m]=b
 if(!b.owner&&n.includes('移门')&&z===0&&t>1000&&u-x===36&&n.startsWith('窗框/')){
  const g=frameGroups.get(n.slice(3)),f=shell.frames[g.label]||frameDefault(g)
  if(Math.abs(x-g.start-f.shift)>.01&&Math.abs(u-g.start-f.shift-f.width)>.01)return false
 }
 if(!visible(b)||n.startsWith('房门/')&&z===12&&!n.endsWith('入户')||n.includes('移门')&&m===5)return false
 return true
}
function collectShadow(box,casters,ao){
 const [n,x,y,z,u,v,t,m]=box
 if(box.owner?.type===gaming&&box.source[3]===0){
  // Keep the square clearance envelope, shade just the five caster contacts.
  for(let i=0;i<5;i++){
   const a=i*PI*2/5,[cx,cy]=position(box.owner,303*Math.cos(a),303*Math.sin(a))
   collectShadow([n,cx-22,cy-22,z,cx+22,cy+22,t,m],casters,ao)
  }
  return
 }
 if(t>40&&m!==5&&z<2800&&!n.startsWith('灯具/')){
  if(!box.quad)casters.push([x,y,z,u,v,t])
  else{
   const steps=Math.max(1,Math.ceil((v-y)/60)),height=(v-y)/steps
   for(let i=0;i<steps;i++){
    const bottom=y+i*height,span=spanAt(box,0,bottom+height/2)
    if(span)casters.push([span[0],bottom,z,span[1],bottom+height,t])
   }
  }
 }
 const seat=z>=200&&z<=1550&&(box.customDecor||box.owner?.lift)&&
  Math.abs((tableSeat(box,box.owner,.01)?.z||0)-z)<.1
 if(!seat&&(t<=(n.startsWith('灯具/')?8:40)||z>=360||m===5))return
 const q=box.quad,axis=q&&Math.atan2(q[1][1]-q[0][1],q[1][0]-q[0][0])
 const c=Math.cos(axis),s=Math.sin(axis)
 const width=q&&Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])/2
 const depth=q&&Math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1])/2
 const product=products.get(box.owner?.type)?.main
 const skirt=box.owner?.type===smartmi||/坐便器/.test(box.owner?.type)
 const short=Math.min(q?width*2:u-x,q?depth*2:v-y)
 const inset=Math.min(short*.13,skirt?49:box.owner&&/橱柜|洗手台/.test(box.owner.type)?31:product?23:0)
 const radius=Math.min(short/2-inset,skirt?118:product==='Nappa'?78:box.customDecor&&/落地灯|陶瓷花器|台灯|绿植/.test(n)?Math.min(u-x,v-y)/2:box.owner?.type==='茶几'?short*.36:0)
 const spread=clamp(.68+short/1610+Math.max(0,z-24)/204,.77,1.95)
 const strength=(skirt ? .34 : product ? .45 : box.owner ? .58 : n==='家具/'+gaming ? .68 : .43)*Math.exp(-Math.max(0,z-24)/193)
 for(let j=Math.max(0,Math.floor(y/50)+2);j<Math.min(230,v/50+18);j++){
  for(let i=Math.max(0,Math.floor(x/50)+2);i<Math.min(300,u/50+18);i++){
   const a=i*50-500,b=j*50-500
   const dx=a-(x+u)/2,dy=b-(y+v)/2
   const dist=q?Math.max(0,Math.hypot(Math.max(0,Math.abs(c*dx+s*dy)-width+radius+inset),
    Math.max(0,Math.abs(c*dy-s*dx)-depth+radius+inset))-radius):
    Math.max(0,Math.hypot(Math.max(0,x+radius+inset-a,a-u+radius+inset),Math.max(0,y+radius+inset-b,b-v+radius+inset))-radius)
   if(seat){
    const k=j*300+i
    tableContact[k]=Math.max(tableContact[k],.31*Math.exp(-dist/21)+.115*Math.exp(-dist/85))
    continue
   }
   const soft=dist/spread
   if(soft>=275)continue
   const shade=strength*(.24*(1-soft/275)**2+.52*Math.max(0,1-soft/135)**2+.68*Math.max(0,1-dist/32)**2)
   ao[j*300+i]=Math.min(ao[j*300+i],1-shade)
  }
 }
}
// Reuse the projected shell until the incidence angle changes.
const isShell=b=>/^(墙体|窗框|栏杆|房门)\//.test(b[0])
const shellFloor=sunFloor.slice(),shellSeat=sunFloor.slice(),shellAO=sunFloor.slice().fill(1)
const shellCasters=[],movableCasters=[]
let shellStamp
function refreshShell(){
 const stamp=JSON.stringify(shell)
 if(stamp===shellStamp)return
 shellStamp=stamp;bakedSun=bakedLayout=null
 apertures.length=0
 for(const b of M.B)if(b[0].startsWith('玻璃/')&&isPane(b[0])&&!interiorPane(b[0])){
  if(b.quad){
   const q=b.quad,vertical=b.local[5]-b.local[2]>b.local[4]-b.local[1]
   const mid=(i,j)=>q[i].map((v,k)=>(v+q[j][k])/2)
   b.line=vertical?[mid(0,1),mid(3,2)]:[mid(0,3),mid(1,2)]
  }
  apertures.push(b)
 }
 apertures.push(balconyOpening)
 shellCasters.length=0;shellAO.fill(1)
 for(const box of M.B)if(isShell(box)&&walkVisible(box))collectShadow(box,shellCasters,shellAO)
}
let bakedLayout,bakedSun
function projectCasters(casters,floor,seat){
 for(const b of casters){
  lightGrid.shade(floor,sun,b)
  lightGrid.shade(seat,sun,b,465)
 }
}
function projectSun(){
 if(bakedSun!==sun.key){
  lightGrid.windows(shellFloor,sun,apertures,outside)
  lightGrid.windows(shellSeat,sun,apertures.map(p=>{
   const b=p.slice();b[3]-=465;b[6]-=465;b.line=p.line;return b
  }),outside)
  projectCasters(shellCasters,shellFloor,shellSeat)
  projectCasters(neighbors(outside),shellFloor,shellSeat)
  bakedSun=sun.key
 }
 sunFloor.set(shellFloor);sunSeat.set(shellSeat)
 projectCasters(movableCasters,sunFloor,sunSeat)
 softenSun(sunFloor);softenSun(sunSeat)
}
// Trim only the visible finish. Room boundaries, light blockers and floor
// navigation keep their original geometry. No cuts run in the frame loop.
function cutFinishes(){
 const cuts=[]
 for(const u of dress.utilities||[])for(const track of channels(u)){
  const {points,normal:n=[0,0,-1]}=track,{w,d}=u.groove
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],length=distance3(a,b)
   if(length<.01)continue
   const along=b.map((v,k)=>(v-a[k])/length),[x,y,z]=along
   const across=[y*n[2]-z*n[1],z*n[0]-x*n[2],x*n[1]-y*n[0]]
   const neg=v=>v.map(c=>-c)
   const planes=[[along,i>1?w/2:0],[neg(along),length+(i<points.length-1?w/2:0)],[across,w/2],[neg(across),w/2]]
   cuts.push({a,n,d,planes,kind:track.wall?3:1})
  }
 }
 if(!cuts.length)return
 const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
 function trim(face,cut,side=false){
  const {a,n,d,planes}=cut
  let poly=face[0]
  const offset=dot(a,n)-d/2
  if(!side&&poly.some(p=>Math.abs(dot(p,n)-offset)>.05))return [face]
  // Slab seams and previously generated side walls must not span the channel.
  const clip=side?[...planes,[n,d/2],[n.map(v=>-v),d/2]]:planes
  const outer=[]
  for(const [axis,bound] of clip){
   const zero=dot(a,axis)-bound,inside=[],outside=[]
   for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length]
    const h=dot(p,axis)-zero,g=dot(q,axis)-zero
    if(h>=0)inside.push(p)
    if(h<=0)outside.push(p)
    if(h*g<0){
     const t=h/(h-g),cross=p.map((v,k)=>v+t*(q[k]-v))
     inside.push(cross);outside.push(cross)
    }
   }
   if(inside.length<3)return [face]
   if(outside.length>=3)outer.push([outside,...face.slice(1)])
   poly=inside
  }
  if(side)return outer
  const base=poly.map(p=>p.map((v,k)=>v+n[k]*d))
  function reveal(points,normal,rgb){
   const f=[points,rgb,...normal,0,44]
   let walls=[f]
   if(points!==base)for(const other of cuts){
    if(other===cut||other.kind!==cut.kind||dot(n,other.n)<.999)continue
    if(other.planes.some(([v,t])=>points.every(p=>dot(p,v)-dot(other.a,v)+t<.001)))continue
    walls=walls.flatMap(w=>trim(w,other,true))
   }
   for(const w of walls){w.channel=true;outer.push(w)}
  }
  reveal(base,n.map(v=>-v),[111,97,82])
  for(let i=0;i<poly.length;i++){
   const j=(i+1)%poly.length
   for(const [axis,bound] of planes){
    const zero=dot(a,axis)-bound
    if(Math.abs(dot(poly[i],axis)-zero)+Math.abs(dot(poly[j],axis)-zero)<.01){
     reveal([poly[i],poly[j],base[j],base[i]],axis,[155,142,126])
     break
    }
   }
  }
  return outer
 }
 const result=[]
 for(const face of mesh){
  if(face[5]!==1&&face[5]!==3){result.push(face);continue}
  let parts=[face]
  for(const cut of cuts){
   if(face[5]!==cut.kind)continue
   const side=cut.kind===1&&face[4]===0
   if(!side&&dot(face.slice(2,5),cut.n)>-.999)continue
   parts=parts.flatMap(f=>f.channel?[f]:trim(f,cut,side))
  }
  for(const f of parts)result.push(f)
 }
 mesh=result
}

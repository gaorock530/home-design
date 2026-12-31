const walkMotors=new Map()
function initRenderer(){
 if(!attempt){attempt=true;try{gpu=makeGPU()}catch(e){console.warn(e)}}
}
function build(){
walkCache=null
if(active&&studio){
 const plan=snapshot(true)
 if(requiredBundles(plan).some(k=>!bundles[k].asset&&!bundles[k].failed)||
    plan.fineSofa&&plan.visible.fur&&!sofaAsset&&!sofaFailed&&plan.items.some(o=>o.type==='沙发')){
  const pending=walkPending=plateAssets(plan)
  viewLoad.show('加载漫游场景 · 精细模型')
  pending.then(()=>{
   if(walkPending!==pending)return
   walkPending=null;build()
   if(!free(X,Y)&&!warp(X,Y))go(0)
  })
  return
 }
 walkPending=null
}
if(furnitureFrame){cancelAnimationFrame(furnitureFrame);furnitureFrame=0}
walkMotors.clear()
if(jump.dataset.key!==zoneStamp){
 jump.dataset.key=zoneStamp
 jump.length=spots.length+1
 if(zoneMode())for(const z of zones)jump.add(new Option(z.name+' · '+z.area.toFixed(2)+' m²',spots.length+z.id-1))
}
refreshShell()
mapLayer=null
const key=JSON.stringify([theme,sceneDress(),items.map(o=>o.decor),$('fur').checked,$('fixtures').checked,pref.hideRug,
 items.map(o=>[o.type,o.x,o.y,o.size,o.r,o.lift,o.rests,o.recline,o.hang,o.cabinet])])
const bake=key!==bakedLayout
if(bake){
 movableCasters.length=0;tableContact.fill(0)
 occlusion??=new Float32Array(shellAO.length)
 occlusion.set(shellAO)
}
initRenderer()
mesh=[];blocks=[]
let styles=[]
for(let b of M.B)if(b.owner&&b[7]>=29)styles[b[7]]=b.owner.mat
colors=M.P.map(rgb)
function polygon(V,m,nx,ny,nz,kind=0){mesh.push([V,colors[m],nx,ny,nz,kind,m>=29?30+(styles[m]||0):m])}
function block(box,kind=0){
let [name,x,y,z,u,v,t,m]=box
let A=[x,y,z],B=[u,y,z],C=[u,v,z],D=[x,v,z],E=[x,y,t],F=[u,y,t],G=[u,v,t],I=[x,v,t]
if(box.quad){
 const q=box.quad
 for(const [i,j] of [[0,1],[3,2],[0,3],[1,2]]){
  const sign=i===3||j===3?-1:1,dx=q[j][0]-q[i][0],dy=q[j][1]-q[i][1],length=Math.hypot(dx,dy)
  polygon([[...q[i],z],[...q[j],z],[...q[j],t],[...q[i],t]],m,sign*dy/length,-sign*dx/length,0,kind)
 }
 polygon(q.map(p=>[...p,t]),m,0,0,1,kind);polygon(q.map(p=>[...p,z]),m,0,0,-1,kind)
}else{
if(x===12742.49&&u>12853&&u<12861){
 B[0]=F[0]=12853.36+7.13*(y-4792)/524
 C[0]=G[0]=12853.36+7.13*(v-4792)/524
}
polygon([A,B,F,E],m,0,-1,0,kind);polygon([D,C,G,I],m,0,1,0,kind);polygon([A,D,I,E],m,-1,0,0,kind);polygon([B,C,G,F],m,1,0,0,kind);polygon([E,F,G,I],m,0,0,1,kind);polygon([A,B,C,D],m,0,0,-1,kind)
}
if(isFrame(name)||isPane(name))for(let i=1;i<=6;i++)mesh[mesh.length-i][7]=name
if(kind===3||kind===1){
 for(let i=kind===3?0:4;i<(kind===3?4:5);i++){
  const face=mesh[mesh.length-6+i],key=kind===3?wallKey(box,sides[i]):name
  applySurface(face,key)
 }
}
}
// Rounded upholstery and turned pieces share the room mesh and lighting.
function shape(x,y,z,u,v,t,m,r=0,tilt=0){
 const T=window.THREE
 if(!T)return block(['',x,y,z,u,v,t,m])
 let size=[(u-x)/2,(v-y)/2,(t-z)/2],center=[x+size[0],y+size[1],z+size[2]]
 let seg=gpu?5:3
 let g=r?new T.BoxGeometry(...size.map(a=>2*a),seg,seg,seg):new T.SphereGeometry(1,gpu?16:9,gpu?10:6)
 let pos=g.attributes.position,points=[],cs=Math.cos(tilt),sn=Math.sin(tilt)
 function turn([a,b,c]){return [a*cs+c*sn,b,c*cs-a*sn]}
 for(let i=0;i<pos.count;i++){
  let p=[pos.getX(i),pos.getY(i),pos.getZ(i)],n
  if(r){
   p=p.map((a,j)=>{
    let s=size[j],i=Math.round((1-Math.abs(a)/s)*seg/2)
    return Math.sign(a)*(s-r*i/Math.floor(seg/2))
   })
   let core=p.map((a,j)=>clamp(a,r-size[j],size[j]-r))
   n=p.map((a,j)=>a-core[j]);let len=Math.hypot(...n)||1
   n=n.map(a=>a/len);p=core.map((a,j)=>a+r*n[j])
  }else{
   n=p.map((a,j)=>a/size[j]);let len=Math.hypot(...n)
   n=n.map(a=>a/len);p=p.map((a,j)=>a*size[j])
  }
  let pt=turn(p).map((a,j)=>a+center[j]);pt.normal=turn(n);points.push(pt)
 }
 let I=g.index.array
 for(let i=0;i<I.length;i+=3){
  let V=[points[I[i]],points[I[i+1]],points[I[i+2]]]
  let n=[0,1,2].map(j=>V.reduce((s,p)=>s+p.normal[j],0)/3)
  polygon(V,m,...n,0)
 }
 g.dispose()
}
 // Upholstered panels. Local X faces the room, Y runs along the back.
 function upholstery(part,x,y,z,u,v,t,m){
  const seat=part==='座',lumbar=part==='腰',pillow=part.endsWith('枕'),arm=part==='臂垫'
  const size=[(u-x)/2,(v-y)/2,(t-z)/2],center=[x+size[0],y+size[1],z+size[2]]
  const [A,B,C]=size,r=Math.min(A,B,C,seat?86:lumbar?61:part==='头'?89:pillow?80:arm?55:32)
  const steps=seat?[18,36,12]:lumbar?[6,30,12]:pillow?[6,16,16]:[8,14,8]
  const geo=new THREE.BoxGeometry(2,2,2,...steps),pos=geo.attributes.position,points=[]
  const recess=(q,count)=>Math.pow(Math.max(0,Math.cos((1+q)*count*Math.PI)),4)*(Math.abs(q)<.96?1:0)
  for(let i=0;i<pos.count;i++){
   let q=[pos.getX(i),pos.getY(i),pos.getZ(i)]
   let p=q.map((a,j)=>(seat||lumbar?a:Math.sin(a*1.57079632679))*size[j]),core=p.map((a,j)=>clamp(a,r-size[j],size[j]-r))
   let d=p.map((a,j)=>a-core[j]),len=Math.hypot(...d)
   let [a,b,c]=q,depth=0
   if(seat||lumbar){
    let col=recess(b,seat?6:5),row=recess(c,2)
    if(seat&&c>.65)row+=recess(a,3)
    depth=12*col+11*row+14*row*col
   }
   p=core.map((v,j)=>v+(r-depth)*d[j]/len)
   if(lumbar||part==='头')p[0]=p[0]*.84-.16*A*c
   if(arm)p[2]-=16*a*a+7*a
   if(pillow){
    p[0]=p[0]*(.45+.22*(1-b*b)+.07*(1-c*c))-.24*A*c
    p[1]=p[1]*(.87+.07*c*c)+B*c*.06
    p[2]=p[2]*(.91+.09*b*b)-C*b*.045
   }
   p.occlusion=1-depth*.007-depth*depth*.00013;points.push(p)
  }
  // Rescale the sculpted surface to its exact millimetre envelope.
  for(let j=0;j<3;j++){
   let vals=points.map(p=>p[j]),lo=Math.min(...vals),hi=Math.max(...vals)
   points.forEach((p,i)=>{p[j]=center[j]+size[j]*(2*(p[j]-lo)/(hi-lo)-1);pos.setComponent(i,j,p[j])})
  }
  geo.computeVertexNormals()
  const normals=geo.attributes.normal,I=geo.index.array
  points.forEach((p,i)=>p.normal=[normals.getX(i),normals.getY(i),normals.getZ(i)])
  for(let i=0;i<I.length;i+=3){
   let V=[points[I[i]],points[I[i+1]],points[I[i+2]]]
   let n=[0,1,2].map(j=>V.reduce((s,p)=>s+p.normal[j],0)/3)
   polygon(V,part==='格枕'&&((Math.floor(i/96)+Math.floor(i/6))%2)?18:m,...n,0)
   if(seat||lumbar){
    let f=mesh[mesh.length-1],ao=V.reduce((s,p)=>s+p.occlusion,0)/3
    f[1]=f[1].map(c=>c*ao)
   }
  }
  geo.dispose()
 }



function detail(n,x,y,z,u,v,t,m){
 if(n.startsWith('家具/沙发')&&window.THREE){
  if(n.endsWith('脚'))block([n,x,y,z,u,v,t,m])
  else upholstery(n.slice(5),x,y,z,u,v,t,m)
  return true
 }
 if(/软垫|鼠标|儿童学习桌/.test(n)||/沙发|单椅/.test(n)||(/床/.test(n)&&!n.includes('床尾书格')&&z>=330&&z!==480)||/餐椅/.test(n)||(/茶几|餐桌/.test(n)&&z>0&&z!==410)){
  if(/餐椅/.test(n)&&z===0){
   for(let a of [x+35,u-65])for(let b of [y+35,v-65])block(['',a,b,0,a+30,b+30,400,6])
   z=390
  }
  if(/沙发|单椅/.test(n)&&z===15){
   for(let a of [x+55,u-95])for(let b of [y+55,v-95])block(['',a,b,15,a+40,b+40,110,6])
   z=105
  }
  shape(x,y,z,u,v,t,m,Math.min(66,(u-x)*.47,(v-y)*.47,(t-z)*.47))
  return true
 }
 if(n.includes('餐桌纸灯')&&m===16){
  if(z===1810)shape(8290,7260,1800,8810,7780,2190,16)
  return true
 }
 if(n.includes('餐桌纸灯')&&m===4)return true
 if(n.includes('床头灯')&&m===16){shape(x,y,z-45,u,v,t+50,16);return true}
 if(n.includes('衣柜')&&z===0){
  let count=Math.round((u-x)/455)
  for(let j=1;j<count;j++){
   let a=x+(u-x)*j/count
   block(['',a-3,y-5,50,a+3,y+1,t,4])
   block(['',a+17,y-26,850,a+28,y,1240,theme===1?24:10])
  }
 }
 return false
}
function localMesh(o,dz,emit,owner=o){
 const start=mesh.length,seen=new Set(),[sx,sy,sz]=scaleFactors(o)
 const k=kit.get(o.type),[c,s]=turnVec(1,0,o.r)
 function normal(v,i){
  const nx=v[i]/sx,ny=v[i+1]/sy,z=v[i+2]/sz
  const x=c*nx-s*ny,y=s*nx+c*ny,length=o.size?Math.hypot(x,y,z)||1:1
  v[i]=x/length;v[i+1]=y/length;v[i+2]=z/length
 }
 emit()
 for(let i=start;i<mesh.length;i++){
  const face=mesh[i]
  face[7]=owner
  normal(face,2)
  for(const pt of face[0])if(!seen.has(pt)){
   seen.add(pt)
   const x=(pt[0]-k.x)*sx,y=(pt[1]-k.y)*sy
   pt[0]=o.x+c*x-s*y;pt[1]=o.y+s*x+c*y
   pt[2]=scaledZ(o,pt[2],dz)
   if(pt.normal)normal(pt.normal,0)
  }
 }
}
function tagFaces(id,start){
 for(let i=start;i<mesh.length;i++)mesh[i][8]=id
}
function ornament(key,o,emit){
 if(muted(key,o))return
 const start=mesh.length
 emit()
 tagFaces(o?'@'+items.indexOf(o)+':'+key:key,start)
}
function applyDecorPose(face,e,seen){
 const p=e.value
 if(!p.power&&face[6]===16){face[6]=7;face[1]=colors[7]}
 ;[face[2],face[3]]=rotated(face[2],face[3],0,0,p.angle)
 for(const pt of face[0])if(!seen.has(pt)){
  seen.add(pt)
  ;[pt[0],pt[1],pt[2]]=transformPoint(e,...pt)
  if(pt.normal)[pt.normal[0],pt.normal[1]]=rotated(pt.normal[0],pt.normal[1],0,0,p.angle)
 }
}
function attached(type,emit){
 for(let {o,boxes} of placed)if(o.type===type&&boxes.length)localMesh(o,boxes[0].dz,()=>emit(o))
}
if($('fur').checked){
 // Framed landscape, layered paper silhouettes
 function art(x,y,z,w,h){
  const start=mesh.length,id=({1005:'儿童房画',6784:'沙发挂画',206:'主卧画',11058:'东卧画'})[x]
  if(muted(id))return
  if(!dress.overrides[id]&&!wallBases.some(b=>Math.abs(b[4]-x)<1&&b[2]<=y&&b[5]>=y+w&&b[6]>=z+h))return
  block(['',x,y,z,x+38,y+w,z+h,6])
  block(['',x+38,y+15,z+15,x+41,y+w-15,z+h-15,7])
  function layer(depth,m,pts){polygon(pts.map(([u,v])=>[x+depth,y+w*u,z+h*v]),m,1,0,0)}
  layer(42,13,[[.066,.1],[.934,.1],[.934,.9],[.066,.9]])
  layer(44,12,Array.from({length:48},(_,i)=>[.64+.073*Math.cos(i*PI/24),.663+.145*Math.sin(i*PI/24)]))
  for(let j=0;j<3;j++){
   let hill=a=>.46-j*.115+.092*Math.sin(a*6+j*3)+.054*Math.cos(a*11+j)
   for(let i=0;i<64;i++){
    let a=.066+i*.868/64,b=a+.868/64
    layer(46+2*j,[11,8,4][j],[[a,.1],[b,.1],[b,hill(b)],[a,hill(a)]])
   }
  }
  tagFaces(id,start)
 }
 art(1005,7480,1160,1190,620)
 art(6784,2730,1200,1580,790)
 for(let [x,y] of [[206,2270],[11058,2910]])art(x,y-560,1350,1120,560)
 // Linen curtains in front of the sliding doors
 for(const label of ['客厅移门','工作室移门']){
  const g=frameGroups.get(label),f=shell.frames[label]||frameDefault(g)
  if(f.mode!=='frame')continue
  const start=g.start+f.shift
  for(let x of [start+5,start+f.width-365]){
  const first=mesh.length,id=label+(x===start+5?'左帘':'右帘')
  if(muted(id))continue
  for(let j=0;j<36;j++){
   let a=x+j*10, b=1740+36*Math.cos(j*.7),d=1740+36*Math.cos((j+1)*.7)
   let norm=Math.hypot(10,d-b)
   polygon([[a,b,32],[a+10,d,32],[a+10,d,2740],[a,b,2740]],7,(b-d)/norm,10/norm,0,7)
  }
  tagFaces(id,first)
 }
 }
 if(!(fineRoom&&bundles.atelier.asset))attached("电视柜",()=>{for(let y of [2380,2790,3200,3610])block(['',10410,y,45,10416,y+5,369,10])})
 attached("茶几",o=>ornament("茶几书册",o,()=>{for(let j=0;j<3;j++)block(['',8130+j*8,3535,451+j*14,8430,3760,465+j*14,[7,4,13][j]])}))
 function vase(x,y,z,h){
  if(bake&&z===0){
   const p=accessories.get('阳台绿植')?.value
   const cx=p?.x??x,cy=p?.y??y,r=h*(p?.scale??1)
   for(let i=0;i<300;i++){
    const dx=i*50-500-cx
    if(Math.abs(dx)>r)continue
    for(let j=0;j<230;j++){
     const dy=j*50-500-cy
     const shade=.45*Math.exp(-(dx*dx+dy*dy)/(.11*r*r)-(p?.z??0)/120)
     occlusion[j*300+i]=Math.min(occlusion[j*300+i],1-shade)
    }
   }
   movableCasters.push([cx-r*.27,cy-r*.27,p?.z??0,cx+r*.27,cy+r*.27,r+(p?.z??0)])
  }
  shape(x-h*.36,y-h*.36,z,x+h*.36,y+h*.36,z+h,7)
  for(let j=0;j<9;j++){
   let a=j*2.4,w=h*(.6+.09*j),dx=w*Math.cos(a),dy=w*Math.sin(a),dz=h*(1.25+j*.15)
   let A=[x,y,z+h*.8],B=[x+dx,y+dy,z+dz]
   for(let f of [-1,1])polygon([A,[x+5,y+5,A[2]],[B[0]+5,B[1]+5,B[2]],B],4,f*.707,-f*.707,0)
   shape(B[0]-h*.19,B[1]-h*.11,B[2]-h*.5,B[0]+h*.19,B[1]+h*.11,B[2]+h*.5,j%2?8:4,0,Math.sin(a))
  }
 }
 attached("茶几",o=>{
  ornament('茶几花瓶',o,()=>vase(8320,3130,410,143))
  // Use the same instance transform as the books and vase for tabletop contact.
  if(bake)for(const rect of [[8275,3085,8365,3175],[8130,3535,8440,3775]]){
   if(muted(rect[0]===8275?'茶几花瓶':'茶几书册',o))continue
   const [l,b,r,t]=rect,entry=accessories.get('@'+items.indexOf(o)+':'+(l===8275?'茶几花瓶':'茶几书册'))
   const xy=(x,y)=>entry?.value?transformPoint(entry,...position(o,x,y),entry.z):position(o,x,y)
   const [a,c]=xy(l,b),[u,v]=xy(r,t)
   const left=Math.min(a,u),right=Math.max(a,u),bottom=Math.min(c,v),top=Math.max(c,v)
   for(let j=Math.max(0,Math.floor(bottom/50)+6);j<Math.min(230,top/50+14);j++){
    for(let i=Math.max(0,Math.floor(left/50)+6);i<Math.min(300,right/50+14);i++){
     const x=i*50-500,y=j*50-500
     const gap=Math.hypot(Math.max(left-x,x-right,0),Math.max(bottom-y,y-top,0))
     tableContact[j*300+i]=Math.max(tableContact[j*300+i],.31*Math.exp(-gap/48))
    }
   }
  }
 })
 ornament('阳台绿植',null,()=>vase(9720,1170,0,440))
 attached("餐桌",o=>{ornament('餐桌花瓶',o,()=>vase(8550,7520,770,175))
 for(let y of [7115,7890])for(let x of [8300,8800])ornament("餐盘"+x+"·"+y,o,()=>shape(x-135,y-135,770,x+135,y+135,792,7))})
 if(theme===0&&M.B.some(b=>b[0]==='饰面/悬浮木架')){
  for(let i=0;i<6;i++)ornament('搁板藏书'+i,null,()=>block(['',10555,3910+i*43,920,10700,3950+i*43,1120+40*(i%3),[4,13,7][i%3]]))
  ornament('搁板花器',null,()=>shape(10530,4000,1360,10720,4230,1640,12))
 }
}
const models=furnitureModels(snapshot(true))
function emitModel(type,parts,o,decor=false){
 modelParts(models,colors,type,parts,o,decor,(points,index,tint,mat,strip,part)=>{
  if(gpu&&!decor)trackMotor(walkMotors,o,part,points,o?elevation(o)-kit.get(o.type).z:0)
  for(let i=0;i<index.length;i+=3){
   const a=points[index[i]],b=points[index[i+1]],c=points[index[i+2]]
   const x=a.normal,y=b.normal,z=c.normal
   const shade=strip?1:(a.occlusion+b.occlusion+c.occlusion)/3
   mesh.push([[a,b,c],[tint[0]*shade,tint[1]*shade,tint[2]*shade],
    (x[0]+y[0]+z[0])/3,(x[1]+y[1]+z[1])/3,(x[2]+y[2]+z[2])/3,0,mat])
  }
 })
}
for(const [type,parts] of models){
 if(type==='餐桌纸灯'){
  if(theme===0&&$('fixtures').checked)ornament(type,null,()=>emitModel(type,parts,null))
 }else if($('fur').checked)attached(type,o=>{if(!usesProxy(o))emitModel(type,parts,o)})
}
const modeled=new Set()
// The ceiling is omitted from the cutaway so rooms remain visible from above.
for(const v of dress.ceilings||[])for(const b of ceilingDesign(v).boxes)if(b[0].startsWith('吊顶'))block(b,2)
for(let b of walkBoxes()){
let [n,x,y,z,u,v,t,m]=b
if(!walkVisible(b))continue
if(b.patch){
 polygon(b.quad.map(q=>[...q,t]),25,0,0,1,1)
 applySurface(mesh.at(-1),n);continue
}
if(m===5&&interiorPane(n))continue
if(n==='灯具/餐桌纸灯'&&models.has('餐桌纸灯')&&(b.original||b)[6]<2800)continue
if(t>55&&z<1990&&!n.startsWith('灯具/')&&m!==5)blocks.push(b)
if(z===-120){block(['顶',x,y,2800,u,v,2870,7],2)}
const begin=mesh.length
const value=b.customDecor&&accessories.get(b.accessory).value
if(value&&!value.replica&&models.has(value.type)&&!(value.type==='吊灯'&&z>=value.z+290*(value.scale??1)-.01)){
 if(!modeled.has(b.accessory)){
  modeled.add(b.accessory)
  emitModel(value.type,models.get(value.type),null,true)
  const seen=new Set(),origin={x:0,y:0,z:0,value}
  for(let j=begin;j<mesh.length;j++)applyDecorPose(mesh[j],origin,seen)
 }
}else if(b.roundLamp||b.customDecor&&/落地灯|台灯|吊灯|吸顶灯|筒灯/.test(n)){
 // Lathed base, stem and diffuser. Each profile shares a circular cross section.
 const part=b.local||b,cx=(x+u)/2,cy=(y+v)/2,r=(part[4]-part[1])/2
 const shade=!b.roundLamp&&(m===16||m===7),top=shade?r*.76:r
 const slope=(r-top)/(t-z),len=Math.hypot(1,slope),ring=[]
 for(let i=0;i<24;i++){
  const a=PI*i/12,c=Math.cos(a),s=Math.sin(a)
  ring.push([[cx+r*c,cy+r*s,z],[cx+top*c,cy+top*s,t]])
 }
 for(let i=0;i<24;i++){
  const [a,b]=ring[i],[c,d]=ring[(i+1)%24],angle=PI*(i+.5)/12
  polygon([a,c,d,b],m,Math.cos(angle)/len,Math.sin(angle)/len,slope/len,0)
 }
 polygon(ring.map(p=>p[1]),m,0,0,1,0);polygon(ring.map(p=>p[0]),m,0,0,-1,0)
}else if(b.customDecor&&!b.quad&&/陶瓷|靠枕|绿植|摆件|餐盘/.test(n)){
 shape(x,y,z,u,v,t,m,/靠枕/.test(n)?50:0)
}else if(b.owner){
 let src=b.source.slice();src[7]=m
 if(m>=29&&!b.owner.mat)styles[m]=b.owner.type==="沙发"?3:[6,9,2].includes(b.source[7])?1:[8,11,13].includes(b.source[7])?2:0
 if(b.rig){
  block(b)
  for(let i=begin;i<mesh.length;i++){mesh[i][7]=b.owner;mesh[i].rig=b.rig}
 }else if(b.source.unit&&models.has(b.source.unit.type)){
  const unit=embeddedPiece(b)
  localMesh(unit,z-kit.get(unit.type).z,()=>emitModel(unit.type,models.get(unit.type),unit),b.owner)
 }else if(models.has(b.owner.type)&&b.owner.type.includes('床头柜')&&b.accessory){
  if(src[3]===480&&$('fixtures').checked)localMesh(b.owner,b.dz,()=>emitModel('床头灯',models.get('床头灯'),b.owner))
 }else if(!models.has(b.owner.type)||usesProxy(b.owner)||b.owner.type==='茶几'&&b.source[3]>=410)localMesh(b.owner,b.dz,()=>{if(!detail(...src))block(src)})
}else if(!detail(...(b.original||b)))block(b.original||b,n.startsWith('地面/')?1:n.startsWith('墙体/')?3:0)
if(b.emission)for(let i=begin;i<mesh.length;i++){
 mesh[i][1]=b.emission;mesh[i][6]=46
}
if(b.service)for(let i=begin;i<mesh.length;i++)mesh[i][7]='厨卫/'+b.service
if(b.accessory)tagFaces(b.accessory,begin)
if(bake&&!isShell(b))collectShadow(b,movableCasters,occlusion)
}
cutFinishes()
if(dress.added.some(p=>p.replica)){
 const templates=new Map()
 for(const face of mesh)if(face[8]){
  const src=accessories.get(face[8])
  if(!src||src.index!=null||src.value&&src.value.type!=='原件')continue
  if(!templates.has(src.key))templates.set(src.key,{src,faces:[]})
  const template=templates.get(src.key)
  if(template.src===src)template.faces.push(face)
 }
 const copies=new Map()
 for(const e of accessories.values())if(e.value?.replica&&templates.has(e.value.template)){
  const {src,faces}=templates.get(e.value.template)
  if(!src.size.every((v,i)=>Math.abs(v-e.value.replica[i])<.01))continue
  copies.set(e.id,{src,faces,e})
 }
 if(copies.size){
  mesh=mesh.filter(f=>!copies.has(f[8]))
  for(const [id,{src,faces,e}] of copies){
   const pose={x:src.x,y:src.y,z:src.z,value:e.value}
   const seen=new Set()
   for(const f of faces){
    const copy=f.slice()
    copy[0]=f[0].map(v=>Object.assign(v.slice(),{normal:v.normal?.slice(),uv:v.uv,occlusion:v.occlusion}))
    copy[8]=id
    applyDecorPose(copy,pose,seen)
    mesh.push(copy)
   }
  }
 }
}
const transformed=new Set()
for(const face of mesh)if(face[8]){
 const e=accessories.get(face[8])
 if(!e)continue
 if(e.value?.type==='原件')applyDecorPose(face,e,transformed)
 if(!face[7]||e.value)face[7]='装饰/'+e.id
}
// Outdoor view through the open dining balcony, behind the railings.
block(['外景',7434,10420,0,10009,10421,2800,5])
if($('persons').checked)people.forEach((q,i)=>human(i,(n,m,V,F)=>{for(let f of F){let [a,b,c]=f.map(j=>V[j]),u=b.map((k,j)=>k-a[j]),v=c.map((k,j)=>k-a[j]),x=u[1]*v[2]-u[2]*v[1],y=u[2]*v[0]-u[0]*v[2],z=u[0]*v[1]-u[1]*v[0],l=Math.hypot(x,y,z)||1;polygon([a,b,c],m,x/l,y/l,z/l,4+i)}}))

if(bake||sun.key!==bakedSun)projectSun()
bakedLayout=key
refreshLight()
if(gpu)try{gpu.upload()}catch{gpu.discard();gpu=null}
$('engine').textContent=gpu?'Three.js · GPU 加速':'兼容渲染'
if(gpu)walkCache={boxes:M.B,state:JSON.stringify(snapshot(true))}
setStatus();invalidate()
}

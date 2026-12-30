function paint(moving){
if(pinWall)showPins()
measureWalk()
let w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return
let preset=$('speed').selectedIndex||0,budget=gpu?(moving?[frameBudget,300000,1200000][preset]:2100000):(moving?[softBudget,68000,240000][preset]:1210000)
let scale=Math.min(devicePixelRatio,Math.sqrt(budget/(w*h)))
let width=Math.round(w*scale),height=Math.round(h*scale)
if(gpu){try{gpu.render(width,height,moving&&preset!==2);map(moving);return}catch(err){console.warn(err);gpu.discard();gpu=null;$('engine').textContent='兼容渲染';return paint(moving)}}
const dryPitch=tileSize(25),wetPitch=tileSize(26),dryY=tileSize(25,'Y'),wetY=tileSize(26,'Y')
if(W!==width||H!==height){W=cv.width=width;H=cv.height=height;let slot=softBuffers[+moving];if(!slot||slot.w!==W||slot.h!==H)slot=softBuffers[+moving]={w:W,h:H,im:ctx.createImageData(W,H),depth:new Float32Array(W*H)};cache=slot.im;depth=slot.depth}
let pix=cache.data;depth.fill(0)
let ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),f=Math.max(H,W*.58)*.5/Math.tan(+$('fov').value*PI/360),cx=W*.5,cy=H*.5,ambient=[sun.level,.79,.44][scene]
for(let y=0;y<H;y++){
let v=clamp(.5+(y-cy)/f-sp,0,1),r=ambient*(133+113*v),g=ambient*(188+54*v),b=ambient*(231+4*v)
for(let k=y*W*4,end=k+W*4;k<end;k+=4){pix[k]=r;pix[k+1]=g;pix[k+2]=b;pix[k+3]=255}
}
const maps=currentMaps(),sunPower=(pref.daylight??100)*sun.day*sun.beam/100,reflection=(pref.reflection??100)/100
function mirror(value){
 const k=Math.floor(value*256)&511
 return k>255?511-k:k
}
function raster(P,color,nx,ny,nz,kind,m){
const stripGain=m===46?.36+.93*Math.min(1,+$('power').value/100):0
const group=kind===1||m===27?0:m===6||m===9||m===31?1:kind===3||m===0||m===30?2:m===8||m===11||m===13||m===32||kind===7?3:-1
const sample=kind===1&&plainTile(m)?null:maps[group]
let top=H,bottom=0
for(let [,y] of P){if(y<top)top=y;if(y>bottom)bottom=y}
let shade=.86+.09*ny-.065*nx+.13*nz,lit=m===16&&+$('power').value>0,ext=m===5
for(let j=Math.max(0,Math.ceil(top-.5)),end=Math.min(H,Math.ceil(bottom-.5));j<end;j++){
let sy=j+.5,L=Infinity,R=-Infinity,dl=0,dr=0
for(let i=0,k=P.length-1;i<P.length;k=i++){
let A=P[k],B=P[i];if((A[1]>sy)===(B[1]>sy))continue
let t=(sy-A[1])/(B[1]-A[1]),x=A[0]+(B[0]-A[0])*t,d=A[2]+(B[2]-A[2])*t
if(x<L){L=x;dl=d}if(x>R){R=x;dr=d}}
if(R<=L)continue
let dd=(dr-dl)/(R-L),start=Math.max(0,Math.ceil(L-.5)),stop=Math.min(W,Math.ceil(R-.5)),q=dl+(start+.5-L)*dd,dy=(cy-sy)/f,fw=cp-sp*dy,dz=sp+cp*dy
for(let i=start;i<stop;i++,q+=dd){
let k=j*W+i;if(q<=depth[k])continue;depth[k]=q
let dist=1/q,side=(i+.5-cx)/f,wx=X+(fw*sa+side*ca)*dist,wy=Y+(fw*ca-side*sa)*dist,z=Z+dz*dist,light=shade,off=k*4
if(ext){
 const sky=clamp((z-500)/2100,0,1)*(1-outside.cloud/180),gain=ambient*(wy>10300?1:.16+.95*transmission(outside,wy<5300))
 pix[off]=gain*(236-107*sky);pix[off+1]=gain*(235-52*sky);pix[off+2]=gain*(219+24*sky);continue
}
if(m===46){
 for(let l=0;l<3;l++)pix[off+l]=stripGain*color[l]
 continue
}
if(lit){pix[off]=255;pix[off+1]=239;pix[off+2]=193;continue}
if(kind===1&&nz>0){
if(m===2){let row=Math.floor(wy/180),grain=Math.sin(wy*.24+Math.sin(wx*.012)*2+row);light*=.975+.03*Math.cos(row*27)+.017*grain;if(wy-row*180<3||(wx+18000+row*490)%1450<3)light*=.76}
else if(m===25||m===26||m>=100){
 let size=m>=100?m%1000:m===25?dryPitch:wetPitch,edge=Math.min(jointDistance(wx,size),jointDistance(wy,m>=100?size:m===25?dryY:wetY))
 light*=1-.21*Math.max(0,1-edge/Math.max(2,Math.min(10,dist/f)))
 if(!moving&&!plainTile(m))light*=.995+.005*Math.sin(wx*.013+Math.sin(wy*.011))
}}
if(kind===3&&nz===0){light*=1.14*.83+.17*Math.min(1,z/450,(2800-z)/280);if(z<88)light*=.72}
if(sample&&!moving){
 const horizontal=Math.abs(nz)>.6
 let a=horizontal?wx:Math.abs(nx)>.6?wy:wx,b=horizontal?wy:z
 if(group===1&&horizontal){a=wy;b=wx}
 const value=sample.grey[mirror(a/sample.width)+256*mirror(-b/sample.height)]-sample.mean
 light*=clamp(1+value*(group===2?.0015:group===1?.008:.005),.63,1.31)
}
if(!sample&&!moving&&(m===6||m===9))light*=.965+.035*Math.sin(.16*(nz?wy:wx+wy)+.7*Math.sin(z*.04+wx*.002))
if(m===38&&((Math.floor((wx+wy)/55)+Math.floor(z/55))&1))light*=.45
if(!moving&&m===36)light*=.97+.06*((i*13+j*7)%11)/10
if(!moving&&m>=31&&m<=35){
 let u=nz?wy:wx+wy+z*.17
 if(m===31)light*=.97+.045*Math.sin(u*.12+Math.sin((wx+z)*.017))
 if(m===32)light*=.95+.08*((i*13+j*7)%11)/10
 if(m===33)light*=.95+.05*Math.cos(z*.04)
 if(m===34)light*=.93+.15*Math.cos(z*.006)
}
if(!moving&&kind===0&&z>500)light*=1.07
if(moving&&preset!==2){let ix=((wy+525)/50|0)*900+((wx+525)/50|0)*3,blend=kind===2?.35:kind===1?.96:.73,base=(1-blend)*ambient;if(kind===2)light*=1.17;for(let l=0;l<3;l++){let bright=base+blend*shades[ix+l];pix[off+l]=color[l]*light*(bright>1?1+.23*(bright-1):bright)}continue}
let sx=(wx+500)*.02,sy2=(wy+500)*.02,ix=sx|0,iy=sy2|0,tx=sx-ix,ty=sy2-iy,idx=(iy*300+ix)*3,blend=kind===2?.35:kind===1?.96:.73,base=(1-blend)*ambient
if(kind===2)light*=1.17
light*=.94+sunPower*(.035+.078*Math.max(0,1-wy/5200))
if(kind===1&&nz>.6){
 const cell=iy*300+ix
 const sun=(sunFloor[cell]*(1-tx)+sunFloor[cell+1]*tx)*(1-ty)+(sunFloor[cell+300]*(1-tx)+sunFloor[cell+301]*tx)*ty
 light+=sunPower*(sun*.19+reflection*.08*(1-Math.min(1,Z/dist))**2)
}
for(let l=0;l<3;l++){let j=idx+l,bright=base+blend*((shades[j]*(1-tx)+shades[j+3]*tx)*(1-ty)+(shades[j+900]*(1-tx)+shades[j+903]*tx)*ty);pix[off+l]=color[l]*light*(bright>1?1+.23*(bright-1):bright)}
}
}
}
for(let [V,color,nx,ny,nz,kind,m] of mesh){
if(kind===4+role)continue;let A=V[0];if((X-A[0])*nx+(Y-A[1])*ny+(Z-A[2])*nz<0)continue
let pts=[],near=0
for(let v of V){let x=v[0]-X,y=v[1]-Y,z=v[2]-Z,u=sa*x+ca*y,d=cp*u+sp*z;pts.push([ca*x-sa*y,cp*z-sp*u,d]);if(d<24)near++}
if(near===V.length)continue
if(near){let T=[];for(let i=0,k=pts.length-1;i<pts.length;k=i++){let a=pts[k],b=pts[i];if((a[2]<24)!==(b[2]<24)){let t=(24-a[2])/(b[2]-a[2]);T.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,24])}if(b[2]>=24)T.push(b)}pts=T}
let mask=15
for(let v of pts){let d=v[2];v[0]=cx+v[0]*f/d;v[1]=cy-v[1]*f/d;v[2]=1/d;mask&=(v[0]<0?1:0)|(v[0]>W?2:0)|(v[1]<0?4:0)|(v[1]>H?8:0)}
if(!mask)raster(pts,color,nx,ny,nz,kind,m)
}
ctx.putImageData(cache,0,0);map(moving)
}

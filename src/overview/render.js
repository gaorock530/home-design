function render(){if(!$('tour').hidden||studio?.entering)return;
let w=c.clientWidth,h=c.clientHeight;if(!w||!h)return
const illuminated=+$('power').value>0,plan=studio&&mode===1
let fast=!!(drag||move||zooming||sliding),d=Math.min(1.65,devicePixelRatio,Math.sqrt((fast?240000:2310000)/(w*h)))
let nw=Math.round(w*d),nh=Math.round(h*d)
if(nw!==W||nh!==H){W=c.width=nw;H=c.height=nh}
ctx.clearRect(0,0,W,H)
let ca=Math.cos(a),sa=Math.sin(a),sp=Math.sin(p),cp=Math.cos(p),s=zoom*Math.min(W/(mode==1?15500:18600),H/(mode==1?12800:15700))
function proj(x,y,z){x-=6900;y-=5150;z-=600;let r=x*sa+y*ca;return [W/2+dx*d+s*(x*ca-y*sa),H/2+dy*d-s*(r*sp+z*cp),z*sp-r*cp]}
axonPick=studio&&mode!==1?studio.axon(ctx,W,H,s,d,ca,sa,cp,sp):null
if(axonPick==='loading'){axonPick=null;return}
if(plan)linePlan(proj,d,s)
const overlay=plan||axonPick
// Plan and GPU picking need no CPU raster buffers unless people are shown.
let cache=overviewBuffers[+fast],im,pix,Z
if(!overlay||$('persons').checked){
 if(!cache||cache.w!==W||cache.h!==H)cache=overviewBuffers[+fast]={w:W,h:H,im:ctx.createImageData(W,H),z:new Float32Array(W*H),hit:new Int32Array(W*H),side:new Uint8Array(W*H)}
 im=cache.im;pix=im.data;Z=cache.z;pix.fill(0);Z.fill(-1e6);ids=cache.hit;ids.fill(-1);hitSides=cache.side
}else{ids=[];hitSides={}}
function face(A,B,C,rgb,shade,id,mat,side=0,triangle=false){
let tile=(mat===25||mat===26)&&shade===1?tileSize(mat):0,pitchY=tile?tileSize(mat,'Y'):0
if(side||tile){
 let b=M.B[id],key=side?wallKey(b,sides[side-1]):b[0]
 if(surfaces[key]){
  let look=surfaceLook(key)
  rgb=look.color.slice(1).match(/../g).map(k=>parseInt(k,16));tile=look.pitch;pitchY=look.pitchY
 }
}
let [x,y,z]=A,u=B[0]-x,v=B[1]-y,l=C[0]-x,m=C[1]-y,det=u*m-v*l
if(Math.abs(det)<.01)return
let L=Math.max(0,Math.floor(x+Math.min(0,u)+Math.min(0,l))),R=Math.min(W,Math.ceil(x+Math.max(0,u)+Math.max(0,l))),T=Math.max(0,Math.floor(y+Math.min(0,v)+Math.min(0,m))),D=Math.min(H,Math.ceil(y+Math.max(0,v)+Math.max(0,m)))
let f=B[2]-z,g=C[2]-z,du=Math.hypot(u,v),dv=Math.hypot(l,m)
for(let j=T;j<D;j++)for(let i=L;i<R;i++){
let t=((i+.5-x)*m-(j+.5-y)*l)/det,q=((j+.5-y)*u-(i+.5-x)*v)/det
if(t<0||q<0||t>1||q>1||triangle&&t+q>1)continue
let k=j*W+i,dep=z+f*t+g*q;if(dep<Z[k])continue
Z[k]=dep;ids[k]=id;hitSides[k]=side
if(overlay)continue
let line=!triangle&&Math.min(t*du,(1-t)*du,q*dv,(1-q)*dv)<.55*d
let light=shade*(line&&!tile?.83:1)
if(mat===2&&shade===1){let row=q*dv/(s*175);light*=row%1<.042?.86:.97+.035*Math.cos(Math.floor(row)*37)}
if(mat===3&&shade===1&&((t*du/(s*800))%1<.012||(q*dv/(s*800))%1<.012))light*=.93
let xx=(i-W/2-dx*d)/s,yy=-(j-H/2-dy*d)/s*sp-dep*cp,wx=6900+xx*ca+yy*sa,wy=5150-xx*sa+yy*ca,idx=(Math.round((wy+500)/50)*300+Math.round((wx+500)/50))*3
if(tile){
 let e=Math.min(jointDistance(wx,tile),jointDistance(wy,pitchY))
 light*=1-.19*Math.max(0,1-e/Math.max(2,.92/s))
}
k*=4;for(let l=0;l<3;l++)pix[k+l]=rgb[l]*light*(mat===16&&illuminated?1.25:Math.min(1.47,grid[idx+l]));pix[k+3]=255
}}
const paletteRGB=[]
if(!overlay||$('persons').checked)M.B.forEach((b,i)=>{
let [name,x,y,z,u,v,t,mat]=b
if(!visible(b)||name.startsWith('房门')&&!$('door').checked||mat===5&&mode!==2&&!plan)return
if(!(plan&&mat===5)&&(name.startsWith('柜体/')||mode!==2&&/^(墙体|房门|窗框|玻璃)/.test(name))){t=Math.min(t,mode===1?1150:1220);if(z>=t)return}
let rgb=paletteRGB[mat]??=M.P[mat].slice(1).match(/../g).map(k=>parseInt(k,16))
if(b.quad){
 const ring=b.quad
 if(b.patch){
  const p=ring.map(q=>proj(...q,t))
  for(let j=1;j<3;j++)face(p[0],p[j],p[j+1],rgb,1,i,mat,0,true)
  return
 }
 for(let j=0;j<4;j++){
  const A=ring[j],B=ring[(j+1)%4]
  face(proj(...A,z),proj(...B,z),proj(...A,t),rgb,j%2?.72:.85,i,mat,name.startsWith('墙体/')?[1,4,2,3][j]:0)
 }
 face(proj(...ring[0],t),proj(...ring[1],t),proj(...ring[3],t),rgb,1,i,mat)
 return
}
let X=sa>0?x:u,Y=ca>0?y:v
face(proj(X,y,z),proj(X,v,z),proj(X,y,t),rgb,.72,i,mat,name.startsWith('墙体/')?(X===x?3:4):0)
face(proj(x,Y,z),proj(u,Y,z),proj(x,Y,t),rgb,.85,i,mat,name.startsWith('墙体/')?(Y===y?1:2):0)
face(proj(x,y,t),proj(u,y,t),proj(x,v,t),mode!==2&&mat===0?[77,86,80]:rgb,1,i,mat)
})
ground=(x,y)=>{let l=(x*d-W/2-dx*d)/s,r=(-(y*d-H/2-dy*d)/s+600*cp)/sp;return [6900+l*ca+r*sa,5150-l*sa+r*ca]}
marks=[]
if($('persons').checked)people.forEach(([name,height,x,y],i)=>{
let head=proj(x,y,height),foot=proj(x,y,0),idx=(Math.round((y+500)/50)*300+Math.round((x+500)/50))*3
let rr=Math.max(4,s*height*.17)
for(let j=Math.max(0,Math.floor(foot[1]-rr));j<Math.min(H,foot[1]+rr);j++)for(let k=Math.max(0,Math.floor(foot[0]-rr));k<Math.min(W,foot[0]+rr);k++){
let dist=((k-foot[0])/rr)**2+((j-foot[1])/(rr*sp))**2,off=(j*W+k)*4
if(dist<1)for(let l=0;l<3;l++)pix[off+l]*=.65+.35*dist}
human(i,(n,m,V,F)=>{
let tint=M.P[m].slice(1).match(/../g).map((k,j)=>parseInt(k,16)*Math.min(1.13,.62+grid[idx+j]*.5)),pts=V.map(v=>proj(...v))
for(let [l,r,t] of F){
let [x,y,z]=pts[l],[a,b,g]=pts[r],[u,v,h]=pts[t];a-=x;b-=y;u-=x;v-=y;g-=z;h-=z;let det=a*v-b*u;if(Math.abs(det)<.00001)continue
let nx=(b*h-g*v)*s,ny=(g*u-a*h)*s,k=.75+.36*Math.abs((.8*det-.4*nx-.44*ny)/Math.hypot(nx,ny,det))
for(let Y=Math.max(0,Math.floor(y+Math.min(0,b,v)));Y<Math.min(H,y+Math.max(0,b,v));Y++)for(let X=Math.max(0,Math.floor(x+Math.min(0,a,u)));X<Math.min(W,x+Math.max(0,a,u));X++){
let U=((X+.5-x)*v-(Y+.5-y)*u)/det,T=((Y+.5-y)*a-(X+.5-x)*b)/det;if(U<0||T<0||U+T>1)continue
let p=Y*W+X,depth=z+U*g+T*h;if(depth<Z[p])continue;Z[p]=depth;ids[p]=-2-i;pix[p*4+3]=255
for(let j=0;j<3;j++)pix[p*4+j]=tint[j]*k
}}})
marks.push([head[0]/d,head[1]/d-17,foot[0]/d,foot[1]/d])
})
if(!overlay)ctx.putImageData(im,0,0)
else if(marks.length){
 const layer=cache.people??=document.createElement('canvas')
 if(layer.width!==W||layer.height!==H){layer.width=W;layer.height=H}
 layer.getContext('2d').putImageData(im,0,0)
 ctx.drawImage(layer,0,0)
}
if(studio){
 studio.labels.length=0
 const o=studio.piece(),selectedZone=studio.selection()
 if(o){
  const box=footprint(o),ring=outline(box),base=elevation(o)
  ctx.save();ctx.lineJoin='round'
  for(const z of mode===1?[base]:[base,base+box[6]]){
   ctx.beginPath()
   ring.forEach(([x,y],i)=>{const [u,v]=proj(x,y,z);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)})
   ctx.closePath()
   ctx.strokeStyle='#123932c9';ctx.lineWidth=4*d;ctx.stroke()
   ctx.strokeStyle='#89e3ce';ctx.lineWidth=2*d;ctx.stroke()
  }
  ctx.restore()
 }else if(selectedZone){
  ctx.beginPath()
  for(const part of selectedZone.parts){
   part.quad.forEach(([x,y],i)=>{const [u,v]=proj(x,y,10);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v)})
   ctx.closePath()
  }
  ctx.fillStyle='#2dcdb947';ctx.fill()
 }
 }
if(!overlay&&!fast&&scene&&$('fixtures').checked)for(let [x,y,z,r,p] of lamps){let [u,v]=proj(x,y,z+68),rad=Math.max(3,s*r*.26),grad=ctx.createRadialGradient(u,v,0,u,v,rad);grad.addColorStop(0,'rgba(255,223,151,'+Math.min(.65,p*$('power').value/150)+')');grad.addColorStop(1,'rgba(255,202,110,0)');ctx.fillStyle=grad;ctx.fillRect(u-rad,v-rad,2*rad,2*rad)}

let font=Math.min(15,Math.max(10,w/83))*d
ctx.font='500 '+font+'px sans-serif';ctx.textBaseline='middle';ctx.textAlign='center'
const reserved=studio?roomLabels(proj,d,fast):[]
if(!studio&&$('tag').checked&&!measurements.houseDims)for(let [name,x,y] of [['主卧',1740,2440],['工作室',5210,3640],['次卧',12230,2910],['客厅',8420,3210],['儿童房',2440,7810],['主卫',1150,5900],['公卫',4450,8070],['厨房',6430,7640],['餐厅',8510,7490],['玄关',10600,5770],['封闭阳台',7540,730],['餐厅阳台',8500,9950]]){
let [i,j]=proj(x,y,600),r=ctx.measureText(name).width/2+6*d
ctx.fillStyle='#fffefaec';ctx.beginPath();ctx.roundRect(i-r,j-font*.8,r*2,font*1.6,5*d);ctx.fill();ctx.fillStyle='#30463e';ctx.fillText(name,i,j)}
if(!fast)sizeLabels(ctx,proj,W,H,d,-1,reserved)
else directEdit?.clear()
studio?.drawMotorGap(ctx,proj,d)
;['iso','plan','full'].forEach((id,i)=>$(id).classList.toggle('on',mode===i))
if(!studio){
 $('full').textContent=mode===2?'返回原视图':'完整墙高'
 $('full').setAttribute('aria-pressed',String(mode===2))
}
marks.forEach(([x,y],i)=>{x*=d;y*=d;ctx.fillStyle=i===selected?'#126c5e':'#182f3dee';ctx.beginPath();ctx.roundRect(x-34*d,y-10*d,68*d,20*d,10*d);ctx.fill();ctx.fillStyle=M.P[19+i];ctx.beginPath();ctx.arc(x-24*d,y,4*d,0,7);ctx.fill();ctx.fillStyle='white';ctx.font='bold '+11*d+'px sans-serif';ctx.fillText(people[i][1]/10+' cm',x+5*d,y)})
viewLoad.painted()
}

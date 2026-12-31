function makeGPU(){
const T=window.THREE
if(!T)return null
const el=document.createElement('canvas')
let cfg={alpha:false,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true}
let gl=el.getContext('webgl2',cfg)||el.getContext('webgl',cfg)
if(!gl)return null
const renderer=new T.WebGLRenderer({...cfg,canvas:el,context:gl})
const world=new T.Scene(),cam=new T.PerspectiveCamera(70,1,24,30000)
cam.up.set(0,0,1)
const texels=new Uint8Array(300*230*8),lightTex=new T.DataTexture(texels,300,460,T.RGBAFormat,T.UnsignedByteType)
lightTex.magFilter=lightTex.minFilter=T.LinearFilter;lightTex.generateMipmaps=false
const diffuseTex=new T.DataTexture(transfer,150,115,T.RGBAFormat,T.UnsignedByteType)
diffuseTex.magFilter=diffuseTex.minFilter=T.LinearFilter
// Resolve broad indirect light from the current openings and lamps, only on edits.
// Four slices in the same order as the original Cycles atlas, without unused themes.
const atlasPixels=new Uint8Array(144*108*4*4)
const liveAtlas=new T.DataTexture(atlasPixels,144,432,T.RGBAFormat,T.UnsignedByteType)
liveAtlas.magFilter=liveAtlas.minFilter=T.LinearFilter
function updateAtlas(){
 if(!permeability)return
 const size=permeability.length,source=new Float32Array(size),sweep=new Float32Array(size)
 const sky=new Float32Array(size),fixture=new Float32Array(size)
 const chroma=new Float32Array(size),cool=new Float32Array(size)
 for(const pane of apertures){
  const [,x,y,z,u,v,t]=pane
  const [[x1,y1],[x2,y2]]=pane.line||(v-y>u-x?[[(x+u)/2,y],[(x+u)/2,v]]:[[x,(y+v)/2],[u,(y+v)/2]])
  const span=Math.hypot(x2-x1,y2-y1)
  const access=(y>10300?1:y<5300?sun.front:sun.back)*(1-.3*outside.cloud/100)
  for(let d=0;d<span;d+=75){
   const a=Math.round((500+x1+(x2-x1)*d/span)/100)
   const b=Math.round((500+y1+(y2-y1)*d/span)/100)
   const at=b*150+a
   source[at]=Math.max(source[at],access*(t-z)/2000)
  }
 }
 // Eight discrete directions, followed by a second, softer scattering pass.
 function diffuse(input,result){
  for(const step of [1,-1,150,-150,149,-149,151,-151]){
   const sign=Math.sign(step),attenuation=Math.abs(step)===1||Math.abs(step)===150 ? .963:.948
   const row=Math.round(step/150)*150,col=step-row
   for(let n=0;n<size;n++){
    const i=sign>0?n:size-1-n,j=i-step
    const incoming=i%150===0||i%150===149||j<0||j>=size?0:sweep[j]
    const corner=incoming&&row&&col?Math.min(permeability[i-col],permeability[i-row]):1
    sweep[i]=input[i]+incoming*attenuation*permeability[i]*corner
    result[i]+=sweep[i]*.125
   }
  }
 }
 diffuse(source,sky)
 for(let i=0;i<size;i++){
  const cell=2*(i%150)+600*Math.floor(i/150)
  source[i]=sky[i]*.027+.005*sunFloor[cell]*sun.beam*Math.max(0,sun.z)
  fixture[i]=lightBasis[scene][3*cell]*.0036
  chroma[i]=lightBasis[scene][3*cell+2]*.0036
 }
 const second=new Float32Array(size),warm=new Float32Array(size)
 diffuse(source,second);diffuse(fixture,warm);diffuse(chroma,cool)
 // Smooth directional streaks without merging the two sides of partitions.
 const bounce=new Float32Array(size)
 for(let i=151;i<size-151;i++){
  const strength=.14*permeability[i]
  let value=sky[i]+second[i]
  for(const k of [i-1,i+1,i-150,i+150]){
   // Keep direct window gradients when smoothing the low frequency bounce.
   const contrast=Math.abs(sky[k]-sky[i])
   value+=strength*permeability[k]*((sky[k]-sky[i])/(1+4*contrast)+second[k]-second[i])
  }
  bounce[i]=value
 }
 const albedos=zoneCells?zones.map(z=>rgb(surfaceLook(z.key).color)):rooms.map(b=>rgb(surfaceLook(b[0]).color))
 const paint=rgb(M.P[0])
 // A third, low-frequency bounce is weighted by the actual floor and local
 // occlusion. Reuse the source buffer after the second sweep.
 const third=new Float32Array(size)
 const reflect=albedos.map(c=>.018*(.21*c[0]+.72*c[1]+.07*c[2])/255)
 for(let i=0;i<size;i++){
  const cell=2*(i%150)+600*Math.floor(i/150)
  const room=(zoneCells||roomGrid)[cell]
  source[i]=second[i]*(reflect[room]||0)*(.25+.75*occlusion[cell])
 }
 diffuse(source,third)
 for(let j=0;j<108;j++)for(let i=0;i<144;i++){
  const at=i+144*j,k=i+5+150*(j+5),room=(zoneCells||roomGrid)[2*(i+5)+600*(j+5)]
  const floor=albedos[room]||paint,opening=bounce[k]+third[k]
  const shade=occlusion[2*(i+5)+600*(j+5)]
  for(let c=0;c<3;c++){
   // Approximate diffuse reflectance in linear space. Low surfaces
   // receive more coloured light from flooring than the ceiling does.
   const base=(floor[c]/255)**2.2,wall=(paint[c]/255)**2.2
   const reflectance=.25+.49*base+.37*wall
   const day=(.107+.65*(1-Math.exp(-1.76*opening)))*reflectance
   const flux=c===0?warm[k]:c===2?cool[k]:.56*warm[k]+.44*cool[k]
   const lamp=(.012+.23*(1-Math.exp(-8.8*flux)))*reflectance
   for(let slice=0;slice<4;slice++){
    const low=slice%2===0
    const tint=low?(.8*base+.2*wall):(.15*base+.85*wall)
    const value=(slice<2?day:lamp)*(.88+.19*tint)*(low?.89+.11*shade:1)
    atlasPixels[(at+slice*144*108)*4+c]=Math.round(255*value*(slice%2?1.07+.1*(wall-base):.94+.13*(base-wall)))
   }
  }
 }
 liveAtlas.needsUpdate=true
}

const floorMirror=new T.WebGLRenderTarget(1,1),caseMirror=new T.WebGLRenderTarget(1,1)
// Cache a light-space depth map of the actual meshes. Glass transmits direct sun.
const shadowSize=2048
const shadowTarget=new T.WebGLRenderTarget(shadowSize,shadowSize,{depthTexture:new T.DepthTexture(shadowSize,shadowSize,T.UnsignedIntType)})
const shadowCam=new T.OrthographicCamera(-9150,9150,9150,-9150,500,21000)
const shadowCenter=new T.Vector3(7023,5210,1400)
let shadowKey,lastMotorShadow=-Infinity
function updateShadow(){
 if(sun.z<=0)return
 const key=sun.key+'/'+role
 if(shadowKey===key)return
 shadowCam.position.copy(shadowCenter).addScaledVector(U.sunlight.value,10500)
 shadowCam.up.set(0,1,0)
 shadowCam.lookAt(shadowCenter)
 combined.material=caster
 renderer.setRenderTarget(shadowTarget)
 renderer.render(world,shadowCam)
 renderer.setRenderTarget(null)
 U.lightView.value.multiplyMatrices(shadowCam.projectionMatrix,shadowCam.matrixWorldInverse)
 shadowKey=key
}
const U={weather:{value:new T.Vector4()},towers:{value:new Float32Array(32)},roofs:{value:new Float32Array(16)},towerCount:{value:0},
 sunDepth:{value:shadowTarget.depthTexture},lightView:{value:new T.Matrix4()},warmth:{value:0},floorMirror:{value:floorMirror.texture},caseMirror:{value:caseMirror.texture},
 plane:{value:new T.Vector4()},screenSize:{value:new T.Vector2()},pianoPlane:{value:new T.Vector4()},
 plainFinish:{value:new T.Vector3()},mirrorOn:{value:0},transferMap:{value:diffuseTex},sunlight:{value:new T.Vector4()},giMap:{value:null},gi:{value:new T.Vector3()},effects:{value:new T.Vector3()},grainMap:{value:null},clothMap:{value:null},tilePitch:{value:new T.Vector4()},eye:{value:cam.position},lightMap:{value:lightTex},amb:{value:1},power:{value:1},role:{value:1}}
const caster=new T.RawShaderMaterial({side:T.DoubleSide,colorWrite:false,uniforms:U,
 vertexShader:`precision highp float;
 attribute vec3 position;
 attribute vec2 info;
 uniform mat4 modelViewMatrix,projectionMatrix;
 uniform float role;
 void main(){
  if(abs(info.y-5.)<.1||abs(info.x-4.-role)<.25){gl_Position=vec4(2.,2.,2.,1.);return;}
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:'precision highp float; void main(){gl_FragColor=vec4(0.);}'})
const channels=['stone','timber','paint','weave']
for(let name of channels){
 U[name+'Color']={value:null};U[name+'NR']={value:null}
 U[name+'Scale']={value:new T.Vector3()}
}
function bindTextures(){
 U.sunlight.value.set(sun.x,sun.y,sun.z,sun.day)
 U.warmth.value=sun.warm
 U.weather.value.set(outside.cloud/100,sun.beam,transmission(outside,true),transmission(outside,false))
 U.towerCount.value=outside.blocks.length
 neighbors(outside).forEach(([x,y,z,u,v,t],i)=>{
  U.towers.value.set([x,y,u,v],4*i);U.roofs.value.set([z,t],2*i)
 })
 U.plainFinish.value.set(+plainTile(),+plainTile(800),+plainTile(600))
 U.tilePitch.value.set(tileSize(25),tileSize(25,'Y'),tileSize(26),tileSize(26,'Y'))
 U.effects.value.set((pref.daylight??100)/100,(pref.contact??100)/100,(pref.reflection??100)/100)
 U.giMap.value=permeability?liveAtlas:indirectMap||null
 if(permeability)$('giInfo').textContent='动态间接光 · 按现有墙窗重算 · 100 mm 网格'
 else if(indirectMap)$('giInfo').textContent='Cycles · 四次漫反射上限 · 日光及当前风格灯光'
 U.gi.value.set(U.giMap.value?(pref.bounce??100)/100:0,permeability?-.5:(theme+1)*.25,+$('power').value/100*[.15,.74,.93][scene])
 currentMaps().forEach((p,i)=>{
  const name=channels[i]
  U[name+'Color'].value=p?.images[0]||null;U[name+'NR'].value=p?.images[1]||null
  U[name+'Scale'].value.set(p?1/p.width:0,p?1/p.height:0,p?(p.images[1]?1:-1)*p.mean/255:0)
 })
}
const {shadowGLSL,noiseGLSL,vertexShader,fragmentShader}=InteriorShader
const material=new T.RawShaderMaterial({uniforms:U,vertexShader,fragmentShader})
// Keep sky and facade shading out of the large interior fragment program.
const windowMaterial=new T.RawShaderMaterial({uniforms:U,vertexShader:material.vertexShader,fragmentShader:`
precision highp float;
varying vec3 world;
uniform vec3 eye;
uniform vec4 sunlight;
const bool inMotion=false;
${shadowGLSL}
${noiseGLSL}
vec3 exterior(vec3 p,vec3 d,float vt){
 vec3 sky=atmosphere(d);
 float day=sunlight.w;
 vec2 uv=d.xy/(max(d.z,0.)+.18);
 float noise=grainAt(uv*2.)*.62+grainAt(uv*5.3)*.26+grainAt(uv*12.)*.12;
 float cloud=smoothstep(.86-weather.x,.99-weather.x,noise);
 sky=mix(sky,vec3(.85,.88,.92)*(.8+.3*noise),cloud);
 float horizon=smoothstep(-.13,.01,d.z);
 sky=mix(vec3(.42,.53,.41)*(.78+.35*grainAt(uv*6.)),sky,horizon);
 vec2 foliage=vec2(d.x/max(.28,abs(d.y)),d.z/max(.28,abs(d.y)));
 float canopy=grainAt(vec2(foliage.x*4.,3.))*.14+grainAt(foliage*24.)*.064;
  float leaves=grainAt(foliage*48.)*.45+grainAt(foliage*17.)*.35+grainAt(foliage*6.)*.2;
 vec3 green=mix(vec3(.13,.26,.18),vec3(.67,.77,.44),leaves);
 green*=.76+.24*smoothstep(-.32,.08,foliage.y);
 sky=mix(sky,green,1.-smoothstep(-.017,.022,foliage.y-canopy+.062));
 vec2 hit=buildingHit(p,d);
 if(hit.y>=0.){
  vec3 q=p+hit.x*d;
  vec2 tile=vec2(hit.y>.5?q.x:q.y,q.z-roofs[0].x)/vec2(3300.,3050.);
  vec2 window=abs(fract(tile)-.5);
  vec3 facade=mix(vec3(.87,.84,.78),vec3(.62,.65,.62),step(.5,fract(tile.x*.19)));
  facade*=.83+.16*smoothstep(.0,.12,fract(tile.y));
  float pane=1.-smoothstep(.28,.30,max(window.x,window.y*1.1));
  facade*=.91+.09*smoothstep(.012,.045,abs(fract(tile.y)-.02));
  vec3 glass=mix(vec3(.24,.33,.39),vec3(.56,.68,.76),hash(floor(tile)));
  glass*=.55+.45*smoothstep(.0,.026,window.x);
  glass*=.68+.32*smoothstep(.23,.39,1.-fract(tile.y));
  glass+=.14*smoothstep(.52,.86,hash(floor(tile)+19.))*step(.54,fract(tile.x));
  facade=mix(facade,glass,pane)*(.79+.18*hit.y);
  sky=mix(facade,sky,1.-exp(-hit.x*.000003));
 }
 float fresnel=.04+.44*pow(1.-abs(d.y),5.);
 vec3 pane=vec3(.12,.16,.17)+vec3(.18,.17,.145)*fresnel;
 return (pane+vt*(sky*1.17-pane))*(.16+.84*sqrt(day));
}
void main(){
 vec3 ray=normalize(world-eye);
 float vt=world.y>10300.?1.:world.y<5300.?weather.z:weather.w;
 gl_FragColor=vec4(exterior(world,ray,vt),1.);
}
`})
// One non-recursive reflected draw per plane. Clip geometry behind the receiver.
const mirror=new T.RawShaderMaterial({uniforms:U,side:T.BackSide,defines:{MIRROR:1},
 vertexShader:material.vertexShader,fragmentShader:`
precision highp float;
varying vec3 world,base,N;
varying vec2 tag;
uniform sampler2D lightMap;
uniform vec4 plane,sunlight;
uniform vec3 eye;
uniform sampler2D transferMap;
uniform vec3 gi;
const bool inMotion=true;
${shadowGLSL}
uniform float amb,power;
void main(){
 if(dot(vec4(world,1.),plane)<(plane.z>.5?1.5:315.))discard;
 vec3 field=texture2D(lightMap,(world.xy+525.)/vec2(15000.,23000.)).rgb*3.;
 vec3 color=base*mix(field,vec3(amb),.32)*(.78+.14*N.z);
 vec4 pool=texture2D(transferMap,(world.xy+550.)/vec2(15000.,11500.));
 color*=1.+gi.x*.24*pool.rgb*(1.-smoothstep(200.,1700.,world.z));
 color+=base*sunlight.w*max(0.,dot(N,sunlight.xyz))*.36*directSun(world,normalize(N));
 color+=base*max(0.,tag.x-floor(tag.x+.5))*min(2.,power*.018);
 if(tag.y==46.)color=base*(.36+.93*min(1.,power*.01));
 if(tag.y==16.&&power>0.)color=vec3(1.,.9,.71);
 if(tag.y==5.){
  vec3 reflectedEye=eye-2.*plane.xyz*dot(vec4(eye,1.),plane);
  vec3 ray=normalize(world-reflectedEye);
  color=atmosphere(ray)*(.18+.82*sunlight.w)*(world.y>10300.?1.:glazing(world,ray));
  if(buildingHit(world,ray).y>=0.)color*=.58;
 }
 gl_FragColor=vec4(color,1.);
}`})
function reflectScene(target,plane,w,h){
 U.plane.value.copy(plane)
 target.setSize(w,h)
 renderer.setRenderTarget(target)
 combined.material=mirror
 renderer.render(world,cam)
}
const groundPlane=new T.Vector4(0,0,1,0)
let reflective=[]
function mirrors(w,h,moving){
 U.mirrorOn.value=0
 if(U.effects.value.z===0||moving&&($('speed').selectedIndex===1||frameBudget<430000))return
 const scale=moving ? .21 : .48
 U.screenSize.value.set(w,h)
 const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
 // With the lower frustum ray above the horizon, no floor pixel can sample the mirror.
 if(pitch<cam.fov*PI/360)reflectScene(floorMirror,groundPlane,width,height)
 const plane=U.pianoPlane.value.set(0,0,0,0)
 let nearest=4600
 if($('fur').checked)for(const o of reflective){
  const glass=o.type===vanity&&bundles.family.asset
  if(!glass&&(o.type!==piano||!bundles.products.asset||o.mat))continue
  const [nx,ny]=turnVec(0,-1,o.r),dx=X-o.x,dy=Y-o.y,d=Math.hypot(dx,dy)
  if(d>=nearest||dx*nx+dy*ny<250||dx*Math.sin(yaw)+dy*Math.cos(yaw)>800)continue
  nearest=d
  plane.set(nx,ny,0,-nx*o.x-ny*o.y+(glass?.20:72/470)*dimensions(o)[1])
 }
 if(nearest<4600)reflectScene(caseMirror,plane,width,height)
 renderer.setRenderTarget(null)
 U.mirrorOn.value=1
}
// Run visibility first so hidden rooms skip the expensive finish shader.
const depthOnly=new T.RawShaderMaterial({uniforms:U,vertexShader:material.vertexShader,
 fragmentShader:'precision highp float; void main(){gl_FragColor=vec4(0.);}',colorWrite:false})
const motion=new T.RawShaderMaterial({uniforms:U,vertexShader:material.vertexShader,
 fragmentShader:material.fragmentShader,defines:{MOVING:1},
 depthWrite:false,depthFunc:T.EqualDepth})
const movingMaterials=[motion,windowMaterial],stillMaterials=[material,windowMaterial]
// Preserve full shadow and mirror passes. Only the main camera can discard
// off-screen triangles. Adjacent visible pages share one indexed draw.
const frustum=new T.Frustum(),projection=new T.Matrix4(),pages=[]
const depthMaterials=[depthOnly,depthOnly]
function rangeBounds(indices,buf,stride,start,end,layer){
 for(let i=start;i<end;i+=12288){
  const limit=Math.min(end,i+12288),box=new T.Box3()
  const {min,max}=box
  for(let j=i;j<limit;j++){
   const k=indices[j]*stride,x=buf[k],y=buf[k+1],z=buf[k+2]
   if(x<min.x)min.x=x
   if(x>max.x)max.x=x
   if(y<min.y)min.y=y
   if(y>max.y)max.y=y
   if(z<min.z)min.z=z
   if(z>max.z)max.z=z
  }
  pages.push({start:i,count:limit-i,layer,box})
 }
}
function visibleRanges(){
 if(!pages.length)return
 cam.updateMatrixWorld()
 frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 const g=combined.geometry
 g.clearGroups()
 let last
 for(const {box,start,count,layer} of pages){
  if(!frustum.intersectsBox(box))continue
  if(last&&last.materialIndex===layer&&last.start+last.count===start)last.count+=count
  else{g.addGroup(start,count,layer);last=g.groups.at(-1)}
 }
}
const loads=new Map()
let combined=null,retired=false,warmed=false
el.style.cssText='position:absolute;inset:0;pointer-events:none;filter:none'
cv.after(el)
const panels=[]
function discard(){if(retired)return;retired=true;el.remove();if(combined)combined.geometry.dispose();lightTex.dispose();diffuseTex.dispose();liveAtlas.dispose();shadowTarget.dispose();caster.dispose();windowMaterial.dispose();mirror.dispose();floorMirror.dispose();caseMirror.dispose();material.dispose();motion.dispose();depthOnly.dispose();renderer.dispose()}
el.addEventListener('webglcontextlost',()=>{gpu=null;el.remove();$('engine').textContent='兼容渲染';invalidate()})
renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{throw Error('Three shader compilation failed '+(gl.getShaderInfoLog(fragment)||gl.getShaderInfoLog(vertex)||gl.getProgramInfoLog(program)))}
// Start compiling the first view while textures decode and the room mesh
// is still being assembled. The real draw remains the readiness barrier.
if(renderer.compileAsync){
 const probe=new T.Mesh(new T.BufferGeometry(),[...stillMaterials,caster])
 renderer.compileAsync(probe,cam).catch(()=>{}).finally(()=>probe.geometry.dispose())
}
return {canvas:el,bind:bindTextures,upload(){
loads.clear()
reflective=items.filter(o=>o.type===piano||o.type===vanity)
U.grainMap.value=sofaAsset?.grain||null;U.clothMap.value=sofaAsset?.twill||null
const stride=13,indices=new Uint32Array(mesh.reduce((n,f)=>n+f[0].length-2,0)*3)
const buf=new Float32Array(indices.length*stride)
// One continuous range per material. Single-material depth and reflection passes use both ranges.
mesh.sort((a,b)=>(a[6]===5)-(b[6]===5))
let offset=0,cursor=0,glassStart=indices.length
panels.length=0
for(const face of mesh){
let [V,c,x,y,z,kind,m,owner,accessory]=face
const firstSlot=offset/stride
// A prop must not receive its own tabletop shadow on its upper face.
if(kind===0&&(accessory||owner?.lift))kind=-1
if(m===5&&cursor<glassStart)glassStart=cursor
let [a,b,d]=V,u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],p=d[0]-a[0],q=d[1]-a[1],r=d[2]-a[2]
let rev=(v*r-w*q)*x+(w*p-u*r)*y+(u*q-v*p)*z<0
let ao=a.occlusion==null?0:(a.occlusion+b.occlusion+d.occlusion)/3
// Write the fan in winding order without allocating per-triangle index or normal arrays.
const first=cursor
for(let i=1;i<V.length-1;i++)for(let k=0;k<3;k++){
 // Adjacent triangles in the same flat face share the hub and prior edge.
 if(i>1&&(k===0||k===(rev?2:1))){
  indices[cursor]=indices[k===0?first:cursor-(rev?4:2)]
  cursor++;continue
 }
 const pt=V[k===0?0:i+(rev?2-k:k-1)],factor=(ao&&m!==46?pt.occlusion/ao:1)/255
 // Blender vertices already have split normals, UV seams and baked contact.
 // Keep flat architectural faces separate so they can still be recoloured.
 if(pt.normal&&ao){
  const existing=pt.bufferIndex
  if(existing!==undefined){indices[cursor++]=existing;continue}
  if(walkMotors.has(owner))pt.slot=offset/stride
  pt.bufferIndex=offset/stride
 }
 indices[cursor++]=offset/stride
 buf[offset]=pt[0];buf[offset+1]=pt[1];buf[offset+2]=pt[2]
 buf[offset+3]=c[0]*factor;buf[offset+4]=c[1]*factor;buf[offset+5]=c[2]*factor
 if(pt.normal)buf.set(pt.normal,offset+6)
 else{buf[offset+6]=x;buf[offset+7]=y;buf[offset+8]=z}
 // The shaders round to recover kind; strip weight is always in [0,.4].
 buf[offset+9]=kind+(pt.stripLight||0);buf[offset+10]=m
 if(pt.uv)buf.set(pt.uv,offset+11)
 offset+=stride
}
if(face.rig)panels.push({rig:face.rig,start:firstSlot,end:offset/stride,first})
if(owner?.mount||accessory)loadRange(loads,motorHost(owner,accessory),firstSlot,offset/stride)
}
const geo=new T.BufferGeometry(),packed=new T.InterleavedBuffer(buf.subarray(0,offset),stride)
geo.setIndex(new T.BufferAttribute(indices,1))
for(let [name,n,k] of [['position',3,0],['col',3,3],['norm',3,6],['info',2,9],['texcoord',2,11]])geo.setAttribute(name,new T.InterleavedBufferAttribute(packed,n,k))
pages.length=0
rangeBounds(indices,buf,stride,0,glassStart,0)
rangeBounds(indices,buf,stride,glassStart,indices.length,1)
// Include the full sweep only in pages carrying a moving panel. Keep all
// other pages eligible for culling while previewing or cancelling a door.
for(const {first,rig} of panels){
 const radius=rig.drawer?rig.reach:Math.max(...outline(rig.closed).map(([x,y])=>Math.hypot(x-rig.x,y-rig.y)))
 for(const page of pages)if(first<page.start+page.count&&first+6>page.start){
  const {min,max}=page.box
  min.x=Math.min(min.x,(rig.drawer?rig.closed[1]:rig.x)-radius)
  min.y=Math.min(min.y,(rig.drawer?rig.closed[2]:rig.y)-radius)
  max.x=Math.max(max.x,(rig.drawer?rig.closed[4]:rig.x)+radius)
  max.y=Math.max(max.y,(rig.drawer?rig.closed[5]:rig.y)+radius)
 }
}
geo.addGroup(0,glassStart,0)
geo.addGroup(glassStart,indices.length-glassStart,1)
if(combined){world.remove(combined);combined.geometry.dispose()}
shadowKey=null
combined=new T.Mesh(geo,material);combined.frustumCulled=false;world.add(combined)
this.light()
},swing(owner,amount){
 if(writeLeaves(panels,owner,amount,combined?.geometry)){
  shadowKey=null;invalidate()
 }
},pose(owner,draft,running){
 if(!writeMotor(walkMotors.get(owner),draft,combined?.geometry))return false
 // Articulated vertices can leave their upload-time bounds.
 if(pages.length){
  const g=combined.geometry,end=g.index.count,glass=pages.find(p=>p.layer)?.start??end
  g.clearGroups()
  g.addGroup(0,glass,0)
  g.addGroup(glass,end-glass,1)
  pages.length=0
 }
 moveLoads(loads,owner,draft,combined.geometry)
 const now=performance.now()
 if(!running||now-lastMotorShadow>=45){shadowKey=null;lastMotorShadow=now}
 invalidate()
 return true
},recolor(changed){
 const {col,info}=combined.geometry.attributes,packed=col.data
 let offset=0
 for(let [points,color,,,,,material] of mesh){
  let end=offset+3*(points.length-2)
  if(changed.has(color))for(let k=offset;k<end;k++){
   const i=combined.geometry.index.array[k]*packed.stride
   for(let j=0;j<3;j++)packed.array[i+col.offset+j]=color[j]/255
   packed.array[i+info.offset+1]=material
  }
  offset=end
 }
 packed.clearUpdateRanges()
 packed.needsUpdate=true
 updateTransfer();updateAtlas();diffuseTex.needsUpdate=true
 bindTextures()
},light(){
for(let i=0,j=0;i<grid.length;i+=3,j+=4){
 for(let k=0;k<3;k++)texels[j+k]=Math.min(255,Math.round(grid[i+k]*85))
 texels[j+3]=sunFloor[i/3]*255
 const dst=j+texels.length/2
 texels[dst]=(1-occlusion[i/3])*255
 texels[dst+1]=sunSeat[i/3]*255
 texels[dst+2]=tableContact[i/3]*255
 texels[dst+3]=0
}
for(const [x,y,z,r,p] of lamps){
 if(z<2100)continue
 const radius=r*.18
 for(let j=Math.max(0,Math.floor((y+500-radius)/50));j<Math.min(230,(y+500+radius)/50);j++){
  for(let i=Math.max(0,Math.floor((x+500-radius)/50));i<Math.min(300,(x+500+radius)/50);i++){
   const d=((i*50-500-x)**2+(j*50-500-y)**2)/radius**2
   const k=texels.length/2+(j*300+i)*4+3
   texels[k]=Math.min(255,Math.max(texels[k],255*p*Math.exp(-4*d)))
  }
 }
}
updateTransfer();updateAtlas();diffuseTex.needsUpdate=true
bindTextures();lightTex.needsUpdate=true
let amb=[sun.level,.79,.44][scene];U.amb.value=amb;U.power.value=+$('power').value
renderer.setClearColor(new T.Color(.68*amb,.81*amb,.9*amb))
},render(w,h,moving){
if(el.width!==w||el.height!==h)renderer.setSize(w,h,false)
let fov=Math.atan(Math.tan(+$('fov').value*PI/360)/Math.max(1,w/h*.58))*360/PI
if(cam.fov!==fov||cam.aspect!==w/h){cam.fov=fov;cam.aspect=w/h;cam.updateProjectionMatrix()}
cam.position.set(X,Y,Z)
cam.lookAt(X+Math.sin(yaw)*Math.cos(pitch)*1000,Y+Math.cos(yaw)*Math.cos(pitch)*1000,Z+Math.sin(pitch)*1000)
U.role.value=role
updateShadow()
mirrors(w,h,moving)
visibleRanges()
if(moving){
 combined.material=depthMaterials;renderer.render(world,cam)
 renderer.autoClear=false;combined.material=movingMaterials
}else combined.material=stillMaterials
renderer.render(world,cam);renderer.autoClear=true
// Compile the movement and depth programs while the first static view is idle.
if(!warmed&&renderer.compileAsync){
 warmed=true
 if(!moving){
  const saved=combined.material
  combined.material=[motion,depthOnly]
  renderer.compileAsync(world,cam).catch(()=>{ /* normal render retries on demand */ })
  combined.material=saved
 }
}
},discard}
}

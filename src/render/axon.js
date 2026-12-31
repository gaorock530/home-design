// Dedicated orthographic pass. Only the decoded assets are shared with the walkthrough.
let plate,plateFailed=false,waitingForPlate
const detailedPlan=p=>({...p,fineRoom:true,fineSofa:true,fineSet:true})
const displayPlan=p=>studio&&!p.modelChoice&&!p.fineRoom&&!p.fineSofa&&!p.fineSet?detailedPlan(p):p
function plateAssets(plan){
 const jobs=requiredBundles(plan).map(loadBundle)
 for(const id of finishIDs(plan.materials))jobs.push(loadMap(id,false))
 if(plan.fineSofa&&plan.visible.fur&&plan.items.some(o=>o.type==='沙发'))jobs.push(loadSofa())
 return Promise.all(jobs)
}
function axon(pen,w,h,s,d,ca,sa,cp,sp){
 const note=$('qualityNote')
 try{
  if(!plateFailed&&!plate){
   const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true})
   if(gl&&window.THREE){
    plate=createPlate(canvas,gl)
   }
   else plateFailed=true
  }
  if(plate&&!plate.gl.isContextLost())return plate.paint(pen,w,h,s,d,ca,sa,cp,sp)
 }catch(error){
  console.warn('轴测精细绘制不可用',error)
  plateFailed=true;plate=null
 }
 note.textContent='兼容轴测 · 简化模型'
 return null
}
function createPlate(canvas,gl){
 const T=THREE,renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true})
 const world=new T.Scene(),camera=new T.OrthographicCamera(),ray=new T.Raycaster()
 const sky=new T.HemisphereLight(0xfff9f4,0xdfbea2,1.85),key=new T.DirectionalLight(0xffedce,2)
 sky.position.set(0,0,1)
 key.target.position.set(6900,5150,0)
 key.castShadow=true
 key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-9200,right:9200,top:9200,bottom:-9200,near:100,far:44000})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.bias=-.00013;key.shadow.normalBias=5
 renderer.debug.onShaderError=()=>{throw Error("轴测着色失败")}
 const panels=[]
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 world.add(sky,key,key.target)
 const field=new T.DataTexture(new Uint8Array(300*230*4),300,230)
 field.magFilter=field.minFilter=T.LinearFilter
 const mask=document.createElement('canvas')
 mask.width=300;mask.height=230
 const brush=mask.getContext('2d',{willReadFrequently:true})
 const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 const uniforms={bouncePower:{value:1},fieldMap:{value:field},power:{value:1},gloss:{value:1},finishMap:{value:[]},repeatMM:{value:[]}}
 surface.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='attribute vec4 finish; varying vec4 style; varying vec3 xyz; varying vec3 axis;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nstyle=finish; xyz=position; axis=normal;')
  shader.fragmentShader=`
   varying vec4 style;
   varying vec3 xyz,axis;
   uniform sampler2D fieldMap,finishMap[4];
   uniform vec3 repeatMM[4];
   uniform float power,gloss,bouncePower;
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec4 roomField=texture2D(fieldMap,(xyz.xy+525.)/vec2(15000.,11500.));
   vec3 n=abs(axis);
   vec2 plane=n.z>.68?xyz.xy:vec2(n.x>n.y?xyz.y:xyz.x,xyz.z);
   float grain=1.;
   ${[0,1,2,3].map(j=>`{
    if(abs(style.x-float(${j}))<.4){
     vec3 info=repeatMM[${j}];
     vec3 texel=texture2D(finishMap[${j}],plane/info.xy).rgb;
     grain=clamp(dot(texel,vec3(.299,.587,.114))*info.z,.56,1.45);
    }
   }`).join('')}
   diffuseColor.rgb*=mix(1.,grain,style.x==1.?1.:.62);
   if(style.y>0.){
    vec2 gap=abs(fract(xyz.xy/style.yz+.5)-.5)*style.yz;
    vec2 unit=max(fwidth(xyz.xy),vec2(1.));
    diffuseColor.rgb*=1.-.23*(1.-smoothstep(1.,max(2.,.7*min(unit.x,unit.y)),min(gap.x,gap.y)));
   }
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=abs(style.w);
  `).replace('#include <opaque_fragment>',`
   vec3 light=roomField.rgb*2.;
   float nearFloor=1.-smoothstep(20.,470.,xyz.z);
   outgoingLight+=(gloss-1.)*reflectedLight.directSpecular;
   float contact=mix(1.,roomField.a,nearFloor*(.8+.2*abs(axis.z)));
   vec3 reflected=light*light*contact;
   outgoingLight*=reflected;
   float ground=clamp(.5-.5*axis.z,0.,1.);
   outgoingLight+=diffuseColor.rgb*reflected*ground*vec3(.115,.088,.065)*bouncePower;
   if(style.w>0.&&style.w<.5){
    float edge=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    outgoingLight+=reflected*gloss*(.5-style.w)*(.035+.26*edge*edge)*vec3(.8,.9,1.);
   }
   if(style.w<0.)outgoingLight+=diffuseColor.rgb*power;
   #include <opaque_fragment>
  `)
 }
 let solid,picks,boxes,stamp,revision=-1,cutAngle
 const clips=[]
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();draw()})
 canvas.addEventListener('webglcontextrestored',()=>{boxes=null;revision=-1;draw()})
 function prepare(){
  const plan=detailedPlan(snapshot())
  const packs=requiredBundles(plan)
  const sofa=plan.visible.fur&&items.some(o=>o.type==='沙发')
  const patterns=finishIDs(pref)
  const missing=packs.some(k=>!bundles[k].asset&&!bundles[k].failed)||sofa&&!sofaAsset&&!sofaFailed||
    patterns.some(id=>!textureCache.get(id)?.images[0]&&!unavailableMaps.has(id))
  if(missing){
   if(!waitingForPlate){
    viewLoad.show('正在加载精细模型')
    waitingForPlate=plateAssets(plan).finally(()=>{
     waitingForPlate=null
     if(!active&&!entering&&mode!==1)draw()
    })
   }
   return null
  }
  $('qualityNote').textContent=packs.some(k=>bundles[k].failed)||sofa&&sofaFailed?'部分模型使用简化外形':
    patterns.some(id=>!textureCache.get(id)?.images[0])?'部分纹理使用底色':''
  return furnitureModels(plan)
 }
 const motors=new Map(),loads=new Map()
 function rebuild(){
  const models=prepare()
  if(!models)return false
  motors.clear();loads.clear()
  const palette=M.P.map(rgb)
  clips.length=0;cutAngle=null
  panels.length=0
  const xyz=[],norm=[],style=[],tints=[],indices=[],ranges=[]
  const maps=patterns.map((_,i)=>patternAt(i))
  uniforms.finishMap.value=maps.map(m=>textureCache.get(m.id)?.images[0]||null)
  uniforms.repeatMM.value=maps.map(m=>new T.Vector3(m.width,m.height,255/m.mean))
  brush.clearRect(0,0,300,230)
  brush.shadowColor='#000';brush.shadowBlur=4
  brush.fillStyle='#000'
  function contact(ring){
   brush.beginPath()
   for(const [x,y] of ring)brush.lineTo((x+500)/50,(y+500)/50)
   brush.closePath();brush.fill()
  }
  const tintsByRGB=new Map()
  function batch(id,side,m,color,points,index,pitch=0,pitchY=0){
   const start=xyz.length/3,b=M.B[id]
   if(b?.rig)panels.push({rig:b.rig,start,end:start+points.length})
   if(b?.owner?.mount||b?.accessory)loadRange(loads,motorHost(b.owner,b.accessory),start,start+points.length)
   const cloth=[8,11,13,32,38].includes(m),wood=[2,6,9,31].includes(m)
   const map=wood?1:cloth?3:m===0?2:m===26||m===27||m===25&&!plainTile(pitch===tileSize(25)?25:pitch)?0:-1
   const texture=uniforms.finishMap.value[map]?map:-1
   const rough=m===16||m===46?-.5:[34,39,40,43,45,47].includes(m)?.23:m===44?.25:m===33?.39:m===36?.44:cloth?.94:wood?.57:.72
   let tint=tintsByRGB.get(color)
   if(!tint){
    tint=new T.Color().setRGB(color[0]/255,color[1]/255,color[2]/255,T.SRGBColorSpace)
    tintsByRGB.set(color,tint)
   }
   for(const v of points){
    const ao=v.occlusion??1
    xyz.push(v[0],v[1],v[2]);norm.push(v.normal[0],v.normal[1],v.normal[2]);style.push(texture,pitch,pitchY,rough)
    tints.push(tint.r*ao,tint.g*ao,tint.b*ao)
   }
   for(const n of index)indices.push(start+n)
   ranges.push({end:indices.length/3,id,side})
  }
  const ids=new Map(M.B.map((b,i)=>[b,i]))
  const modeled=new Set(),ornaments=new Set()
  const nested=M.B.filter(b=>b.source?.unit&&models.has(b.source.unit.type))
  const instances=nested.map(b=>({o:embeddedPiece(b),boxes:[b]}))
  if($('fur').checked)for(const {o,boxes} of placed.concat(instances)){
   const parts=models.get(o.type)
   if(!parts||!boxes.length||usesProxy(o)||!boxes.some(visible))continue
   const id=ids.get(boxes.find(b=>!b.accessory)||boxes[0]),[sx,sy,sz]=scaleFactors(o)
   const origin=kit.get(o.type),[c,s]=turnVec(1,0,o.r)
   const dz=boxes[0].source.unit?boxes[0][3]-origin.z:boxes[0].dz
   modelParts(models,palette,o.type,parts,o,false,(points,index,tint,mat,strip,part)=>{
    trackMotor(motors,o,part,xyz.length/3,boxes[0].dz)
    for(const v of points){
     const x=(v[0]-origin.x)*sx,y=(v[1]-origin.y)*sy
     v[0]=o.x+c*x-s*y;v[1]=o.y+s*x+c*y
     v[2]=scaledZ(o,v[2],dz)
     const n=v.normal,nx=n[0]/sx,ny=n[1]/sy
     n[0]=c*nx-s*ny;n[1]=s*nx+c*ny;n[2]/=sz
    }
    batch(id,0,mat,tint,points,index)
   })
   modeled.add(o)
   if(!boxes[0].source.unit&&elevation(o)<320){
    if(o.type===g513||products.get(o.type)?.rise){
     for(const b of boxes)if(b[3]<110)contact(outline(b))
    }else contact(outline(footprint(o)))
   }
  }
  const order=[0,1,2,0,2,3]
  M.B.forEach((b,id)=>{
   let [name,,,z,,,top,m]=b
   const wall=name.startsWith('墙体/'),floor=b.patch||name.startsWith('地面/')
   if(!visible(b)||name.startsWith('房门/')&&!$('door').checked)return
   if(b.source?.unit&&models.has(b.source.unit.type))return
   if(modeled.has(b.owner)&&(!b.accessory||/枕|被|毯/.test(b.accessory))&&!(b.owner.type==='茶几'&&b.source[3]>=410))return
   const value=b.customDecor&&accessories.get(b.accessory).value
   if(value&&!value.replica&&models.has(value.type)){
    if(!ornaments.has(b.accessory)){
     ornaments.add(b.accessory)
     const origin={x:0,y:0,z:0,value}
     modelParts(models,palette,value.type,models.get(value.type),null,true,(points,index,tint,mat)=>{
      for(const v of points){
       ;[v[0],v[1],v[2]]=transformPoint(origin,...v)
       ;[v.normal[0],v.normal[1]]=rotated(v.normal[0],v.normal[1],0,0,value.angle)
      }
      batch(id,0,mat===16&&!value.power?7:mat,tint,points,index)
     })
    }
    return
   }
   const q=outline(b)
   const cap=wall&&top>1500
   const section=mode!==2&&(cap||/^(窗框|房门|玻璃)/.test(name)&&top>1500)
   if(section)top=1500
   if(/衣柜|移门柜|收纳柜|转角柜/.test(name))top=Math.min(top,1450)
   if(z>=top||z>=2600&&!(mode===2&&wall))return
   const start=xyz.length
   if(!floor&&z<140&&top>160)contact(q)
   function face(points,normal,side,cut=false){
    const key=side?wallKey(b,sides[side-1]):floor&&normal[2]?name:null
    const look=key&&surfaceCatalog.has(key)?surfaceLook(key):null
    const tint=cut||floor&&normal[2]===0?[53,54,58]:look?rgb(look.color):palette[m]
    const mat=cut?4:b.owner?.mat&&m>=29?30+b.owner.mat:m
    for(const v of points)v.normal=normal
    batch(id,side,mat,tint,points,order,look?.pitch,look?.pitchY)
   }
   face(q.map(p=>[p[0],p[1],top]),[0,0,1],0,cap)
   if(!b.patch&&m!==5)for(let j=0;j<4;j++){
    const a=q[j],b=q[(j+1)%4],x=b[0]-a[0],y=b[1]-a[1],len=Math.hypot(x,y)||1
    face([[...a,z],[...b,z],[...b,top],[...a,top]],[y/len,-x/len,0],wall?[1,4,2,3][j]:0)
   }
   if(section)for(let k=start+2;k<xyz.length;k+=3)if(xyz[k]===top)clips.push({k,z})
  })
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',xyz,3],['normal',norm,3],['color',tints,3],['finish',style,4]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(indices)
  if(solid){world.remove(solid);solid.geometry.dispose()}
  solid=new T.Mesh(g,surface)
  // One mesh contains the whole floor. Its static bounds also enclose
  // moving furniture, so no full vertex scan on initial draw or picking.
  g.boundingSphere=new T.Sphere(new T.Vector3(6900,5150,1200),16000)
  solid.castShadow=solid.receiveShadow=true
  world.add(solid)
  picks=ranges
  boxes=M.B
  revision=-1
 }
 // Update only the top edges on release. Keep the mesh stable during a drag.
 function section(ca,sa){
  if(cutAngle===a||drag&&cutAngle!==null)return
  cutAngle=a
  const position=solid.geometry.attributes.position
  const v=position.array
  for(const {k,z} of clips){
   const depth=(v[k-2]-6900)*sa+(v[k-1]-5150)*ca
   v[k]=Math.max(z,clamp(1210+depth*.092,760,1500))
  }
  position.needsUpdate=true
  renderer.shadowMap.needsUpdate=true
 }
 function relight(){
  const dst=field.image.data,ao=brush.getImageData(0,0,300,230).data
  const weight=.54*(pref.contact??100)/100
  for(let i=0,k=0;i<dst.length;i+=4,k+=3){
   for(let l=0;l<3;l++)dst[i+l]=Math.min(255,Math.round(127*grid[k+l]))
   dst[i+3]=255-ao[i+3]*weight
  }
  field.needsUpdate=true
  uniforms.power.value=+$('power').value/100
  uniforms.gloss.value=(pref.reflection??100)/100
  uniforms.bouncePower.value=(pref.bounce??100)/100
  sky.intensity=1.37+.4*uniforms.bouncePower.value
  key.position.copy(key.target.position).addScaledVector(new T.Vector3(sun.x,sun.y,Math.max(.32,sun.z)).normalize(),20000)
  key.intensity=scene?.85:2.7*sun.day*sun.beam*(pref.daylight??100)/100
  key.color.set(scene?0xffbd7a:0xfff1de)
  renderer.shadowMap.needsUpdate=true
  revision=lightRevision
 }
 function pick(x,y){
  ray.setFromCamera({x,y},camera)
  const [first]=ray.intersectObject(solid)
  if(first)return picks.find(r=>r.end>first.faceIndex)
 }
 function paint(pen,w,h,s,d,ca,sa,cp,sp){
  const next=JSON.stringify([mode,surfaces,patterns.map((_,i)=>patternAt(i)),pref.pattern0,pref.hideRug,tileSize(25),tileSize(26),tileSize(25,'Y'),tileSize(26,'Y'),M.P,$('fur').checked,$('fixtures').checked,$('door').checked])
  if(boxes!==M.B||stamp!==next){
   if(rebuild()===false)return 'loading'
   stamp=next
  }
  section(ca,sa)
  if(revision!==lightRevision)relight()
  if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
  const center=new T.Vector3(6900,5150,600)
  camera.position.copy(center).addScaledVector(new T.Vector3(-sa*cp,-ca*cp,sp),24000)
  camera.up.set(sa*sp,ca*sp,cp);camera.lookAt(center)
  Object.assign(camera,{left:(-w/2-dx*d)/s,right:(w/2-dx*d)/s,top:(h/2+dy*d)/s,bottom:(-h/2+dy*d)/s,near:10,far:48000})
  camera.updateProjectionMatrix()
  renderer.render(world,camera)
  pen.drawImage(canvas,0,0)
  return pick
 }
 let lastMotorShadow=-Infinity
 // The overview has already copied this framebuffer to its visible 2D
 // canvas. Borrow a corner for previews without resizing or a third context.
 function preview(ctx,scene,camera){
  const width=Math.min(576,canvas.width,2*canvas.height),height=Math.floor(width/2)
  if(!height)return
  renderer.setViewport(0,0,width,height)
  renderer.setScissor(0,0,width,height)
  renderer.setScissorTest(true)
  renderer.shadowMap.enabled=false
  try{
   renderer.render(scene,camera)
   ctx.drawImage(canvas,0,canvas.height-height,width,height,0,0,576,288)
  }finally{
   renderer.shadowMap.enabled=true
   renderer.setScissorTest(false)
   renderer.setViewport(0,0,canvas.width,canvas.height)
  }
 }
 function swing(owner,amount){
  if(writeLeaves(panels,owner,amount,solid?.geometry)){
   renderer.shadowMap.needsUpdate=true
   draw()
  }
 }
 return {gl,paint,preview,renderer,swing,pose(owner,draft,running){
  if(!writeMotor(motors.get(owner),draft,solid?.geometry))return false
  moveLoads(loads,owner,draft,solid.geometry)
  const now=performance.now()
  if(!running||now-lastMotorShadow>=45){
   renderer.shadowMap.needsUpdate=true;lastMotorShadow=now
  }
  draw()
  return true
 }}
}

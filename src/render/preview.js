// Share one small offscreen renderer between the catalogue and property sheet.
// No animation loop: revision checks discard late results after a selection change.
let productRenderer,previewScene,previewObject,previewCamera
function previewCanvas(id,before){
 const el=document.createElement('canvas')
 el.style.cssText='position:static;width:100%;height:auto;filter:none'
 el.width=576;el.height=288;el.id=id;el.className='productView';el.hidden=true
 el.tabIndex=0;el.setAttribute('role','img')
 el.title='左右拖动或按方向键旋转预览'
 let start,angle
 el.onpointerdown=e=>{
  start=e.clientX;angle=el.turn;el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{
  if(el.hasPointerCapture(e.pointerId)){el.turn=angle+(e.clientX-start)*.018;el.paint()}
 }
 el.onkeydown=e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  e.preventDefault();e.stopPropagation();el.turn+=e.key==='ArrowLeft'?-.25:.25;el.paint()
 }
 before.before(el)
 return el
}
function productPreview(el,o){
 const type=o?.type
 const key=products.has(type)&&Object.keys(bundles).find(k=>Object.values(bundles[k].names).includes(type))
 const token=el.revision=(el.revision||0)+1
 el.hidden=!key
 if(!key)return
 if(el.product!==type){el.turn=-.46;el.product=type}
 const ctx=el.getContext('2d'),pack=bundles[key]
 const size=dimensions(o)
 el.setAttribute('aria-label',type+' · '+size.join(' × ')+' mm · '+el.title)
 const paint=()=>{
  if(token!==el.revision||!el.closest('dialog').open)return
  ctx.clearRect(0,0,576,288)
  if(!pack.asset){
   ctx.fillStyle='#eff6f4';ctx.font='24px sans-serif';ctx.textAlign='center'
   ctx.fillText(pack.failed?'模型暂不可用':'正在载入模型…',288,145)
   if(!pack.request)loadBundle(key)
   if(!pack.failed)pack.request.then(paint)
   return
  }
  if(productRenderer===undefined&&plate&&!plate.gl.isContextLost()){
   productRenderer=plate.renderer
   productRenderer.domElement.addEventListener('webglcontextlost',()=>{
    productRenderer=undefined;previewObject=null
   },{once:true})
  }
  if(productRenderer===undefined){
   const canvas=document.createElement('canvas'),gl=window.THREE&&canvas.getContext('webgl2',{alpha:true,antialias:true})
   productRenderer=gl?new THREE.WebGLRenderer({canvas,context:gl,alpha:true}):null
   if(gl){
    productRenderer.setSize(576,288,false)
    canvas.addEventListener('webglcontextlost',()=>{productRenderer=null;previewObject=null})
   }
  }
  const models=pack.asset,parts=models.get(type)
  const [w,d,h]=size,span=Math.max(w,d,h)
  const tilt=type===fittingNames.Bowl?.82:.37
  const range=deskRange(type,w),lifting=range&&h>=range[0]&&h<=range[1]
  const scale=Math.min(511/(w*Math.abs(Math.cos(el.turn))+d*Math.abs(Math.sin(el.turn))),
   252/(Math.cos(tilt)*Math.max(h,range?.[1]||0)+Math.sin(tilt)*(d*Math.abs(Math.cos(el.turn))+w*Math.abs(Math.sin(el.turn)))))
  function geometry(emit,neutral=false){
   const local={...o,x:0,y:0,r:0},k=kit.get(type)
   const sx=w/k.w,sy=d/k.h
   modelParts(models,[],type,parts,local,false,(points,index,color,mat,strip,part)=>{
    for(const p of points){
     const y=(p[1]-k.y)*sy
     p[0]=(p[0]-k.x)*sx;p[1]=neutral?p[2]:scaledZ(local,p[2],0)-h/2;p[2]=-y
    }
    emit(points,index,color,mat,part)
   })
  }
  if(!productRenderer){
   // Draw the very same triangles in painter order on software-only machines.
   const faces=[],c=Math.cos(el.turn),s=Math.sin(el.turn),a=Math.cos(tilt),b=Math.sin(tilt)
   geometry((points,index,color)=>{
    const screen=points.map(([x,y,z])=>{
     const depth=c*z-s*x
     return [288+scale*(x*c+z*s),144-scale*(y*a-depth*b),depth*a+y*b]
    })
    for(let i=0;i<index.length;i+=3){
     const v=screen[index[i]],u=screen[index[i+1]],t=screen[index[i+2]]
     if((u[0]-v[0])*(t[1]-v[1])>(u[1]-v[1])*(t[0]-v[0]))continue
     const p=points[index[i]],n=p.normal
     const light=p.occlusion*(.79+.31*n[2]-.14*n[0])
     faces.push([v[2]+u[2]+t[2],v,u,t,'rgb('+color.map(q=>Math.round(q*light)).join(',')+')'])
    }
   })
   for(const [,a,b,c,color] of faces.sort((x,y)=>x[0]-y[0])){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.fill()
   }
   return
  }
  const T=THREE
  // Keep the desk mesh and materials while the height slider moves.
  const wood=patternAt(1),grain=textureCache.get(wood.id)?.images[0]
  const sofa=type===g513
  const shape=sofa?JSON.stringify([type,w,h,o.mat,o.tint]):lifting?JSON.stringify([type,w,d,o.mat,o.tint,stripLevel(o),wood.id,!!grain]):paint
  if(previewObject?.shape!==shape){
   if(previewObject)for(const m of previewObject.children){m.geometry.dispose();m.material.dispose()}
   previewScene=new T.Scene()
   previewObject=new T.Group();previewObject.shape=shape
   const lamp=new T.DirectionalLight(0xfff3df,2.5)
   lamp.position.set(-3,5,4)
   const rim=new T.DirectionalLight(0xe7ebff,2.2)
   rim.position.set(2,3,-4)
   previewScene.add(previewObject,lamp,rim,new T.HemisphereLight(0xf2faff,0xe1d7cd,1.65))
   geometry((points,index,color,mat,part)=>{
    const geo=new T.BufferGeometry(),count=points.length
    const pos=new Float32Array(count*3),normal=new Float32Array(count*3),tints=new Float32Array(count*3)
    const map=mat===31&&grain?grain:null,uv=map&&new Float32Array(count*2)
    const linear=color.map(v=>(v/255)**2.2*(map?255/wood.mean:1))
    for(let i=0,j=0;i<count;i++,j+=3){
     const p=points[i]
     pos[j]=p[0];pos[j+1]=p[1];pos[j+2]=p[2]
     normal[j]=p.normal[0];normal[j+1]=p.normal[2];normal[j+2]=-p.normal[1]
     if(map){uv[2*i]=p[0]/wood.width;uv[2*i+1]=-p[2]/wood.height}
     tints[j]=linear[0]*p.occlusion;tints[j+1]=linear[1]*p.occlusion;tints[j+2]=linear[2]*p.occlusion
    }
    for(const [name,array] of [['position',pos],['normal',normal],['color',tints]])
     geo.setAttribute(name,new T.BufferAttribute(array,3))
    if(map)geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    if(sofa)geo.userData.part=part
    if(lifting)geo.userData.height=Float32Array.from(points,p=>p[1])
    geo.setIndex(new T.BufferAttribute(index,1))
    const material=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,metalness:[34,39].includes(mat)?.42:.08,
     roughness:mat===33?.43:mat===47?.24:.39,emissive:mat===46?new T.Color(...color.map(v=>v/255)):0})
    // The preview camera always frames the whole product. Reuse one
    // enclosing sphere instead of scanning each moving part after every pose.
    if(sofa||lifting)geo.boundingSphere=new T.Sphere(new T.Vector3(),Math.max(span,1800)*2)
    previewObject.add(new T.Mesh(geo,material))
   },lifting)
   // Avoid waiting on a second WebGL program in the first motor frame.
   if(productRenderer.compileAsync&&(sofa||lifting)){
    previewObject.warming=productRenderer.compileAsync(previewScene,new T.Camera())
     .catch(()=>{ /* synchronous render remains available */ })
   }
  }
  if(previewObject.warming){
   const object=previewObject
   ctx.fillStyle='#eff6f4';ctx.font='24px sans-serif';ctx.textAlign='center'
   ctx.fillText('准备模型预览…',288,145)
   object.warming.then(()=>{
    object.warming=null
    if(token===el.revision&&object===previewObject)el.paint()
   })
   return
  }
  if(sofa&&previewObject.pose!==paint){
   const rig=sofaRig(o),v=[],n=[]
   // Keep vertices in the seat frame. Translate the envelope as a whole
   // so one moving footrest doesn't invalidate every cushion.
   const pose=sofaPose(o),{depth,offset}=sofaSpan(pose),ratio=d/depth
   const prev=previewObject.channels
   for(const mesh of previewObject.children){
    const g=mesh.geometry,part=g.userData.part
    mesh.position.z=-offset*ratio
    const channel=part.back?part.back+1:part.rest-1
    if(prev&&Math.abs(previewObject.ratio-ratio)<1e-8&&pose[channel]===prev[channel])continue
    const {position,normal}=g.attributes,joint=rig(part)
    for(let i=0;i<position.count;i++){
     joint(i*3,v,n)
     position.setY(i,(v[2]/970-.5)*h);position.setZ(i,offset*ratio-v[1]*d/1030)
     normal.setY(i,n[2]*970/h);normal.setZ(i,-n[1]*1030/d)
    }
    position.needsUpdate=normal.needsUpdate=true
   }
   previewObject.channels=pose.slice();previewObject.ratio=ratio
   previewObject.pose=paint
  }
  if(lifting&&previewObject.height!==h){
   for(const {geometry:g} of previewObject.children){
    const attr=g.attributes.position
    g.userData.height.forEach((z,i)=>attr.setY(i,z+(h-750)*liftFraction(z)-h/2))
    attr.needsUpdate=true
   }
   previewObject.height=h
  }
  previewObject.rotation.y=el.turn
  const camera=previewCamera??=new T.OrthographicCamera(-288,288,144,-144,1,span*6)
  camera.far=span*6
  camera.zoom=scale;camera.updateProjectionMatrix()
  camera.position.set(0,span*3*Math.sin(tilt),span*3*Math.cos(tilt));camera.lookAt(0,0,0)
  if(productRenderer===plate?.renderer)plate.preview(ctx,previewScene,camera)
  else{
   productRenderer.render(previewScene,camera)
   ctx.drawImage(productRenderer.domElement,0,0)
  }
 }
 el.paint=()=>{cancelAnimationFrame(el.frame);el.frame=requestAnimationFrame(paint)}
 el.paint()
}

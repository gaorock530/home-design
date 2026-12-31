// Fixed Blender export: identity nodes, Y up, metres, dense triangle primitives and packed PNGs.
let sofaAsset,sofaRequest,sofaFailed=false
const setNames={Lounge:'单椅',Coffee:'茶几',Dining:'餐桌'}
const setTypes=Object.values(setNames)
const roomNames={Bed:'主卧大床',Chair:'餐椅1',Cabinet:'玄关柜',Lantern:'餐桌纸灯'}
const productNames={Kawai:piano,AutoFull:gaming}
const atelierNames={Console:'电视柜',Spot:'筒灯',Linear:'线性灯',Shelf:'层板',Drape:'窗帘'}
const studioNames={Bedlight:'床头灯',Night:'主卧床头柜北',Plant:'绿植',Books:'书籍',Frame:'装饰画',Cushion:'靠枕',Flush:'吸顶灯'}
const decorNames={Floor:'落地灯',Desk:'台灯',Drop:'吊灯',Vessel:'陶瓷花器',Plate:'餐盘',Sculpture:'艺术摆件'}
const bundles={
 activeSet:{file:'Active',names:activeNames},
 fittings:{file:'Fittings',names:fittingNames},
 recliners:{file:'G513',names:reclineNames},
 family:{file:'FamilyPlus',names:familyNames},
 services:{file:'Services',names:{North:'北橱柜',West:'西橱柜',South:'南橱柜',Vanity:'主卫洗手台',Guest:'公卫洗手台',
  Sink:'厨房水槽',Basin:'主卫盆',Wash:'公卫盆',Hob:'厨房灶具',Washer:'洗衣机',WC:'主卫坐便器',Toilet:'公卫坐便器',Shower:'主卫花洒',Spray:'公卫花洒'}},
 salon:{file:'SalonFine',names:salonNames},
 atelier:{file:'Atelier',names:atelierNames},
 studio:{file:'Studio',names:studioNames},
 decor:{file:'Decor',names:decorNames},
 set:{file:'Furniture',names:setNames},
 room:{file:'Residence',names:roomNames},
 products:{file:'Products',names:productNames}
}
function requiredBundles(plan){
 const keys=[]
 for(const key of ['decor','studio','atelier']){
  const types=Object.values(bundles[key].names)
  const needs=p=>p&&types.includes(p.type)&&
   (decorTypes[p.type][3]?plan.visible.fixtures:plan.visible.fur)
  if(plan.dress?.added.some(needs)||Object.values(plan.dress?.overrides||{}).some(needs)||
   plan.items.some(o=>o.decor&&Object.values(o.decor).some(needs))||
   key==='atelier'&&plan.fineRoom&&plan.visible.fur&&plan.items.some(o=>o.type==='电视柜')||
   key==='studio'&&plan.fineRoom&&plan.visible.fur&&plan.items.some(o=>o.type.includes('床头柜')))keys.push(key)
 }
 if(plan.fineRoom&&(plan.visible.fur||plan.visible.fixtures&&plan.theme===0))keys.push('room')
 if(plan.visible.fur){
  if(plan.fineSet&&plan.items.some(o=>setTypes.includes(o.type)))keys.push('set')
  const appliances=plan.items.flatMap(o=>o.type==='定制橱柜'?cabinetSpec(o).bays:[])
  if(appliances.includes('燃气灶')||plan.items.some(o=>kit.get(o.type)?.service))keys.push('services')
  if(plan.items.some(o=>o.type===piano||o.type===gaming))keys.push('products')
  if(plan.items.some(o=>Object.values(salonNames).includes(o.type)))keys.push('salon')
  for(const key of ['family','activeSet','fittings','recliners']){
   const types=Object.values(bundles[key].names)
   if(plan.items.some(o=>types.includes(o.type))||appliances.some(name=>types.includes(inserts[name]?.[0])))keys.push(key)
  }
 }
 return keys
}
async function decodeFurniture(buffer,pack=null){
 const view=new DataView(buffer),u32=i=>view.getUint32(i,true)
 if(u32(0)!==0x46546c67||u32(4)!==2||u32(8)!==buffer.byteLength||u32(16)!==0x4e4f534a)throw Error('GLB')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,u32(12))))
 const start=28+u32(12)
 if(u32(start-4)!==0x004e4942||!doc.meshes.length)throw Error('BIN')
 function array(id,size){
  const a=doc.accessors[id],b=doc.bufferViews[a.bufferView]
  const Type=size===1||size===4?Uint16Array:Float32Array
  if(b.byteStride||a.componentType!==(Type===Uint16Array?5123:5126)||a.type!==[null,'SCALAR','VEC2','VEC3','VEC4'][size])throw Error('accessor')
  return new Type(buffer,start+(b.byteOffset||0)+(a.byteOffset||0),size*a.count)
 }
 const tags={Leather:36,Welt:37,Twill:38,Bronze:39,Linen:32,Oak:31,Walnut:31,Brass:39,Fabric:32,Cord:32,Stone:27,
  Leaf:7,Sage:7,Clay:27,Paper:7,Pillow:32,Duvet:32,Throw:32,Shade:16,Piano:40,Keys:41,Ebony:42,Nappa:33,Ceramic:43,Slate:44,Seat:33,Pad:35,Trim:39,Steel:34,Enamel:43,Glass:44,Panel:31,Black:44,Mirror:45,Porcelain:43,Cobalt:34,Putty:35,Light:16,Birch:31}
 const parts=doc.meshes.map(({name,primitives:[p]})=>{
  const material=doc.materials[p.material],tag=tags[material.name],a=p.attributes
  const contact=array(a.COLOR_0,4),pos=array(a.POSITION,3),norm=array(a.NORMAL,3),index=array(p.indices,1)
  const uv=a.TEXCOORD_0==null?null:array(a.TEXCOORD_0,2)
  for(let i=0;i<index.length;i++)if(3*index[i]>=pos.length)throw Error('primitive')
  if(!tag||index.length%3||norm.length!==pos.length||
    ((tag===36||tag===38)&&uv?.length!==pos.length*2/3))throw Error('primitive')
  const color=(material.pbrMetallicRoughness.baseColorFactor||[1,1,1]).slice(0,3).map(v=>255*v**(1/2.2))
  const rest=name.endsWith('-Left')?1:name.endsWith('-Right')?2:0
  const back=name.endsWith('-BackL')?1:name.endsWith('-BackR')?2:0
  return {pos,norm,index,uv,tag,color,contact,rest,back,type:pack?.[name.split('-')[0]],material:material.name}
 })
 if(pack){
  const types=Object.values(pack)
  const groups=new Map(types.map(type=>[type,[]]))
  for(const part of parts)groups.get(part.type)?.push(part)
  if(types.some(type=>!groups.get(type).length))throw Error('Incomplete furniture pack')
  return groups
 }
 async function texture(ref){
  let image=doc.images[doc.textures[ref.index].source],b=doc.bufferViews[image.bufferView]
  let blob=new Blob([new Uint8Array(buffer,start+b.byteOffset,b.byteLength)],{type:image.mimeType})
  let tex=new THREE.Texture(await createImageBitmap(blob,{colorSpaceConversion:'none'}))
  tex.flipY=false;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.needsUpdate=true
  return tex
 }
 const material=name=>doc.materials.find(m=>m.name===name)
 const [grain,twill]=await Promise.all([texture(material('Leather').normalTexture),texture(material('Twill').pbrMetallicRoughness.baseColorTexture)])
 return {parts,grain,twill}
}
function sofaStatus(){
 const visible=$('fur').checked&&items.some(o=>o.type==='沙发')
 $('sofaInfo').textContent=!active?'进入漫游后查看模型':!visible?'当前未显示沙发':!fineSofa?'无需加载模型':sofaAsset?
  (gpu?'精细模型已就绪':'精细网格 · 兼容材质'):sofaFailed?'模型不可用，已回退轻量版。请检查本机站点和 GLB 文件。':'正在加载精细模型…'
 if(active&&visible&&fineSofa&&sofaFailed)$('engine').textContent='沙发加载失败 · 已回退轻量版'
}
// Several packs can finish in the same frame on local storage.
let furnitureFrame,walkPending
function refreshFurniture(){
 if(furnitureFrame||walkPending)return
 furnitureFrame=requestAnimationFrame(()=>{
  furnitureFrame=0
  if(active)build()
 })
}
function loadSofa(){
 if(!sofaRequest){
  sofaFailed=false;sofaStatus()
  sofaRequest=fetch('assets/Sofa-2800-detail.glb').then(r=>{
   if(!r.ok)throw Error('GLB unavailable')
   return r.arrayBuffer()
  }).then(decodeFurniture).then(asset=>{
   sofaAsset=asset
   if(active&&!entering&&fineSofa)refreshFurniture()
  },()=>{sofaFailed=true}).finally(sofaStatus)
 }
 return sofaRequest
}
function setStatus(){
 const required=requiredBundles(snapshot(true))
 for(const key of ['set','room']){
  const pack=bundles[key]
  $(key+'Info').textContent=!(key==='room'?fineRoom:fineSet)?'':pack.failed?'家具加载失败，已回退轻量版':
   !active||!required.includes(key)?'漫游显示相关家具时加载':pack.asset?
   (key==='set'?'3 款精细家具已就绪':'精细家具已就绪 · 纸灯适用于日式原木'):'正在加载家具…'
 }
 if(['studio','decor','atelier'].some(k=>bundles[k].failed&&required.includes(k)))$('engine').textContent='饰品模型不可用 · 使用简化外形'
 if(required.some(k=>['products','salon','services','family','activeSet','fittings','recliners'].includes(k)&&bundles[k].failed))$('engine').textContent='商品模型不可用 · 使用简化外形'
}
function loadBundle(key){
 const pack=bundles[key]
 if(!pack.request){
  pack.failed=false
  pack.request=fetch('assets/'+pack.file+'-detail.glb').then(r=>{
   if(!r.ok)throw Error('GLB unavailable')
   return r.arrayBuffer()
  }).then(buffer=>decodeFurniture(buffer,pack.names)).then(asset=>{
   pack.asset=asset
   if(active&&!entering&&requiredBundles(snapshot(true)).includes(key))refreshFurniture()
  },()=>{pack.failed=true}).finally(setStatus)
 }
 return pack.request
}
let indirectMap,indirectRequest
function loadIndirect(){
 if(!gpu){
  $('giInfo').textContent='兼容模式使用简化照明'
  return
 }
 if(!indirectRequest){
  const image=new Image()
  image.src='assets/Room-indirect.png'
  indirectRequest=image.decode().then(()=>{
   if(image.width!==192||image.height!==1152)throw Error('Atlas size')
   indirectMap=new THREE.Texture(image)
   indirectMap.minFilter=THREE.LinearFilter;indirectMap.generateMipmaps=false
   indirectMap.needsUpdate=true
   if(!permeability)$('giInfo').textContent='Cycles · 四次漫反射上限 · 日光及当前风格灯光'
  }).catch(()=>{if(!permeability)$('giInfo').textContent='烘焙贴图不可用，已恢复基础照明。'})
 }
 return indirectRequest
}
// One diffuse image and one packed normal-XY / roughness image per finish.
const textureCache=new Map(),pendingMaps=new Map(),unavailableMaps=new Set()
let texturesReady,mapKey
function finishIDs(materials){
 return patterns.map((row,i)=>row[1+Math.max(0,materials['pattern'+i]??0)][0])
}
function loadMap(id,detail){
 const key=id+(detail?'-nr':'')
 if(pendingMaps.has(key))return pendingMaps.get(key)
 const image=new Image()
 image.src='assets/materials/'+key+'.webp'
 const request=image.decode().then(()=>{
  unavailableMaps.delete(key)
  const tex=new THREE.Texture(image)
  tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping
  tex.needsUpdate=true
  if(!textureCache.has(id))textureCache.set(id,{images:[]})
  textureCache.get(id).images[+detail]=tex
 }).catch(()=>{unavailableMaps.add(key);pendingMaps.delete(key)})
 pendingMaps.set(key,request)
 return request
}
async function stageMaps(ids,key){
 const details=gpu?Promise.all([...ids.map(id=>loadMap(id,true)),loadIndirect()]):null
 await Promise.all(ids.map(id=>loadMap(id,false)))
 if(key&&mapKey!==key)return
 if(gpu){
  if(key)refreshTextures()
  await details
 }
 if(!key||mapKey!==key)return
 const missing=ids.filter(id=>{
  const maps=textureCache.get(id)?.images
  return !maps?.[0]||gpu&&!maps[1]
 }).length
 $('textureStatus').textContent=missing?missing+' 组贴图不可用，已使用简化材质。请检查本机站点。':'8 组本地纹理 · 已载入 4 组'+(gpu?' · 法线和粗糙度已启用':' · 兼容底色')
 refreshTextures()
}
function requestMaps(){
 const ids=finishIDs(pref),key=ids.join('/')+Boolean(gpu)
 if(mapKey===key)return
 mapKey=key
 $('textureStatus').textContent=''
 texturesReady=stageMaps(ids,key)
}
function greyMap(image){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const pen=canvas.getContext('2d')
 pen.drawImage(image,0,0,256,256)
 const pixels=pen.getImageData(0,0,256,256).data
 const grey=new Uint8Array(256*256)
 for(let i=0;i<grey.length;i++)grey[i]=(pixels[4*i]*77+pixels[4*i+1]*150+pixels[4*i+2]*29)>>8
 return grey
}
function currentMaps(){
 return patterns.map((_,i)=>{
  const p=patternAt(i),maps=textureCache.get(p.id)
  if(!maps?.images[0])return null
  if(!gpu)maps.grey??=greyMap(maps.images[0].image)
  return {...p,...maps}
 })
}
refreshTextures=()=>{
 requestMaps()
 if(entering)return
 if(active){
  if(gpu)gpu.bind()
  else refreshLight()
  invalidate()
 }else draw()
}
// Low-frequency diffuse transfer on a 100 mm grid. Scatter only within the
// source room, or through the edited wall grid. RGB carries bounced light, alpha carries the broad penumbra.

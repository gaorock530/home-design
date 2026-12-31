const defaultSite=()=>({cloud:15,glass:78,backGlass:78,floor:3,blocks:[]})
let outside=defaultSite()
function validSite(o){
 const within=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b
 return o&&integer(o.cloud,0,100)&&integer(o.glass,0,100)&&integer(o.backGlass,0,100)&&within(o.floor,0,500)&&
  Array.isArray(o.blocks)&&o.blocks.length<=8&&o.blocks.every(b=>b&&within(b.x,-500,500)&&within(b.y,-500,500)&&
  within(b.width,1,250)&&within(b.depth,1,250)&&within(b.height,1,600)&&
  (Math.abs(b.x)-b.width/2>=7.023||Math.abs(b.y)-b.depth/2>=5.21))
}
function neighbors(o){
 return o.blocks.map(b=>[7023+1000*(b.x-b.width/2),5210+1000*(b.y-b.depth/2),-1000*o.floor,
  7023+1000*(b.x+b.width/2),5210+1000*(b.y+b.depth/2),1000*(b.height-o.floor)])
}
function transmission(o,front){
 return (front?o.glass:o.backGlass)/100
}
function skyAccess(o,front){
 let access=1
 for(const b of o.blocks){
  if((b.y<0)!==front)continue
  const d=Math.max(.1,Math.abs(b.y)-b.depth/2-5.21)
  const arc=Math.atan2(b.x+b.width/2,d)-Math.atan2(b.x-b.width/2,d)
  access*=1-.85*arc/Math.PI*Math.sin(Math.atan2(Math.max(0,b.height-o.floor-1.5),d))
 }
 return access*transmission(o,front)
}

let surfaces={},swings={},clearance=800,probe=null
function surfaceOptions(id){return finishes.find(f=>f[1]===id)[2]}
function surfaceLook(key){
 let {id}=surfaceCatalog.get(key),override=surfaces[key]
 let option=override&&surfaceOptions(id)[override.index]
 return {color:override?.tint||option?.[1]||M.P[id],pitch:option?.[2]||(id?tileSize(id):0),pitchY:option?.[2]||(id?tileSize(id,'Y'):0)}
}
const categories={objectDims:'家具',houseDims:'房屋',wallDims:'墙面',glassDims:'玻璃',lightDims:'灯具',doorDims:'门扇'}
const measureKeys=Object.keys(categories)
const readMeasures=data=>Object.fromEntries(measureKeys.map(k=>[k,!!data?.[k]]))
let measurements=readMeasures()
for(const group of document.querySelectorAll('[data-view]'))UI.measures(group,categories)
function syncMeasures(){
 for(let input of document.querySelectorAll('[data-measure]'))input.checked=measurements[input.dataset.measure]
}
function validExtras(p){
 const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
 if(p.measurements!==undefined&&(!record(p.measurements)||!measureKeys.every(k=>
  typeof p.measurements[k]==='boolean'||!['objectDims','houseDims'].includes(k)&&!(k in p.measurements))))return false
 if(p.surfaces!==undefined&&(!record(p.surfaces)||!Object.entries(p.surfaces).every(([key,value])=>{
  let entry=zoneKey(key)?{id:25}:surfaceCatalog.get(key)
  return entry&&record(value)&&integer(value.index,-1,surfaceOptions(entry.id).length-1)&&(value.tint==null||colorCode(value.tint))
 })))return false
 if(p.swings!==undefined&&(!record(p.swings)||!Object.entries(p.swings).every(([key,value])=>key.startsWith('房门/')&&(baseFrames.has(key.slice(3))||key.startsWith('房门/新增·')&&(wallByName.has('墙体/'+key.slice(6))||partitionNames.includes('墙体/'+key.slice(6))))&&integer(value,0,3))))return false
 return (p.clearance===undefined||integer(p.clearance,1,14045))&&
  (p.probe==null||Array.isArray(p.probe)&&p.probe.length===2&&p.probe.every(Number.isFinite)&&getRoom(...p.probe)>=0)
}
function dimensions(o){
 let k=kit.get(o.type)
 return o.size||[k.w,k.h,k.top-k.z]
}
function validSize(size){
 return Array.isArray(size)&&size.length===3&&size.every((n,i)=>Number.isFinite(n)&&n>=1&&n<=(i===2?2800:14045))
}
function scaleFactors(o){
 if(!o.size)return [1,1,1]
 let k=kit.get(o.type)
 return [o.size[0]/k.w,o.size[1]/k.h,o.size[2]/(k.top-k.z)]
}
function liftFraction(z){return Math.min(1,Math.max(0,(z-500)/150))}
function scaledZ(o,z,dz){
 if(!o.size)return z+dz
 const rise=deskRange(o.type,o.size[0])
 if(rise&&o.size[2]>=rise[0]&&o.size[2]<=rise[1])return z+dz+(o.size[2]-750)*liftFraction(z)
 if(o.type===studyDesk&&o.size[2]>=1490&&o.size[2]<=1700)return z+dz+(o.size[2]-1590)*Math.min(1,Math.max(0,(z-80)/520))
 if(o.type===studyChair&&o.size[2]>=790&&o.size[2]<=990)return z+dz+(o.size[2]-890)*Math.min(1,Math.max(0,(z-145)/180))
 if(o.type===gaming&&o.size[2]>=1190&&o.size[2]<=1270){
  return z+dz+(o.size[2]-1230)*Math.min(1,Math.max(0,(z-155)/180))
 }
 let k=kit.get(o.type)
 return k.z+dz+(z-k.z)*o.size[2]/(k.top-k.z)
}

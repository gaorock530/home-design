const planKey='tianqiong.floor2.plan.v1'
const toggles=['persons','fur','fixtures','tag','door']
let modelChoice=false
let pref={},savedText=null,saveTimer,fineSofa=false,fineSet=false,fineRoom=false
const libraryFormat='tianqiong.floor2.plans.v2'
let library=null
function storageStatus(message,warning=false){
 studio?.status(message,warning)
 for(let el of document.querySelectorAll('[data-storage]')){
  if(el.textContent!==message)el.textContent=message
  el.classList.toggle('warning',warning)
 }
 let label=warning?'本地方案 · 请检查':library?'本地方案 · '+library.plans[library.active].name:'本地方案'
 for(let id of ['draftPlan','draftWalk'])if($(id).textContent!==label)$(id).textContent=label
}
let snapEnabled=true
function syncSnap(){
 for(const id of ['snapPlan','snapWalk','snapBoard','snapDecor','batchSnap']){
  UI.pressed($(id),snapEnabled)
  $(id).textContent=snapEnabled?'吸附 · 开':'吸附 · 关'
 }
}

// Keep legacy automatic quality flags byte-for-byte on export. The renderer
// sees the resolved choices even when an old scheme has all three flags off.
function snapshot(display=false){
 const auto=studio&&!modelChoice&&display!==true
 return {format:planKey,...(snapEnabled?{}:{snap:false}),
  ...(dress.ceilings||dress.engineering||dress.services||dress.utilities?.length||Object.keys(dress.prices||{}).length||dress.install||dress.added.length||Object.keys(dress.overrides).length?{dress:structuredClone(dress)}:{}),
  ...(JSON.stringify(outside)!==JSON.stringify(defaultSite())?{outside:structuredClone(outside)}:{}),
  ...(hasChanges(shell)||Object.keys(shell.symbols||{}).length?{shell:structuredClone(shell)}:{}),
  ...(solar?{solar:{...solar}}:{}),...(modelChoice&&!fineSofa&&!fineSet&&!fineRoom?{modelChoice:true}:{}),
  fineSofa:!auto&&fineSofa,fineSet:!auto&&fineSet,fineRoom:!auto&&fineRoom,measurements,speed:$('speed').selectedIndex,fov:+$('fov').value,theme,scene,power:+$('power').value,materials:pref,items,surfaces,swings,clearance,probe,
  people:people.map(q=>q.slice(2)),visible:Object.fromEntries(toggles.map(id=>[id,$(id).checked]))}
}
function store(data){
 try{
  if(localStorage.getItem(planKey)!==savedText){
   storageStatus('其他页面已修改本地方案。请先下载当前备份，再刷新页面。',true);return false
  }
  let text=JSON.stringify(data)
  if(text!==savedText)localStorage.setItem(planKey,text)
  savedText=text;storageStatus('已保存到本机浏览器')
  return true
 }catch{storageStatus('未能保存。请打开「本地方案」下载备份。',true);return false}
}
let syncNetwork
function savePlan(){
 syncNetwork?.()
 clearTimeout(saveTimer);saveTimer=0
 if(!library){
  const data=snapshot()
  if(!store(data))return false
  studio?.record(data)
  return true
 }
 let next=updatedLibrary()
 if(!store(next))return false
 library=next
 studio?.record(next.plans[next.active].data)
 return true
}
function updatedLibrary(){
 // Keep inactive plans detached from the mutable renderer and undo history.
 let next=library?{...library,plans:library.plans.slice()}:{format:libraryFormat,active:0,plans:[]}
 next.plans[next.active]={name:next.plans[next.active]?.name||'初始方案',data:structuredClone(snapshot())}
 return next
}
function validLibrary(p){
 return p.format===libraryFormat&&Array.isArray(p.plans)&&integer(p.active,0,p.plans.length-1)&&
  p.plans.every(v=>typeof v?.name==='string'&&v.name.trim()&&v.name.length<=32&&validPlan(v.data))&&
  new Set(p.plans.map(v=>v.name)).size===p.plans.length
}
function queueSave(){
 clearTimeout(saveTimer);saveTimer=setTimeout(savePlan,180)
}
function flushSave(){if(saveTimer)savePlan()}
window.addEventListener('pagehide',flushSave)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()})
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const colorCode=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)
function validMaterials(p){
 if(!p||typeof p!=='object'||Array.isArray(p))return false
 const keys=new Set(['wetW','wetH','wetP','hideRug','sunHour'])
 if('sunHour' in p&&!integer(p.sunHour,7,18))return false
 for(const [key,[min,max]] of Object.entries(materialRanges)){
  keys.add(key)
  if(key in p&&!integer(p[key],min,max))return false
 }
 if('hideRug' in p&&typeof p.hideRug!=='boolean')return false
 for(let k of ['wetW','wetH','wetP'])if(k in p&&!integer(p[k],+$(k).min,+$(k).max))return false
 for(let [,id,opts] of finishes){
  for(let prefix of ['','color','spec','checked'])keys.add(prefix+id)
  if(id in p&&!integer(p[id],id>=25?0:-1,opts.length-1))return false
  if('color'+id in p&&!colorCode(p['color'+id]))return false
  if('spec'+id in p&&(typeof p['spec'+id]!=='string'||p['spec'+id].length>80))return false
  if('checked'+id in p&&typeof p['checked'+id]!=='boolean')return false
 }
 return Object.keys(p).every(k=>keys.has(k))
}
function validMount(m){
 if(m===undefined)return true
 if(!m||typeof m!=='object')return false
 if(m.kind==='floor')return true
 if(typeof m.name!=='string'||m.name.length>100||![m.u,m.v,m.turn].every(Number.isFinite)||Math.abs(m.turn)>720)return false
 if(m.kind==='table')return integer(m.host,0,199)&&Math.abs(m.u)<=2&&Math.abs(m.v)<=2
 return m.kind==='wall'&&integer(m.side,0,3)&&m.u>=0&&m.u<=1&&m.v>=0&&m.v<=1&&
  (m.lost===undefined||typeof m.lost==='boolean')&&(wallByName.has('墙体/'+m.name)||partitionNames.includes('墙体/'+m.name))
}
function planObjects(list,d){
 return [...list,...(d?.added||[]),...Object.values(d?.overrides||{}),...list.flatMap(o=>Object.values(o.decor||{}))]
}
function chain(p){return p?.group?[p.group,...(p.inside||[])]:[]}
function validLinks(plan){
 const list=plan.items,parents=new Map()
 for(const u of plan.dress?.utilities||[])if(u.link&&list[u.link.host]?.type!==u.link.name)return false
 for(const p of planObjects(list,plan.dress)){
  if(p&&p.inside!==undefined&&(!p.group||!Array.isArray(p.inside)||p.inside.length>15))return false
  let parent=0
  for(const id of chain(p)){
   if(!integer(id,1,1000000)||parents.has(id)&&parents.get(id)!==parent)return false
   parents.set(id,parent);parent=id
  }
  if(p&&p.group!==undefined&&!parent)return false
  let node=p
  for(let i=0;node?.mount?.kind==='table';i++){
   const m=node.mount
   node=list[m.host]
   if(i>=list.length||!node||node.type!==m.name)return false
  }
 }
 return true
}
function validItems(list){
 return Array.isArray(list)&&list.length<=200&&list.every(o=>o&&kit.has(o.type)&&validRecline(o)&&validMemories(o)&&validPresets(o)&&(o.rests===undefined||o.type===g513&&integer(o.rests,0,3))&&(o.strip===undefined||hasStrip(o)&&integer(o.strip,0,100))&&validMount(o.mount)&&
  Number.isFinite(o.x)&&Number.isFinite(o.y)&&getRoom(o.x,o.y)>=0&&
  (o.lift===undefined||Number.isFinite(o.lift)&&o.lift>=0&&o.lift<=1550)&&(o.decor===undefined||validOverrides(o.decor))&&(o.size===undefined||validSize(o.size))&&validCabinet(o)&&Number.isFinite(o.r)&&o.r>=0&&o.r<4&&integer(o.mat,0,5)&&(o.tint==null||colorCode(o.tint)))
}
function validPlan(p){
 return p?.format===planKey&&(p.snap===undefined||typeof p.snap==='boolean')&&(p.dress===undefined||validDress(p.dress))&&(p.outside===undefined||validSite(p.outside))&&(p.shell===undefined||!shellIssue(p.shell))&&(p.solar===undefined||validSolar(p.solar))&&(p.speed===undefined||integer(p.speed,0,2))&&(p.fov===undefined||integer(p.fov,48,92))&&
  (p.modelChoice===undefined||p.modelChoice===true)&&(p.fineRoom===undefined||typeof p.fineRoom==='boolean')&&(p.fineSet===undefined||typeof p.fineSet==='boolean')&&(p.fineSofa===undefined||typeof p.fineSofa==='boolean')&&integer(p.theme,0,2)&&integer(p.scene,0,2)&&integer(p.power,0,150)&&
  validExtras(p)&&validMaterials(p.materials)&&validItems(p.items)&&validLinks(p)&&toggles.every(k=>typeof p.visible?.[k]==='boolean')&&
  Array.isArray(p.people)&&p.people.length===people.length&&p.people.every(q=>Array.isArray(q)&&q.length===2&&
   q.every(Number.isFinite)&&getRoom(...q)>=0)
}
function restorePlan(p,keepView=false){
 if(!keepView){$('speed').selectedIndex=p.speed??0;$('fov').value=p.fov??64}
 snapEnabled=p.snap!==false;syncSnap()
 dress=structuredClone(p.dress||blankDress())
 shell=structuredClone(p.shell||blankShell())
 outside=structuredClone(p.outside||defaultSite())
 solar=p.solar?{...p.solar}:null
 modelChoice=p.modelChoice===true||!!(p.fineSofa||p.fineSet||p.fineRoom)
 fineSofa=!!p.fineSofa;fineSet=!!p.fineSet;fineRoom=!!p.fineRoom
 if(studio&&!modelChoice)fineSofa=fineSet=fineRoom=true
 measurements=readMeasures(p.measurements);syncMeasures()
 surfaces={...p.surfaces};swings=p.swings||{};clearance=p.clearance??800;probe=p.probe??null
 pref=p.materials;items=p.items.map(({type,x,y,r,mat,tint,size,decor,lift,mount,group,inside,strip,rests,recline,memories,presets,cabinet,hang})=>({type,x,y,r,mat,...(cabinet?{cabinet:structuredClone(cabinet)}:{}),...(hang!=null?{hang}:{}),tint:tint??null,...(rests==null?{}:{rests}),...(recline?{recline:recline.slice()}:{}),...(presets?{presets:structuredClone(presets)}:{}),...(memories?{memories:structuredClone(memories)}:{}),...(strip==null?{}:{strip}),...(group?{group}:{}),...(inside?{inside:[...inside]}:{}),...(mount?{mount:{...mount}}:{}),...(lift?{lift}:{}),...(decor?{decor:structuredClone(decor)}:{}),...(size?{size}:{})}))
 people.forEach((q,i)=>{[q[2],q[3]]=p.people[i]})
 for(let id of toggles)$(id).checked=p.visible[id]
 $('stylepick').selectedIndex=p.theme;$('scene').selectedIndex=p.scene;$('power').value=p.power
 palette(p.theme)
 // P22.13 used CAD room ids even on plans with edited walls.
 if(zoneMode()&&dress.ceilings?.some(v=>!v.zone)){
  transferCeilings(zones,true)
  applyPieces();lighting()
 }
 // Migrate saved CAD floor overrides on an already edited P10 shell.
 if(zoneMode()&&!Object.keys(surfaces).some(zoneKey)){
  for(const z of zones){
   const k=rooms[z.source][0]
   if(surfaces[k])surfaces[z.key]=surfaces[k]
  }
 }
}
function loadPlan(){
 try{
  savedText=localStorage.getItem(planKey)
  if(savedText!==null){
   let p=JSON.parse(savedText)
   if(validLibrary(p)){
    library=p;p=structuredClone(p.plans[p.active].data)
   }else if(!validPlan(p))throw Error('invalid plan')
   restorePlan(p);storageStatus('已恢复本机方案');return
  }
  let materials=localStorage.getItem('tianqiong.floor2.materials.v1')
  let layout=localStorage.getItem('tianqiong.layout.v1')
  if(!materials&&!layout){storageStatus('修改后自动保存在此浏览器');return}
  let invalid=false
  if(materials){
   let data
   try{data=JSON.parse(materials)}catch{invalid=true}
   if(validMaterials(data))pref=data
   else invalid=true
  }
  if(layout){
   let saved
   try{saved=JSON.parse(layout)}catch{invalid=true}
   if(validItems(saved)){
    for(let o of saved){
     let old={'沙发':[7222.5,3530],'茶几':[8307.5,3392.5],'单椅':[8295,4862.5]}[o.type]
     if(old&&!o.r&&o.x===old[0]&&o.y===old[1]&&!o.v2){
      let q=items.find(a=>a.type===o.type);o.x=q.x;o.y=q.y
     }
    }
    items=saved
   }else invalid=true
  }
  palette(theme)
  if(invalid)storageStatus('旧方案部分数据无效，已保留可读内容。',true)
  else savePlan()
 }catch{storageStatus('无法读取本地方案，已使用默认值。请检查浏览器存储或导入备份。',true)}
}

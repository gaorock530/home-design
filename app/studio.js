/* src/context.js */
const {rectPoints,outline,rotated,orientedBox,twist,orientHost,cross2,inBox,planarOverlap,traceBox,spanAt}=Footprints
const $=id=>document.getElementById(id),c=$('cv'),ctx=c.getContext('2d'),base=M.P.slice()
const viewLoad=UI.loading($('viewLoad'))

;
/* src/export/collada.js */
const dae=({B,P,ids})=>{
let xml='<?xml version="1.0" encoding="UTF-8"?><COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><created>2026-12-24T00:00:00Z</created><modified>2026-12-24T00:00:00Z</modified><unit name="millimeter" meter="0.001"/><up_axis>Z_UP</up_axis></asset>'
let each=f=>P.map((c,i)=>f(i,c.slice(1).match(/../g).map(s=>(parseInt(s,16)/255).toFixed(4)).join(' '))).join('')
xml+='<library_effects>'+each((i,c)=>'<effect id="e'+i+'"><profile_COMMON><technique sid="common"><lambert><diffuse><color>'+c+' 1</color></diffuse>'+(i==5?'<transparent opaque="A_ONE"><color>1 1 1 1</color></transparent><transparency><float>0.32</float></transparency>':'')+'</lambert></technique></profile_COMMON></effect>')+'</library_effects><library_materials>'+each(i=>'<material id="m'+i+'" name="Finish_'+i+'"><instance_effect url="#e'+i+'"/></material>')+'</library_materials><library_geometries>'
let nodes={},groups={}
for(let b of B)(groups[b[0]]??=[]).push(b)
let i=0
for(let [key,boxes] of Object.entries(groups)){
let [cat,n]=key.split('/'),id='g'+(++i),verts=[],faces={},bind=''
for(const box of boxes){
let [name,x,y,z,a,b,h,m]=box
let j=verts.length/3
if(Array.isArray(x)){verts.push(...x.flat());(faces[z]??=[]).push(...y.flat().map(v=>v+j));continue}
let left=x===12742.49&&a>12853&&a<12861?12853.36+7.13*(y-4792)/524:a
let right=left===a?a:12853.36+7.13*(b-4792)/524
if(box.quad)for(const level of [z,h])for(const point of box.quad)verts.push(...point,level)
else verts.push(x,y,z,left,y,z,right,b,z,x,b,z,x,y,h,left,y,h,right,b,h,x,b,h)
let facesOfBox=[[0,3,2,0,2,1],[4,5,6,4,6,7],[0,1,5,0,5,4],[1,2,6,1,6,5],[2,3,7,2,7,6],[3,0,4,3,4,7]]
facesOfBox.forEach((triangles,index)=>{
 let side=['','','南','东','北','西'][index]
 let mat=side&&name.startsWith('墙体/')?ids.get(wallKey([name,x,y,z],side))??m:m
 ;(faces[mat]??=[]).push(...triangles.map(v=>v+j))
})
}
xml+='<geometry id="'+id+'" name="'+n+'"><mesh><source id="'+id+'p"><float_array id="'+id+'a" count="'+verts.length+'">'+verts.join(' ')+'</float_array><technique_common><accessor source="#'+id+'a" count="'+verts.length/3+'" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><vertices id="'+id+'v"><input semantic="POSITION" source="#'+id+'p"/></vertices>'
for(let [m,f] of Object.entries(faces)){xml+='<triangles material="s'+m+'" count="'+f.length/3+'"><input semantic="VERTEX" source="#'+id+'v" offset="0"/><p>'+f.join(' ')+'</p></triangles>';bind+='<instance_material symbol="s'+m+'" target="#m'+m+'"/>'}
xml+='</mesh></geometry>'
nodes[cat]=(nodes[cat]||'')+'<node id="n'+i+'" name="'+n+'"><instance_geometry url="#'+id+'"><bind_material><technique_common>'+bind+'</technique_common></bind_material></instance_geometry></node>'
}
return xml+'</library_geometries><library_visual_scenes><visual_scene id="Scene">'+Object.entries(nodes).map(([k,v],i)=>'<node id="cat'+i+'" name="'+k+'">'+v+'</node>').join('')+'</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#Scene"/></scene></COLLADA>'
}

;
/* src/overview/camera.js */
let a,p,zoom,dx,dy,mode,drag,ids,W,H,frame
let directEdit,inspectOverview,hitSides,studio,axonPick,lightRevision=0
let overviewBuffers=[],zooming=0,sliding=0
function draw(){
 if(frame||!$('tour').hidden)return
 frame=requestAnimationFrame(()=>{frame=0;render()})
}
function view(i){
 if(mode!==undefined&&mode!==i)viewLoad.overview(i)
 mode=i;a=i===1?0:studio?-.53:-.28;p=i===1?Math.PI/2:(i===2||studio) ? .82 : .98
 zoom=1;dx=dy=0;studio?.syncView();draw()
}

;
/* src/model/catalog.js */
const hides=['#816c61','#b29a83','#e3d7c4','#bebbb9','#302f32']
// Three window heads share their CAD names with door lintels. Disambiguate the
// derived geometry while keeping the original name and coordinates in finish keys.
const original=M.B.map(b=>b[3]===2245&&/^墙体\/(主卫|公卫|儿童房)上方$/.test(b[0])
 ?[b[0].replace('上方','外窗上方'),...b.slice(1)]:b),rooms=original.filter(b=>b[3]<0),people=[['男',1880,9520,2500],['女',1650,7300,5600],['儿童',900,9850,4190]],start=people.map(q=>q.slice())
let theme=0,scene=1,lamps=[],grid,selected=-1,marks=[],ground,move=null,styleNames=['日式原木','法式奶油','现代深色'],getRoom=(x,y)=>rooms.findIndex(b=>x>=b[1]&&x<=b[4]&&y>=b[2]&&y<=b[5])
// Material choices are independent of room IDs and furniture style.
let updateMaterials
const finishes=[
 ['全屋通铺 · 含双阳台及卫生间干区',25,[['奶油色柔光砖','#efe2cc',800],['象牙白柔光砖','#f1ede2',800],['暖灰柔光砖','#c8c3b9',800],['浅米洞石砖','#deceb4',600],['烟灰哑光砖','#959592',600]]],
 ['主卫与公卫 · 淋浴湿区',26,[['浅灰防滑砖','#b9bab6',300],['浅米防滑砖','#d8cbb5',300],['深灰防滑砖','#747878',300],['暖灰防滑砖','#aba398',400]]],
 ['墙面',0,[['暖白乳胶漆','#f5f0e6'],['奶咖乳胶漆','#dbccb9'],['雾灰乳胶漆','#d2d3d0'],['鼠尾草绿乳胶漆','#b2baaa']]],
 ['柜门与木饰面',9,[['白橡木','#c9ac88'],['胡桃木','#79543d'],['浅枫木','#e2caa6'],['烟熏橡木','#55453e']]],
 ['厨房及浴室台面',27,[['象牙白石英石','#f3ede3'],['暖灰石英石','#bdb7ac'],['炭黑岩板','#494947']]],
 ['木作 · 书桌、餐桌、床架及电视柜',6,[['自然橡木','#a47c56'],['黑胡桃','#654537'],['浅原木','#dbc39e']]]
]
// Surface keys refer to the original CAD segment and face, independent of mesh order.
const sides=['南','北','西','东']
const partitionNames=Array.from({length:48},(_,i)=>'墙体/隔墙'+(i+1))
const surfaceCatalog=new Map()
const wallKey=(b,side)=>partitionNames.includes(b[0])?b[0]+'·'+side:b[0].replace('外窗上方','上方')+'@'+(wallByName.get(b[0])||b).slice(1,4).join(',')+'·'+side
const walls=original.filter(b=>b[0].startsWith('墙体/'))
const wallByName=new Map(walls.map(b=>[b[0],b]))
for(let b of [...walls,...partitionNames.map(n=>[n])])for(let side of sides){
 surfaceCatalog.set(wallKey(b,side),{id:0,b,side,label:b[0].slice(3)+' · 朝'+side})
}
for(let b of rooms){
 surfaceCatalog.set(b[0],{id:25,b,label:b[0].slice(3)+'地面'})
 if(['地面/主卫','地面/公卫'].includes(b[0]))surfaceCatalog.set(b[0]+'淋浴湿区',{id:26,b,label:b[0].slice(3)+'淋浴湿区'})
}
// Keep the original CAD immutable. All coordinates and cuts below are in mm.

;
/* src/structure/zones.js */
function onFloor(box){
 // Split the convex footprint at CAD zone boundaries, including concave exterior notches.
 const ys=[box[2],box[5],...rooms.flatMap(b=>[b[2],b[5]]),...outline(box).map(p=>p[1])]
 const cuts=[...new Set(ys.filter(y=>y>=box[2]&&y<=box[5]))].sort((a,b)=>a-b)
 for(let i=1;i<cuts.length;i++)for(const y of [cuts[i-1]+.0001,cuts[i]-.0001]){
  const span=spanAt(box,0,y)
  if(!span)continue
  let left=span[0]
  for(const r of floorOrder)if(r[2]<=y&&r[5]>=y&&r[1]<=left+.001)left=Math.max(left,r[4])
  if(left<span[1]-.001)return false
 }
 return true
}
const floorOrder=[...rooms].sort((a,b)=>a[1]-b[1])
// A door separates spaces even with its leaf open. Frameless passages join them.
// Split the floor at every vertex and edge crossing. Within each open strip
// the left/right boundaries are linear, so each free piece is a trapezoid.
let zones=[],zoneStamp,zoneBands=[],zoneCells
const epsilonMM=1e-6
const zoneMode=()=>zones.length>0&&hasChanges(shell)
const zoneKey=k=>typeof k==='string'&&/^分区\/[1-9]\d*$/.test(k)
function zoneAt(x,y){
 let lo=0,hi=zoneBands.length
 while(lo<hi){
  const i=(lo+hi)>>1
  if(y>=zoneBands[i].top)lo=i+1
  else hi=i
 }
 const band=zoneBands[lo]
 if(band&&y>=band.y)for(const p of band.parts)if(x>=p.left(y)&&x<=p.right(y))return p.zone
}
function partitionFloor(floors,walls){
 const edges=[],cuts=[],eps=epsilonMM
 for(const [list,solid] of [[floors,false],[walls,true]])for(const b of list){
  const q=outline(b)
  for(let i=0;i<4;i++){
   const [x,y]=q[i],[u,v]=q[(i+1)%4]
   cuts.push(y)
   if(Math.abs(v-y)<eps)continue
   const m=(u-x)/(v-y),at=h=>x+(h-y)*m
   edges.push({at,m,lo:Math.min(y,v),hi:Math.max(y,v),solid,sign:v<y?1:-1})
  }
 }
 for(let i=0;i<edges.length;i++){
  const a=edges[i]
  for(let j=0;j<i;j++){
   const b=edges[j],lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi)
   if(lo>=hi||a.m===b.m)continue
   const h=lo+(b.at(lo)-a.at(lo))/(a.m-b.m)
   if(h>lo&&h<hi)cuts.push(h)
  }
 }
 cuts.sort((a,b)=>a-b)
 const bands=[],components=new Map()
 function root(a){
  while(a.parent!==a){a.parent=a.parent.parent;a=a.parent}
  return a
 }
 let y=cuts[0]
 for(const top of cuts){
  if(top-y<eps)continue
  const mid=(y+top)/2,parts=[]
  const active=edges.filter(e=>e.lo<mid&&mid<e.hi).sort((a,b)=>a.at(mid)-b.at(mid))
  let floor=0,wall=0,left
  for(const edge of active){
   const open=floor>0&&!wall
   if(edge.solid)wall+=edge.sign
   else floor+=edge.sign
   if(!open&&floor>0&&!wall)left=edge.at
   if(!open||floor>0&&!wall)continue
   const right=edge.at,w=right(mid)-left(mid)
   if(w<eps)continue
   const part={left,right,y,top,area:w*(top-y)}
   part.parent=part
   for(const p of bands.at(-1)?.parts||[]){
    if(Math.min(right(y),p.right(y))-Math.max(left(y),p.left(y))>eps)root(p).parent=root(part)
   }
   const previous=parts.at(-1)
   if(previous&&Math.abs(previous.right(mid)-left(mid))<eps)root(previous).parent=root(part)
   parts.push(part)
  }
  bands.push({y,top,parts});y=top
 }
 for(const band of bands)for(const part of band.parts){
  const key=root(part)
  if(!components.has(key))components.set(key,[])
  components.get(key).push(part)
 }
 return {bands,groups:[...components.values()]}
}
// Integrate the common width, splitting at every change of limiting edge.
function sharedArea(a,b){
 const lo=Math.max(a.y,b.y),hi=Math.min(a.top,b.top)
 if(hi<=lo)return 0
 const cuts=[lo,hi]
 for(const f of [a.left,a.right])for(const g of [b.left,b.right]){
  const p=f(lo)-g(lo),q=f(hi)-g(hi)
  if(p*q<0)cuts.push(lo+(hi-lo)*p/(p-q))
 }
 cuts.sort((x,y)=>x-y)
 let area=0
 for(let i=1;i<cuts.length;i++){
  const y=(cuts[i-1]+cuts[i])/2
  area+=(cuts[i]-cuts[i-1])*Math.max(0,Math.min(a.right(y),b.right(y))-Math.max(a.left(y),b.left(y)))
 }
 return area
}
function identifyRooms(boxes){
 const key=JSON.stringify(shell)
 if(zoneStamp===key)return
 const barriers=boxes.filter(b=>b[0].startsWith('墙体/')&&b[3]===0||b[0].startsWith('窗框/')&&b[3]<100&&b[6]>300)
 for(const [label,g] of frameGroups){
  const f=shell.frames[label]||(!g.host&&{...g,shift:0,mode:'frame'})
  if(f?.mode==='frame'){
   const cut=opening(g,f)
   // The original east jamb meets the slightly tapered CAD47–50 return.
   // Close just its 2–4 mm survey gap, never a newly edited passage.
   if(label==='东次卧'&&f.shift===0&&f.width===g.width){
    for(const b of barriers.slice())if(/^墙体\/CAD(4[789]|50)$/.test(b[0])&&!shell.walls?.[b[0]]&&!shell.angles?.[b[0]]){
     const top=Math.min(cut[4],b[5])
     if(top>b[2]&&cut[0]>b[4])barriers.push(['',b[4],b[2],0,cut[0],top])
    }
   }
   barriers.push(orientHost(['',...cut],g))
  }
 }
 for(const w of panesByName.values()){
  const g=windowHosts.get(w.host)
  barriers.push(orientHost(['',...winCut(g,w)],g))
 }
 const {bands,groups}=partitionFloor(rooms,barriers)
 for(const z of zones)surfaceCatalog.delete(z.key)
 zoneBands=bands;zones=[];zoneStamp=key
 const references=rooms.map(([name,x,y,,u,v])=>({name,y,top:v,left:()=>x,right:()=>u}))
 for(const parts of groups){
  const area=parts.reduce((s,p)=>s+p.area,0)
  // Ignore only the two isolated survey scraps under the original sills.
  const start=parts[0],sx=start.left(start.y)
  if(area<5000&&((sx===3171&&start.y===0)||(sx===11511.36&&start.y===794)))continue
  const scores=references.map((b,i)=>({i,name:b.name.slice(3),area:parts.reduce((s,p)=>s+sharedArea(p,b),0)})).sort((a,b)=>b.area-a.area)
  const title=scores.filter(b=>b.area>=area*.13).slice(0,3).map(b=>b.name).join('＋')||scores[0].name
  const suffix=zones.filter(z=>z.title===title).length+1,id=zones.length+1
  const z={id,key:'分区/'+id,area:area/1e6,title,name:title+(suffix>1?' '+suffix:''),parts,source:scores[0].i}
  let x=Infinity,u=-Infinity,cx=0,cy=0
  for(const p of parts){
   p.zone=z;delete p.parent
   const {y,top,left:l,right:r}=p
   p.quad=[[l(y),y],[r(y),y],[r(top),top],[l(top),top]]
   x=Math.min(x,l(y),l(top));u=Math.max(u,r(y),r(top))
   cx+=p.area*(l((y+top)/2)+r((y+top)/2))/2;cy+=p.area*(y+top)/2
  }
  z.bounds=[z.key,x,parts[0].y,0,u,parts.at(-1).top,0,25]
  let best=Infinity
  for(const p of parts){
   const y=Math.min(p.top-.001,Math.max(p.y+.001,cy/area)),x=(p.left(y)+p.right(y))/2
   const score=Math.hypot(x-cx/area,y-cy/area)+Math.max(0,1800-p.right(y)+p.left(y))
   if(score<best){best=score;z.x=x;z.y=y}
  }
  surfaceCatalog.set(z.key,{id:25,b:z.bounds,label:z.name+'地面'})
  zones.push(z)
 }
 zoneCells=zoneMode()?Int16Array.from({length:300*230},(_,k)=>(zoneAt((k%300)*50-500,Math.floor(k/300)*50-500)?.id||0)-1):null
}
function transferFloors(old,wasEdited,previous){
 const oldFinish=old.map(o=>surfaces[o.key]||(!wasEdited&&surfaces[rooms[o.source][0]]))
 for(const key of Object.keys(surfaces))if(zoneKey(key))delete surfaces[key]
 if(previous){
  for(const k of Object.keys(surfaces))if(k.startsWith('地面/'))delete surfaces[k]
  for(const [k,v] of Object.entries(previous))if(zoneKey(k)||k.startsWith('地面/'))surfaces[k]=v
  return
 }
 for(const z of zones){
  let best=0,value
  old.forEach((o,i)=>{
   let area=0
   for(const a of z.parts)for(const b of o.parts)area+=sharedArea(a,b)
   if(area>best){best=area;value=oldFinish[i]}
  })
  if(value)surfaces[z.key]=value
 }
}

;
/* src/structure/openings.js */
const baseDoors=original.filter(b=>b[0].startsWith('房门/')&&b[3]===12)
const baseFrames=new Map()
// Connected runs between junctions, measured along the CAD X axis.
const runs=[[2506,3580],[206,2380],[3808,6658],[12857,13844.49],[2506,3580],[3808,5284],[10216,14045.49],[3808,6658],[6784,10821.36]]
;[...baseDoors.map(b=>b[0].slice(3)),'工作室移门','客厅移门'].forEach((label,i)=>{
 const lintel=wallByName.get('墙体/'+label+'上方')
 const [,x,y,height,u,v]=lintel
 baseFrames.set(label,{label,lintel,lo:runs[i][0],hi:runs[i][1],start:x,width:u-x,height,
  low:y,high:v,vertical:false,sliding:i>=7})
})
// CAD coordinates are millimetres. Persist only edits, never the derived cuts.

const windowNames=partitionNames.map((_,i)=>'新窗'+(i+1))
const windowBands=new Map()
for(const sill of walls.filter(b=>b[0].endsWith('窗下'))){
 const label=sill[0].slice(3,-2)
 const head=wallByName.get('墙体/'+label+'外窗上方')||wallByName.get('墙体/'+label+'上方')
 const [lo,hi]=({主卧飘窗:[206,3580],阳台:[3808,10821.36],东卧飘窗:[11057.36,13757.49],
  主卫:[206,2380],儿童房:[1005,3580],公卫:[3808,5284],厨房:[5418,7201]})[label]
 const g={label,lo,hi,low:head[2],high:head[5],head,sill,vertical:false,outer:true}
 g.initial={host:label,offset:sill[1]-lo,width:sill[4]-sill[1],sill:sill[6],height:head[3]-sill[6]}
 windowBands.set(label,g)
}
const blankShell=()=>({removed:[],frames:{}})
const hasChanges=s=>!!(s.removed.length||['frames','walls','windows','angles'].some(k=>Object.keys(s[k]||{}).length))
let shell=blankShell(),doors=baseDoors,wallBases=[],currentWalls,frameGroups,windowHosts,panesByName
function wallLayout(s){
 const map=new Map(wallByName)
 for(const [name,box] of Object.entries(s.walls||{}))map.set(name,[name,...box,0])
 const frames=new Map(baseFrames),hosts=new Map(windowBands)
 for(const b of map.values()){
  const [name,x,y,z,u,v,t]=b
  if(z!==0||t<300||name.endsWith('窗下'))continue
  const vertical=v-y>u-x,lo=vertical?y:x,hi=vertical?v:u,low=vertical?x:y,high=vertical?u:v
  if(hi-lo<250)continue
  const mid=(lo+hi)/2
  const inside=d=>{
   const point=vertical?[d,mid]:[mid,d]
   return getRoom(...rotated(...point,(x+u)/2,(y+v)/2,s.angles?.[name]||0))>=0
  }
  const outer=!inside(low-5)||!inside(high+5)
  const g={host:b,lo,hi,vertical,low,high,outer,angle:s.angles?.[name]||0}
  if(!s.removed.includes(name))hosts.set(name,g)
  if(hi-lo<500||t<1750)continue
  const label='新增·'+name.slice(3),width=Math.min(900,hi-lo)
  frames.set(label,{...g,label,start:mid-width/2,width,height:Math.min(2150,Math.floor(t))})
 }
 return {map,frames,hosts}
}
const winCut=(g,w)=>axisBox(g,g.lo+w.offset,g.low,w.sill,g.lo+w.offset+w.width,g.high,w.sill+w.height)
function windowList(s){
 const list=new Map([...windowBands].map(([k,g])=>[k,g.initial]))
 for(const [name,w] of Object.entries(s.windows||{}))list.set(name,w)
 return list
}
function wallIssue(s){
 for(const k of ['walls','windows','angles'])if(s[k]!==undefined&&(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k])))return '改造数据无效'
 for(const [name,a] of Object.entries(s.angles||{})){
  if(!s.walls?.[name]||!Number.isFinite(a)||Math.abs(a)>360)return '墙体角度无效。'
 }
 for(const [name,b] of Object.entries(s.walls||{})){
  if(!Array.isArray(b)||b.length!==6||!b.every(Number.isFinite))return '请填写完整的墙体尺寸。'
  const [x,y,z,u,v,t]=b,base=wallByName.get(name)
  const local=[name,...b],world=twist(local,local,s.angles?.[name])
  if((!base&&!partitionNames.includes(name))||z!==(base?.[3]??0)||world[1]<-.001||world[2]<-.001||world[4]>14046||world[5]>10420||
   t>2800||t-z<50||Math.min(u-x,v-y)<20||Math.min(u-x,v-y)>1000||Math.max(u-x,v-y)<100)
   return '墙体超出图纸范围，或长、厚、高不符合要求。厚度 20–1000，墙顶不超过 2800 mm。'
  if(getRoom((x+u)/2,(y+v)/2)<0)return '墙体中心须位于户型内。'
  if(!base&&!onFloor(world))return '新墙需完全位于户型内。'
 }
 return ''
}
function windowIssue(s,hosts,holes){
 for(const [label,w] of windowList(s)){
  const band=windowBands.get(label),g=hosts.get(w?.host)
  if(!g||!w||typeof w!=='object'||(band?w.host!==label:!windowNames.includes(label)||!g.host))return '请先移走或删除该墙的窗户。'
  if(band&&s.windows?.[label]&&[g.head,g.sill].some(b=>s.removed.includes(b[0])||s.walls?.[b[0]]))return '请先还原窗下墙和窗上墙，再调整原窗。'
  if(![w.offset,w.width,w.sill,w.height].every(Number.isFinite)||w.offset<0||w.width<240||w.height<240||w.sill<0||
    w.offset+w.width>g.hi-g.lo+.001||w.sill+w.height>(g.host?.[6]??2800)+.001)return '窗洞超出墙段，请核对起点、窗台高和尺寸。'
  const cut=orientHost(['',...winCut(g,w)],g)
  if(!band&&[...hosts.values()].some(other=>other.host&&other.host!==g.host&&cut[3]<other.host[6]&&
    planarOverlap(cut,orientHost(other.host,other))))return '窗洞被交接墙段挡住，请避开墙角。'
  if(holes.some(b=>cut[3]<b[6]&&cut[6]>b[3]&&planarOverlap(cut,b)))return '窗洞与其他门窗重叠，请调整位置。'
  holes.push(cut)
 }
 return ''
}
function fitWindows(body,s,hosts){
 const inserts=[]
 for(const [label,w] of Object.entries(s.windows||{})){
  const g=hosts.get(w.host),cut=winCut(g,w)
  if(g.sill){
   body=body.filter(b=>b[0]!=='玻璃/'+label&&b[0]!=='窗框/'+label&&b[0]!==g.sill[0]&&b[0]!==g.head[0])
   body.push([g.sill[0],g.sill[1],g.low,0,g.sill[4],g.high,2800,0])
  }
  body=body.flatMap(b=>{
   if(!b[0].startsWith('墙体/')||(g.host&&b[0]!==w.host))return [b]
   const parts=cutWall(b,cut)
   for(const p of parts)if(g.sill&&p[0]===g.sill[0]&&p[3]===cut[5])p[0]=g.head[0]
   return parts
  })
  const start=g.lo+w.offset,mid=(g.low+g.high)/2,z=w.sill,h=z+w.height
  const add=(a,b,l,t,glass=false)=>{
   const r=glass?9:Math.min(32,(g.high-g.low)/2)
   inserts.push([(glass?'玻璃/':'窗框/')+label,...axisBox(g,a,mid-r,l,b,mid+r,t),glass?5:4])
  }
  const count=Math.ceil(w.width/1040),step=(w.width-36)/count
  for(let i=0;i<=count;i++){
   const a=start+step*i
   add(a,a+36,z,h)
   if(i<count)add(a+36,a+step,z+12,h-40,true)
  }
  add(start+36,start+w.width-36,z,z+12)
  add(start+36,start+w.width-36,h-40,h)
 }
 return body.concat(inserts)
}
function isPane(name){
 return typeof name==='string'&&/^(玻璃|窗框)\//.test(name)&&panesByName.has(name.slice(3))
}
function interiorPane(name){
 return isPane(name)&&!windowHosts.get(panesByName.get(name.slice(3)).host).outer
}

const axisBox=(g,x,y,z,u,v,t)=>g.vertical?[y,x,z,v,u,t]:[x,y,z,u,v,t]
function opening(g,f){
 const a=g.start+f.shift
 return axisBox(g,a,g.low,0,a+f.width,g.high,f.height)
}
function shellIssue(s){
 if(!s||typeof s!=='object'||Array.isArray(s)||!Array.isArray(s.removed))return '无效墙体'
 if(s.symbols!==undefined&&(!s.symbols||typeof s.symbols!=='object'||Array.isArray(s.symbols)||
  !Object.entries(s.symbols).every(([key,v])=>(windowBands.has(key)||windowNames.includes(key)&&s.windows?.[key])&&
    ['fixed','slide','left','right'].includes(v))))return '窗户开启标识无效'
 const problem=wallIssue(s)
 if(problem)return problem
 const {map,frames,hosts}=wallLayout(s)
 if(s.removed.length>map.size||s.removed.some(n=>!map.has(n))||
  new Set(s.removed).size!==s.removed.length||!s.frames||typeof s.frames!=='object'||Array.isArray(s.frames))return '墙段数据无效'
 const holes=[]
 for(const [name,f] of Object.entries(s.frames)){
  const g=frames.get(name)
  if(!g||!f||!['frame','open','fill'].includes(f.mode)||!Number.isFinite(f.shift)||
   !Number.isFinite(f.width)||f.width<500||!integer(f.height,1750,2700))return '请检查门框尺寸，外宽至少 500 mm，外高 1750–2700 mm。'
  if(g.start+f.shift<g.lo-.001||g.start+f.shift+f.width>g.hi+.001)return '门框超出这段墙的范围，请调整宽度或偏移。'
  if(g.host&&f.height>g.host[6])return '门框超过墙高，请降低门框或提高墙体。'
  if(g.host&&(f.mode==='fill'||s.removed.includes(g.host[0])))return '请先还原墙段或移除其新增门框。'
 }
 for(const [name,g] of frames){
  const f=s.frames[name]||(g.host?null:{...g,shift:0})
  if(!f||f.mode==='fill')continue
  const cut=orientHost(['',...opening(g,f)],g)
  if(g.host&&[...map.values()].some(b=>b!==g.host&&b[3]<f.height&&!s.removed.includes(b[0])&&
    planarOverlap(cut,twist(b,b,s.angles?.[b[0]]))))return '门洞被交接墙段挡住，请避开墙角。'
  if(holes.some(b=>planarOverlap(cut,b)))return '两个门洞重叠，请调整位置。'
  holes.push(cut)
 }
 return windowIssue(s,hosts,holes)
}
function cutWall(b,cut){
 const [n,x,y,z,u,v,t,m]=b,[a,c,f,d,e,h]=cut
 const l=Math.max(a,x),r=Math.min(d,u),lo=Math.max(c,y),hi=Math.min(e,v)
 if(l>=r-.001||lo>=hi-.001||z>=h||t<=f)return [b]
 return [[n,x,y,z,l,v,t,m],[n,r,y,z,u,v,t,m],[n,l,y,z,r,lo,t,m],[n,l,hi,z,r,v,t,m],[n,l,lo,z,r,hi,f,m],[n,l,lo,h,r,hi,t,m]]
  .filter(p=>p[4]-p[1]>.001&&p[5]-p[2]>.001&&p[6]>p[3])
}
function shellBoxes(s,{map,frames,hosts}){
 let body=original.filter(b=>!s.removed.includes(b[0])).map(b=>map.get(b[0])||b)
 for(const n of partitionNames)if(map.has(n)&&!s.removed.includes(n))body.push(map.get(n))
 const inserts=[]
 for(const [label,f] of Object.entries(s.frames)){
  const g=frames.get(label),name='房门/'+label
  if(g.lintel){
   body=body.filter(b=>b[0]!==name&&b[0]!=='窗框/'+label&&b[0]!=='玻璃/'+label)
   // First close the old opening so a translation never leaves a second hole.
   body.push([g.lintel[0],g.start,g.low,0,g.start+g.width,g.high,g.height,0])
  }
  if(f.mode==='fill')continue
  const cut=opening(g,f)
  body=body.flatMap(b=>{
   if(!b[0].startsWith('墙体/'))return [b]
   if(g.host&&b[0]!==g.host[0])return [b]
   return cutWall(b,cut)
  })
  if(f.mode==='open')continue
  const left=g.start+f.shift,right=left+f.width,h=f.height,mid=(g.low+g.high)/2
  const rail=g.sliding?'窗框/'+label:name
  const add=(n,a,u,z,t,half,m)=>inserts.push([n,...axisBox(g,a,mid-half,z,u,mid+half,t),m])
  add(rail,left,left+36,0,h,32,g.sliding?4:6)
  add(rail,right-36,right,0,h,32,g.sliding?4:6)
  add(rail,left+36,right-36,h-40,h,32,g.sliding?4:6)
  if(!g.sliding)add(name,left+36,right-36,12,h-40,9,9)
  else{
   const count=label==='客厅移门'?4:2,w=(f.width-36)/count
   for(let j=0;j<count;j++){
    const a=left+j*w
    if(j)add(rail,a,a+36,0,h,32,4)
    add('玻璃/'+label,a+36,a+w,12,h-40,9,5)
   }
  }
 }
 const result=fitWindows(body,s,hosts).concat(inserts)
 if(!s.angles)return result
 const windows=windowList(s)
 return result.map(b=>{
  const name=b[0],label=name.slice(3)
  if(map.has(name))return twist(b,map.get(name),s.angles[name])
  if(name.startsWith('房门/'))return orientHost(b,frames.get(label))
  if(/^(玻璃|窗框)\//.test(name))return orientHost(b,hosts.get(windows.get(label)?.host))
  return b
 })
}
function rebuildShell(){
 const layout=wallLayout(shell)
 currentWalls=layout.map;frameGroups=layout.frames;windowHosts=layout.hosts;panesByName=windowList(shell)
 for(const b of currentWalls.values())for(const side of sides)surfaceCatalog.get(wallKey(b,side)).b=b
 const boxes=shellBoxes(shell,layout)
 identifyRooms(boxes)
 doors=boxes.filter(b=>b[0].startsWith('房门/')&&b[3]===12)
 const order=[...frameGroups.keys()]
 doors.sort((a,b)=>order.indexOf(a[0].slice(3))-order.indexOf(b[0].slice(3)))
 wallBases=boxes.filter(b=>b[0].startsWith('墙体/')&&b[3]===0)
 return boxes
}

;
/* src/model/measurements.js */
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

;
/* src/store/plans.js */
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

;
/* src/ui/materials.js */
const choice=(id)=>pref[id]??(id===25||id===26||id===27?0:-1)
const tileSize=(id,axis='X')=>pref['tile'+axis+id]??finishes[id-25][2][choice(id)][2]
const jointDistance=(n,size)=>Math.abs(n-Math.round(n/size)*size)
function clearSample(id){
 delete pref['spec'+id];delete pref['checked'+id]
}
// Calibrated repeat dimensions in millimetres and average diffuse luminance (sRGB).
const patterns=[
 ['地砖',['marble_interior','米色石纹',316.41,316.41,164],['terrazzo_tiles','水磨石',218.75,218.75,116]],
 ['木饰面',['oak_veneer_01','橡木山纹',1830,1830,132],['walnut_veneer','胡桃直纹',1800,1800,113]],
 ['墙漆',['white_plaster_02','细砂漆面',1000,1000,136],['white_plaster_rough_01','粗砂漆面',1000,1000,114]],
 ['织物',['rough_linen','亚麻平织',270.71,271.3,167],['poly_wool_herringbone','人字斜纹',270.08,275.7,118]]
]
const lightFields={daylight:'自然采光',contact:'接触阴影',reflection:'表面反射',bounce:'间接光照'}
const materialRanges={}
for(let i=0;i<patterns.length;i++){
 materialRanges['pattern'+i]=[0,1];materialRanges['repeat'+i]=[25,400]
}
for(let key of Object.keys(lightFields))materialRanges[key]=[0,150]
for(let id of [25,26])for(let axis of 'XY')materialRanges['tile'+axis+id]=[150,3000]
// Plain dry tiles still use the CAD grout grid. Stone also serves wet areas and counters.
function plainTile(m=25){
 if(m===26||m>1000)return false
 return pref.pattern0===-1||pref.pattern0==null&&(m===25?choice(25)<3:m===800)
}
materialRanges.pattern0=[-1,1]
function patternAt(i){
 const [id,name,w,h,mean]=patterns[i][1+Math.max(0,pref['pattern'+i]??0)],ratio=(pref['repeat'+i]??100)/100
 return {id,name,width:+(w*ratio).toFixed(2),height:+(h*ratio).toFixed(2),mean}
}
function textureControls(){
 $('textureSwatches').innerHTML=patterns.map(([label,...options],i)=>'<div class="piece"><span class="sample" id="sample'+i+'"></span><span>'+label+
  '<select aria-label="'+label+'纹理" id="pattern'+i+'">'+options.map(([,name],k)=>'<option value="'+k+'">'+name+'</option>').join('')+'</select>'+
  '<label>比例<input type="number" id="repeat'+i+'" min="25" max="400" aria-label="'+label+'纹理比例"> %</label><small id="coverage'+i+'"></small></span></div>').join('')
 $('pattern0').add(new Option('素面柔光 · 保留砖缝','-1'),0)
 $('tileFields').innerHTML=[25,26].map(id=>{
  const label=id===25?'通铺':'湿区'
  return '<div class="pitch">'+label+['X','Y'].map(axis=>'<input type="number" min="150" max="3000" aria-label="'+label+axis+'模数" id="tile'+axis+id+'">').join(' × ')+'</div>'
 }).join('')
 $('lightFields').innerHTML=Object.entries(lightFields).map(([k,label])=>'<label>'+label+'<input type="range" min="0" max="150" id="'+k+'"><output id="'+k+'Value"></output></label>').join('')
 for(const [key,[lo,hi]] of Object.entries(materialRanges)){
  let el=$(key),slider=el.type==='range'
  function apply(){
   if(el.value===''){syncTextures();return}
   pref[key]=Math.min(hi,Math.max(lo,Math.round(+el.value)))
   if(key.startsWith('tile'))clearSample(+key.slice(-2))
   if(key.startsWith('pattern'))delete pref['repeat'+key.slice(-1)]
   if(key.startsWith('pattern')||key.startsWith('repeat')){
    for(const id of [[25,26],[6,9],[0],[]][+key.slice(-1)])clearSample(id)
   }
   if(slider){lightRevision++;$(key+'Value').value=el.value+'%';queueSave()}
   else{savePlan();finishRows()}
   refreshTextures()
  }
  if(slider){el.oninput=apply;el.onchange=flushSave}
  else el.onchange=apply
 }
 $('showTextures').onclick=()=>{
  let hide=$('textures').hidden=!$('textures').hidden
  $('showTextures').setAttribute('aria-expanded',String(!hide))
  $('showTextures').textContent=(hide?'＋':'−')+' 纹理、铺砖尺寸与光照'
 }
}
function syncTextures(){
 patterns.forEach((_,i)=>{
  let p=patternAt(i)
  const plain=i===0&&plainTile()
  $('pattern'+i).value=plain?-1:pref['pattern'+i]??0
  $('repeat'+i).disabled=plain
  $('repeat'+i).value=pref['repeat'+i]??100
  $('coverage'+i).textContent=plain?'通铺无石纹 · 尺寸见铺砖设置':p.width+' × '+p.height+' mm'
  $('sample'+i).style.backgroundColor=plain?M.P[25]:''
  $('sample'+i).style.backgroundImage=plain?'none':'url(assets/materials/'+p.id+'.webp)'
 })
 for(let id of [25,26])for(let axis of 'XY')$('tile'+axis+id).value=tileSize(id,axis)
 for(let key of Object.keys(lightFields)){
  $(key).value=pref[key]??100;$(key+'Value').value=$(key).value+'%'
 }
}
let refreshTextures
textureControls()
function finishRows(){
 syncTextures()
 $('matRows').innerHTML=finishes.map(([label,id,opts])=>{
 let j=choice(id),style=[0,9,6].includes(id)
 return '<div class="piece"><span class="sample" style="background-color:'+M.P[id]+'"></span><span>'+label+'<select aria-label="'+label+'" id="pick'+id+'">'+
 (style?'<option value="-1" '+(j===-1?'selected':'')+'>跟随装修风格</option>':'')+
 opts.map(([name,color,size],i)=>'<option value="'+i+'" '+(j===i?'selected':'')+'>'+name+(size?'　'+(j===i?tileSize(id):size)+' × '+(j===i?tileSize(id,'Y'):size)+' mm':'')+'</option>').join('')+
 (pref['color'+id]?'<option value="-2" selected>自定义色 '+M.P[id]+'</option>':'')+'</select>'+
 '<span class="spec"><input type="text" maxlength="80" placeholder="品牌 / 型号 / 色号" aria-label="'+label+'型号" id="spec'+id+'"><label><input type="checkbox" id="checked'+id+'">已核样</label></span></span></div>'
 }).join('')
 for(let [,id] of finishes){
  let spec=$('spec'+id),checked=$('checked'+id)
  spec.value=pref['spec'+id]||'';checked.checked=!!pref['checked'+id]
  spec.oninput=()=>{pref['spec'+id]=spec.value;pref['checked'+id]=checked.checked=false;queueSave()}
  spec.onchange=flushSave
  checked.onchange=()=>{pref['checked'+id]=checked.checked;savePlan()}
  $('pick'+id).onchange=e=>{
   let value=+e.target.value;if(value===-2)return
   delete pref['tileX'+id];delete pref['tileY'+id]
   clearSample(id);pref[id]=value;delete pref['color'+id];updateMaterials(true)
   $('pick'+id).focus({preventScroll:true})
  }
 }
 $('showRug').checked=!pref.hideRug
 for(let [key,d] of [['wetW',1000],['wetH',850],['wetP',900]])$(key).value=pref[key]??d
}
function floorParts(b){
 if(b.quad)return [b]
 let [name,x,y,z,u,v,t,m]=b
 if(z!==-120){
  if(name.startsWith('厨卫/')&&z===840&&m===7)m=27
  return [[name,x,y,z,u,v,t,m]]
 }
 const piece=(a,c,d,e,wet=false)=>[name+(wet?'淋浴湿区':''),a,c,z,d,e,0,wet?26:25]
 if(name==='地面/主卫'){
  const east=206+(pref.wetW??1000),south=6806.84-(pref.wetH??850)
  return [piece(x,y,u,south),piece(east,south,u,v),piece(x,south,east,v,true)]
 }
 if(name==='地面/公卫'){
  let south=9109.84-(pref.wetP??900)
  return [piece(x,y,u,south),piece(x,south,u,v,true)]
 }
 return [piece(x,y,u,v)]
}

;
/* src/model/furniture.js */
let chairOut=false
// Furniture instances store a centre, quarter-turns and independent finish.
let themePalette,kit=new Map(),fixed=[],items,placed=[],basePalette=[],snapLamps=[]
function groupOf([name,x,y,z,u,v,t,m]){
 const n=name.split('/')[1]
 if(n.startsWith('沙发'))return '沙发'
 if(/主卧大床|东卧双人床/.test(n)&&u-x<=420&&(z===0||z===480))
  return n[0]+'卧床头柜'+(y>3000?'北':'南')
 if(n==='床头灯')return (x<3000?'主':'东')+'卧床头柜'+(y>3000?'北':'南')
 if(n==='地毯织边')return '客厅地毯'
 if(n==='电视柜'&&z>500)return null
 if(/工作室悬架|资料夹|工作室桌面灯/.test(n))return null
 if(/儿童椅/.test(n))return '儿童书椅'
 if(/儿童床/.test(n))return '儿童床'
 if(/儿童学习桌|学习桌|抽屉|桌垫|画册|文具|学习台灯/.test(n)&&x<3700)return '学习桌'
 if(/床尾书格|书格|绘本|图册/.test(n))return '床尾书格'
 if(/儿童房移门柜|换季储物|衣柜踢脚|移门饰板|移门拉手/.test(n))return '儿童移门柜'
 if(name.startsWith('家具/')&&/电脑椅|脚轮|扶手/.test(n))return '电脑椅'
 if(/工作室收纳柜|收纳柜分缝|打印机|出纸槽/.test(n))return '工作室收纳柜'
 if(/工作室电脑桌|升降桌架|桌下理线槽|工作室桌垫|屏幕|显示器|显示面板|键盘|键帽|鼠标|电脑主机|主机/.test(n))return '电脑桌'
 if(/^(家具|柜体)\//.test(name))return n
 return null
}
function body(b){return !/灯具|饰面/.test(b[0])}
function bounds(parts){
 let a=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
 for(let b of parts)for(let j=0;j<3;j++){a[j]=Math.min(a[j],b[j+1]);a[j+3]=Math.max(a[j+3],b[j+4])}
 return a
}
// Catalog-only pieces. Their proxy boxes also drive CAD, collision and fallback rendering.
const piano='钢琴 KAWAI CA901EP',gaming='电竞椅 傲风 C3 Pro'
const products=new Map([
 [piano,{color:'#231e20',spec:'KAWAI CA901EP · 1445 × 470 × 1010 mm\n黑色亮面琴体、88 键、三踏板。按参考图建模，不含琴凳。',
  boxes:[[-722.5,45,0,722.5,235,1010,10],[-722.5,-235,616,722.5,45,758,10],
   [-631,-226,758,631,23,771,7],[-722.5,-235,0,-684,45,616,10],[684,-235,0,722.5,45,616,10],[-116,-75,20,116,45,71,24]]}],
 [gaming,{color:'#2d2c30',spec:'AutoFull 傲风 C3 Pro · 黑金\n五爪底座 700，按 700 × 700 mm 估算占地。总高 1190–1270，座高 440–520，默认 1230 / 480 mm。座宽 525，座长 580，座深 340–430，坐垫厚 115，靠背宽 550、高 800，扶手面 90 × 275，离地 590–740 mm。\n全钢框架、高弹定型棉、工学腰托 Pro、呼吸循环坐垫、亲肤软包扶手、四级气压杆、尼龙五爪和软 PVC 静音轮。图片标注为手工测量值。',
  boxes:[[-350,-350,0,350,350,145,10],[-48,-48,145,48,48,365,4],
   [-262.5,-298,365,262.5,282,480,10],[-275,124,480,275,324,1230,10],
   [-350,-162,361,-260,113,670,10],[260,-162,361,350,113,670,10]]}]
])
const sofa513='PS513 组合沙发',solo8001='8001 单人沙发',walnutTV='胡桃木电视柜',sideTea='双层茶几',smartmi='智米智能马桶 3S'
const salonNames={Four:sofa513,Three:'PS513 三座',Recliner:solo8001,Low:walnutTV,Long:'四抽柜',Wide:'五抽柜',Tea:sideTea,Smartmi:smartmi}
const sofaBoxes=(w,d,h,s,a)=>[[-w/2,-d/2,0,w/2,d/2,s,10],[-w/2,d/2-350,s,w/2,d/2,h,10],
 [-w/2,-d/2,s,-w/2+a,d/2,610,10],[w/2-a,-d/2,s,w/2,d/2,610,10]]
products.set(sofa513,{color:'#363537',main:'Nappa',spec:'PS513 · 深 1090，高 920 mm。座深 600，扶手高 610。按座高 430 建模，C/E 款实物座高 450。总长含软包。',
 sizes:[3570,3970,3190,2830,2570].map(w=>[w,1090,920]),boxes:sofaBoxes(3570,1090,920,430,355)})
products.set(solo8001,{color:'#bc6639',main:'Nappa',spec:'8001 · 880 × 910 × 1000 mm。座宽 450，座深 540，座高 460，扶手高 600。收起姿态。',
 boxes:sofaBoxes(880,910,1000,460,215)})
products.set(walnutTV,{color:'#905d42',main:'Oak',spec:'深 300，高 360 mm。1600–2000 三抽，2200 四抽，2400 五抽。手工测量误差约 20–30 mm。',
 sizes:[2000,1600,1800,2200,2400].map(w=>[w,300,360]),boxes:[[-1000,-150,0,1000,150,360,10]]})
products.set(sideTea,{color:'#845238',main:'Oak',spec:'主台高 360，侧台高 380 mm。总长按包含侧台估算，基准款侧台 400 × 300 mm。手工测量误差约 20–30 mm。',
 sizes:[1200,1000,1300,1400].flatMap(w=>[600,500].map(d=>[w,d,380])),
 boxes:[[-380,-300,0,600,300,360,10],[-600,-284,0,-380,284,16,4],[-535,-130,16,-515,130,366,4],[-600,-150,366,-200,150,380,4]]})
products.set(smartmi,{color:'#f3f6fa',main:'Ceramic',spec:'智米 3S · ZNMTY11ZM-300 / -400。宽 410 × 深 693 × 高 465 mm，220 V，780 W。安装坑距需现场确认。',
 boxes:[[-205,-346.5,0,205,346.5,465,10]]})
const fridge='海尔 617L 十字对开冰箱',vanity='多瑞 R30 洗漱台与镜柜'
const studyDesk='浪森昼光 Ultra 3.0 学习桌',studyChair='浪森舒背学习椅'
const familyNames={Chill:fridge,Daily:vanity,Study:studyDesk,Seat:studyChair}
const bowls=new Map([[910,570],[610,440],[710,480],[810,510],[1010,620],[1110,630],[1210,670]])
products.set(fridge,{tones:{丝缎灰:'#62666d',冰雪白:'#f4f5f3'},color:'#62666d',main:'Enamel',spec:'海尔 BCD-617WGHTDB9VBU1 · 617 L · 钣金面板，冰雪白 / 丝缎灰。含把手与电源线，905 × 594 × 1925 mm。',
 boxes:[[-452.5,-297,0,452.5,297,1925,10]]})
products.set(vanity,{color:'#e4dcd4',main:'Putty',spec:'多瑞 R30 陶瓷盆 · 盆深约 150，镜柜高 750、深 150 mm。示例台面高 850、镜柜底高 1250 mm，总高可改。',
 sizes:[...bowls.keys()].map(w=>[w,500,2000]),boxes:[[-455,-250,299,455,250,850,10],[-455,100,1250,455,250,2000,7],[-25,30,850,25,220,1010,8]]})
products.set(studyDesk,{color:'#e1c59b',main:'Birch',spec:'北美花旗松桌面和书架，碳钢桌腿、背板和抽屉。桌高 640–850 mm，书架高 850。可连椅成组添加。',
 sizes:[[1050,650,1590],[1200,650,1590]],boxes:[[-525,-325,620,525,325,740,10],[-500,0,740,500,325,1590,10],
 ...[-435,435].map(x=>[x-45,-325,0,x+45,325,620,7])]})
products.set(studyChair,{color:'#e8e5dd',main:'Putty',spec:'座面 440 × 420 mm。座高 350–550，整椅高 790–990 mm。',
 boxes:[[-300,-340,0,300,340,140,10],[-230,-245,140,230,235,450,7],[-195,128,450,195,270,890,10],
 ...[-238,238].map(x=>[x-40,-165,390,x+40,86,600,10])]})
const hasStrip=o=>o?.type===studyDesk||o?.type===vanity||!!products.get(o?.type)?.rise
const stripLevel=o=>o.strip??(o.type===activeNames.ChillDesk?0:75)
function showProductSpec(id,type){
 const product=products.get(type)
 $(id).hidden=!product
 $(id).textContent=product?'原型规格 · '+product.spec:''
}
// Store an override only when a built-in is changed. Attached pieces use furniture-local identity.
const decorTypes={
 '吸顶灯':[420,420,85,1],'线性灯':[950,105,65,1],'筒灯':[145,145,80,1],
 '吊灯':[340,340,290,1],'落地灯':[330,330,1580,1],'台灯':[210,210,425,1],
 '陶瓷花器':[200,200,310],'绿植':[330,330,720],'装饰画':[650,42,470],
 '艺术摆件':[270,170,315],'书籍':[270,185,75],'餐盘':[220,220,24],
 '靠枕':[410,165,385],'窗帘':[420,84,2590],'地毯':[1800,1400,15],'层板':[920,280,42]
}
const blankDress=()=>({overrides:{},added:[]})
let dress=blankDress(),accessories=new Map()
const hasDress=()=>dress.added.length||Object.keys(dress.overrides).length||items?.some(o=>o.decor&&Object.keys(o.decor).length)
function validDecor(v,original=false){
 return v&&(v.replica===undefined||validSize(v.replica)&&typeof v.template==='string'&&v.template.length<=100)&&validMount(v.mount)&&(original&&v.type==='原件'||Object.hasOwn(decorTypes,v.type))&&
  (v.scale===undefined||Number.isFinite(v.scale)&&v.scale>=.25&&v.scale<=3)&&[v.x,v.y,v.z,v.angle,v.power].every(Number.isFinite)&&
  (v.anchorSize===undefined||Array.isArray(v.anchorSize)&&v.anchorSize.length===4&&validSize(v.anchorSize.slice(0,3))&&Number.isFinite(v.anchorSize[3]))&&
  (v.anchor===undefined||Array.isArray(v.anchor)&&v.anchor.length===3&&v.anchor.every(Number.isFinite)&&getRoom(v.anchor[0],v.anchor[1])>=0&&v.anchor[2]>=0&&v.anchor[2]<4)&&
  v.angle>=-360&&v.angle<=360&&v.power>=0&&v.power<=200&&v.z>=0&&v.z+(decorTypes[v.type]?.[2]||0)*(v.scale??1)<=2800.001&&getRoom(v.x,v.y)>=0
}
function validOverrides(v){
 return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=500&&
 Object.entries(v).every(([k,d])=>k.length<=100&&k!=='__proto__'&&(d===false||validDecor(d,true)))
}

;
/* src/model/collection.js */
// Catalog entries only. The CAD proxies share the bounds of the Blender packs.
const activeNames={ChillDesk:'X-WIN I Chill 智控升降桌',XD:'骁骑 XD1 电竞升降桌',Wing:'26款掌控者 电竞升降桌',Row:'OES 双桨划船机'}
const fittingNames={Bowl:'九牧 枪灰单槽水槽',Washer:'美的 X6P Ultra 洗碗机',Oven:'美的 嵌入式烤箱',Heater:'海尔 JSLQ27-16E5SDU1 燃气热水器',Rain:'方形顶喷花洒套装'}
const g513='林氏 G513-A/C 电动沙发'
const reclineNames={ThreeClosed:g513,FourClosed:'G513 四座',ThreeOpen:'G513 三座展开',FourOpen:'G513 四座展开'}
products.set(g513,{main:'Nappa',color:'#302a29',tones:{黑茶色:'#302a29',栗木棕:'#a46440'},
 spec:'座高 460，座深 560，扶手高 660 mm。面向沙发分左右。收起深 1030，脚托全开深 1560 mm。靠背最多再后倾 25°，预留 185 mm（模拟）。',
 sizes:[3150,2700,3400,3720].flatMap(w=>[1030,1560].map(d=>[w,d,970])),
 boxes:sofaBoxes(3150,1030,970,460,370)})
function liftDesk(width,depth,span,leg){
 return [[-width/2,-depth/2,725,width/2,depth/2,750,10],[-span/2,-80,665,span/2,80,725,4],
 [-width*.245,153,665,width*.245,273,725,4],
 [width/2-262,-depth/2,693,width/2-138,70-depth/2,725,4],
 ...[-span/2,span/2].flatMap(x=>[
  [x-52,-300,684,x+52,300,725,4],[x-29,-145,647,x+29,-41,705,4],
  [x-leg/2,-310,0,x+leg/2,310,45,4],[x-leg/2,-50,45,x+leg/2,50,725,4]])]
}
products.set(activeNames.ChillDesk,{main:'Oak',color:'#cf9663',tones:{'红橡木色 · 白腿':'#cf9663','黑胡桃色 · 黑腿':'#654333'},
 spec:'双电机，桌高 730–1220 mm。600 mm 主板与 150 mm 后板，圆形双节立柱。可在属性中改高度。',
 sizes:[1400,1200,1600].map(w=>[w,750,750]),boxes:liftDesk(1400,750,1040,80),rise:[730,1220]})
products.set(activeNames.XD,{main:'Slate',color:'#25252b',spec:'25 mm 桌板。1400 标准/升级款为单电机，桌高 720–1170 mm。旗舰款双电机，桌高 710–1170 mm。',
 sizes:[1800,1400,1600,2000].map(w=>[w,w===1400?700:800,750]),boxes:liftDesk(1800,800,1600,80),rise:[710,1170]})
products.set(activeNames.Wing,{main:'Slate',color:'#28272a',spec:'暗夜黑，25 mm 桌板、三节钢柱、双电机。桌高 640–1290 mm。机甲侧脚带紫色灯条，未含电脑设备。',
 sizes:[1800,1670,2000].map(w=>[w,833,750]),boxes:liftDesk(1800,833,1560,150),rise:[640,1290]})
products.set(activeNames.Row,{main:'Steel',color:'#a4a9ae',spec:'底座宽 310，长 1320，脚踏高 320 mm。含双桨的静态外宽 620、总高 780 mm 为估算，未含运动净空。',
 boxes:[[-155,-660,0,155,-402,320,4],[-40,-460,120,40,660,320,10],[-155,580,0,155,660,150,10],
 [-145,250,310,145,525,435,4],...[-225,225].map(x=>[x-85,-212,88,x+85,24,780,10])]})
products.set(fittingNames.Bowl,{main:'Slate',color:'#434144',spec:'304 不锈钢 · 06591-9AZ-1 宽 780，06590-9AZ-1 宽 700 mm。含沥水篮与龙头，台面以上高约 385 mm。未标盆深，仅模拟台面可见部分，不切割橱柜。',
 sizes:[[780,480,385],[700,480,385]],boxes:[[-390,-240,0,390,240,20,10],[-36,0,20,36,226,385,4],[-348,-210,20,-120,155,30,4]]})
products.set(fittingNames.Washer,{main:'Slate',color:'#37383d',spec:'X6P Ultra · 598 × 585 × 775 mm，20 套，额定功率 1828 W，工作周期用水 10.4 L。',
 boxes:[[-299,-292.5,80,299,292.5,775,10],[-270,-220,0,270,270,80,4]]})
products.set(fittingNames.Oven,{main:'Slate',color:'#454449',spec:'黑钢玻璃 · 595 × 568 × 454 mm。图中未标型号，不含高柜。按底高 900 mm 示意。',
 bottom:900,wall:true,boxes:[[-297.5,-250,0,297.5,284,454,10],[-246,-284,312,246,-250,336,8]]})
products.set(fittingNames.Heater,{main:'Enamel',color:'#9ab6c9',spec:'天然气 12T · 机身 340 × 175 × 540 mm。按机身外框占位，烟口与底部接口简化，底高暂按 1250 mm。',
 bottom:1250,wall:true,boxes:[[-170,-87.5,0,170,87.5,540,10]]})
products.set(fittingNames.Rain,{main:'Trim',color:'#55565a',tones:{枪灰色:'#55565a',冰河银:'#c2c7cb',奶油白:'#f6eee0'},
 spec:'置物台 350 × 145，顶喷 295 × 210，手持 110 mm。升降杆 950–1250，示意取 1100。含软管总高约 1660，进深约 600，置物台离地约 1050 mm。',
 bottom:500,wall:true,boxes:[[-175,155,520,175,300,564,10],[-155,175,0,155,210,520,4],[-14,-200,1500,14,278,1660,10],
 [-15,228,564,15,270,1500,10],[-147.5,-300,1495,147.5,-90,1520,10]]})

// Facing the sofa, bit 0 is left, bit 1 right. Old plans have only total depth.
const footrests=o=>o.rests??(dimensions(o)[1]>=1295?3:0)
const deskRange=(type,width)=>type===activeNames.XD&&width===1400?[720,1170]:products.get(type)?.rise
// Channels in percent, ordered as L/R footrests, then L/R backrests.
function sofaPose(o){
 const mask=footrests(o)
 return o.recline||[mask&1?100:0,mask&2?100:0,0,0]
}
const restMask=p=>(p[0]>0?1:0)+(p[1]>0?2:0)
function validRecline(o){
 const a=o.recline
 return a===undefined||o.type===g513&&Array.isArray(a)&&a.length===4&&
  a.every(n=>Number.isFinite(n)&&n>=0&&n<=100)&&o.rests===restMask(a)
}
// 185 mm covers the swept rear contour measured from the two GLB widths.
const backTravel=percent=>1.85*percent
function sofaSpan(p){
 const front=5.3*Math.max(p[0],p[1]),rear=backTravel(Math.max(p[2],p[3]))
 return {depth:1030+front+rear,offset:(front-rear)/2}
}
function sofaShift(o,candidate){
 const from=sofaSpan(sofaPose(o)),to=sofaSpan(sofaPose(candidate))
 return from.offset*dimensions(o)[1]/from.depth-to.offset*dimensions(candidate)[1]/to.depth
}
function pieceParts(o,k){
 if(cabinetTypes[o.type])return cabinetParts(o)
 if(o.type!==g513)return k.list
 const p=sofaPose(o)
 if(!p.some(Boolean))return k.list
 const {depth,offset}=sofaSpan(p),y=v=>(v+offset)*k.h/depth
 const parts=k.list.map(b=>b.slice())
 for(const b of parts){b[2]=y(b[2]);b[5]=y(b[5])}
 const seats=dimensions(o)[0]>=3300?4:3,base=seats===4?3400:3150
 const edge=(base/2-370)*k.w/base,span=2*edge/seats
 for(let i=0;i<2;i++){
  const x=i?edge-span:-edge
  if(p[i])parts.push(['家具/'+g513,x,y(-515-5.3*p[i]),40,x+span,y(-515),470,10])
  if(p[i+2])parts.push(['家具/'+g513,x,y(515),350,x+span,y(515+backTravel(p[i+2])),970,10])
 }
 return parts
}

function validPresetValue(o,v){
 const range=products.get(o.type)?.rise
 return range?integer(v,...range):o.type===g513&&Array.isArray(v)&&v.length===4&&v.every(x=>integer(x,0,100))
}
function validTiming(p){
 return p.timing===undefined||p.linked&&p.timing&&integer(p.timing.step,1,200)&&
  integer(p.timing.delay,0,60000)&&integer(p.timing.speed,25,300)
}
function validPresets(o){
 if(o.presets===undefined)return true
 const names=new Set()
 return Array.isArray(o.presets)&&o.presets.length<=32&&o.presets.every(p=>{
  if(!p||typeof p.name!=='string'||!p.name||p.name.length>32||p.name.trim()!==p.name||
    typeof p.linked!=='boolean'||!validTiming(p)||!validPresetValue(o,p.value))return false
  const key=p.linked+':'+p.name
  if(names.has(key))return false
  names.add(key)
  return true
 })
}
// Two optional slots on each instance. Store only the actuator coordinates.
function validMemories(o){
 const slots=o.memories
 if(slots===undefined)return true
 const range=products.get(o.type)?.rise
 return (o.type===g513||!!range)&&Array.isArray(slots)&&slots.length===2&&slots.every(v=>
  v===null||validPresetValue(o,v))
}

;
/* src/model/cabinet.js */
// The case dimensions stay editable. Appliance and board dimensions are in mm.
const cabinetTypes={
 定制衣柜:{size:[1600,600,2300],bays:['挂衣','柜门','层板'],shelves:4},
 定制橱柜:{size:[1800,620,900],bays:['柜门','抽屉','柜门'],shelves:1},
 定制书柜:{size:[1200,320,2100],bays:['层板','层板','层板'],shelves:5}
}
const inserts={
 洗碗机:[fittingNames.Washer,598,585,775],
 烤箱:[fittingNames.Oven,595,568,454],
 '水槽 700':[fittingNames.Bowl,700,480,385],
 '水槽 780':[fittingNames.Bowl,780,480,385],
 燃气灶:['厨房灶具',915,470,37]
}
const cabinetOptions=type=>['层板','柜门','抽屉',...(type==='定制橱柜'?Object.keys(inserts):['挂衣'])]
for(const [type,{size:[w,d,h]}] of Object.entries(cabinetTypes)){
 products.set(type,{color:'#c59e76',tones:{原木:'#c59e76',暖白:'#eee8dc',深胡桃:'#644935'},
  spec:'添加后编辑分格、层板和尺寸。板厚 18 mm。'+(type==='定制橱柜'?'可按格嵌入电器，台面高为柜高。开孔、散热和接管需按实物复核。':''),
  boxes:[[-w/2,-d/2,0,w/2,d/2,h,10]]})
}
const wallTV='壁挂电视',wallHood='壁挂油烟机'
products.set(wallTV,{wall:true,bottom:900,color:'#171d24',spec:'薄边屏和背挂架。示意尺寸，可调整离地高度。',
 sizes:[[1450,75,835],[1230,75,710],[1670,75,960]],
 boxes:[[-725,-32,0,725,5,835,4],[-716,-37.5,14,716,-32,826,10],[-245,5,240,245,37.5,595,8],[-19,-36,4,19,-32,9,7]]})
products.set(wallHood,{wall:true,bottom:1500,color:'#34373c',spec:'顶吸式 · 集烟罩、滤网与烟道外壳。尺寸与高度为示意。',
 boxes:[[-450,-250,4,450,250,76,10],[-446,-249,76,446,248,88,8],[-220,-20,88,220,250,700,10],
 [-375,-208,88,375,220,138,4],[-118,-252,20,118,-250,58,4],
 ...[-54,-18,18,54].map(x=>[x-7,-254,34,x+7,-252,42,7]),
 ...Array.from({length:21},(_,i)=>[i*34-350,-180,0,i*34-330,190,4,8])]})
const wallAppliance=type=>[wallTV,wallHood,fittingNames.Heater].includes(type)
function cabinetSpec(o){
 const def=cabinetTypes[o.type]
 return o.cabinet||{bays:def.bays,shelves:def.shelves}
}
function cabinetLayout(o){
 const [w,d,h]=dimensions(o),{bays,shelves}=cabinetSpec(o)
 const kitchen=o.type==='定制橱柜'
 let depth=kitchen?300:200,height=Math.max(kitchen?450:360,120+shelves*45)
 const widths=bays.map(name=>{
  const unit=inserts[name]
  if(!unit){
   if(name==='挂衣'){depth=Math.max(depth,480);height=Math.max(height,950)}
   return 200
  }
  const top=name==='燃气灶'||name.startsWith('水槽')
  depth=Math.max(depth,unit[2]+(top?70:12))
  height=Math.max(height,top?550:unit[3]+(name==='洗碗机'?30:125))
  return unit[1]+(top?40:6)
 })
 const min=widths.reduce((sum,n)=>sum+n,18*(bays.length+1))
 const issue=w<min||h<height||d<depth?'当前分格至少需要 '+min+' × '+depth+' × '+height+' mm（宽 × 深 × 高）':
  h+Math.max(0,...bays.map(name=>name.startsWith('水槽')||name==='燃气灶'?inserts[name][3]:0))>2800?'台面设备超过层高':''
 const {spans=[],levels=[]}=cabinetSpec(o)
 const free=widths.filter((_,i)=>!spans[i]).length
 const remain=w-min-widths.reduce((sum,n,i)=>sum+(spans[i]?spans[i]-n:0),0)
 const invalid=widths.findIndex((n,i)=>spans[i]&&spans[i]<n)
 const badLevel=levels.findIndex(row=>row.some((z,i)=>z<(row[i-1]??80)+36||z>h-(kitchen?60:48)))
 const warning=issue||(invalid>=0?'第 '+(invalid+1)+' 格净宽至少 '+widths[invalid]+' mm':
  remain<-.001?'固定净宽超出可用宽度，请缩小或留空一格':!free&&remain>.001?'剩余 '+Math.round(remain)+' mm，请留一格自动分配':
  badLevel>=0?'第 '+(badLevel+1)+' 格层板须自下而上，相隔至少 36 mm，并在柜体内':'')
 return {widths:widths.map((n,i)=>spans[i]||n+remain/free),issue:warning}
}
function validCabinet(o){
 if(o.hang!==undefined&&(!wallAppliance(o.type)||!Number.isFinite(o.hang)||o.hang<0||o.hang+dimensions(o)[2]>2800))return false
 if(!Object.hasOwn(cabinetTypes,o.type))return o.cabinet===undefined
 if(o.cabinet!==undefined&&(!o.cabinet||typeof o.cabinet!=='object'))return false
 const cfg=cabinetSpec(o)
 const aligned=(key,check)=>cfg[key]===undefined||Array.isArray(cfg[key])&&cfg[key].length===cfg.bays.length&&cfg[key].every(check)
 return Array.isArray(cfg.bays)&&integer(cfg.bays.length,1,8)&&integer(cfg.shelves,0,10)&&
  aligned('spans',v=>integer(v,0,14045))&&aligned('levels',v=>Array.isArray(v)&&v.length<=10&&v.every(z=>integer(z,1,2800)))&&
  aligned('travel',v=>integer(v,1,100))&&aligned('left',v=>typeof v==='boolean')&&
  aligned('opened',(v,i)=>integer(v,0,drawerCount(o,cfg.bays[i])))&&
  (cfg.rate===undefined||Number.isFinite(cfg.rate)&&cfg.rate>=0&&cfg.rate<=10000)&&
  cfg.bays.every(name=>cabinetOptions(o.type).includes(name))&&!cabinetLayout(o).issue
}
function drawerCount(o,name){
 if(name==='抽屉')return Math.max(2,Math.round((dimensions(o)[2]-(o.type==='定制橱柜'?92:80))/230))
 return name==='柜门'||name==='燃气灶'||typeof name==='string'&&name.startsWith('水槽')?1:0
}
function cabinetParts(o,cutList){
 const [w,d,h]=dimensions(o),{bays,shelves}=cabinetSpec(o),{widths,issue}=cabinetLayout(o)
 if(issue)return kit.get(o.type).list
 const [sx,sy,sz]=scaleFactors(o),parts=[],{levels,left}=cabinetSpec(o)
 const kitchen=o.type==='定制橱柜',top=h-(kitchen?30:18),front=-d/2,back=d/2
 if(cutList&&kitchen)cutList.push({label:'整块台面',long:w,short:d,thick:30,bay:'整柜'})
 let bay=0,leaf
 function board(x,y,z,u,v,t,material=10,label='柜体板'){
  if(u<=x||v<=y||t<=z)return
  if(cutList&&(material===10||material===11)){
   const [thick,short,long]=[u-x,v-y,t-z].sort((a,b)=>a-b)
   cutList.push({label:material===11?'背板':label,long,short,thick,bay})
  }
  const b=['家具/'+o.type,x/sx,y/sy,z/sz,u/sx,v/sy,t/sz,material]
  if(leaf)b.leaf=leaf
  parts.push(b)
  return b
 }
 function door(l,r,z,t,drawer=0){
  if(t-z<12)return
  const n=!drawer&&r-l>650?2:1
  for(let i=0;i<n;i++){
   const width=(r-l)/n,x=l+width*i
   const edge=front,reverse=n===2?!i:left?.[bay-1]
   leaf={bay:bay-1,drawer,reach:Math.min(d-80,420),x:reverse?x+2:x+width-2,y:front+6,sign:reverse?-1:1}
   if(drawer){
    const rear=edge+d-35
    board(x+15,edge+24,z+20,x+width-15,rear,z+38,10,'抽底')
    for(const a of [x+15,x+width-33])board(a,edge+24,z+38,a+18,rear,t-26,10,'抽侧')
    board(x+33,rear-18,z+38,x+width-33,rear,t-26,10,'抽后板')
   }
   board(x+2,edge+6,z+2,x+width-2,edge+24,t-2,10,drawer?'抽面':'门板')
   if(t-z<70){leaf=null;continue}
   const y=Math.min(t-44,z+1040)
   if(!drawer&&t-z>400){
    const a=x+(reverse?width-36:36)
    board(a-5,front,y-118,a+5,front+6,y,4)
   }else board(x+width/2-52,edge,y-4,x+width/2+52,edge+6,y+4,4)
   leaf=null
  }
 }
 let l=-w/2+18
 board(-w/2,front+24,0,l,back,top)
 bays.forEach((name,i)=>{
  bay=i+1
  const r=l+widths[i],x=(l+r)/2,unit=inserts[name]
  const cut=name.startsWith('水槽')||name==='燃气灶'
  board(r,front+24,0,r+18,back,top)
  board(l,back-8,65,r,back,top,11)
  if(name!=='洗碗机'){
   board(l,front+24,62,r,back-8,80)
   board(l,front+65,0,r,front+83,62,4)
  }
  const a=i?l-9:l-18,b=i===bays.length-1?r+18:r+9
  if(cut){
   const dx=unit[1]/2-14,dy=unit[2]/2-14
   board(a,front,top,x-dx,back,h,27);board(x+dx,front,top,b,back,h,27)
   board(x-dx,front,top,x+dx,-dy,h,27);board(x-dx,dy,top,x+dx,back,h,27)
   door(l,r,62,top)
  }else board(a,front,top,b,back,h,kitchen?27:10)
  if(unit){
   const [type,width,depth,height]=unit
   const z=cut?h:name==='洗碗机'?0:Math.min(900,top-height-5)
   const y=cut?0:front+depth/2
   const proxy=board(x-width/2,y-depth/2,z,x+width/2,y+depth/2,z+height,4)
   proxy.unit={type,x,y,width,depth,height}
   if(cutList)cutList.push({label:name+(cut?' 台面开孔':' 安装净空'),long:cut?width-28:width,short:cut?depth-28:height,thick:0,bay,center:x+w/2,base:cut?d/2:z})
   if(!cut){
    for(const [start,end] of [[l,x-width/2-2],[x+width/2+2,r]])board(start,front+6,80,end,front+24,top)
    if(z>80){board(l,front+24,z-18,r,back-8,z);door(l,r,62,z)}
    door(l,r,z+height,top)
   }
  }else if(name==='挂衣'){
   board(l,front+25,top-238,r,back-8,top-220)
   board(l,-12,top-330,r,12,top-306,8)
  }else if(name==='抽屉'){
   const n=drawerCount(o,name),step=(top-62)/n
   for(let j=0;j<n;j++)door(l,r,62+j*step,62+(j+1)*step,j+1)
  }else{
   const heights=levels?.[i]?.length?levels[i]:Array.from({length:shelves},(_,j)=>80+(top-80)*(j+1)/(shelves+1))
   for(const z of heights)board(l,front+25,z-9,r,back-8,z+9,10,'层板')
   if(name==='柜门')door(l,r,62,top)
  }
  l=r+18
 })
 return parts
}

// Use the same hinge or rail for layout, swept collision and both GPU passes.
function leafAmount(o,m){
 const c=o.cabinet
 return c?.opened?.[m.bay]===(m.drawer||1)?(c.travel?.[m.bay]??100)/100:0
}
function leafTransform(m,t){
 const angle=m.drawer?0:m.sign*t*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle)
 const dx=m.drawer?t*m.delta[0]:m.x-c*m.x+s*m.y
 const dy=m.drawer?t*m.delta[1]:m.y-s*m.x-c*m.y
 return (x,y,normal=false)=>[c*x-s*y+(normal?0:dx),s*x+c*y+(normal?0:dy)]
}
function leafBox(m,t){
 const transform=leafTransform(m,t)
 const b=orientedBox(m.closed,outline(m.closed).map(([x,y])=>transform(x,y)))
 b.rig=m
 return b
}

;
/* src/network/specification.js */
const utilityKinds=['上水','下水','排污','燃气','电线','插座','开关']
const pipeKind=u=>utilityKinds.indexOf(u.type)<5
const installDefaults={front:500,side:0,back:0,top:0}
const electrical=u=>['电线','插座','开关'].includes(u.type)
const drainage=u=>['排污','下水'].includes(u.type)
function compatibleFeed(u,v){
 return (!electrical(u)||u.circuit===v.circuit)&&(u.type===v.type||u.type==='电线'&&['插座','开关'].includes(v.type))
}
// Per-plan design inputs. Unmeasured pipe ports are examples, never inferred
// as-built locations. Null limits are deliberately different from zero.
const supplyTypes=utilityKinds.slice(0,5)
const sections=[1.5,2.5,4,6,10,16,25,35]
const engineeringDefaults={
 sources:[[3870,9080,600],[3960,9080,0],[2080,5930,0],[4140,9070,1100],[6220,9320,1550]],
 mode:'open',slot:'',minFall:null,maxFall:null,wallLimit:null,floorLimit:null,
 voltage:220,pf:1,drop:3,breaker:null,amps:sections.map(()=>null)
}
// An absent override inherits the legacy whole-plan values. Only user-entered
// equipment is included in the panel schedule.
const protectionTypes=['待核','MCB','RCBO','MCB+RCCB']
const rcdTypes=['待核','AC','A','F','B']
const boxDefaults={name:'DB-1',ways:null,main:null,margin:0}
function validPanel(v,within){
 const box=v.board
 const rating=n=>n===null||within(n,.01,1000)
 const ok=b=>typeof b?.name==='string'&&b.name.trim().length>0&&b.name.length<=24
 if(box!==undefined&&(!ok(box)||!rating(box.main)||!within(box.margin,0,100)||
    !(box.ways===null||integer(box.ways,1,500))))return false
 const list=v.branches
 if(list===undefined)return true
 return Array.isArray(list)&&list.length<=200&&list.every(b=>ok(b)&&protectionTypes.includes(b.device)&&
  rcdTypes.includes(b.type)&&rating(b.breaker)&&rating(b.leak)&&rating(b.rccb??null)&&['待核','B','C','D'].includes(b.curve)&&
  within(b.pf,.01,1)&&within(b.voltage,1,500)&&within(b.drop,.01,100)&&Array.isArray(b.amps)&&
  b.amps.length===sections.length&&b.amps.every(n=>n===null||within(n,0,1000)))&&new Set(list.map(b=>b.name)).size===list.length
}
function branchSpec(r,name){
 const {voltage,pf,drop,breaker,amps}=r
 return r.branches?.find(b=>b.name===name)||{name,voltage,pf,drop,breaker,amps,device:'待核',curve:'待核',type:'待核',leak:null}
}
const hasLeak=b=>b.device==='RCBO'||b.device==='MCB+RCCB'
function protection(b){
 const parts=[]
 if(b.device==='待核')return parts
 const rating=(b.curve==='待核'?'':b.curve)+(b.breaker??'?')+' A'
 const rcd=b.type+' 型 '+(b.leak??'?')+' mA'
 parts.push(b.device==='RCBO'?'RCBO '+rating+' '+rcd:'MCB '+rating)
 if(b.device==='MCB+RCCB')parts.push('RCCB '+rcd+' · '+(b.rccb?b.rccb+' A':'额定电流待核'))
 return parts
}
function boardReport(circuits,rules){
 const box=rules.board||boxDefaults
 const current=circuits.reduce((n,g)=>n+g.current,0)
 const alerts=[]
 if(circuits.length){
  if(!box.ways||!box.main)alerts.push('出线回路数或总开关待填')
  if(box.ways&&circuits.length>box.ways)alerts.push('出线回路超出箱体容量')
  if(box.main&&current>box.main)alerts.push('已计电流超过总开关额定值')
  if(circuits.some(g=>g.missing))alerts.push('部分负载未知')
 }
 return {text:box.name+' · '+circuits.length+' / '+(box.ways??'?')+' 路 · 已计 '+current.toFixed(2)+' A · 总开关 '+(box.main??'?')+' A',alerts}
}

function validEngineering(v,within,point){
 if(!v||!validPanel(v,within))return false
 if(!v||!['open','cross'].includes(v.mode)||!['','floor','mixed'].includes(v.slot))return false
 const optional=(n,max,min=0)=>n===null||within(n,min,max)
 return Array.isArray(v.sources)&&v.sources.length===supplyTypes.length&&
  v.sources.every(p=>Array.isArray(p)&&p.length===3&&point(...p))&&
  optional(v.minFall,1000)&&optional(v.maxFall,1000)&&
  (v.minFall==null||v.maxFall==null||v.minFall<=v.maxFall)&&
  optional(v.wallLimit,1000)&&optional(v.floorLimit,1000)&&
  within(v.voltage,1,500)&&within(v.pf,.01,1)&&within(v.drop,.01,100)&&optional(v.breaker,1000,.01)&&
  Array.isArray(v.amps)&&v.amps.length===sections.length&&v.amps.every(n=>optional(n,1000))
}
function validUtilities(d){
 const within=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max
 const point=(x,y,z)=>within(x,-2000,16000)&&within(y,-2000,13000)&&within(z,-2000,5000)
 const path=ps=>Array.isArray(ps)&&ps.length<=110&&ps.every(p=>Array.isArray(p)&&p.length===3&&point(...p))
 if(d.engineering!==undefined&&!validEngineering(d.engineering,within,point))return false
 function validRoute(u,i,list){
  if(u.local!==undefined&&(!u.auto||u.local!==true||!path(u.via)))return false
  if(u.house!==undefined&&(!u.auto||u.house!==true))return false
  if(u.watts!==undefined&&(!electrical(u)||!within(u.watts,0,1e6)))return false
  if(u.circuit!==undefined&&(!electrical(u)||typeof u.circuit!=='string'||!/^[\w一-龥][\w一-龥 -]{0,23}$/.test(u.circuit)))return false
  if(u.cores!==undefined&&(u.type!=='电线'||!integer(u.cores,1,20)))return false
  if(u.mode!==undefined&&(!u.auto||!['open','cross'].includes(u.mode)))return false
  if(u.slope!==undefined&&(!u.mode||!drainage(u)||!within(u.slope,0,1000)))return false
  if(u.auto===undefined)return ['via','parent','groove','track','moreTracks'].every(k=>u[k]===undefined)
  if(u.auto!==true||!pipeKind(u)||u.via!==undefined&&!path(u.via))return false
  if(u.parent!==undefined&&(!integer(u.parent,0,i-1)||!compatibleFeed(u,list[u.parent])||u.link?.end===0))return false
  const g=u.groove,t=u.track
  if(g===undefined)return t===undefined&&u.moreTracks===undefined
  const track=v=>path(v?.points)&&(v.partial===undefined||v.partial===true)&&v.points.length>=2&&(v.wall===undefined&&v.normal===undefined||
    typeof v.wall==='string'&&Array.isArray(v.normal)&&v.normal.length===3&&v.normal.every(n=>within(n,-1.001,1.001)))
  return (['wall','floor'].includes(g?.kind)||g?.kind==='mixed'&&!!u.mode)&&within(g.w,1,1000)&&within(g.d,1,1000)&&
   (t===undefined||track(t))&&(u.moreTracks===undefined||!!t&&Array.isArray(u.moreTracks)&&u.moreTracks.length<=32&&u.moreTracks.every(track))
 }
 if(d.prices!==undefined&&(!d.prices||typeof d.prices!=='object'||Array.isArray(d.prices)||!Object.values(d.prices).every(v=>within(v,0,1e7))))return false
 return (d.install===undefined||Object.keys(installDefaults).every(k=>within(d.install?.[k],0,3000)))&&
  (d.utilities===undefined||Array.isArray(d.utilities)&&d.utilities.length<=200&&d.utilities.every((u,i)=>
   utilityKinds.includes(u?.type)&&validRoute(u,i,d.utilities)&&(u.link===undefined||(
    integer(u.link?.host,0,199)&&typeof u.link.name==='string'&&integer(u.link.end,0,pipeKind(u)?1:0)&&
    (u.link.bay===undefined||u.link.name==='定制橱柜'&&integer(u.link.bay,0,7))&&within(u.link.a,-.5,.5)&&within(u.link.b,-.5,.5)&&within(u.link.c,0,1)))&&point(u.x,u.y,u.z)&&(pipeKind(u)?
    point(u.x2,u.y2,u.z2)&&within(u.dia,1,1000):
    [u.w,u.d,u.h].every(v=>within(v,1,2000))&&within(u.angle,-360,360))))
}
function validDress(d){
 return d&&validCeilings(d.ceilings)&&validUtilities(d)&&(d.services===undefined||typeof d.services==='boolean')&&validOverrides(d.overrides)&&Array.isArray(d.added)&&d.added.length<=200&&d.added.every(v=>validDecor(v))
}

;
/* src/model/decor.js */
function register(key,label,x,y,z,light=false,owner=null){
 const changes=owner?owner.decor:dress.overrides
 let value=changes?.[key]
 if(owner&&value?.anchor&&!value.mount){
  const [a,b,r]=value.anchor,turn=(owner.r-r)*90
  const [w,d,h]=dimensions(owner),[ow,od,oh,base]=value.anchorSize||[w,d,h,elevation(owner)]
  const [l,m]=rotated(value.x-a,value.y-b,0,0,-90*r)
  const [dx,dy]=rotated(l*w/ow,m*d/od,0,0,90*owner.r)
  const bottom=elevation(owner)+(value.z-base)*h/oh
  value={...value,x:owner.x+dx,y:owner.y+dy,z:bottom,angle:value.type==='原件'?value.angle:wrapAngle(value.angle+turn)}
 }
 const id=owner?'@'+items.indexOf(owner)+':'+key:key
 if(!accessories.has(id))accessories.set(id,{id,key,label,owner,x,y,z,light,value})
 return id
}
function muted(key,o){const p=(o?o.decor:dress.overrides)?.[key];return p!==undefined&&p?.type!=='原件'}
function originalDecoration(b){
 const [n,x,y,z,u,,,m]=b,name=n.slice(3)
 if(b.slot)return b.slot
 if(name==='客厅地毯'||name==='地毯织边')return '客厅地毯'
 if(n.startsWith('灯具/'))return name==='磁吸轨道'?name+'·'+x:name
 if(/鼠标|键盘|键帽|显示器|显示面板|屏幕|打印机|出纸槽|电脑主机/.test(name))return /键/.test(name)?'键盘':/屏幕|显示/.test(name)?'显示器':/打印|出纸/.test(name)?'打印机':name
 if(name==='茶几'&&z>=410)return '茶几书册'
 if(/沙发格枕|沙发抱枕|儿童床枕|儿童床被|儿童床尾毯|主机指示灯/.test(name))return name
 if(/^(主卧大床|东卧双人床)$/.test(name)&&z>=540)return name+(z>600?'床尾毯':u-x<500?'枕头'+y:'被子')
 if(/^(资料夹|绘本|图册|画册|文具|桌垫|工作室桌垫|工作室悬架|悬浮木架|黑钢搁板)$/.test(name))return name+'·'+x+','+y+','+z
 if(name==='电视背景')return m===16?'背景灯带'+y:name
 if(name==='电视柜'&&z>500)return '壁挂电视'
 if(/^(主卧大床|东卧双人床)$/.test(name)&&z===480)return '床头灯'
 return null
}
function keepDecoration(b,src=b,o=null){
 const key=originalDecoration(src)
 if(!key)return true
 const label=key.split('@')[0],light=b[0].startsWith('灯具/')||b[7]===16||key==='床头灯'
 const id=register(key,label,(b[1]+b[4])/2,(b[2]+b[5])/2,b[3],light,o)
 b.accessory=id
 return !muted(key,o)
}
function collectDecor(){
 for(const [key,x,y,w=1120,h=560,z=1350] of [['儿童房画',1005,7480,1190,620,1160],['沙发挂画',6784,2730,1580,790,1200],['主卧画',206,1710],['东卧画',11058,2350]]){
  if(dress.overrides[key]||wallBases.some(b=>Math.abs(b[4]-x)<1&&b[2]<=y&&b[5]>y))accessories.get(register(key,key,x+25,y+w/2,z)).size=[50,w,h]
 }
 for(const name of ['工作室移门','客厅移门']){
  const g=frameGroups.get(name),f=shell.frames[name]||{shift:0,width:g.width,mode:'frame'}
  if(f.mode==='frame')for(let j=0;j<2;j++){
   const key=name+(j?'右帘':'左帘')
   register(key,key,g.start+f.shift+(j?f.width-185:185),1740,32)
  }
 }
 register('阳台绿植','阳台绿植',9720,1170,0)
 if(theme===0&&!shell.removed.includes('墙体/CAD38')){
  for(let i=0;i<6;i++)register('搁板藏书'+i,'搁板藏书 '+(i+1),10630,3930+i*43,920)
  register('搁板花器','搁板花器',10625,4115,1360)
 }
 for(const {o} of placed){
  const add=(key,x,y,z)=>register(key,key,...position(o,x,y),scaledZ(o,z,elevation(o)-kit.get(o.type).z),false,o)
  if(o.type==='茶几')add('茶几花瓶',8320,3130,410)
  if(o.type==='餐桌'){
   add('餐桌花瓶',8550,7520,770)
   for(const y of [7115,7890])for(const x of [8300,8800])add('餐盘'+x+'·'+y,x,y,770)
  }
 }
 dress.added.forEach((value,i)=>accessories.set('+'+i,{id:'+'+i,index:i,value,label:value.type}))
 layoutDecor()
}
function decorDimensions(p,entry){
 const [w,d,h,light]=p.replica?[...p.replica,decorTypes[p.type]?.[3]]:p.type==='原件'?[...entry.size,entry.light]:decorTypes[p.type],s=p.scale??1
 return [w*s,d*s,h*s,light]
}
function decorPose(e){
 return e.value||{type:'原件',x:e.x,y:e.y,z:e.z,power:100,scale:1,angle:0}
}
function decorBox(p,entry){
 const [w,d,h]=decorDimensions(p,entry)
 const b=['',p.x-w/2,p.y-d/2,p.z,p.x+w/2,p.y+d/2,p.z+h]
 return twist(b,b,p.angle)
}
function transformPoint(e,x,y,z){
 const p=e.value,s=p.scale??1,[a,b]=rotated(x-e.x,y-e.y,0,0,p.angle)
 return [p.x+s*a,p.y+s*b,p.z+s*(z-e.z)]
}
function layoutDecor(){
 const groups=new Map()
 for(const b of M.B)if(b.accessory){
  if(!groups.has(b.accessory))groups.set(b.accessory,[])
  groups.get(b.accessory).push(b)
 }
 for(const e of accessories.values()){
  const parts=groups.get(e.id),p=e.value
  if(parts){
   const [x,y,z,u,v,t]=bounds(parts)
   e.x=(x+u)/2;e.y=(y+v)/2;e.z=z;e.size=[u-x,v-y,t-z]
  }else e.size??=/帘$/.test(e.key)?[360,72,2708]:
   /餐盘/.test(e.key)?[270,270,22]:/藏书/.test(e.key)?[145,40,280]:
   e.key==='阳台绿植'?[480,480,1130]:[200,200,370]
  if(!p)continue
  if(p.type!=='原件'){emitDecor(e);continue}
  for(const b of parts||[]){
   const src=Object.assign(b.slice(),{quad:b.quad,local:b.local})
   const ring=outline(b).map(([x,y])=>transformPoint(e,x,y,0).slice(0,2))
   const next=orientedBox(src,ring)
   next[3]=transformPoint(e,0,0,b[3])[2];next[6]=transformPoint(e,0,0,b[6])[2]
   // World geometry drives collision, shadows and export. The walk mesh is
   // transformed once after its original detail and owner transform are built.
   const i=M.B.indexOf(b)
   M.B[i]=Object.assign(next,{original:src,accessory:e.id,owner:b.owner,source:b.source,dz:b.dz})
   if(b.owner){
    const boxes=placed.find(a=>a.o===b.owner).boxes
    boxes[boxes.indexOf(b)]=M.B[i]
   }
  }
 }
 lamps=lamps.map(l=>{
  const e=accessories.get(l.slot)
  if(e?.value?.type!=='原件')return l
  const [x,y,z]=transformPoint(e,...l)
  return [x,y,z,l[3],l[4]*e.value.power/100,l[5],getRoom(x,y)]
 })
}

function emitDecor(entry){
 const {type,x,y,z,power,angle,scale=1}=entry.value,[w,d,h,light]=decorTypes[type]
 const box=(a,b,width,depth,mat,offset=0)=>{
  a*=scale;b*=scale;width*=scale;depth*=scale;offset*=scale
  const local=[(light?'灯具/':'饰品/')+type,x-width/2,y-depth/2+offset,z+a,x+width/2,y+depth/2+offset,z+b,mat]
  const part=twist(local,['',x,y,0,x,y],angle)
  part.accessory=entry.id;part.customDecor=true;M.B.push(part)
 }
 if(entry.value.replica){
  const [a,b,c]=entry.value.replica
  box(0,c,a,b,light&&power?16:7)
  if(light&&power)lamps.push([x,y,z,1550,power/100,0,getRoom(x,y)])
  return
 }
 if(light){
  const hanging=type==='吊灯',stand=type==='台灯'||type==='落地灯'
  const level=stand?h*.76:0
  if(stand){
   box(0,18,w*.7,d*.7,4);box(18,level,22,22,24)
  }else if(hanging&&z+h*scale<2800)box(h,(2800-z)/scale,12,12,4)
  box(level,h-8,w,d,power?16:7);box(h-8,h,w*.76,d*.76,24)
  if(power)lamps.push([x,y,z+level*scale,stand?1080:1750,power/100,stand?2:0,getRoom(x,y)])
 }else if(type==='绿植'){
  box(0,230,240,240,7)
  for(let i=0;i<7;i++)box(210,h-(i%3)*60,90+i*22,76,4,(i-3)*45)
 }else if(type==='装饰画'){
  box(0,h,w,25,6);box(24,h-24,w-48,30,7);box(70,h*.62,w*.64,34,13)
 }else if(type==='书籍'){
  for(let i=0;i<3;i++)box(i*25,i*25+24,w-i*7,d,[6,7,12][i])
 }else if(type==='窗帘'){
  for(let i=0;i<9;i++)box(0,h,w,16,7,(i-4)*8)
 }else if(type==='陶瓷花器'){
  box(0,220,w,d,7);box(220,h,90,90,7)
 }else box(0,h,w,d,({'层板':6,'靠枕':8,'餐盘':7,'地毯':13})[type]??24)
}

// The source CAD labels the west cooktop as part of the south cabinet,
// and the shower columns as part of the toilets. Split by component extents.

;
/* src/model/placement.js */
function serviceType([name,x,y,z]){
 if(!name.startsWith('厨卫/'))return
 const type=name.slice(3)
 if(type==='南橱柜'&&z>=885)return '厨房灶具'
 if(type==='主卫坐便器'&&y>6000)return '主卫花洒'
 if(type==='公卫坐便器'&&y>8200)return '公卫花洒'
 return type
}
const serviceHosts={[fittingNames.Bowl]:'北橱柜',厨房水槽:'北橱柜',副槽:'北橱柜',厨房灶具:'西橱柜',主卫盆:'主卫洗手台',公卫盆:'公卫洗手台'}
function serviceKits(){return [...kit.values()].filter(k=>k.service)}
function initPieces(){
 kit=new Map();fixed=[];basePalette=M.P.slice();snapLamps=lamps.slice()
 const parts=new Map()
 for(let b of M.B){
  const service=serviceType(b)
  if(service){
   b.service=service;b[0]='厨卫/'+service
   fixed.push(b)
  }
  const type=service||groupOf(b)
  if(!type){fixed.push(b);continue}
  if(!parts.has(type))parts.set(type,[])
  parts.get(type).push(b)
 }
 // Units without visible feet get a recessed base.
 for(let type of ['主卧大床','东卧双人床']){
  let [,x,y,z,u,v]=parts.get(type)[0]
  parts.get(type).push(['家具/床底支撑',x+100,y+100,0,u-100,v-100,z,6])
 }
 for(const [type,product] of products)parts.set(type,product.boxes.map(b=>['家具/'+type,...b]))
 for(let [type,list] of parts){
  let [x,y,z,u,v,t]=bounds(list.filter(body))
  if(type===vanity)z=0
  kit.set(type,{type,list,service:!!list[0].service,x:(x+u)/2,y:(y+v)/2,z,w:u-x,h:v-y,top:t})
 }
 items??=defaults()
 applyPieces()
}
function defaults(){return [...kit.values()].filter(k=>!k.service&&!products.has(k.type)).map(k=>({type:k.type,x:k.x+({'茶几':210,'单椅':320}[k.type]||0),y:k.y,r:0,mat:0,tint:null}))}
function turnVec(x,y,r){return !Number.isInteger(r)?rotated(x,y,0,0,r*90):r===1?[-y,x]:r===2?[-x,-y]:r===3?[y,-x]:[x,y]}
function position(o,x,y){
 let k=kit.get(o.type),[a,b]=turnVec((x-k.x)*(o.size?o.size[0]/k.w:1),(y-k.y)*(o.size?o.size[1]/k.h:1),o.r)
 return [a+o.x,b+o.y]
}
function footprint(o){
 const [w,d,h]=dimensions(o)
 const b=['',o.x-w/2,o.y-d/2,0,o.x+w/2,o.y+d/2,h]
 return twist(b,b,o.r*90)
}
function foot(o){
 const [w,d]=dimensions(o)
 if(Number.isInteger(o.r)){
  const a=(o.r%2?d:w)/2,b=(o.r%2?w:d)/2
  return [o.x-a,o.y-b,o.x+a,o.y+b]
 }
 const [,x,y,,u,v]=footprint(o)
 return [x,y,u,v]
}
function overlap(a,b){return a[0]<b[2]-.01&&a[2]>b[0]+.01&&a[1]<b[3]-.01&&a[3]>b[1]+.01}
function topFirst(a,b){return (b.lift||0)-(a.lift||0)||+rug(a)-+rug(b)}
function rug(o){return o.type==='客厅地毯'}
function elevation(o){
 if(o.hang!=null)return o.hang
 if(o.lift)return o.lift
 const bottom=products.get(o.type)?.bottom
 if(bottom)return bottom
 if(rug(o)||pref.hideRug)return 0
 let mat=items.find(r=>rug(r)&&!muted('客厅地毯',r)&&(Number.isInteger(r.r)&&Number.isInteger(o.r)?
  overlap(foot(r),foot(o)):planarOverlap(footprint(r),footprint(o))))
 return mat?dimensions(mat)[2]:0
}
function partBox(o,b,dz=0){
 const box=staticPart(o,b,dz)
 if(!b.leaf)return box
 const m=b.leaf,[x,y]=turnVec(m.x,m.y,o.r)
 const rig={...m,x:o.x+x,y:o.y+y,owner:o,closed:box,delta:turnVec(0,-m.reach,o.r),base:leafAmount(o,m)}
 return leafBox(rig,rig.base)
}
function staticPart(o,b,dz){
 let [n,x,y,z,u,v,t,m]=b,[a,c]=position(o,x,y),[d,e]=position(o,u,v)
 if(!Number.isInteger(o.r)){
  const part=[n,x,y,scaledZ(o,z,dz),u,v,scaledZ(o,t,dz),m]
  return orientedBox(part,rectPoints(b).map(([l,k])=>position(o,l,k)))
 }
 return [n,Math.min(a,d),Math.min(c,e),scaledZ(o,z,dz),Math.max(a,d),Math.max(c,e),scaledZ(o,t,dz),m]
}
function painted(b){
 const [n,,,z,,,,m]=b
 if(products.has(n.slice(3)))return m===10
 if(/沙发脚|沙发格枕/.test(n)||!body(b)||/屏幕|显示|主机|键盘|键帽|鼠标|桌垫|打印|出纸|画册|文具|拉手|绘本|图册|分缝|支架|脚轮|升降|理线|床底支撑/.test(n))return false
 if(/主卧大床|东卧双人床/.test(n)&&z===480)return false
 if(/茶几/.test(n)&&z>=410)return false
 return true
}
function baseColor(o){let k=kit.get(o.type);return o.tint||products.get(o.type)?.color||(o.type==="沙发"?hides[0]:null)||basePalette[(k.list.find(painted)||k.list[0])[7]]}
function applyPieces(){
 accessories=new Map()
 M.P=basePalette.slice();M.B=fixed.filter(b=>(!b.service||!dress.services)&&keepDecoration(b));placed=[]
 lamps=snapLamps.filter(l=>l[2]!==675&&l[2]!==1070&&!muted(l.slot))
 for(let o of items){
  let k=kit.get(o.type),dz=elevation(o)-k.z
  let custom=products.has(o.type)||o.type==="沙发"||o.mat||o.tint,mid=M.P.length
  if(custom)M.P.push(baseColor(o))
  let boxes=pieceParts(o,k).map(b=>{
   let a=partBox(o,b,dz)
   if(custom&&painted(b))a[7]=mid
   a.source=b;a.owner=o;a.dz=dz
   if(!keepDecoration(a,b,o))return null
   M.B.push(a)
   if(b[0].startsWith('灯具/')&&b[7]===16){
    let x=(a[1]+a[4])/2,y=(a[2]+a[5])/2
    lamps.push(Object.assign([x,y,a[3],920,.76,2,getRoom(x,y)],{slot:a.accessory}))
   }
   return a
  })
  if(hasStrip(o)&&stripLevel(o)){
   const desk=o.type===studyDesk,lift=products.get(o.type)?.rise
   // Two samples share the strip's total power. Both follow the instance.
   for(const side of [-1,1]){
    const [x,y]=position(o,side*(lift?k.w*.28:desk?252:308),lift?69-k.h/2:desk?-74:56)
    const z=scaledZ(o,lift?710:desk?1515:1625,dz)
    lamps.push([x,y,z,desk?515:430,stripLevel(o)/200,3,getRoom(x,y)])
   }
  }
  placed.push({o,boxes:boxes.filter(Boolean)})
 }
 collectDecor()
 if(dress.ceilings)applyCeilings()
}
function setFinishes(colors){
 for(let [,id,opts] of finishes)colors[id]=pref['color'+id]||opts[choice(id)]?.[1]||themePalette[id]
 for(let [id,k] of [['wc',0],['fc',25],['cc',9]])$(id).value=colors[k]
}
function palette(i){
theme=i;M.P=(''+['f4efe6 e1dace d8b892 e4dace 494840 a7cacf 976845 fff9ed 929583 c4a17b 232427 dcd4c3 a85e39 d2c0aa b5b3aa d7e1df','fff2df e5d7c8 e1c19e f2dfce b79967 b9ced6 aa7a53 fffaf1 c99886 ecd6bd 5a3b35 f1e2cd af7566 ebd1c3 b8a090 e9d7cd','c5c9ce 9fa9b3 84654e a6a5a3 242b33 94b3ca 483938 e6eaed 4e677a 695145 161e29 b4bec9 b2724f 939ca6 787f83 c3c9cd'][i]+' ffe2a9 f1ba92 302728 2985ad c35157 e6a329 283953 f7f3e8 b08c53').split(' ').map(x=>'#'+x)
M.P.push('#efe2cc','#b9bab6','#f3ede3','#b4aa9b')
themePalette=M.P.slice()
setFinishes(M.P)
for(let [id,k] of [['wc',0],['fc',25],['cc',9]]){
 $(id).oninput=()=>{clearSample(k);queueSave();pref['color'+k]=basePalette[k]=M.P[k]=$(id).value;draw()}
 $(id).onchange=()=>{savePlan();finishRows()}
}
M.B=rebuildShell().flatMap(floorParts);lamps=[]
// Keep the structural slabs under door thresholds. Finish faces share the
// analytical boundaries and world-space UVs. Shower insets take precedence.
if(zoneMode()||Object.keys(surfaces).some(zoneKey)){
 for(const b of M.B)if(b[7]===26)b[6]=1
 for(const z of zones)if(zoneMode()||surfaces[z.key])for(const p of z.parts){
  const face=orientedBox([z.key,0,0,-120,0,0,.5,25],p.quad)
  face.patch=true;M.B.push(face)
 }
}
function add(n,x,y,z,u,v,t,m){if(/电视背景|悬浮木架|黑钢搁板|电视洗墙灯/.test(n)){x+=130;u+=130}M.B.push([n,x,y,z,u,v,t,m])}
function panel(y,v,z,t,m,x=10605){add('饰面/电视背景',x,y,z,10690,v,t,m)}
if(i===0){for(let y=1720;y<4240;y+=95)if(y<2060||y>=3690)panel(y,y+50,390,2520,9);for(let j=0;j<3;j++)add('饰面/悬浮木架',10380,3870,880+j*440,10600,4470,920+j*440,6)}
if(i===1){for(let [y,v] of [[1700,1960],[2000,3770],[3810,4330]]){for(let j of [y,v-30])panel(j,j+30,500,2400,7);for(let j of [500,2370])panel(y,v,j,j+30,7)}
}
if(i===2){panel(1692,4270,390,2670,4,10691-70);for(let b of M.B)if(b[0]==='家具/电视柜'&&b[3]===680){b[1]-=75;b[4]-=75}
for(let y of [1770,4100])panel(y,y+25,390,2600,16,10590)
for(let j=0;j<3;j++)add('饰面/黑钢搁板',10350,4290,700+j*480,10690,4760,730+j*480,10)}
for(let x of [6840,9185])add('饰面/地毯织边',x,1880,15,x+24,4910,18,[6,12,7][i])
for(let y of [1880,4886])add('饰面/地毯织边',6840,y,15,9209,y+24,18,[6,12,7][i])
function lamp(n,x,y,z,r,w,d,p=1,k=0){
const slot=['学习台灯','床头灯','餐桌纸灯'].includes(n)?n:n+'@'+x+','+y
let name='灯具/'+n;lamps.push(Object.assign([x,y,z,r,p,k,getRoom(x,y)],{slot}))
const first=M.B.length
add(name,x-w/2,y-d/2,z,x+w/2,y+d/2,z+32,16)
add(name,x-w/2,y-d/2,z+32,x+w/2,y+d/2,z+67,i===1?24:4)
if(z<2400&&z>1700)add(name,x-9,y-9,z+67,x+9,y+9,2800,10)
for(let j=first;j<M.B.length;j++)M.B[j].slot=slot
}
if(i===0){for(let y of [2330,4200])lamp('客厅木框灯',8440,y,2680,1750,460,460,.88);lamp('餐桌纸灯',8550,7520,1810,1350,490,490);for(let j=0;j<5;j++){let w=250+45*(4-Math.abs(2-j));add('灯具/餐桌纸灯',8550-w/2,7520-w/2,1880+j*52,8550+w/2,7520+w/2,1931+j*52,16)}}
if(i===1){for(let x of [7860,8690,9520])lamp('客厅黄铜吊灯',x,3320,2220,1530,270,270,.81);add('灯具/客厅黄铜吊灯',7840,3290,2360,9540,3350,2400,24);for(let y of [7180,7520,7860])lamp('餐桌三联吊灯',8550,y,1780,920,200,200,.7)}
if(i===2){for(let x of [7550,9670]){add('灯具/磁吸轨道',x-30,2010,2750,x+30,4550,2800,10);for(let y of [2310,3290,4270])lamp('轨道射灯',x,y,2670,1110,104,140,.83,1)}lamp('餐桌线性吊灯',8550,7520,1810,1490,85,1350,1.1)}
for(let [x,y] of [[1800,2400],[5150,3100],[12300,3120],[2100,8150],[1380,5930],[4420,7460],[6400,7550],[3110,5750],[6110,5650],[9360,5650],[11760,5810],[5450,810],[9030,810],[8720,9770]]){let j=getRoom(x,y);lamp(rooms[j][0].slice(3)+'顶灯',x,y,2710,j===8||j===12?1430:1990,i===2?135:320,230,1,j===5||j===2?1:0)}
for(let [x,y] of [[431,3430],[431,1140],[11273,3910],[11273,1910]])lamp('床头灯',x,y,675,920,176,176,.8,2)
{
 lamp('工作室桌面灯',4030,3080,1632,1120,36,1270,.7,1)
 add('灯具/学习台灯',2190,9500,725,2330,9630,750,4)
 add('灯具/学习台灯',2250,9560,750,2270,9580,1100,4)
 lamp('学习台灯',2320,9560,1070,730,176,110,.63,1)
}
lamp('厨房操作灯',6050,8500,1590,1050,1120,58,.91,1);lamp('电视洗墙灯',10400,2820,2450,990,50,1600,.62,2)
if(shell.walls?.['墙体/CAD38']||Object.values(shell.windows||{}).some(w=>w.host==='墙体/CAD38')||shell.removed.includes('墙体/CAD38')||shell.frames['新增·CAD38']){
 M.B=M.B.filter(b=>!(/电视背景|悬浮木架|黑钢搁板|电视洗墙灯/.test(b[0])||b[0]==='家具/电视柜'&&b[3]>500))
 lamps.pop()
}
initPieces()
$('desc').textContent=['白橡木格栅 · 纸灯与木框灯','奶油色线框 · 黄铜与三联吊灯','深色岩板 · 磁吸轨道与线性吊灯'][i]+'　'+lamps.length+' 个光源'
lighting()
}

;
/* src/lighting/ceiling.js */
// The CAD room survives older backups. Edited plans additionally identify
// the connected floor zone, transferred by overlap whenever the shell changes.
function validCeilings(list){
 return list===undefined||Array.isArray(list)&&list.length<=256&&
  list.every((v,i)=>v&&integer(v.room,0,rooms.length-1)&&
   (v.zone===undefined||integer(v.zone,1,256))&&
   list.findIndex(e=>v.zone?e.zone===v.zone:!e.zone&&e.room===v.room)===i&&
   ['平顶','回形吊顶','原顶'].includes(v.style)&&['筒灯','线性灯','无灯'].includes(v.kind)&&
   integer(v.drop,60,450)&&integer(v.edge,120,600)&&integer(v.rows,1,4)&&integer(v.cols,1,5)&&
   integer(v.power,0,100)&&integer(v.strip,0,100)&&[3000,4000,6000].includes(v.kelvin)&&
   (v.lights===undefined||Array.isArray(v.lights)&&v.lights.length<=256&&v.lights.every(l=>l&&
    Number.isFinite(l.x)&&Number.isFinite(l.y)&&Math.abs(l.x)<20000&&Math.abs(l.y)<20000&&['筒灯','线性灯'].includes(l.kind)&&
    Array.isArray(l.levels)&&l.levels.length===3&&l.levels.every(p=>integer(p,0,100)))))
}
const ceilingZone=v=>zoneMode()&&(v.zone?zones[v.zone-1]:zones.find(z=>z.source===v.room))
const ceilingBounds=v=>ceilingZone(v)?.bounds||rooms[v.room]
function ceilingAreas(edited){
 return edited?zones:rooms.map((bounds,source)=>{
  const [,x,y,,u,top]=bounds
  return {source,bounds,name:bounds[0].slice(3),parts:[{y,top,left:()=>x,right:()=>u}]}
 })
}
function transferCeilings(old,edited){
 if(!dress.ceilings)return
 const previous=dress.ceilings.map(v=>({v,region:v.zone&&edited?old[v.zone-1]:ceilingAreas(false)[v.room]}))
 const next=[]
 for(const region of ceilingAreas(zoneMode())){
  let best=0,source
  for(const {v,region:r} of previous){
   let area=0
   for(const a of region.parts)for(const b of r.parts)area+=sharedArea(a,b)
   if(area>best){source=v;best=area}
  }
  if(!source)continue
  const v={...source,room:region.source}
  if(region.id)v.zone=region.id
  else delete v.zone
  if(v.lights)v.lights=[]
  next.push(v)
 }
 // Route individual lights once, including ones covered by a new partition.
 for(const {v} of previous)for(const l of v.lights||[]){
  let best=Infinity,target,point
  for(const e of next){
   const p=fitLamp(e,l)
   if(!p)continue
   const d=Math.hypot(p.x-l.x,p.y-l.y)
   if(d<best){best=d;point=p;target=e}
  }
  if(target){
   target.lights??=ceilingGrid(target)
   target.lights.push(point)
  }
 }
 if(next.length)dress.ceilings=next
 else delete dress.ceilings
}
// Intersect horizontal spans through the complete height of a fixture.
// Checking both ends of each trapezoid also handles diagonal partitions.
function ceilingSpans(v,lo,hi){
 const [,x,y,,u,w]=ceilingBounds(v)
 if(lo<y||hi>w)return []
 let spans=[[x,u]]
 const region=ceilingZone(v)
 if(!region)return spans
 for(const band of zoneBands){
  if(band.top<=lo||band.y>=hi)continue
  const a=Math.max(lo,band.y),b=Math.min(hi,band.top),next=[]
  for(const p of band.parts)if(p.zone===region)for(const [l,r] of spans){
   const left=Math.max(l,p.left(a),p.left(b)),right=Math.min(r,p.right(a),p.right(b))
   if(right>left)next.push([left,right])
  }
  spans=next
 }
 return spans
}
function fitLamp(v,l){
 const [,x,y,,u,w]=ceilingBounds(v),zone=ceilingZone(v)
 const h=l.kind==='筒灯'?51:21,a=l.kind==='筒灯'?51:Math.min(425,(u-x)*.34)
 let best=Infinity,result
 function tryAt(b){
  b=Math.max(y+h,Math.min(w-h,b))
  for(const [left,right] of ceilingSpans(v,b-h,b+h)){
   if(right-left<2*a)continue
   const k=Math.max(left+a,Math.min(right-a,l.x)),d=Math.hypot(k-l.x,b-l.y)
   if(d<best){best=d;result={...l,x:k,y:b}}
  }
 }
 tryAt(l.y)
 if(best&&zone)for(const p of zone.parts)for(const b of [p.y+h,p.top-h,(p.y+p.top)/2])tryAt(b)
 return result
}
function ceilingGrid(v){
 const [,x,y,,u,w]=ceilingBounds(v),grid=[]
 if(v.kind==='无灯')return grid
 for(let j=0;j<v.rows;j++)for(let i=0;i<v.cols;i++){
  const l=fitLamp(v,{x:x+(i+.5)*(u-x)/v.cols,y:y+(j+.5)*(w-y)/v.rows,kind:v.kind,levels:Array(3).fill(v.power)})
  if(l&&!grid.some(p=>Math.hypot(p.x-l.x,p.y-l.y)<105))grid.push(l)
 }
 return grid
}
function ceilingDesign(v,sceneId=+$('scene').value){
 const [,x,y,,u,w]=ceilingBounds(v),width=u-x,depth=w-y,region=ceilingZone(v)
 const z=2800-(v.style==='原顶'?0:v.drop),edge=Math.min(v.edge,width/3,depth/3)
 const boxes=[],sources=[]
 const solid=(l,b,r,t)=>boxes.push(['吊顶/'+v.style,l,b,z,r,t,2800,7])
 const k=v.kelvin===3000?0:v.kelvin===4000?1:4
 function lamp(l,b,r,t,h,p,radius,round=false){
  boxes.push(['灯具/定制照明',l-5,b-5,h-10,r+5,t+5,h,4],['灯具/定制照明',l,b,h-13,r,t,h-10,p?16:7])
  if(round)boxes.at(-2).roundLamp=boxes.at(-1).roundLamp=true
  if(p)boxes.at(-1).emission=({3000:[255,212,151],4000:[255,241,220],6000:[213,232,255]})[v.kelvin].map(n=>n*Math.sqrt(p/100))
  if(p)sources.push([(l+r)/2,(b+t)/2,h-13,radius,p/100,k,v.room])
 }
 if(v.style==='平顶'){
  if(region)for(const p of region.parts)boxes.push(orientedBox(['吊顶/平顶',0,0,z,0,0,2800,7],p.quad))
  else solid(x,y,u,w)
 }
 if(v.style==='回形吊顶'&&!region){
  solid(x,y,u,y+edge);solid(x,w-edge,u,w)
  solid(x,y+edge,x+edge,w-edge);solid(u-edge,y+edge,u,w-edge)
  for(const a of [x+edge-30,u-edge+14])lamp(a,y+edge,a+16,w-edge,z,v.strip,1700)
  for(const a of [y+edge-30,w-edge+14])lamp(x+edge,a,u-edge,a+16,z,v.strip,1700)
 }
 if(v.style==='回形吊顶'&&region){
  // Erode wall-clear spans. Keep the outer band and illuminate its inside edge.
  const cuts=new Set()
  for(const p of region.parts){
   for(const b of [p.y,p.top])for(const d of [-edge,0,edge])if(b+d>=y&&b+d<=w)cuts.add(b+d)
   if(p.left(p.y)!==p.left(p.top)||p.right(p.y)!==p.right(p.top))
    for(let b=p.y+60;b<p.top;b+=60)cuts.add(b)
  }
  const ys=[...cuts].sort((a,b)=>a-b),bands=[]
  for(let j=1;j<ys.length;j++){
   const b=ys[j-1],t=ys[j]
   if(t-b<.01)continue
   const inside=ceilingSpans(v,b-edge,t+edge)
   for(const [l,r] of ceilingSpans(v,b,t)){
    let start=l
    for(const [a,c] of inside)if(c-a>2*edge&&a>=l&&c<=r){
     bands.push([start,b,a+edge,t,1])
     start=c-edge
    }
    bands.push([start,b,r,t,start===l?0:-1])
   }
  }
  const merged=[]
  for(const [a,b,c,d,side] of bands){
   const last=merged.find(r=>r[3]===b&&r[0]===a&&r[2]===c&&r[4]===side)
   if(last)last[3]=d
   else merged.push([a,b,c,d,side])
  }
  for(const [a,b,c,d,side] of merged){
   solid(a,b,c,d)
   if(side&&d-b>12){
    const f=side===1?c-22:a+22
    lamp(f-8,b+5,f+8,d-5,z,v.strip*Math.min(1,(d-b)/1300),1700)
   }else if(!side&&c-a>2*edge&&d-b>30){
    const f=(b+d)/2
    lamp(a+edge,f-8,c-edge,f+8,z,v.strip,1700)
   }
  }
 }
 const lights=v.lights??ceilingGrid(v)
 for(const l of lights){
  const a=l.x,b=l.y,round=l.kind==='筒灯',size=round?46:16
  const half=round?46:Math.min(420,width*.34-5,v.lights?Infinity:width/v.cols*.34)
  const lowered=boxes.some(e=>e[0].startsWith('吊顶')&&e[1]<=a&&e[4]>=a&&e[2]<=b&&e[5]>=b)
  lamp(a-half,b-size,a+half,b+size,lowered?z:2800,l.levels[sceneId],round?1150:1600,round)
 }
 return {boxes,sources,lights}
}
function applyCeilings(){
 // Replace only the original flush lights, preserving pendants and task lights.
 const replaced=new Set()
 for(const lamp of lamps)if(lamp.slot&&lamp[2]>=2600&&dress.ceilings.some(v=>v.zone?zoneAt(lamp[0],lamp[1])?.id===v.zone:v.room===lamp[6]))replaced.add(lamp.slot)
 lamps=lamps.filter(l=>!replaced.has(l.slot))
 M.B=M.B.filter(b=>!replaced.has(b.slot))
 for(const v of dress.ceilings){
  const {boxes,sources}=ceilingDesign(v)
  M.B.push(...boxes.filter(b=>b[0].startsWith('灯具')))
  lamps.push(...sources)
 }
}

;
/* src/lighting/daylight.js */
// The light field depends on lamp positions, not on finishes or geometry colours.
// Solar coordinates from the NOAA/Meeus equations. East longitude and UTC offsets are positive.
let solar=null
const rad=Math.PI/180
const wrapAngle=a=>((a%360)+360)%360
function validSolar(s){
 if(!s||typeof s!=='object'||typeof s.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s.date))return false
 const day=Date.parse(s.date+'T00:00Z')
 return Number.isFinite(day)&&new Date(day).toISOString().slice(0,10)===s.date&&
  integer(Number(s.date.slice(0,4)),1900,2100)&&integer(s.minute,0,1439)&&
  Number.isFinite(s.latitude)&&Math.abs(s.latitude)<=90&&Number.isFinite(s.longitude)&&Math.abs(s.longitude)<=180&&
  Number.isFinite(s.bearing)&&s.bearing>=0&&s.bearing<360&&Number.isFinite(s.utc)&&integer(s.utc*4,-48,56)
}
function solarPosition(site,minute=site.minute){
 const utc=minute-60*site.utc
 const T=(Date.parse(site.date+'T00:00Z')/86400000+utc/1440-10957.5)/36525
 const L=wrapAngle(280.46646+T*(36000.76983+.0003032*T))*rad
 const M=(357.52911+T*(35999.05029-.0001537*T))*rad
 const e=.016708634-T*(.000042037+.0000001267*T)
 const center=Math.sin(M)*(1.914602-T*(.004817+.000014*T))+Math.sin(2*M)*(.019993-.000101*T)+.000289*Math.sin(3*M)
 const omega=(125.04-1934.136*T)*rad
 const lambda=L+(center-.00569-.00478*Math.sin(omega))*rad
 const obliquity=(23+(26+(21.448-T*(46.815+T*(.00059-.001813*T)))/60)/60+.00256*Math.cos(omega))*rad
 const decl=Math.asin(Math.sin(obliquity)*Math.sin(lambda))
 const y=Math.tan(obliquity/2)**2
 const equation=4/rad*(y*Math.sin(2*L)-2*e*Math.sin(M)+4*e*y*Math.sin(M)*Math.cos(2*L)
  -.5*y*y*Math.sin(4*L)-1.25*e*e*Math.sin(2*M))
 const hour=((utc+equation)/4+site.longitude-180)*rad,lat=site.latitude*rad
 const east=-Math.cos(decl)*Math.sin(hour)
 const north=Math.sin(decl)*Math.cos(lat)-Math.cos(decl)*Math.cos(hour)*Math.sin(lat)
 const up=Math.sin(decl)*Math.sin(lat)+Math.cos(decl)*Math.cos(hour)*Math.cos(lat)
 const elevation=Math.atan2(up,Math.hypot(east,north))/rad
 const azimuth=wrapAngle(Math.atan2(east,north)/rad)
 const t=Math.tan(elevation*rad)
 const seconds=elevation>85?0:elevation>5?58.1/t-.07/t**3+.000086/t**5:
  elevation>-.575?1735+elevation*(-518.2+elevation*(103.4+elevation*(-12.79+elevation*.711))):-.774/t
 return {azimuth,elevation,apparent:elevation+seconds/3600}
}
function clockLabel(minute){
 const two=n=>String(n).padStart(2,'0')
 return two(Math.floor(minute/60))+':'+two(minute%60)
}
// Solve crossings on the local civil date, including days with no sunrise or no sunset.
function daylightHours(site){
 const events=[],above=m=>solarPosition(site,m).elevation>=-.833
 let visible=above(0),start=0,total=0
 for(let minute=5;minute<=1440;minute+=5){
  if(above(minute)===visible)continue
  let a=minute-5,b=minute
  for(let j=0;j<10;j++){
   const mid=(a+b)/2
   if(above(mid)===visible)a=mid
   else b=mid
  }
  if(visible)total+=b-start
  start=b;visible=!visible
  events.push((visible?'日出 ':'日落 ')+clockLabel(Math.round(b)))
 }
 if(visible)total+=1440-start
 return events.length?events.join('　')+'　昼长 '+clockLabel(Math.round(total)):visible?'极昼 · 全天日照':'极夜 · 无日出'
}
function siteSun(site){
 const pos=solarPosition(site)
 // The balcony faces model -Y. Rotate true north to the model frame.
 const angle=(pos.azimuth-site.bearing+180)*rad,alt=pos.apparent*rad
 const z=Math.max(0,Math.sin(alt)),sky=Math.sqrt(z)
 const twilight=Math.min(1,Math.max(0,(pos.elevation+6)/6))
 return {...pos,x:Math.sin(angle)*Math.cos(alt),y:Math.cos(angle)*Math.cos(alt),z,
  level:.27+.25*twilight+.5*sky,warm:(1-z)**2,day:.16*twilight+.84*sky}
}
let dayKey
function syncSun(hour){
 $('sunPanel').hidden=scene!==0
 $('approxSun').hidden=!!solar
 $('siteSun').hidden=!solar
 $('sunHour').value=hour;showHour(hour)
 $('solarOpen').textContent=solar?'修改位置与朝向':'设置位置与朝向'
 $('northLabel').textContent=solar?'图上方 '+wrapAngle(solar.bearing+180).toFixed(1)+'°':'点图定位 ↑北'
 if(!solar||scene!==0)return
 $('localDate').value=solar.date
 $('localTime').value=clockLabel(solar.minute)
 $('minuteBar').value=solar.minute
 $('minuteBar').setAttribute('aria-valuetext',clockLabel(solar.minute))
 $('solarReadout').textContent='高度 '+sun.apparent.toFixed(1)+'°　方位 '+sun.azimuth.toFixed(1)+'°'
 $('solarSide').textContent=sun.z<=0?'太阳在地平线下':Math.abs(sun.y)<.001?'光线平行窗面':sun.y<0?'客厅阳台侧向阳':'餐厅阳台侧向阳'
 const key=[solar.latitude,solar.longitude,solar.utc,solar.date].join('/')
 if(dayKey!==key){
  $('dayHours').textContent=daylightHours(solar)
  dayKey=key
 }
 for(const b of $('seasons').children)b.setAttribute('aria-pressed',String(solar.date.endsWith(b.dataset.md)))
 $('siteTitle').textContent='阳台 '+solar.bearing+'° · UTC'+(solar.utc>=0?'+':'')+solar.utc
}
// South glazing is at low Y. The hour controls an illustrative path, not a dated ephemeris.
function sunPath(hour){
 const t=(hour-12.5)/5.5,edge=t*t
 const x=-1.82*t,z=.83-.52*edge,length=Math.hypot(x,1,z)
 return {x:x/length,y:-1/length,z:scene===2?0:z/length,warm:edge,level:1-.39*edge,day:[1-.39*edge,.33,0][scene]}
}
function showHour(hour){
 const label=String(hour).padStart(2,'0')+':00'
 $('sunTime').value=label+' · '+(hour<10?'晨光':hour<14?'午间':hour<17?'午后':'落日')
 $('sunHour').setAttribute('aria-valuetext',label)
}
let lightKey,lightBasis,sun

// Fill room spans in reverse order so shared edges keep getRoom's first match.
const roomGrid=new Int16Array(300*230).fill(-1)
for(let i=rooms.length-1;i>=0;i--){
 const [,x,y,,u,v]=rooms[i]
 const left=Math.max(0,Math.ceil((x+500)/50)),right=Math.min(300,Math.floor((u+500)/50)+1)
 for(let j=Math.max(0,Math.ceil((y+500)/50));j<230&&j*50-500<=v;j++)
  roomGrid.fill(i,j*300+left,j*300+right)
}
// Each 100 mm cell records the fraction of the vertical span open to diffuse light.
// This cache deliberately has no CAD room boundaries. A removed wall joins the two sides.
let permeability,topologyKey
function updateTopology(){
 const key=JSON.stringify([shell,!!hasDress(),!!dress.ceilings])
 if(key===topologyKey)return
 topologyKey=key
 permeability=null
 if(!hasChanges(shell)&&!hasDress()&&!dress.ceilings)return
 permeability=new Float32Array(150*115).fill(1)
 for(const wall of M.B){
  const [name,x,y,z,u,v,t]=wall
  if(!name.startsWith('墙体/'))continue
  const a=Math.round((x+500)/100),b=Math.round((y+500)/100)
  const right=Math.max(a+1,Math.round((u+500)/100)),top=Math.max(b+1,Math.round((v+500)/100))
  for(let j=b;j<top;j++)for(let i=a;i<right;i++){
   if(wall.quad&&!inBox(wall,i*100-500,j*100-500,25))continue
   const k=j*150+i
   permeability[k]=Math.max(0,permeability[k]-(t-z)/2800)
  }
 }
}
function lightPath(x,y,u,v){
 const steps=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))/90)
 let through=1
 for(let i=1;i<steps;i++){
  const a=Math.round((x+(u-x)*i/steps+500)/100),b=Math.round((y+(v-y)*i/steps+500)/100)
  through=Math.min(through,permeability[b*150+a])
  if(through<.01)return 0
 }
 return through
}

function lighting(){
 lightRevision++
 if(scene!==+$('scene').value&&dress.ceilings?.some(v=>v.lights))applyPieces()
 scene=+$('scene').value
 const hour=pref.sunHour??13
 sun=scene===0&&solar?siteSun(solar):sunPath(scene===0?hour:18)
 sun.key=JSON.stringify([sun.x,sun.y,sun.z,outside])
 sun.beam=(1-outside.cloud/100)**1.35
 sun.front=skyAccess(outside,true);sun.back=skyAccess(outside,false)
 $('heatOpen').textContent=solar?'全年日照':'全年日照 · 先定位'
 syncSun(hour)
 let power=+$('power').value/100
 grid??=new Float32Array(300*230*3)
 updateTopology()
 let key=JSON.stringify([lamps,topologyKey])
 if(key!==lightKey){lightKey=key;lightBasis=[]}
 if(!lightBasis[scene]){
  let field=lightBasis[scene]=new Float32Array(grid.length)
  // Separable radial falloff. Keep the circular cutoff and wall tests in 2D.
  const kernel=new Float64Array(300),squares=new Float64Array(300)
  for(let [x,y,,r,p,k,room] of lamps){
   let reach=Math.sqrt(5)*r,weight=p*(k===3?(scene===0?.42:.97):scene===0?.14:scene===1?.72:k===2?1.12:.48)
   let left=Math.max(0,Math.ceil((x-reach+500)/50)),right=Math.min(299,(x+reach+500)/50)
   let bottom=Math.max(0,Math.ceil((y-reach+500)/50)),top=Math.min(229,(y+reach+500)/50)
   const radius2=r*r,falloff=-1.35/radius2
   for(let i=left;i<=right;i++){
    squares[i]=(i*50-500-x)**2
    kernel[i]=Math.exp(squares[i]*falloff)
   }
   for(let j=bottom;j<=top;j++){
    const dy2=(j*50-500-y)**2,row=weight*Math.exp(dy2*falloff)
    for(let i=left;i<=right;i++){
     if(squares[i]+dy2>5*radius2)continue
     const cell=j*300+i,at=cell*3,f=kernel[i]*row*(permeability ? .06+.94*lightPath(x,y,i*50-500,j*50-500):roomGrid[cell]===room?1:.07)
     field[at]+=f;field[at+1]+=f*(k===4?1:k===1?.95:.804);field[at+2]+=f*(k===4?1.07:k===1?.88:.56)
    }
   }
  }
 }
 let amb=[.96*sun.level,.52,.29][scene]
 for(let row=0;row<230;row++){
  const mix=Math.max(0,Math.min(1,(row-75)/78))
  const diffuse=sun.front*(1-mix)+sun.back*mix
  const level=scene===0?amb*(.52+.59*diffuse)*(1-.15*outside.cloud/100):amb
  for(let k=row*900;k<(row+1)*900;k++)grid[k]=level*(k%3===2&&scene!==0?1.11:1)+lightBasis[scene][k]*power
 }
$('powerText').textContent=Math.round(power*100)+'%';draw()
}

;
/* src/overview/people.js */
function visible(b){if(b[0].startsWith('饰品/'))return $('fur').checked;return ($('fur').checked||!b.owner)&&!(pref.hideRug&&b[0].includes('地毯'))&&($('fur').checked||!(/^(家具|柜体|饰面)/.test(b[0])))&&($('fixtures').checked||!b[0].startsWith('灯具'))}
const humanCache=[]
function human(i,emit){let q=people[i],cache=humanCache[i]
if(!cache||cache.x!==q[2]||cache.y!==q[3]){cache=humanCache[i]={x:q[2],y:q[3],parts:[]};createHuman(i,(...args)=>cache.parts.push(args))}
for(let part of cache.parts)emit(...part)}
function createHuman(i,emit){
let [name,h,x,y]=people[i],kid=i===2,f=i===1,skin=17,hair=18,shirt=19+i,scale=kid?1.2:f?.94:1,K='人物/'+name+(h/10)+'cm'
function part(m,rings){let V=[],F=[],N=12
for(let [z,w,d,u=0,v=0] of rings)for(let j=0;j<N;j++){let a=j*Math.PI*2/N;V.push([x+Math.round(h*scale*(u+w*Math.cos(a))),y+Math.round(h*scale*(v+d*1.15*Math.sin(a))),Math.round(z*h)])}
for(let j=0;j<V.length-N;j++){let k=j%N===N-1?j+1-N:j+1;F.push([j,k,j+N],[k,k+N,j+N])}
let end=V.length-N;for(let j=1;j<N-1;j++)F.push([0,j+1,j],[end,end+j,end+j+1])
emit(K,m,V,F)}
let neck=kid?.775:.855,hip=kid?.42:.5
for(let t of [-1,1]){let a=t*.064
part(23,[[0,.042,.079,a,-.021],[.029,.044,.08,a,-.021],[.065,.032,.043,a]])
part(22,[[.053,.03,.037,a],[hip*.56,.042,.049,a*.92],[hip,.058,.071,a*.8],[hip+.035,.055,.06,a*.8]])
part(skin,[[hip-.105,.019,.022,t*.157,-.02],[hip-.063,.025,.031,t*.158,-.02],[hip+.06,.028,.034,t*.15],[neck-.14,.035,.04,t*.136]])
part(shirt,[[neck-.19,.036,.05,t*.14],[neck-.084,.043,.058,t*.118],[neck-.051,.021,.032,t*.103]])}
part(shirt,[[hip-.04,.117,.077],[hip+.066,.105,.068],[neck-.12,.123,.082],[neck-.06,.126,.066],[neck-.032,.065,.05]])
part(skin,[[neck-.045,.039,.042],[neck+.025,.041,.043]])
let q=kid?.087:.062
part(skin,[[neck,.025,.041,0,-.019],[neck+.032,q*.87,q,0,-.009],[1-(1-neck)*.45,q,q*1.12],[.97,q*.77,q*.85]])
part(hair,[[1-(1-neck)*.53,q*1.024,q*1.13,0,.003],[.972,q*.935,q*1.07],[.994,q*.56,q*.64],[1,.013,.014]])
if(f)part(hair,[[.76,.057,.034,0,.059],[.87,.065,.039,0,.055],[.95,.057,.03,0,.048]])
}
// Preserve the layout in viewers that read only DAE geometry.

;
/* src/export/scene.js */
function tiledExport(b){
 const [name,x,y,z,u,v,,m]=b
 if(z!==-120)return [b]
 const {pitch:size,pitchY}=surfaceLook(name),parts=[[name,x,y,z,u,v,-8,28]]
 for(let i=Math.floor(x/size)*size;i<u;i+=size)for(let j=Math.floor(y/pitchY)*pitchY;j<v;j+=pitchY){
  const a=Math.max(x,i+1),c=Math.max(y,j+1),d=Math.min(u,i+size-1),e=Math.min(v,j+pitchY-1)
  if(d>a&&e>c)parts.push([name,a,c,-8,d,e,0,m])
 }
 return parts
}
function output(){
 let P=M.P.slice(),ids=new Map()
 for(let key of Object.keys(surfaces))if(surfaceCatalog.has(key))ids.set(key,P.push(surfaceLook(key).color)-1)
 let B=M.B.filter(visible).flatMap(b=>{
  if(b[3]===-120){
   if(b.patch)return [[b[0],b.quad.map(q=>[...q,b[6]]),[[0,1,2],[0,2,3]],ids.get(b[0])??25]]
   let tiles=tiledExport(b)
   if(ids.has(b[0]))for(let tile of tiles.slice(1))tile[7]=ids.get(b[0])
   return tiles
  }
  return [b]
 })
 if($('persons').checked)people.forEach((o,i)=>human(i,(n,m,V,F)=>B.push([n,V,F,m])));return dae({B,P,ids})}
// Dimension labels share millimetre coordinates with the editor. Prefer nearby large pieces.

;
/* src/overview/ruler.js */
// The witnesses start at the original projected corners. Never clip a
// dimension to a viewport edge, which would misrepresent its actual span.
const rulerWidths=new Map()
function dimensionLayer(pen,w,h,d,used,walk){
 const margin=5*d,lines=[]
 // Check the x/y ranges and the normal of the segment. A slanted line
 // should only reserve its stroke, not its entire bounding rectangle.
 function crosses([x,y,u,v],[a,b,c,e]){
  if(Math.max(x,u)<a||Math.min(x,u)>c||Math.max(y,v)<b||Math.min(y,v)>e)return false
  const dx=u-x,dy=v-y
  return Math.abs((a+c-2*x)*dy-(b+e-2*y)*dx)<=Math.abs(dy)*(c-a)+Math.abs(dx)*(e-b)
 }
 // Reject intersections between independent dimension baselines.
 function intersects([a,b,c,e],[x,y,u,v]){
  if(Math.max(a,c)<=Math.min(x,u)||Math.min(a,c)>=Math.max(x,u)||
     Math.max(b,e)<=Math.min(y,v)||Math.min(b,e)>=Math.max(y,v))return false
  const dx=c-a,dy=e-b,tx=u-x,ty=v-y,det=dx*ty-dy*tx
  if(Math.abs(det)<.001)return false
  const t=((x-a)*ty-(y-b)*tx)/det,s=((x-a)*dy-(y-b)*dx)/det
  return t>0&&t<1&&s>0&&s<1
 }
 const fits=([x,y,z])=>x>=margin&&y>=margin&&x<=w-margin&&y<=h-margin&&(!walk||z>24)
 pen.font='600 '+(walk?12:11)*d+'px system-ui'
 const font=pen.font
 if(!rulerWidths.has(font)){
  if(rulerWidths.size>=6)rulerWidths.clear()
  rulerWidths.set(font,new Map())
 }
 const widths=rulerWidths.get(font)
 if(widths.size>1024)widths.clear()
 pen.textBaseline='middle';pen.textAlign='center'
 function span(a,b,value,offset,vertical=false,record){
  if(!fits(a)||!fits(b)||value<.5)return false
  let [x,y]=a,[u,v]=b
  const L=Math.hypot(u-x,v-y)
  if(L<(record?.gap?1:record?8:13)*d)return false
  const text=record?.gap||+(value.toFixed(2))+' mm'
  if(!widths.has(text))widths.set(text,pen.measureText(text).width)
  const half=widths.get(text)/2+(record?8:5)*d,r=(record?12:9)*d
  const tx=(u-x)/L,ty=(v-y)/L
  // A short span gets a leader beyond the tick, never a floating number.
  const space=(record?.resize?16:9)*d
  const centers=L>=2*half+(record?.resize?32:10)*d?[L/2]:[L+half+space,-half-space]
  const color=record?'#f9fffd':vertical?'#ffdc9f':'#a4f6e2'
  for(const pos of centers){
   const cx=x+tx*pos-ty*offset,cy=y+ty*pos+tx*offset
   const rw=Math.abs(tx)*half+Math.abs(ty)*r,rh=Math.abs(ty)*half+Math.abs(tx)*r
   const box=[cx-rw-2*d,cy-rh-2*d,cx+rw+2*d,cy+rh+2*d]
   if(box[0]<0||box[1]<0||box[2]>w||box[3]>h||used.some(q=>overlap(q,box)))continue
   if(!fits([x-ty*offset,y+tx*offset,a[2]])||!fits([u-ty*offset,v+tx*offset,b[2]]))continue
   const left=Math.min(pos,0),right=Math.max(pos,L)
   const start=x-ty*offset,end=y+tx*offset
   const extra=Math.sign(offset)*3*d
   const strokes=[[start+tx*left,end+ty*left,start+tx*right,end+ty*right],
    [x,y,start-ty*extra,end+tx*extra],[u,v,u-ty*(offset+extra),v+tx*(offset+extra)]]
   if(lines.some(line=>crosses(line,box)||intersects(line,strokes[0]))||strokes.some(line=>used.some(q=>crosses(line,q))))continue
   lines.push(...strokes)
   used.push(box)
   pen.save();pen.translate(x,y);pen.rotate(Math.atan2(ty,tx))
   pen.beginPath()
   for(const end of [0,L]){
    pen.moveTo(end,0);pen.lineTo(end,offset+extra)
   }
   pen.moveTo(left,offset);pen.lineTo(right,offset)
   pen.lineWidth=3*d;pen.strokeStyle='#121c24ba';pen.stroke()
   pen.lineWidth=1.35*d;pen.strokeStyle=color;pen.stroke()
   pen.translate(pos,offset)
   if(tx<-.001||Math.abs(tx)<=.001&&ty>0)pen.rotate(Math.PI)
   pen.fillStyle=record?.fill||(record?.gap?'#814922':record?'#116459':'#12242bf5');pen.beginPath();pen.roundRect(-half,-r,2*half,2*r,5*d);pen.fill()
   if(record){
    pen.strokeStyle=record.gap&&!record.fill?'#ffd597':'#95efda';pen.lineWidth=d;pen.stroke()
    record(cx/d,cy/d,2*half/d,2*r/d,Math.atan2(ty,tx))
   }
   pen.fillStyle=color;pen.fillText(text,0,0)
   pen.restore()
   if(record?.resize){
    for(const [end,other,px,py] of [[b,a,u,v],[a,b,x,y]]){
     const cx=px-ty*offset,cy=py+tx*offset,r=11*d
     const bounds=[cx-r,cy-r,cx+r,cy+r]
     if(cx<r||cy<r||cx>w-r||cy>h-r||used.some(q=>overlap(q,bounds)))continue
     if(record.resize(end,other,cx/d,cy/d))used.push(bounds)
    }
   }
   return true
  }
  return false
 }
 function draw(ring,z,top,project,directions=[0,1,2],record){
  const pts=[z,top].flatMap(level=>ring.map(q=>project(...q,level)))
  // A witness starts at its corner. If the corner is already inside
  // a label or panel then every offset for that edge would be rejected.
  const exposed=pts.map(([x,y,z])=>fits([x,y,z])&&!used.some(q=>x>=q[0]&&y>=q[1]&&x<=q[2]&&y<=q[3]))
  const flat=pts[0][0]===pts[4][0]&&Math.abs(pts[0][1]-pts[4][1])<.01
  const axes=[[[0,1],[2,3],[4,5],[6,7]],[[1,2],[3,0],[5,6],[7,4]],[[0,4],[1,5],[2,6],[3,7]]]
  let total=0
  for(const i of directions){
   if(flat&&i===2)continue
   const pairs=axes[i]
   const n=i===2?top-z:Math.hypot(ring[i][0]-ring[i+1][0],ring[i][1]-ring[i+1][1])
   const visible=(flat?pairs.slice(0,2):pairs).filter(([a,b])=>exposed[a]&&exposed[b]).map(([a,b])=>[pts[a],pts[b]])
   const length=([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])
   if(!visible.length)continue
   visible.sort((a,b)=>length(b)-length(a))
   if(length(visible[0])<8*d)continue
   const register=record?.(i)
   if(register?.resize){
    const bind=register.resize
    register.resize=(p,q,x,y)=>{
     const index=pts.indexOf(p)
     const sign=i===2?index>=4:i===1?index%4>=2:[1,2].includes(index%4)
     if(i===2&&!sign)return false
     bind({axis:i,sign:sign?1:-1,x,y,vx:(p[0]-q[0])/d,vy:(p[1]-q[1])/d,near:walk?q[2]:1,far:walk?p[2]:1})
     return true
    }
   }
   const offsets=register?.resize?[21,-21,42,-42,64,-64,88,-88,112,-112]:register?[21,-21,42,-42,64,-64]:[16,-16,34,-34]
   if(offsets.some(off=>visible.some(([a,b])=>span(a,b,n,off*d,i===2,register))))total++
  }
  return total
 }
 function handle([x,y,depth],radius){
  if(!fits([x,y,depth]))return
  const r=20*d
  for(const gap of [radius+26*d,68*d,94*d])for(let j=0;j<32;j++){
   const a=-.5+(j%4)*.5+Math.floor(j/4)/16
   const u=x+Math.cos(a*Math.PI)*gap,v=y+Math.sin(a*Math.PI)*gap,box=[u-r,v-r,u+r,v+r]
   if(u<r||u>w-r||v<r||v>h-r||used.some(q=>overlap(q,box)||crosses([x,y,u,v],q))||lines.some(l=>crosses(l,box)))continue
   used.push(box);lines.push([x,y,u,v])
   pen.save();pen.strokeStyle='#12242b';pen.lineWidth=3*d;pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke()
   pen.strokeStyle='#8df7db';pen.lineWidth=1.5*d;pen.stroke()
   pen.fillStyle='#8df7db';pen.beginPath();pen.arc(x,y,3*d,0,Math.PI*2);pen.fill();pen.restore()
   return [u/d,v/d]
  }
 }
 return {draw,span,handle,blocks:box=>used.some(q=>overlap(q,box))||lines.some(l=>crosses(l,box))}
}

;
/* src/overview/dimensions.js */
const swingLabels=['西铰向北','东铰向北','西铰向南','东铰向南']
const verticalDoor=b=>{const p=b.local||b;return p[5]-p[2]>p[4]-p[1]}
const swingOptions=b=>verticalDoor(b)?['南铰向东','北铰向东','南铰向西','北铰向西']:swingLabels
const defaultSwing=b=>['房门/主卫','房门/公卫','房门/儿童房'].includes(b[0])?0:2
const gapMM=n=>+n.toFixed(2)
const sizeText=(values,format=Math.round)=>values.map(format).join(' × ')
const componentType={'墙体':'wallDims','玻璃':'glassDims','房门':'doorDims','灯具':'lightDims'}
function componentRows(all=false,geometryOnly=false){
 const rows=[]
 for(const b of M.B){
  const [name,x,y,z,u,v,t,m]=b,key=componentType[name.split('/')[0]]
  if(!key||(!all&&(!measurements[key]||!visible(b))))continue
  const lamp=key==='lightDims',door=key==='doorDims'
  if(lamp&&m!==16||door&&z!==12)continue
  if(lamp&&name.endsWith('餐桌纸灯')&&(b.original||b)[3]!==1810)continue
  if(geometryOnly){rows.push({box:b,key,x,y,z,u,v,t});continue}
  const q=b.quad
  const width=q?Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]):u-x
  const depth=q?Math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1]):v-y
  const size=lamp?sizeText([width+epsilonMM,depth+epsilonMM])+' · 底高 '+Math.round(z):sizeText([Math.max(width,depth),t-z,Math.min(width,depth)],key==='wallDims'?gapMM:Math.round)
  const info=door?swingOptions(b)[swings[name]??defaultSwing(b)]:lamp?'发光面':'底高 '+Math.round(z)
  const title=name.slice(3).replace(/^CAD(\d+)$/,'墙段 $1')+(door?'门':key==='glassDims'&&!name.includes('移门')?'玻璃':'')
  rows.push({box:b,key,title,size,info,x,y,z,u,v,t})
 }
 return rows
}
// applyPieces replaces M.B on a geometry change. Camera movement only
// needs to project the retained geometry, not rebuild every solid.
let dimensionCache
function measurementGeometry(){
 const mask=measureKeys.map(k=>+measurements[k]).join('')+ +$('fur').checked+ +$('fixtures').checked+ +!!pref.hideRug
 if(dimensionCache?.model===M.B&&dimensionCache.mask===mask)return dimensionCache
 const parts=measureKeys.slice(2).some(k=>measurements[k])?componentRows(false,true):[]
 const objects=[]
 if(measurements.objectDims&&$('fur').checked){
  const list=dress.services?items:items.concat(serviceKits().map(({type,x,y,z})=>({type,x,y,r:0,lift:z})))
  for(const o of list){
   if(rug(o)&&(pref.hideRug||muted('客厅地毯',o)))continue
   const z=elevation(o)
   objects.push({o,z,top:z+dimensions(o)[2],box:footprint(o),room:getRoom(o.x,o.y)})
  }
 }
 return dimensionCache={model:M.B,mask,parts,objects}
}
function sizeLabels(pen,project,w,h,d,walkRoom=-1,used=[],selected=studio?.piece()){
 const editor=pen.canvas===c||pen.canvas===$('measureWalk')?directEdit:null
 if(!selected&&!measureKeys.some(k=>measurements[k])){editor?.clear();return}
 editor?.begin(pen.canvas)
 pen.save()
 const walk=walkRoom>=0
 if(walk){
  const base=pen.canvas.getBoundingClientRect()
  for(const id of ['mapbox','opts','dragPanel','pad','property','finishes','how','eyeLabel']){
   const r=$(id)?.getBoundingClientRect()
   if(r?.width)used.push([(r.left-base.left)*d,(r.top-base.top)*d,(r.right-base.left)*d,(r.bottom-base.top)*d])
  }
  used.push([0,0,w,(w/d<=540?125:72)*d])
 }
 const ruler=dimensionLayer(pen,w,h,d,used,walk)
 // A selection replaces the overview, including any global dimensions.
 if(selected&&$('fur').checked){
  const o=selected,z=elevation(o),top=z+dimensions(o)[2],box=footprint(o)
  editor?.drawGaps(o,project,ruler,d,'piece')
  ruler.draw(outline(box),z,top,project,undefined,editor?.fields(box,o,{project,d}))
  if(editor){
   const center=project(o.x,o.y,(z+top)/2)
   const pt=project(o.x,o.y,top)
   const grip=ruler.handle(center,Math.min(110*d,Math.max(26*d,Math.abs(pt[1]-center[1]))))
   if(grip)editor.grip(o,center,grip,project,d)
   editor.drawGaps(o,project,ruler,d,'wall')
   editor.end()
  }
  pen.restore()
  return
 }
 if(measurements.houseDims){
  const width=14045.49,depth=10419.84
  if(!walk){
   ruler.draw(rectPoints(['',0,0,0,width,depth]),0,2800,project)
   if(!studio)for(const zone of zones){
    const [x,y]=project(zone.x,zone.y,80)
    const title=zone.name+' '+zone.area.toFixed(2)+' m²',r=pen.measureText(title).width/2+5*d
    const box=[x-r,y-10*d,x+r,y+10*d]
    if(used.some(b=>overlap(b,box)))continue
    used.push(box);pen.fillStyle='#12242bf5';pen.fillRect(x-r,y-10*d,2*r,20*d)
    pen.fillStyle='white';pen.fillText(title,x,y)
   }
  }else{
   // Both ends of the apartment normally lie outside a first-person view.
   const left=26*d,top=(w/d<=540?176:140)*d,s=Math.min(136*d/width,(h-top-28*d)/depth)
   if(s>0&&!used.some(b=>overlap(b,[left-19*d,top-25*d,left+width*s+29*d,top+depth*s+9*d]))){
    const map=(x,y)=>[left+x*s,top+(depth-y)*s,100]
    pen.fillStyle='#10202be8';pen.beginPath();pen.roundRect(left-19*d,top-25*d,width*s+48*d,depth*s+34*d,8*d);pen.fill()
    for(const room of rooms){
     const [x,y]=map(room[1],room[5])
     pen.fillStyle=room===rooms[walkRoom]?'#3c897b':'#46585f'
     pen.fillRect(x,y,(room[4]-room[1])*s-d,(room[5]-room[2])*s-d)
    }
    ruler.span(map(0,depth),map(width,depth),width,-14*d)
    ruler.span(map(width,depth),map(width,0),depth,-15*d)
    used.push([0,top-25*d,left+width*s+30*d,top+depth*s+10*d])
   }
   ruler.draw(outline(rooms[walkRoom]),0,2800,project,[2])
  }
 }
 const targets=[]
 function add(box,z,top,key,o){
  const [,x,y,,u,v]=box
  const [a,b,depth]=project((x+u)/2,(y+v)/2,(z+top)/2)
  if(walk&&(depth<24||a<0||b<0||a>w||b>h))return
  const score=Math.max(u-x,v-y)/(walk?depth:1)/(1+Math.hypot(a/w-.5,b/h-.5))
  targets.push({box,z,top,key,score,o})
 }
 const {parts,objects}=measurementGeometry(),room=rooms[walkRoom]
 const measuredWalls=new Set(),focus=studio?.wall()
 for(const part of parts){
  let {box,x,y,z,u,v,t,key}=part
  if(key==='wallDims'&&currentWalls.has(box[0])){
   if(measuredWalls.has(box[0]))continue
   measuredWalls.add(box[0])
   const host=currentWalls.get(box[0])
   box=twist(host,host,shell.angles?.[host[0]])
   ;[,x,y,z,u,v,t]=box
  }
  if(walk&&(x>room[4]+150||u<room[1]-150||y>room[5]+150||v<room[2]-150))continue
  add(box,z,t,key)
 }
 for(const item of objects){
  if(!rug(item.o)&&(!walk||item.room===walkRoom))add(item.box,item.z,item.top,'objectDims',item.o)
 }
 // One representative per enabled category. Never use the thin edge
 // of a wall, pane or door as a substitute for a hidden length.
 const planWallsOnly=pen.canvas===c&&mode===1&&measurements.wallDims&&measureKeys.filter(k=>measurements[k]).length===1
 const shown=new Set(),overview=measureKeys.filter(k=>measurements[k]).length>1
 // In perspective the wall behind a sofa can project across its seat.
 // Use only one visible subject and prefer furniture over the structure.
 targets.sort((a,b)=>Number(b.box[0]===focus)-Number(a.box[0]===focus)||(walk&&!!a.o!==!!b.o?(a.o?-1:1):b.score-a.score))
 for(const {box,z,top,key,o} of targets){
  if(shown.has(key)&&!planWallsOnly)continue
  const ring=outline(box)
  const long=verticalDoor(box)?1:0
  const axes=box[0]===focus&&key==='wallDims'?[long,1-long,2]:overview&&!walk?[long]:o?[0,1,2]:key==='lightDims'?[0,1]:[long,2]
  if(ruler.draw(ring,z,top,project,axes,editor?.fields(box,o)))shown.add(key)
  if(walk&&shown.size)break
 }
 editor?.end()
 pen.restore()
}
// Share the hinge and the local axes with the door-clearance check.

;
/* src/overview/blueprint.js */
function hinge(door){
 const mode=swings[door[0]]??defaultSwing(door),dx=mode%2?-1:1,dy=mode<2?1:-1
 const vertical=verticalDoor(door),a=vertical?2:1,b=3-a
 const local=door.local||door,angle=frameGroups.get(door[0].slice(3)).angle||0
 const r=local[a+3]-local[a],mid=(door[1]+door[4])/2,cy=(door[2]+door[5])/2
 const [x,y]=rotated(mid-(vertical?0:dx*r/2),cy-(vertical?dx*r/2:0),mid,cy,angle)
 return {x,y,dx,dy,r,angle,a,b}
}
function linePlan(project,d,s){
 ctx.save()
 ctx.lineJoin='round';ctx.lineCap='round'
 function path(points,stroke,width,fill){
  ctx.beginPath()
  for(const [j,[x,y]] of points.entries()){
   const [u,v]=project(x,y,0)
   if(j)ctx.lineTo(u,v);else ctx.moveTo(u,v)
  }
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width*d;ctx.stroke()}
 }
 const boxes=M.B.filter(visible)
 for(const b of boxes)if(b[0].startsWith('地面/'))path(outline(b),null,0,b[7]===26?'#29333a':'#282d33')
 for(const b of boxes.filter(b=>!/^地面|^墙体|^玻璃|^房门|^窗框/.test(b[0])).sort((a,b)=>a[6]-b[6])){
  if(b[3]>=2200||b.patch)continue
  const soft=b.owner&&rug(b.owner)
  if(soft)ctx.setLineDash([4*d,3*d])
  path(outline(b),soft?'#646c70':'#9ca9ac',.8,soft?'#31373b':'#343c42')
  ctx.setLineDash([])
 }
 for(const b of boxes)if(b[0].startsWith('墙体/')&&b[3]<1150){
  const cut=b[6]>=1150
  path(outline(b),cut?'#e0ded4':'#adb4b2',cut?1.1:.7,cut?'#bcbebc':'#424a50')
 }
 for(const b of boxes){
  if(b[0].startsWith('窗框/')&&b[3]<=1150&&b[6]>=1150)path(outline(b),'#abcac7',1,'#363e44')
  if(b[7]!==5)continue
  const q=outline(b),len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const i=len(q[0],q[1])>=len(q[1],q[2])?0:1
  const [x,y]=q[i],u=q[i+1][0]-x,v=q[i+1][1]-y,L=Math.hypot(u,v)||1
  const point=(t,n)=>[x+u*t-v*n/L,y+v*t+u*n/L]
  path([point(0,-37),point(1,-37),point(1,37),point(0,37)],'#85d8cb',1,'#295456')
  path([point(0,0),point(1,0)],'#77b2af',.7)
  const symbol=shell.symbols?.[b[0].slice(3)]
  if(symbol==='fixed')path([point(.45,-85),point(.55,85),point(.55,-85),point(.45,85)],'#d4efea',1)
  if(symbol==='left'||symbol==='right'){
   const side=symbol==='left'?1:-1
   path([point(0,0),point(0,L*side)],'#98e7d7',1.35)
   ctx.setLineDash([3*d,3*d])
   path(Array.from({length:17},(_,i)=>point(Math.cos(i*Math.PI/32),side*L*Math.sin(i*Math.PI/32))),'#98e7d7',1)
   ctx.setLineDash([])
  }
  if((symbol==='slide'||b[0].includes('移门'))&&L*s>18*d){
   const k=120/L
   path([point(.22,-145),point(.78,-145)],'#98e7d7',1)
   path([point(.78-k,-210),point(.78,-145),point(.78-k,-80)],'#98e7d7',1)
  }
 }
 for(const door of doors){
  const {x,y,dx,dy,r,angle,a}=hinge(door)
  const arc=Array.from({length:25},(_,i)=>{
   const u=r*dx*Math.cos(i*Math.PI/48),v=r*dy*Math.sin(i*Math.PI/48)
   return rotated(x+(a===1?u:v),y+(a===1?v:u),x,y,angle)
  })
  ctx.setLineDash([3*d,3*d]);path(arc,'#b8b4a7',1);ctx.setLineDash([])
  path([[x,y],arc.at(-1)],'#ecd3ab',1.7)
  if($('door').checked)path([[x,y],arc[0]],'#dfc396',1)
 }
 ctx.restore()
}
function roomLabels(project,d,fast){
 const used=[],bounds=c.getBoundingClientRect()
 for(const id of ['cue','dock']){
  const rect=$(id).getBoundingClientRect()
  if(rect.width)used.push([(rect.left-bounds.left)*d,(rect.top-bounds.top)*d,(rect.right-bounds.left)*d,(rect.bottom-bounds.top)*d])
 }
 if(studio.piece()||!$('tag').checked&&!measurements.houseDims)return used
 const small=W/d<600
 for(const [x,y] of marks)used.push([(x-36)*d,(y-12)*d,(x+36)*d,(y+12)*d])
 const obstacles=[]
 if(!fast&&$('fur').checked)for(const o of items){
  if(rug(o))continue
  const ring=outline(footprint(o)),top=elevation(o)+dimensions(o)[2]
  const pts=ring.flatMap(q=>[project(...q,0),project(...q,top)])
  const xx=pts.map(p=>p[0]),yy=pts.map(p=>p[1])
  obstacles.push([Math.min(...xx),Math.min(...yy),Math.max(...xx),Math.max(...yy)])
 }
 ctx.save()
 const font=(small?11:13)*d
 ctx.font='550 '+font+'px system-ui'
 const focus=studio.selection()
 for(const zone of [...zones].sort((a,b)=>(a===focus?-1:b===focus?1:b.area-a.area))){
  const area=measurements.houseDims||focus===zone,r=(area&&!small?20:12)*d
  const name=studio.title(zone),size=zone.area.toFixed(2)+' m²'
  const half=Math.max(ctx.measureText(name).width/2+8*d,area&&!small?36*d:0)
  const [x,y]=project(zone.x,zone.y,mode===1?0:600)
  if(x<0||y<0||x>W||y>H)continue
  const candidates=[[x,y]]
  if(!fast){
   for(const ox of [0,-650,650,-1250,1250])for(const oy of [0,660,-660,1200,-1200]){
    const u=zone.x+ox,v=zone.y+oy
    if([[0,0],[330,0],[-330,0],[0,280],[0,-280]].every(([i,j])=>zoneAt(u+i,v+j)===zone))candidates.push(project(u,v,mode===1?0:300))
   }
   for(const pt of candidates){
    const [u,v]=pt
    pt.score=Math.hypot(x-u,y-v)+(obstacles.some(b=>overlap(b,[u-half,v-r,u+half,v+r]))?100*d:0)
   }
   candidates.sort((a,b)=>a.score-b.score)
  }
  for(const off of [-1,1,-2,2])candidates.push([x,y+off*(r*2+5*d)],[x+off*(half+8*d),y])
  for(const [u,v] of candidates){
   const box=[u-half-3*d,v-r-3*d,u+half+3*d,v+r+3*d]
   if(box[0]<0||box[1]<(area?(small?100:34)*d:0)||box[2]>W||box[3]>H||used.some(b=>overlap(b,box)))continue
   used.push(box)
   studio.labels.push({zone,x:u/d,y:v/d,w:half/d,h:r/d})
   if(Math.hypot(u-x,v-y)>half&&focus===zone){
    ctx.strokeStyle='#bee9e2';ctx.lineWidth=d
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
   }
   ctx.fillStyle=studio.selection()===zone?'#155449':'#11181ee0'
   ctx.beginPath();ctx.roundRect(u-half,v-r,half*2,r*2,5*d);ctx.fill()
   ctx.fillStyle='#fcf6ea';ctx.fillText(name,u,v-(area&&!small?7*d:0))
   if(area&&!small){
    ctx.save();ctx.font='500 '+11*d+'px system-ui';ctx.fillStyle='#9cdad0';ctx.fillText(size,u,v+8*d);ctx.restore()
   }
   break
  }
 }
 ctx.restore()
 return used
}
// Use the same transformed polygons as the drawing. Narrow openings get a
// small pick tolerance so they remain usable with the whole house in view.
function planHit(x,y){
 let id=-1,highest=-Infinity
 M.B.forEach((b,i)=>{
  if(!visible(b)||!inBox(b,x,y,b[7]===5?42:b.owner?12:0))return
  const wall=/^(墙体|窗框|房门)/.test(b[0])
  if(wall&&b[3]>=1150||b[3]>=2200)return
  const height=b[7]===5?1250:wall?Math.min(1150,b[6]):b[6]
  if(height>=highest){id=i;highest=height}
 })
 for(const door of doors){
  const {x:a,y:b,r,angle,dy,dx}=hinge(door)
  const [u,v]=rotated(x-a,y-b,0,0,-angle)
  const [along,across]=verticalDoor(door)?[v*dx,u*dy]:[u*dx,v*dy]
  if(Math.abs(along)<42&&across>=0&&across<=r)return M.B.findIndex(part=>part[0]===door[0]&&part[3]===door[3])
 }
 return id
}

;
/* src/overview/render.js */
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

;
/* src/overview/controls.js */
function scale(f,e){
 const old=zoom
 clearTimeout(zooming);zooming=setTimeout(()=>{zooming=0;draw()},135)
 zoom=Math.max(.48,Math.min(mode===1?16:6,zoom*f))
 if(mode===1){
  const t=zoom/old
  dx=dx*t+(1-t)*(e?e.offsetX-c.clientWidth/2:0)
  dy=dy*t+(1-t)*(e?e.offsetY-c.clientHeight/2:0)
 }
 studio?.syncView();draw()
}
function select(i){selected=i;$('read').textContent=i<0?'户型总览':people[i][0]+' · '+people[i][1]/10+' cm　点击地面放置';for(let j=0;j<3;j++)$('p'+j).classList.toggle('on',i===j);draw()}
function place(i,x,y){
let r=[245,212,149][i],q=people[i],j=getRoom(x,y)
if(j<0||M.B.some(b=>visible(b)&&b[3]<q[1]&&b[6]>20&&!b[0].startsWith('房门')&&x>b[1]-r&&x<b[4]+r&&y>b[2]-r&&y<b[5]+r)||people.some((p,k)=>i!==k&&Math.hypot(p[2]-x,p[3]-y)<r+[245,212,149][k])){$('read').textContent='位置受阻，请移到室内空地';return false}
q[2]=Math.round(x);q[3]=Math.round(y);queueSave();$('read').textContent=q[0]+' · '+q[1]/10+' cm　'+rooms[j][0].slice(3);draw();return true}
function pixelAt(e){return Math.floor(e.offsetY*H/c.clientHeight)*W+Math.floor(e.offsetX*W/c.clientWidth)}
function hit(e){
 const k=pixelAt(e)
 if(ids[k]<=-2)return ids[k]
 if(studio&&mode===1){
  hitSides[k]=0
  return planHit(...ground(e.offsetX,e.offsetY))
 }
 if(!axonPick)return ids[k]
 const pick=axonPick(2*e.offsetX/c.clientWidth-1,1-2*e.offsetY/c.clientHeight)
 hitSides[k]=pick?.side||0
 return pick?.id??-1
}
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);let x=e.offsetX,y=e.offsetY,id=hit(e),i=id<=-2?-id-2:marks.findIndex(([u,v])=>Math.abs(x-u)<35&&Math.abs(y-v)<13)
if(i>=0){let [l,r]=ground(x,y);select(i);move=[i,people[i][2]-l,people[i][3]-r];return}drag=[x,y,a,p,dx,dy]}
c.onpointermove=e=>{let u=e.offsetX,v=e.offsetY;if(move){let [l,r]=ground(u,v);place(move[0],l+move[1],r+move[2]);return}if(!drag)return;let x=u-drag[0],y=v-drag[1];if(e.shiftKey||mode===1||e.buttons===2){dx=drag[4]+x;dy=drag[5]+y}else{a=drag[2]+x*.008;p=Math.max(.18,Math.min(Math.PI/2,drag[3]+y*.006))}draw()}
c.onpointerup=e=>{if(drag&&Math.hypot(e.offsetX-drag[0],e.offsetY-drag[1])<4){if(selected>=0){if(place(selected,...ground(e.offsetX,e.offsetY)))select(-1)}else{let b=M.B[hit(e)];if(!studio?.hitLabel(e)){if(b)inspectOverview(b,sides[hitSides[pixelAt(e)]-1],e);else studio?.blank()}$('read').textContent=b?b[0].replace('/',' · ')+'　'+[b[4]-b[1],b[5]-b[2],b[6]-b[3]].join(' × ')+' mm':'户型总览'}}move=drag=null;flushSave();draw()}
c.onpointercancel=()=>{move=drag=null;flushSave();draw()};for(let i=0;i<3;i++)$('p'+i).onclick=()=>{$('persons').checked=true;savePlan();select(i===selected?-1:i)}
$('home').onclick=()=>{people.splice(0,3,...start.map(q=>q.slice()));savePlan();select(-1)}
$('persons').onchange=()=>select(-1);$('fixtures').onchange=draw;$('scene').onchange=lighting;$('power').oninput=()=>{queueSave();clearTimeout(sliding);sliding=setTimeout(()=>{sliding=0;draw()},140);lighting()}
c.oncontextmenu=e=>e.preventDefault();c.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001),e)}
;['iso','plan'].forEach((id,i)=>$(id).onclick=()=>view(i))
$('reset').onclick=()=>{view(0);$('read').textContent='户型总览'}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2)
for(let id of ['fur','tag','door'])$(id).onchange=draw
function changeStyle(i){
 for(let id of [0,6,9])if(choice(id)===-1&&!pref['color'+id])clearSample(id)
 $('stylepick').selectedIndex=i;palette(i);savePlan()
 if(!$('finishes').hidden)finishRows()
}
$('stylepick').onchange=e=>changeStyle(e.target.selectedIndex)
for(let id of [...toggles,'scene','power'])$(id).addEventListener('change',savePlan)
$('save').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([output()],{type:'model/vnd.collada+xml'}));a.download=styleNames[theme]+'.dae';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
window.onresize=draw;view(0);palette(0);loadPlan()

;(()=>{
/* src/ui/plan-zoom.js */
// Offsets are fractions of the actual viewport, independent of CSS size and DPR.
const planViews=new WeakMap()
function planView(el){return planViews.get(el)||{k:1,x:0,y:0}}
function planZoom(el,paint,enabled=()=>true){
 const state={k:1,x:0,y:0}
 planViews.set(el,state)
 const bar=document.createElement('div'),stage=el===board||el.id==='pair'?el.parentNode:document.createElement('div')
 if(stage!==el.parentNode){stage.className='planStage';el.before(stage);stage.append(el)}
 bar.className='planZoom';stage.append(bar)
 el.tabIndex=0
 el.title='滚轮缩放 · 中键或右键拖动平移 · 0 复位'
 let hand=false,pan,skip=false
 function button(title,text,action){
  const b=document.createElement('button')
  b.type='button';b.title=title;b.setAttribute('aria-label',title)
  b.textContent=text;b.onclick=action;bar.append(b)
  return b
 }
 const grip=button('平移图纸','✥',()=>{
  hand=!hand;UI.pressed(grip,hand);el.classList.toggle('planHand',hand)
 })
 UI.pressed(grip,false)
 button('缩小图纸','−',()=>scaleAt(1/1.4))
 const home=button('还原图纸','100%',()=>scaleAt(0))
 button('放大图纸','＋',()=>scaleAt(1.4))
 function update(k,x,y){
  const bound=n=>clamp(n,1-k,0)
  Object.assign(state,{k,x:bound(x),y:bound(y)})
  home.textContent=Math.round(k*100)+'%'
  paint()
 }
 function scaleAt(f,x=.5,y=.5){
  if(!enabled()||pan)return
  const k=clamp(f*state.k,1,16),ratio=k/state.k
  update(k,x+(state.x-x)*ratio,y+(state.y-y)*ratio)
 }
 el.addEventListener('wheel',e=>{
  if(!enabled()||e.buttons||pan||grab||gesture||poseDrag||netDrag||batchDrag||wallRect||wallLine)return
  const r=el.getBoundingClientRect()
  e.preventDefault()
  scaleAt(Math.exp(-e.deltaY*(e.deltaMode ? .04 : .002)),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
 },{passive:false})
 el.addEventListener('keydown',e=>{
  if(!enabled()||!['+','=','-','0'].includes(e.key))return
  e.preventDefault();e.stopPropagation();scaleAt(e.key==='0'?0:e.key==='-'?1/1.4:1.4)
 })
 el.addEventListener('contextmenu',e=>{if(enabled())e.preventDefault()})
 el.addEventListener('pointerdown',e=>{
  skip=false
  if(!enabled()||e.button===0&&!hand)return
  e.preventDefault();e.stopImmediatePropagation();skip=true
  el.setPointerCapture(e.pointerId)
  pan={id:e.pointerId,...state,clientX:e.clientX,clientY:e.clientY}
 },true)
 el.addEventListener('pointermove',e=>{
  if(pan?.id!==e.pointerId)return
  e.stopImmediatePropagation()
  const r=el.getBoundingClientRect()
  update(pan.k,pan.x+(e.clientX-pan.clientX)/r.width,pan.y+(e.clientY-pan.clientY)/r.height)
 },true)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
  if(pan?.id!==e.pointerId)return
  pan=null;e.stopImmediatePropagation()
 },true)
 el.addEventListener('click',e=>{if(skip)e.stopImmediatePropagation()},true)
 state.exitPan=()=>{if(hand)grip.click()}
 state.reset=()=>{state.exitPan();Object.assign(state,{k:1,x:0,y:0});home.textContent='100%'}
 el.closest('dialog')?.addEventListener('close',()=>{
  if(el===shellSheet&&properties.open&&!$('returnShell').hidden)return
  state.reset()
  if(paint===paintStatic)paintStatic()
 })
 function paintStatic(){
  const {x,y,k}=state
  for(const child of el.children)if(child.matches('svg,canvas')){
   if(child.id==='imageB')child.style.clipPath='inset(0 0 0 calc((var(--split) - '+x*100+'%) / '+k+'))'
   child.style.transformOrigin='0 0'
   child.style.transform='translate('+100*x+'%,'+100*y+'%) scale('+k+')'
  }
 }
 if(!paint)paint=paintStatic
 state.refresh=paint
 return state
}
function installPlanViews(){
 planZoom(shellSheet,drawShell)
 planZoom(board,paintBoard)
 planZoom(decorMap,drawDecor)
 planZoom(batchMap,drawBatch)
 planZoom(heatMap,showHeat)
 planZoom(netMap,()=>{if(netDisplay)renderNet(...netDisplay)},()=>!inScene)
 for(const el of document.querySelectorAll('#cadSheet svg,#kidLayout svg,#siteMap,#mini')){
  const clip=document.createElement('div')
  clip.className='planClip';el.before(clip);clip.append(el)
  planZoom(clip)
 }
 planZoom($('pair'))
 const house=$('houseMap')
 house.classList.add('planClip')
 planZoom(house)
}

;
/* src/walk/camera.js */
const screen=$('tour'),cv=$('walkcanvas'),ctx=cv.getContext('2d',{alpha:false}),mini=$('mini'),mc=mini.getContext('2d'),PI=Math.PI,clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
const spots=[['客厅',10040,4370,255],['玄关',13000,5740,270],['餐厅',8070,6530,17],['厨房',6800,7880,292],['儿童房',2780,6970,344],['主卧',2900,4430,208],['工作室',6190,4320,240],['东次卧',13130,4490,212],['主卫',1770,5390,313],['公卫',4820,6650,336],['客厅阳台',9920,800,270],['餐厅阳台',8680,9770,180],['工作室 · 窗边回看',5270,2200,-2,-.38]]
let role=1,softBudget=100000,roleEye=[1760,1550,800],roleNames=["男人","女人","小孩"];let X,Y,Z=1550,yaw,pitch,mesh=[],blocks=[],shades,cache,depth,W,H,active=false,tick=0,last=0,dirty=true,keys=new Set(),stickX=0,stickY=0,pan=null,pad=null,quality=0
const jump=$('jump')
jump.innerHTML='<option value="">前往房间</option>'+spots.map(([n],i)=>'<option value="'+i+'">'+n+'</option>').join('')
let occlusion,colors
// The model's two exterior window bands are parallel to X. Work in the
// direction away from the illuminated facade, with absolute height in mm.
const sunFloor=new Float32Array(grid.length/3),sunSeat=new Float32Array(sunFloor.length)
const tableContact=new Float32Array(sunFloor.length)
const apertures=[]
// The dining balcony is open above its sill. Its railings cast separate shadows.
const balconyOpening=['餐厅阳台',7434,10321,110,10009,10321,2800]
// Rasterize window beams and projected box silhouettes onto the same mm grid.
// The annual worker uses a coarser grid with the same clipping math.
function projector(stride,rows,pitch,origin){
 const edge=x=>Math.max(0,Math.min(stride,Math.ceil((x-origin)/pitch)))
 function windows(mask,sun,panes,site){
  mask.fill(0)
  if(sun.z<=0||Math.abs(sun.y)<.0001)return
  for(const pane of panes){
   const [name,x,y,z,u,v,t]=pane
   if(pane.line){
    // Project the four corners of the glazing onto the receiving plane.
    const [a,b]=pane.line
    const corners=[a,b,b,a].map(([l,h],i)=>{
     const k=(i<2?z:t)/sun.z
     return [l-k*sun.x,h-k*sun.y]
    })
    for(let j=0;j<rows;j++){
     let left=Infinity,right=-Infinity
     const py=j*pitch+origin
     for(let i=0;i<4;i++){
      const p=corners[i],q=corners[(i+1)%4]
      if((p[1]<py)===(q[1]<py))continue
      const hit=p[0]+(py-p[1])*(q[0]-p[0])/(q[1]-p[1])
      left=Math.min(left,hit);right=Math.max(right,hit)
     }
     if(left<right)mask.fill(transmission(site,sun.y<0),j*stride+edge(left),j*stride+edge(right))
    }
    continue
   }
   if(v-y>u-x){
    if(Math.abs(sun.x)<.0001||((x+u)/2>7023)!==(sun.x>0))continue
    const value=transmission(site,sun.y<0)
    for(let i=0;i<stride;i++){
     const distance=((x+u)/2-(i*pitch+origin))/sun.x
     if(distance*sun.z<z||distance*sun.z>t)continue
     const shift=-sun.y*distance
     for(let j=edge(y+shift);j<Math.min(rows,edge(v+shift));j++)mask[j*stride+i]=value
    }
    continue
   }
   if((y>5300)!==(sun.y>0))continue
   const value=name==='餐厅阳台'?1:transmission(site,y<5300)
   for(let j=0;j<rows;j++){
    const distance=((y+v)/2-(j*pitch+origin))/sun.y
    if(distance*sun.z<z||distance*sun.z>t)continue
    const shift=-sun.x*distance
    mask.fill(value,j*stride+edge(x+shift),j*stride+edge(u+shift))
   }
  }
 }
 function shade(mask,sun,box,level=0){
  const [x,y,z,u,v,t]=box
  if(t<=level||sun.z<=0||Math.abs(sun.y)<.0001)return
  const near=Math.max(0,z-level)/sun.z,far=(t-level)/sun.z
  const j0=Math.max(0,Math.ceil((y-Math.max(sun.y*near,sun.y*far)-origin)/pitch))
  const end=Math.min(rows,(v-Math.min(sun.y*near,sun.y*far)-origin)/pitch)
  for(let j=j0;j<=end&&j<rows;j++){
   const row=j*pitch+origin
   const entry=(y-row)/sun.y,exit=(v-row)/sun.y
   const a=-sun.x*Math.max(near,Math.min(entry,exit)),b=-sun.x*Math.min(far,Math.max(entry,exit))
   const l=edge(x+Math.min(a,b)),r=edge(u+Math.max(a,b))
   if(l<r)mask.fill(0,j*stride+l,j*stride+r)
  }
 }
 return {windows,shade}
}
const lightGrid=projector(300,230,50,-500)
function softenSun(mask){
 for(let shift of [1,300]){
  for(let k=300;k<mask.length-300;k++)mask[k]=.74*mask[k]+.26*mask[k-shift]
  for(let k=mask.length-301;k>=300;k--)mask[k]=.74*mask[k]+.26*mask[k+shift]
 }
}
let settle=0,softBuffers=[],gpu=null,attempt=false,mapLayer=null,frameBudget=620000,stats=0,frames=0

;
/* src/render/assets.js */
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

;
/* src/lighting/bounce.js */
const transfer=new Uint8Array(150*115*4)
// Small accessories contribute diffuse colour without extra render passes.
function scatterProps(){
 const finish={绿植:'#466037',书籍:'#9a7250',陶瓷花器:'#e0daca',靠枕:'#959f85',层板:'#b6946d',窗帘:'#ddcfc1'}
 for(const {value:p} of accessories.values()){
  if(!p||!Object.hasOwn(finish,p.type))continue
  const [w,d,h]=decorDimensions(p),color=rgb(finish[p.type])
  const radius=clamp((w+d+h)*.52,340,1050)
  const strength=Math.min(43,Math.sqrt(w*h)/11)/(1+p.z/1700)
  const cell=Math.round((p.y+500)/50)*300+Math.round((p.x+500)/50)
  const room=getRoom(p.x,p.y)
  for(let y=Math.max(0,Math.ceil((p.y+500-radius)/100));y<Math.min(115,(p.y+500+radius)/100);y++){
   for(let x=Math.max(0,Math.ceil((p.x+500-radius)/100));x<Math.min(150,(p.x+500+radius)/100);x++){
    const a=x*100-500,b=y*100-500,t=1-Math.hypot(a-p.x,b-p.y)/radius
    if(t<=0||(permeability?!lightPath(a,b,p.x,p.y):getRoom(a,b)!==room))continue
    const i=(150*y+x)*4
    for(let c=0;c<3;c++)transfer[i+c]=Math.min(255,transfer[i+c]+strength*t*t*grid[3*cell+c]*(color[c]/255)**2)
   }
  }
 }
}
function scatterFurniture(){
 transfer.fill(0)
 if(!$('fur').checked)return
 for(const {o} of placed){
  if(rug(o)&&(pref.hideRug||muted('客厅地毯',o)))continue
  const [x,y,u,v]=foot(o),room=getRoom(o.x,o.y)
  const [width,depth,height]=dimensions(o),angle=o.r*PI/2,c=Math.cos(angle),s=Math.sin(angle)
  const reach=clamp(height*1.6,540,1550)
  const color=rgb(baseColor(o)),albedo=color.map(c=>Math.pow(c/255,1.55))
  const worktop=kit.get(o.type).service&&/柜|洗手台/.test(o.type)
  if(worktop){
   const top=rgb(M.P[27])
   for(let c=0;c<3;c++)albedo[c]=.76*albedo[c]+.24*(top[c]/255)**1.55
  }
  const weight=Math.min(1,Math.sqrt(width*depth)/880)*(o.mat===4 ? .35 : 1)
  const softness=o.type==='茶几'||o.type===sideTea ? .5 : 1
  const clearance=elevation(o)+(o.type===vanity?299*height/2000:0),grounding=1/(1+clearance/220)
  // A taller panel sees more of the incident hemisphere. Sample both sides
  // of the edge so the panel's own floor shadow cannot black out its bounce.
  const reflectance=(.78+.22*grounding)*clamp(.72+height/1800,.74,1.25)
  const daylight=sun.day
  const endY=Math.min(115,(v+reach+500)/100),endX=Math.min(150,(u+reach+500)/100)
  for(let j=Math.max(0,Math.ceil((y-reach+500)/100));j<endY;j++){
   const b=j*100-500
   for(let i=Math.max(0,Math.ceil((x-reach+500)/100));i<endX;i++){
    const a=i*100-500,cell=2*i+600*j
    let sx=clamp(a,x,u),sy=clamp(b,y,v)
    if(!Number.isInteger(o.r)){
     const l=clamp(c*(a-o.x)+s*(b-o.y),-width/2,width/2)
     const m=clamp(c*(b-o.y)-s*(a-o.x),-depth/2,depth/2)
     sx=o.x+c*l-s*m;sy=o.y+s*l+c*m
    }
    if(permeability ? !lightPath(a,b,sx,sy) : roomGrid[cell]!==room)continue
    const d=Math.sqrt((a-sx)**2+(b-sy)**2)
    if(d>=reach)continue
    const at=(j*150+i)*4
    const source=Math.round((sx+500)/50)+300*Math.round((sy+500)/50)
    const incident=(sunSeat[source]*.72+sunSeat[cell]*.28)*daylight*sun.beam*(pref.daylight??100)/100
    // An open desk and a raised vanity intercept less light than a solid cabinet.
    const coverage=o.type===studyDesk?.48:o.type===studyChair?.35:o.type===vanity?.58:1
    const falloff=reflectance*weight*coverage*(1-d/reach)**2
    for(let k=0;k<3;k++){
     const energy=albedo[k]*(.67*grid[source*3+k]+.33*grid[cell*3+k]+.68*incident)
     transfer[at+k]=Math.min(255,transfer[at+k]+Math.round(190*falloff*energy))
    }
    if(height>150)transfer[at+3]=Math.max(transfer[at+3],grounding*softness*weight*(96*Math.max(0,1-d/470)**2+49*Math.max(0,1-d/205)**2))
   }
  }
 }
}
// Diffuse light from the sunlit floor and furniture. Limit the two lateral
// passes using wall visibility after a structural change.
const flux=new Float32Array(transfer.length),horizontal=new Float32Array(transfer.length)
function spreadBounce(){
 const floorColors=zoneCells?zones.map(z=>rgb(surfaceLook(z.key).color)):rooms.map(b=>rgb(surfaceLook(b[0]).color))
 const cells=zoneCells||roomGrid
 horizontal.fill(0)
 // A narrow lobe retains local colour under furniture. Both filters use
 // the same visibility tests and are only evaluated when the scene changes.
 const power=+$('power').value/100
 const strength=sun.day*sun.z*sun.beam*(pref.daylight??100)/100
 for(let i=0;i<transfer.length/4;i++){
  const cell=2*(i%150)+600*Math.floor(i/150),room=cells[cell],at=i*4
  const incident=sunFloor[cell]*strength
  // A second diffuse contribution retains the hue of the receiving floor.
  const visibility=1-transfer[at+3]/255
  const direct=incident*(.11+.89*visibility*visibility)
  // Retain the lamp spectrum and floor tint in secondary diffuse light.
  for(let c=0;c<3;c++){
   const lamp=power*lightBasis[scene][cell*3+c]*visibility
   const reflect=room<0?0:(floorColors[room][c]/255)**2.2
   flux[at+c]=room<0?0:(direct*194+lamp*45)*reflect+transfer[at+c]*(.16+.34*reflect*visibility)
  }
 }
 // Separable 1.6 m tent, sampled every 200 mm. Do not diffuse contact alpha.
 for(const stride of [1,150]){
  const src=stride===1?flux:horizontal
  for(let i=0;i<transfer.length/4;i++){
   const x=i%150,y=Math.floor(i/150),cell=x*2+y*600,room=cells[cell]
   if(room<0)continue
   let r=0,g=0,b=0
   for(let k=-4;k<=4;k++){
    const pos=(stride===1?x:y)+k*2
    if(pos<0||pos>=(stride===1?150:115))continue
    if(permeability){
     if(!lightPath(x*100-500,y*100-500,(stride===1?pos:x)*100-500,(stride===1?y:pos)*100-500))continue
    }else if(roomGrid[cell+k*(stride===1?4:1200)]!==room)continue
    const at=(i+stride*k*2)*4,w=.72*(5-Math.abs(k))/25+.28*Math.max(0,3-Math.abs(k))/9
    r+=src[at]*w;g+=src[at+1]*w;b+=src[at+2]*w
   }
   const at=i*4
   if(stride===1){horizontal[at]=r;horizontal[at+1]=g;horizontal[at+2]=b}
   else{
    transfer[at]=Math.min(255,transfer[at]+r)
    transfer[at+1]=Math.min(255,transfer[at+1]+g)
    transfer[at+2]=Math.min(255,transfer[at+2]+b)
   }
  }
 }
}
function updateTransfer(){
 scatterFurniture()
 if($('fur').checked)scatterProps()
 spreadBounce()
}

;
/* src/render/webgl.js */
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

;
/* src/lighting/shadows.js */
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

;
/* src/render/recline.js */
// Blender front = -Y, Z up. Transform in millimetres before instance scaling.
function sofaRig(o){
 const pose=sofaPose(o),{depth,offset}=sofaSpan(pose)
 const channels=pose.map((percent,i)=>{
  const t=percent/100,a=t*(i<2?1.27:25*Math.PI/180)
  return {t,c:Math.cos(a),s:Math.sin(a)}
 })
 return function joint(part){
  const back=part.back,rest=part.rest
  const axis=channels[back?back+1:rest-1]
  const link=rest&&part.material!=='Nappa'
  let dy=0,dz=0,y0=0,z0=0,sy=1,sz=1,c=1,s=0
  if(axis){
   const t=axis.t
   if(link){
    // The scissor links slide out from under the seat, anchored at the base.
    sy=.12+.88*t
    dy=-310+sy*(310-265);dz=-40*(1-t)
   }else{
    c=axis.c;s=axis.s
    if(back){
     // The slide descends as the back tips, keeping the head below 970 mm.
     y0=dy=350;z0=365;dz=365-139*s
    }else{
     y0=-431;z0=195
     sz=1+121*t/148
     dz=195+126*t
     // Use the actual seam contour so its front matches the footprint.
     let min=Infinity
     for(let j=0;j<part.pos.length;j+=3){
      min=Math.min(min,c*(-1000*part.pos[j+2]-y0)+s*sz*(1000*part.pos[j+1]-z0))
     }
     dy=-515-530*t-min
    }
   }
  }
  return (j,p,n)=>{
   const y=(-1000*part.pos[j+2]-y0)*sy,z=(1000*part.pos[j+1]-z0)*sz
   const ny=-part.norm[j+2]/sy,nz=part.norm[j+1]/sz
   p[1]=(offset+dy+c*y+s*z)*1030/depth
   p[2]=dz+c*z-s*y
   n[1]=(c*ny+s*nz)*depth/1030
   n[2]=c*nz-s*ny
  }
 }
}

// Both renderers store a single scene buffer. Keep only references to the
// movable GLB ranges and write draft positions without mutating the plan.
function trackMotor(map,o,part,slots,dz){
 if(!part||!(o?.type===g513||products.get(o?.type)?.rise))return
 if(!map.has(o))map.set(o,[])
 map.get(o).push({part,slots,dz})
}
function writeMotor(ranges,o,geo){
 if(!ranges?.length||!geo)return false
 const rig=o.type===g513&&sofaRig(o)
 const [w,d,h]=dimensions(o),[sx,sy,sz]=scaleFactors(o)
 const {position:pos,normal,norm}=geo.attributes,dir=normal||norm
 const yaw=o.r*Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw),p=[],n=[]
 // The sofa's origin shifts with the envelope. Only skip channels when
 // the physical frame, scale and mounting height are unchanged.
 const pose=rig&&sofaPose(o),prev=ranges.lastPose
 if(rig){
  const span=sofaSpan(pose),scale=d/span.depth
  const frame=[o.x-s*span.offset*scale,o.y+c*span.offset*scale,o.r,w,scale,h]
  const stable=ranges.frame?.every((v,i)=>Math.abs(v-frame[i])<1e-6)
  ranges.frame=frame
  ranges.lastPose=pose.slice()
  if(!stable)ranges.changed=null
  else ranges.changed=pose.map((v,i)=>v!==prev[i])
 }
 const range=!rig&&deskRange(o.type,w)
 const lift=range&&h>=range[0]&&h<=range[1]
 let begin=Infinity,end=-1
 for(const {part,slots,dz} of ranges){
  if(rig&&ranges.changed&&!ranges.changed[part.back?part.back+1:part.rest-1])continue
  const joint=rig&&rig(part)
  for(let i=0,j=0;j<part.pos.length;i++,j+=3){
   const slot=typeof slots==='number'?slots+i:slots[i].slot
   if(slot===undefined)continue
   begin=Math.min(begin,slot);end=Math.max(end,slot)
   if(!joint){
    const z=1000*part.pos[j+1]
    pos.setZ(slot,lift?z+dz+(h-750)*liftFraction(z):scaledZ(o,z,dz))
    continue
   }
   joint(j,p,n)
   const x=1000*part.pos[j]*w/(w>=3300?3400:3150),y=p[1]*d/1030
   pos.setXYZ(slot,o.x+c*x-s*y,o.y+s*x+c*y,dz+p[2]*h/970)
   const nx=part.norm[j]*(w>=3300?3400:3150)/3150/sx,ny=n[1]/sy,nz=n[2]/sz
   const len=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
   dir.setXYZ(slot,(c*nx-s*ny)/len,(s*nx+c*ny)/len,nz/len)
  }
 }
 if(end<0)return !!rig
 // Walk uses one interleaved buffer. Upload just the selected item's span.
 if(pos.data){
  const packed=pos.data
  packed.addUpdateRange(begin*packed.stride,(end+1-begin)*packed.stride)
  packed.needsUpdate=true
 }else{
  pos.addUpdateRange(3*begin,3*(end+1-begin))
  pos.needsUpdate=true
  if(rig){
   dir.addUpdateRange(3*begin,3*(end+1-begin))
   dir.needsUpdate=true
  }
 }
 return true
}

// Store original Z once per uploaded vertex. Successive slider moves and
// cancellation always use the same reference, including nested mount links.
function motorHost(owner,accessory){
 let p=accessories.get(accessory)?.value
 if(!p?.mount)p=owner
 for(let n=0;n<items.length&&p?.mount?.kind==='table';n++){
  p=items[p.mount.host]
  if(products.get(p?.type)?.rise)return p
 }
}
function loadRange(map,host,first,end){
 if(!host||first===end)return
 if(!map.has(host))map.set(host,[])
 const spans=map.get(host),last=spans.at(-1)
 if(last?.end===first)last.end=end
 else spans.push({first,end})
}
function moveLoads(map,owner,draft,geo){
 const spans=map.get(owner)
 if(!spans||!geo)return false
 const dz=dimensions(draft)[2]-dimensions(owner)[2],pos=geo.attributes.position
 for(const span of spans){
  const {first,end}=span
  span.z??=Float32Array.from({length:end-first},(_,i)=>pos.getZ(first+i))
  for(let i=first;i<end;i++)pos.setZ(i,span.z[i-first]+dz)
  const data=pos.data
  if(data)data.addUpdateRange(first*data.stride,(end-first)*data.stride)
  else pos.addUpdateRange(first*3,(end-first)*3)
 }
 pos.needsUpdate=true
 return true
}

;
/* src/render/models.js */
function furnitureModels(plan){
const {fineSofa,fineRoom}=plan
const detailed=fineSofa&&plan.visible.fur&&plan.items.some(o=>o.type==='沙发')
if(detailed&&!sofaAsset)loadSofa()
const required=requiredBundles(plan)
for(const key of required)if(!bundles[key].asset)loadBundle(key)
const models=new Map()
for(const key of required)for(const [name,parts] of bundles[key].asset||[])models.set(name,parts)
if(models.has('厨房水槽'))models.set('副槽',models.get('厨房水槽'))
if(!fineRoom)models.delete('电视柜')
if(models.has('主卧床头柜北')){
 if(fineRoom)for(const o of plan.items){
  if(o.type.includes('床头柜'))models.set(o.type,models.get('主卧床头柜北'))
 }
 else models.delete('主卧床头柜北')
}
if(models.has('餐椅1')){
 for(let i=2;i<=4;i++)models.set('餐椅'+i,models.get('餐椅1'))
 models.set('东卧双人床',models.get('主卧大床'))
}
if(detailed&&sofaAsset)models.set('沙发',sofaAsset.parts)
return models
}
// GLB occlusion is normalized unsigned short. Share the transfer curve
// across instances and preview rebuilds without retaining additional meshes.
const contactGamma=new Float32Array(65536)
function modelParts(models,colors,type,parts,o,decor,emit){
 const lamp=!o,k=decor?{x:0,y:0,z:0}:lamp?{x:8550,y:7520,z:1810}:kit.get(o.type)
 const base=type===vanity?299:type==='床头灯'?480:k.z
 const hide=lamp?null:rgb(baseColor(o))
 const side=type==='西橱柜'||type==='公卫洗手台'
 const sign=/^餐椅[34]$/.test(type)||type==='南橱柜'||type==='洗衣机'?-1:1
 let sy=type==='东卧双人床'?k.h/1795:type.includes('床头柜')?k.h/430:1
 let sx=1
 const width=o&&dimensions(o)[0]
 const rig=type===g513&&sofaRig(o)
 if(rig){
  const four=width>=3300,count=four?'Four':'Three'
  const rods=models.get(reclineNames[count+'Open']).filter(p=>p.rest&&p.material!=='Nappa')
  parts=models.get(reclineNames[count+'Closed']).concat(rods)
  sx=k.w/(four?3400:3150)
 }
 if(type===sofa513&&width<=3000){parts=models.get('PS513 三座');sx=3570/2830}
 if(type===walnutTV&&width>=2100){
  const wide=width>=2300
  parts=models.get(wide?'五抽柜':'四抽柜');sx=2000/(wide?2400:2200)
 }
 const finish=k.service?(/柜|洗手台/.test(type)?'Panel':/盆|坐便器/.test(type)?'Ceramic':type==='洗衣机'?'Enamel':type==='厨房灶具'?'Slate':'Steel'):null
 const main=finish||products.get(type)?.main||(type===piano?'Piano':type===gaming?'Seat':type.startsWith('餐椅')?'Fabric':
  type==='玄关柜'||type==='电视柜'||type.includes('床')?'Oak':({单椅:'Fabric',茶几:'Stone',餐桌:'Oak'})[type])
 const lift=products.get(type)?.rise,level=hasStrip(o)?stripLevel(o):0
 for(const part of parts){
  const {pos,norm,index,uv,tag,contact}=part,points=[],joint=rig&&rig(part)
  for(let j=0,i=0;j<pos.length;j+=3,i+=2){
   const p=[k.x+1000*sign*sx*pos[j],k.y-sign*sy*1000*pos[j+2],base+1000*pos[j+1]]
   // Standalone sinks may still sit on a legacy, uncut countertop.
   if(type===fittingNames.Bowl&&!o.inset&&p[2]<base+6)p[2]=base+6+(p[2]-base-6)/31
   p.normal=[sign*norm[j]/sx,-sign*norm[j+2]/sy,norm[j+1]]
   if(joint)joint(j,p,p.normal)
   if(side){
    p[0]=k.x+1000*pos[j+2];p[1]=k.y+1000*pos[j]
    p.normal=[norm[j+2],norm[j],norm[j+1]]
   }
   if(type===vanity&&bowls.has(width)&&part.material==='Porcelain'&&Math.abs(p[0]-k.x)<320)
    p[0]=k.x+(p[0]-k.x)*bowls.get(width)*910/(570*width)
   const raw=contact[i*2]
   p.occlusion=contactGamma[raw]||=Math.pow(raw/65535,1/2.2)
   // Rib vertices at both ends sit inside the frame. Interpolating their
   // unbounded contact darkening across the whole exposed span hides the slots.
   if(type===studyChair&&part.material==='Putty')p.occlusion=.72+.28*p.occlusion
   if(lift&&tag!==16&&level){
    const distance=Math.hypot(p[1]+k.h/2-69,p[2]-715)
    p.stripLight=.28*(level/100)/(1+(distance/175)**2)
   }else if(level&&tag!==16&&tag!==45){
    const [nx,ny,nz]=p.normal,z=p[2],desk=type===studyDesk
    // Limit spill below the work surface and behind the opaque shelf back.
    if(desk?z>=720&&p[1]-k.y<310:z>=790&&z<1250){
     const span=desk?465:435,dx=clamp(p[0]-k.x,-span,span)-(p[0]-k.x)
     const dy=(desk?(z<1300?185:29):100)-(p[1]-k.y)
     const dz=(desk?(z<1300?1313:1520):1256)-z
     const distance=Math.hypot(dx,dy,dz)||1
     const diffuse=Math.max(0,(nx*dx+ny*dy+nz*dz)/distance)
     p.stripLight=.4*level/100*(.14+.86*diffuse)/(1+(distance/530)**2)
    }
   }
   if(uv)p.uv=[uv[i],uv[i+1]]
   points.push(p)
  }
  const primary=part.material===main
  const blackLeg=type===activeNames.ChillDesk&&o.tint===products.get(type).tones['黑胡桃色 · 黑腿']&&part.material==='Putty'
  const color=blackLeg?[34,34,37]:k.service&&part.material==='Stone'?colors[27]:tag===36||primary&&(!k.service||o.tint||part.material==='Panel')?hide:tag===37?hide.map(v=>v*.64):part.color
  const strip=tag===16&&hasStrip(o)
  const mat=strip?(level?46:35):(type===fridge&&part.material==='Enamel'||type===fittingNames.Washer&&primary)&&!o.mat?47:o?.mat&&(primary||tag===36&&o.mat!==3)?30+o.mat:tag
  const tint=strip?color.map(v=>v*(.27+.73*level/100)):color
  emit(points,index,tint,mat,strip,part)
 }
}
// If edited pillows or bedding are part of a single Blender mesh, use the
// independently addressable procedural parts for that instance.
const usesProxy=o=>o.decor&&Object.keys(o.decor).some(k=>/枕|被|毯/.test(k))

// Embedded meshes share the cabinet's pick target. Rotate the original
// north-south cooktop so its controls face the front edge of the counter.
function embeddedPiece(b){
 const {type,x,y,width,depth,height}=b.source.unit
 const [dx,dy]=turnVec(x,y,b.owner.r),hob=type==='厨房灶具'
 return {type,inset:true,x:b.owner.x+dx,y:b.owner.y+dy,r:(b.owner.r+Number(hob))%4,mat:0,
  size:hob?[depth,width,height]:[width,depth,height]}
}

;
/* src/render/preview.js */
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

;
/* src/render/axon.js */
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

;
/* src/walk/geometry.js */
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

;
/* src/walk/navigation.js */
function free(x,y){
let j=getRoom(x,y);if(j<0)return false
for(let j=0;j<blocks.length;j++){let b=blocks[j];if(inBox(b,x,y,155))return false}
return true
}
function warp(x,y,zone){
for(let r=0;r<=900;r+=60)for(let i=0;i<(r?16:1);i++){let a=x+r*Math.cos(i*PI/8),b=y+r*Math.sin(i*PI/8);if((!zone||zoneAt(a,b)===zone)&&free(a,b)){X=a;Y=b;invalidate();return true}}
return false
}
function go(i){let [,x,y,degrees,tilt]=spots[i]
if(!warp(x,y)&&!free(X,Y)){
 for(let [,a,b] of spots)if(warp(a,b))break
 if(!free(X,Y)){X=x;Y=y}
}
yaw=degrees*PI/180;pitch=tilt??(i===0?-.34:i===4?-.39:i===6?-.29:-.16);invalidate();jump.value=''}
function step(l,f){
let x=Math.sin(yaw)*f+Math.cos(yaw)*l,y=Math.cos(yaw)*f-Math.sin(yaw)*l,n=Math.ceil(Math.hypot(x,y)/55)
for(let j=0;j<n;j++){if(free(X+x/n,Y))X+=x/n;if(free(X,Y+y/n))Y+=y/n}invalidate()
}
let lastMap=-Infinity
function map(moving){
const now=performance.now()
if(moving&&mapLayer&&now-lastMap<32)return
lastMap=now
let m=mc
if(!mapLayer){mapLayer=document.createElement('canvas');mapLayer.width=400;mapLayer.height=300;m=mapLayer.getContext('2d')
m.save();m.translate(7,294);m.scale(.0275,-.0275)
for(const box of walkBoxes()){const [n,,,z,,,t]=box;if(z===-120||n.startsWith('墙体')&&z===0||visible([n])&&/^(家具|柜体|厨卫)/.test(n)&&t>200){m.fillStyle=z===-120?'#586b68':n.startsWith('墙')?'#f6f5ed':'#8a9993';traceBox(m,box);m.fill()}}
m.restore();m=mc}
m.clearRect(0,0,400,300);m.drawImage(mapLayer,0,0);m.save();m.translate(7,294);m.scale(.0275,-.0275)
if($('persons').checked)people.forEach((q,i)=>{if(i===role)return;m.fillStyle=M.P[19+i];m.beginPath();m.arc(q[2],q[3],190,0,7);m.fill()})
m.translate(X,Y);m.rotate(-yaw);m.fillStyle='#9bffda7a';m.beginPath();m.moveTo(0,0);m.lineTo(-1500,2000);m.lineTo(1500,2000);m.fill();m.fillStyle='#64ffba';m.beginPath();m.arc(0,0,330,0,7);m.fill();m.strokeStyle='white';m.lineWidth=75;m.stroke();m.restore()
const index=getRoom(X,Y),area=zoneAt(X,Y),room=area?area.name+' · '+area.area.toFixed(2)+' m²':rooms[index][0].slice(3)
if($('room').textContent!==room){$('room').textContent=room;$('kidBtn').hidden=index!==2}
}
function measureWalk(){
 let canvas=$('measureWalk')
 const hidden=!motorMark&&!studio?.piece()&&!measureKeys.some(k=>measurements[k])
 if(canvas.hidden!==hidden)canvas.hidden=hidden
 if(hidden){directEdit.clear();return}
 let d=Math.min(2,devicePixelRatio),w=Math.round(cv.clientWidth*d),h=Math.round(cv.clientHeight*d)
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 let pen=canvas.getContext('2d')
 pen.clearRect(0,0,w,h)
 let f=Math.max(h,w*.58)*.5/Math.tan(+$('fov').value*PI/360)
 const sa=Math.sin(yaw),ca=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
 const project=(x,y,z)=>{
  x-=X;y-=Y;z-=Z
  let forward=x*sa+y*ca,depth=forward*cp+z*sp
  return [w/2+f*(x*ca-y*sa)/depth,h/2-f*(z*cp-forward*sp)/depth,depth]
 }
 sizeLabels(pen,project,w,h,d,getRoom(X,Y))
 drawMotorGap(pen,project,d)
}
function changeMeasurements(){
 syncMeasures();savePlan()
 if(active)measureWalk()
 else draw()
 if(editing)paintBoard()
}
for(let input of document.querySelectorAll('[data-measure]'))input.onchange=()=>{
 measurements[input.dataset.measure]=input.checked;changeMeasurements()
}
for(let button of document.querySelectorAll('[data-clear]'))button.onclick=()=>{
 measurements=readMeasures();changeMeasurements()
}
const category=$('category')
for(const k of measureKeys)category.add(new Option(categories[k],k))
function listParts(){
 const key=category.value,rows=[],query=$('findPart').value.trim().toLowerCase()
 const add=(name,size,info)=>{
  if((name+' '+info).toLowerCase().includes(query))rows.push([name,size,info])
 }
 if(key==='objectDims'){
  for(let o of items){
   add(pieceName(o),sizeText(dimensions(o)),'底高 '+Math.round(elevation(o)))
  }
 }else if(key==='houseDims'){
  add('全屋',sizeText([14045.49,10419.84]),'墙高 2800')
  for(const zone of zones)add(zone.name,zone.area.toFixed(2)+' m²','识别净面积')
 }else for(const row of componentRows(true))if(row.key===key)add(row.title,row.size,row.info)
 const axes={objectDims:'东西 × 南北 × 高',houseDims:'东西 × 南北',lightDims:'东西 × 南北 · 离地'}
 $('countParts').textContent=rows.length+' 项　·　'+(axes[key]||'长 × 高 × 厚')+'　mm'
 const result=$('partRows')
 result.replaceChildren()
 for(const [name,size,info] of rows){
  const row=document.createElement('div')
  for(const [tag,value] of [['b',name],['span',size],['small',info]]){
   const el=document.createElement(tag);el.textContent=value;row.append(el)
  }
  result.append(row)
 }
 result.scrollTop=0
}
category.onchange=$('findPart').oninput=listParts
for(const button of document.querySelectorAll('[data-list]'))button.onclick=()=>{
 release();category.value=measureKeys.find(k=>measurements[k])||'objectDims'
 $('findPart').value='';listParts();$('schedule').showModal()
}
$('closeSchedule').onclick=()=>$('schedule').close()

;
/* src/walk/software.js */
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

;
/* src/walk/controls.js */
// A short keystroke may begin and end between two expensive frames.
const pendingSteps=new Set()
function walkKey(e){
 return e.code&&e.code!=='Unidentified'?e.code:/^[wasd]$/i.test(e.key)?'Key'+e.key.toUpperCase():''
}
function wake(){
 if(active&&!tick&&!document.hidden){last=performance.now();tick=requestAnimationFrame(loop)}
}
function invalidate(){dirty=true;wake()}
function loop(time){
if(!active)return
let dt=clamp((time-last)/1000,0,.075);last=time
let held=k=>+(keys.has(k)||pendingSteps.has(k)),l=held('KeyD')-held('KeyA')+stickX,f=held('KeyW')+held('ArrowUp')-held('KeyS')-held('ArrowDown')+stickY,rot=held('ArrowRight')-held('ArrowLeft'),tilt=held('KeyE')-held('KeyQ'),speed=dt*(held('ShiftLeft')||held('ShiftRight')?2600:1460)/Math.max(1,Math.hypot(l,f))
if(rot||tilt){yaw+=rot*dt*1.72;pitch=clamp(pitch+tilt*dt*1.22,-1.42,1.42);invalidate()}
if(l||f){
 const amount=pendingSteps.size?Math.max(speed,32/Math.max(1,Math.hypot(l,f))):speed
 step(l*amount,f*amount)
}
pendingSteps.clear()
let shifting=!!(l||f||rot||tilt||(pan&&dirty));if(shifting)settle=time+145;let moving=shifting||time<settle
if(shifting&&quality&&dt>0){stats+=dt;if(++frames===24){let mean=stats/frames;frames=stats=0
if(gpu){if(mean>.024)frameBudget=Math.max(200000,Math.round(frameBudget*.68));else if(mean<.0176)frameBudget=Math.min(1250000,Math.round(frameBudget*1.14))}
else if(mean>.027)softBudget=Math.max(59000,Math.round(softBudget*.8));else if(mean<.018)softBudget=Math.min(145000,Math.round(softBudget*1.12))}}
if(!walkPending&&(dirty||quality!==moving)){paint(moving);dirty=false;quality=moving;viewLoad.painted()}
tick=moving?requestAnimationFrame(loop):0
}
function release(){settle=0;keys.clear();pendingSteps.clear();pad=pan=null;stickX=stickY=0;$('stick').style.transform=''}
function leave(){if(!active)return;walkPending=null;viewLoad.overview(mode);$('finishes').hidden=true;active=false;release();cancelAnimationFrame(tick);tick=0;screen.hidden=true;$('opts').hidden=true;draw();$('enter').focus();studio?.left()}
$('enter').onclick=()=>startTour(false)
let entering,walkCache
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function startTour(resume){
if(entering||active)return
viewLoad.show('加载漫游场景')
if(studio){
 screen.hidden=false
 const ticket=entering={}
 const assets=plateAssets(snapshot(true))
 // Allow the browser to composite the transition before GL setup and mesh assembly.
 await nextPaint();await nextPaint()
 if(entering!==ticket)return
 initRenderer()
 requestMaps()
 await Promise.all([assets,texturesReady])
 if(entering!==ticket)return
 viewLoad.show('加载漫游场景 · 准备光影')
 await nextPaint()
 if(entering!==ticket)return
 entering=null
}
$('finishes').hidden=true;
screen.hidden=false;active=true;release();$('ws').selectedIndex=theme;$('wl').selectedIndex=scene;$('wp').checked=$('persons').checked;$('wf').checked=$('fur').checked
if(gpu&&walkCache?.boxes===M.B&&walkCache.state===JSON.stringify(snapshot(true)))invalidate()
else build()
requestMaps()
if(resume&&free(X,Y))invalidate()
else go(0)
$('enter').blur();studio?.syncView()
}
$('leave').onclick=leave

// A height preview keeps the axon camera. Only a plan needs a second pose.
let originView
function heightView(){
 if(!active&&mode===2){
  if(originView?.mode===1)({a,p,zoom,dx,dy}=originView)
  mode=originView?.mode??0
  if(originView?.walk){startTour(true);return}
 }else{
  originView={walk:active,mode:mode===2?0:mode,a,p,zoom,dx,dy}
  if(active)leave()
  if(mode===1){view(2);return}
  mode=2
 }
 viewLoad.overview(mode)
 studio?.syncView();draw()
}
$('full').onclick=heightView
$('closeOpts').onclick=()=>{$('opts').hidden=true;measureWalk();$('more').focus()}
$('more').onclick=()=>{$('finishes').hidden=true;$('opts').hidden=!$('opts').hidden;measureWalk()}
function choose(i){
role=i;Z=roleEye[i];for(let j=0;j<3;j++){let b=$('role'+j);b.classList.toggle('chosen',j===i);b.setAttribute('aria-pressed',String(j===i))}
$('eyeLabel').textContent=roleNames[i]+' · 身高 '+people[i][1]/10+' cm · 视高 '+Z/10+' cm';invalidate()}
for(let j=0;j<3;j++)$('role'+j).onclick=()=>choose(j)
choose(1)
$('gotoActor').onclick=()=>{let q=people[role];if(warp(q[2],q[3])){yaw=PI;pitch=-.12;invalidate()}else $('eyeLabel').textContent='该处空间不足，请先在俯视图移动人物'}

jump.onchange=()=>{
 const z=zones[+jump.value-spots.length]
 if(z){
  if(!warp(z.x,z.y,z))for(const p of z.parts){
   const y=(p.y+p.top)/2
   if(warp((p.left(y)+p.right(y))/2,y,z))break
  }
  jump.value=''
 }else if(jump.value!=='')go(+jump.value)
 jump.blur()
}
$('ws').onchange=e=>{let i=e.target.selectedIndex;changeStyle(i);build();if(!free(X,Y)&&!warp(X,Y))go(0);e.target.blur()}
function relight(){
 const updateLights=scene!==+$('scene').value&&dress.ceilings?.some(v=>v.lights)
 lighting()
 if(active&&updateLights){build();savePlan();return}
 if(!active){savePlan();return}
 if(sun.key!==bakedSun)projectSun()
 refreshLight();gpu?.light();invalidate();savePlan()
}
const siteFields=['latitude','longitude','utc','bearing']
function fillSite(site){
 for(const key of siteFields)$(key).value=site[key]
 $('solarDate').value=site.date
 $('solarTime').value=clockLabel(site.minute)
}
$('solarOpen').onclick=()=>{
 const now=new Date(Date.now()+8*3600000)
 fillSite(solar||{latitude:'',longitude:'',bearing:180,utc:8,date:now.toISOString().slice(0,10),minute:(pref.sunHour??13)*60})
 $('solarOff').hidden=!solar
 $('solarDialog').showModal()
}
$('sampleSite').onclick=()=>fillSite({latitude:31.2304,longitude:121.4737,bearing:180,utc:8,date:$('solarDate').value||'2026-12-21',minute:720})
$('solarCancel').onclick=()=>$('solarDialog').close()
function applySite(site){
 solar=site
 $('solarDialog').close()
 relight()
}
$('solarOff').onclick=()=>applySite(null)
$('solarForm').onsubmit=e=>{
 e.preventDefault()
 const site=Object.fromEntries(siteFields.map(k=>[k,$(k).valueAsNumber]))
 site.bearing%=360
 site.date=$('solarDate').value
 site.minute=$('solarTime').valueAsNumber/60000
 if(validSolar(site))applySite(site)
}
$('seasons').onclick=e=>{
 if(!e.target.dataset.md)return
 solar.date=solar.date.slice(0,5)+e.target.dataset.md
 relight()
}
$('localDate').onchange=e=>{
 if(e.target.validity.valid)solar.date=e.target.value
 relight()
}
$('localTime').onchange=e=>{
 if(e.target.validity.valid)solar.minute=e.target.valueAsNumber/60000
 relight()
}
$('minuteBar').oninput=e=>{
 solar.minute=+e.target.value
 $('localTime').value=clockLabel(solar.minute)
 $('minuteBar').setAttribute('aria-valuetext',$('localTime').value)
}
$('minuteBar').onchange=()=>relight()
$('sunHour').oninput=e=>showHour(+e.target.value)
$('sunHour').onchange=e=>{
 pref.sunHour=+e.target.value
 relight()
}
$('wl').onchange=e=>{$('scene').selectedIndex=e.target.selectedIndex;relight();e.target.blur()}
for(let [a,b] of [['wp','persons'],['wf','fur']])$(a).onchange=()=>{$(b).checked=$(a).checked;savePlan();build();if(!free(X,Y)&&!warp(X,Y))go(0)}
$('level').onclick=()=>{pitch=0;invalidate()};$('backhome').onclick=()=>go(0)
$('fov').oninput=()=>{invalidate();queueSave()}
$('speed').onchange=$('fov').onchange=()=>{invalidate();savePlan()}
mini.onpointerdown=e=>{let b=mini.getBoundingClientRect();warp(((e.clientX-b.left)*400/b.width-7)/.0275,(294-(e.clientY-b.top)*300/b.height)/.0275)}
let tapped=false
cv.onpointerdown=e=>{if(e.button!==0)return;cv.setPointerCapture(e.pointerId);tapped=true;pan=[e.pointerId,e.clientX,e.clientY];if(!$('opts').hidden){$('opts').hidden=true;measureWalk()}document.activeElement?.blur()}
cv.onpointermove=e=>{if(pan&&pan[0]===e.pointerId){if(tapped&&Math.hypot(e.clientX-pan[1],e.clientY-pan[2])<5)return;tapped=false;let s=3.4/Math.max(500,cv.clientWidth);yaw+=(e.clientX-pan[1])*s;pitch=clamp(pitch-(e.clientY-pan[2])*s,-1.42,1.42);pan=[e.pointerId,e.clientX,e.clientY];invalidate()}}
cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=e=>{if(pan&&e.pointerId===pan[0]){
 let click=tapped&&e.type==='pointerup'&&Math.hypot(e.clientX-pan[1],e.clientY-pan[2])<5
 pan=null;if(click)pickWalk(e)
}}
let joy=$('pad')
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);pad=e.pointerId;joy.onpointermove(e)}
joy.onpointermove=e=>{if(e.pointerId!==pad)return;let b=joy.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.31),y=(e.clientY-b.top-b.height/2)/(b.height*.31),k=Math.max(1,Math.hypot(x,y));stickX=x/k;stickY=-y/k;wake();$('stick').style.transform='translate('+stickX*b.width*.31+'px,'+(-stickY*b.height*.31)+'px)'}
joy.onpointerup=joy.onlostpointercapture=joy.onpointercancel=e=>{if(e.pointerId===pad){pad=null;stickX=stickY=0;$('stick').style.transform=''}}
window.addEventListener('keydown',e=>{
if(!active||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog:modal'))return
const code=walkKey(e)
if(/^Key[WASD]$/.test(code)){
 if(e.target.isContentEditable||e.target.matches?.('input,textarea,select'))return
 if(!keys.has(code))pendingSteps.add(code)
 keys.add(code);wake();e.preventDefault();return
}
if($('property').open)return
if(e.code==='Escape'&&!$('opts').hidden&&!document.querySelector('dialog[open]')){$('closeOpts').click();return}
if(!$('finishes').hidden){
 if(e.code==='Escape'){$('finishes').hidden=true;return}
 if(['SELECT','INPUT'].includes(e.target.tagName))return
}
if(e.code==='Escape'){if(!$('dragPanel').hidden)$('editDrag').click();else leave();return}
if(e.code.startsWith('Arrow')&&['INPUT','SELECT'].includes(e.target.tagName))return
if(/^Digit[123]$/.test(e.code)){choose(+e.code.slice(-1)-1);return}if(e.code==='KeyR')go(0)
if(/^(Key[QE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)){keys.add(e.code);wake();e.preventDefault()}})
window.addEventListener('keyup',e=>keys.delete(walkKey(e)))
document.addEventListener('visibilitychange',()=>{
 if(!active)return
 if(document.hidden){release();cancelAnimationFrame(tick);tick=0}
 else invalidate()
})
window.addEventListener('blur',release);window.addEventListener('resize',()=>invalidate())

;
/* src/ui/finishes.js */
updateMaterials=(colorOnly=false)=>{
 if(colorOnly&&(fineSet&&bundles.set.asset||fineRoom&&bundles.room.asset))colorOnly=false
 if(colorOnly){
  setFinishes(basePalette);applyPieces();draw()
 }else palette(theme)
 savePlan();finishRows()
 if(active){if(colorOnly)recolor();else build()}
}
$('matWalk').onclick=$('matPlan').onclick=()=>{
 release();$('opts').hidden=true
 $('finishes').hidden=!$('finishes').hidden
 if(!$('finishes').hidden)finishRows()
}
$('matClose').onclick=$('matDone').onclick=()=>{$('finishes').hidden=true}
$('matReset').onclick=()=>{
 if(finishes.some(([,id])=>pref['spec'+id]||pref['checked'+id])&&!confirm('恢复默认材料将清除已填写的型号和核样记录。继续吗？'))return
 pref={};updateMaterials();requestMaps()
}
$('showRug').onchange=e=>{const state=copyState(),old=pref.hideRug
 pref.hideRug=!e.target.checked
 const error=followSurfaces()
 if(error){
  pref.hideRug=old;restoreObjects(state);e.target.checked=!old
  storageStatus(error+'，地毯状态未更改。',true);return
 }
 savePlan();applyPieces();if(active)build();else draw()}
for(let key of ['wetW','wetH','wetP'])$(key).onchange=e=>{
 let el=e.target
 if(el.value!=='')pref[key]=clamp(Math.round(+el.value),+el.min,+el.max)
 updateMaterials()
}
$('matCSV').onclick=()=>{
 let rows=[['楼层','区域或部位','材料','规格 mm','颜色参考','备注','品牌 / 型号 / 色号','实物核样']]
 for(let [name,id,opts] of finishes){
  let [label,,size]=opts[choice(id)]||['跟随'+styleNames[theme]]
  rows.push(['2楼',name,label+(pref['color'+id]?'（自定义色）':''),size?tileSize(id)+' × '+tileSize(id,'Y'):'',M.P[id],
   id===25?'两处淋浴区除外，含厨卫干区和阳台':id===26?'暂估主卫 '+(pref.wetW??1000)+' × '+(pref.wetH??850)+' mm，公卫 1476 × '+(pref.wetP??900)+' mm':'',
   pref['spec'+id]||'',pref['checked'+id]?'已核样':'待核样'])
 }
 for(let [key,value] of Object.entries(surfaces)){
  if(!surfaceCatalog.has(key)||zoneMode()&&surfaceCatalog.get(key).id===25&&!zoneKey(key))continue
  const {label,id}=surfaceCatalog.get(key),look=surfaceLook(key)
  rows.push(['2楼',label,surfaceOptions(id)[value.index]?.[0]||'自定义色',look.pitch?look.pitch+' × '+look.pitchY:'',look.color,'局部覆盖','','待核样'])
 }
 for(const [i,[label]] of patterns.entries()){
  const p=patternAt(i)
  if(i===0&&plainTile()){rows.push(['2楼','地砖纹理','素面柔光','','','保留铺砖分缝','','']);continue}
  rows.push(['2楼',label+'纹理',p.name,p.width+' × '+p.height,'','纹理覆盖范围','',''])
 }
 function csvCell(value){
  let s=String(value)
  if(/^\s*[=+@-]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
 }
 let link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 link.download='天穹-2楼装修材料清单.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function kidChanged(){
 let kids=['儿童床','儿童移门柜','学习桌','床尾书格','儿童书椅']
 return kids.some(type=>{
  let a=items.filter(q=>q.type===type),k=kit.get(type)
  return a.length!==1||a[0].size||a[0].x!==k.x||a[0].r!==0||a[0].y!==k.y-(type==='儿童书椅'&&chairOut?420:0)
 })||items.some(o=>getRoom(o.x,o.y)===2&&!kids.includes(o.type))
}
function showChair(){
 let chair=items.find(o=>o.type==='儿童书椅')
 chairOut=!!chair&&chair.y===kit.get('儿童书椅').y-420
 if(kidChanged()){
  $('kidState').textContent='此图为初始方案。当前摆放已更改，请在家具布置中查看和调整。'
  $('kidToggle').textContent='查看当前布置'
  return
 }
 $('kidSeat').style.transform=chairOut?'translateY(420px)':'none'
 $('kidToggle').textContent=chairOut?'收回书椅':'拉出书椅'
 $('kidState').textContent=chairOut?'书椅拉出 420 mm，床和椅子之间剩约 615 mm，衣柜前仍可站立取衣。':'书椅收进桌下，床侧和衣柜之间约 1015 mm，桌前留出活动空间。'
}
$('kidPlan').onclick=$('kidBtn').onclick=()=>{release();showChair();$('kidLayout').showModal()}
$('kidClose').onclick=()=>$('kidLayout').close()
$('kidToggle').onclick=()=>{
 if(kidChanged()){$('kidLayout').close();openLayout();pickZone(2);return}
 let seat=items.find(q=>q.type==='儿童书椅'),before=copyState(),target=seat.y+(chairOut?420:-420)
 let obs=obstacleList(seat),previous=seat.y
 slide(seat,'y',target-seat.y,obs)
 if(Math.abs(seat.y-target)>.01){seat.y=previous;$('kidState').textContent='书椅移动受阻，请先清空椅子前后。';return}
 if(seat.mount)seat.mount={kind:'floor'}
 const error=confirmMove(before)
 if(error){$('kidState').textContent=error;return}
 savePlan();applyPieces();showChair()
 if(active){build();if(!free(X,Y))go(4)}else draw()
}
$('kidGo').onclick=()=>{
 $('kidLayout').close()
 if(!$('fur').checked){$('fur').checked=$('wf').checked=true;savePlan();if(active)build()}
 if(!active)$('enter').onclick()
 go(4)
}
// Floor-constrained editor. Sweep each solid along each axis before accepting a move.

;
/* src/store/schemes.js */
const editor=$('layoutEdit'),board=$('floorEdit'),pen=board.getContext('2d')
let beforeEdit,focusPiece,undo=[],redo=[],gesture=null,projection,editRoom=-1,hoverMsg='',editing=false
const copyState=()=>JSON.stringify({items,dress})
function checkpoint(state=copyState()){
 undo.push(state);if(undo.length>50)undo.shift();redo=[]
}
$('draftPlan').onclick=$('draftWalk').onclick=()=>{
 release();flushSave();$('finishes').hidden=$('opts').hidden=true
 planControls();$('draft').showModal()
}
$('draftClose').onclick=()=>$('draft').close()
$('backup').onclick=()=>{
 let link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}))
 link.download=library?'天穹-2楼-'+library.plans[library.active].name+'.json':'天穹-2楼方案.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('restoreFile').onclick=()=>$('planFile').click()
$('planFile').onchange=async e=>{
 let file=e.target.files[0];e.target.value=''
 if(!file)return
 let data
 try{
  if(file.size>512*1024)throw Error('size')
  data=JSON.parse(await file.text())
  if(!validPlan(data))throw Error('format')
 }catch{
  $('draftError').textContent='文件无效或不属于天穹 2 楼。当前方案未改变。'
  $('draftError').hidden=false;return
 }
 if(!$('draft').open||!confirm('导入将替换当前方案并清空家具撤销记录。确认导入 '+file.name+'？'))return
 applyPlan(data);savePlan()
 $('draftError').hidden=true
 if(!$('draft').querySelector('.warning'))storageStatus('已导入备份并保存到本机浏览器')
}
function applyPlan(data){
 shellHistory=[];undo=[];redo=[];select(-1);restorePlan(structuredClone(data));studio?.resetting();if(active)requestMaps()
 if(active){
  $('ws').selectedIndex=theme;$('wl').selectedIndex=scene
  $('wp').checked=$('persons').checked;$('wf').checked=$('fur').checked
  build();if(!free(X,Y)&&!warp(X,Y))go(0)
 }
 planControls()
}
function draftError(message){
 $('draftError').textContent=message;$('draftError').hidden=false
 $('draftError').scrollIntoView({block:'nearest'})
}
function planControls(){
 $('draftError').hidden=true
 $('currentName').textContent='当前 · '+(library?.plans[library.active].name||'初始方案')
 $('planName').value=''
 let list=$('planList')
 list.replaceChildren()
 library?.plans.forEach(({name},i)=>{if(i!==library.active)list.add(new Option(name,i))})
 $('others').hidden=!list.length
 $('sofaMode').selectedIndex=+fineSofa
 $('roomMode').selectedIndex=+fineRoom
 $('setMode').selectedIndex=+fineSet;setStatus()
 $('compareSofa').hidden=!active
 sofaStatus()
}
function commitLibrary(next,switching=false){
 if(!store(next))return
 library=next
 storageStatus('已保存到本机浏览器')
 if(switching){
  applyPlan(next.plans[next.active].data)
  $('draft').close()
 }else planControls()
}
function namePlan(duplicate){
 const next=updatedLibrary(),name=$('planName').value.trim()
 if(!name||next.plans.some(p=>p.name===name))return draftError('请输入尚未使用的方案名称。')
 const current=next.plans[next.active]
 if(duplicate){
  next.active=next.plans.length
  next.plans.push({name,data:structuredClone(current.data)})
 }else current.name=name
 commitLibrary(next,duplicate)
}
$('duplicatePlan').onclick=()=>namePlan(true)
$('renamePlan').onclick=()=>namePlan(false)
$('switchPlan').onclick=()=>{
 let next=updatedLibrary();next.active=+$('planList').value
 commitLibrary(next,true)
}
$('deletePlan').onclick=()=>{
 let next=updatedLibrary(),i=+$('planList').value
 if(i===next.active||!confirm('永久删除「'+next.plans[i].name+'」？'))return
 next.plans.splice(i,1)
 if(i<next.active)next.active--
 commitLibrary(next)
}
function splitAt(value){
 $('split').value=value
 $('pair').style.setProperty('--split',$('split').value+'%')
}
$('split').oninput=e=>splitAt(e.target.value)
$('pair').onpointerdown=e=>{
 $('pair').setPointerCapture(e.pointerId)
 $('pair').onpointermove(e)
}
$('pair').onpointermove=e=>{
 if(!$('pair').hasPointerCapture(e.pointerId))return
 let box=$('pair').getBoundingClientRect()
 splitAt(100*(e.clientX-box.left)/box.width)
}
$('compareClose').onclick=()=>$('compare').close()
$('compare').onclose=()=>{
 for(let id of ['imageA','imageB'])$(id).width=$(id).height=1
}
function capture(side,label){
 if(active)paint(false)
 else render()
 const source=active?(gpu?.canvas||cv):c,out=$('image'+side)
 out.width=source.width;out.height=source.height
 out.getContext('2d').drawImage(source,0,0)
 $('compare'+side).textContent=side+' · '+label
}
async function compareViews(models){
 const other=library?.plans[+$('planList').value],original=library
 const saved=snapshot(true),originalChoice=modelChoice
 if(models&&(!saved.visible.fur||!items.some(o=>o.type==='沙发')))return draftError('请先在当前方案中显示沙发，并将视角移到沙发前。')
 const valid=()=>$('draft').open&&library===original&&items===saved.items&&fineSofa===saved.fineSofa&&fineSet===saved.fineSet&&fineRoom===saved.fineRoom&&
  (models||other===library.plans[+$('planList').value])
 if(active){
  await texturesReady
  if(!valid())return
  if(!models)await stageMaps(finishIDs(other.data.materials))
  if(!valid())return
  const keys=new Set([...requiredBundles(saved),...(models?[]:requiredBundles(displayPlan(other.data)))])
  await Promise.all([...keys].map(loadBundle))
  if(!valid())return
  if([...keys].some(key=>!bundles[key].asset))return draftError('家具模型无法加载，请检查本地 GLB 文件。')
 }
 if(!active&&plate&&mode!==1&&!models){
  await Promise.all([saved,other.data].map(data=>plateAssets(detailedPlan(data))))
  if(!valid())return
 }
 const needsAsset=plan=>plan.fineSofa&&plan.visible.fur&&plan.items.some(o=>o.type==='沙发')
 if(active&&(models||needsAsset(saved)||needsAsset(displayPlan(other.data)))&&!sofaAsset){
  $('comparePlan').disabled=$('compareSofa').disabled=true
  await loadSofa()
  $('comparePlan').disabled=$('compareSofa').disabled=false
  if(!valid())return
  if(!sofaAsset)return draftError('精细模型无法加载，已取消对比。请通过本机静态站点打开并检查 GLB 文件。')
 }
 try{
  // Render both frames synchronously without switching the library or moving the camera.
  if(models&&fineSofa){fineSofa=false;build()}
  capture('A',models?'轻量':library.plans[library.active].name)
  if(models)fineSofa=true
  else restorePlan(structuredClone(other.data),true)
  if(active)build()
  capture('B',models?'Blender 精细':other.name)
  splitAt(50);$('compare').showModal()
 }catch{draftError('对比画面生成失败，已恢复当前方案。')}
 finally{
  if(models)fineSofa=saved.fineSofa
  else{restorePlan(saved);modelChoice=originalChoice}
  if(active)build()
 }
}
$('compareSofa').onclick=()=>compareViews(true)
$('comparePlan').onclick=()=>compareViews(false)
for(const key of ['set','room'])$(key+'Mode').onchange=e=>{
 modelChoice=true
 const enabled=!!e.target.selectedIndex
 if(key==='set')fineSet=enabled
 else fineRoom=enabled
 savePlan()
 if(bundles[key].failed)bundles[key].request=null
 setStatus()
 if(active)build()
}
$('sofaMode').onchange=e=>{
 modelChoice=true
 fineSofa=!!e.target.selectedIndex;savePlan()
 if(sofaFailed)sofaRequest=null
 sofaStatus()
 if(active)build()
}
// The same triangles drive both renderers. Test only on a tap, never during a pan.

;
/* src/ui/property.js */
function pickWalk(e,probeOnly=false){
 const rect=cv.getBoundingClientRect(),w=rect.width,h=rect.height
 const f=Math.max(h,w*.58)*.5/Math.tan(+$('fov').value*PI/360)
 const side=(e.clientX-rect.left-w/2)/f,up=(rect.top+h/2-e.clientY)/f
 const fw=Math.cos(pitch)-up*Math.sin(pitch),sa=Math.sin(yaw),ca=Math.cos(yaw)
 const V=THREE.Vector3,dir=new V(fw*sa+side*ca,fw*ca-side*sa,Math.sin(pitch)+up*Math.cos(pitch))
 const near=24*dir.length(),ray=new THREE.Ray(new V(X,Y,Z),dir.normalize())
 const a=new V(),b=new V(),c=new V(),point=new V()
 let target=null,best=Infinity
 for(let face of mesh){
  if(face[5]===4+role||dir.x*face[2]+dir.y*face[3]+dir.z*face[4]>=0)continue
  const verts=face[0]
  a.fromArray(verts[0]);b.fromArray(verts[1])
  for(let j=2;j<verts.length;j++){
   c.fromArray(verts[j])
   if(ray.intersectTriangle(a,b,c,false,point)){
    let d=point.distanceTo(ray.origin)
    if(d>=near&&d<best){target=probeOnly&&face[8]?'装饰/'+face[8]:face[7];best=d}
   }
   b.copy(c)
  }
 }
 // Clear interior panes are not drawn as outdoor sky. Hit-test their glass on tap.
 for(const box of M.B){
  const [name,x,y,z,u,v,t,m]=box
  if(!(m===5&&interiorPane(name))&&!(probeOnly&&isFrame(name)&&z===12))continue
  if(box.quad){
   for(let i=0;i<4;i++){
    const l=box.quad[i],r=box.quad[(i+1)%4]
    if(!ray.intersectTriangle(a.set(...l,z),b.set(...r,z),c.set(...l,t),false,point)&&
       !ray.intersectTriangle(a.set(...l,t),b.set(...r,z),c.set(...r,t),false,point))continue
    const d=point.distanceTo(ray.origin)
    if(d>=near&&d<best){target=name;best=d}
   }
  }else if(ray.intersectBox(new THREE.Box3(a.set(x,y,z),b.set(u,v,t)),point)){
   const d=point.distanceTo(ray.origin)
   if(d>=near&&d<best){target=name;best=d}
  }
 }
 if(typeof target==='string'&&target.startsWith('厨卫/'))target=serviceFromHit(target.slice(3))
 if(probeOnly)return {target,depth:best*24/near,f,dir,range:best}
 if(e.shiftKey){
  const hit=walkTarget(pickWalk(e,true).target)
  if(hit?.o||hit?.dec)return openBatch(hit.o?'f'+items.indexOf(hit.o):'d'+hit.dec.id)
 }
 if(target)inspect(target,e)
}
const properties=$('property')
let picked,customTint
const setColor=color=>{$('propColor').value=color}
function stripControls(el,o){
 el.hidden=!hasStrip(o)
 if(el.hidden)return
 const button=document.createElement('button'),input=document.createElement('input'),value=document.createElement('output')
 button.type='button';input.type='range';input.min=0;input.max=100
 input.setAttribute('aria-label',o.type+'灯带亮度')
 function sync(level){
  input.value=level;value.textContent=level+'%'
  button.textContent=level?'关闭灯带':'开启灯带'
  button.setAttribute('aria-pressed',String(!!level))
 }
 function apply(level){
  if(!items.includes(o)||level===stripLevel(o))return
  checkpoint();o.strip=level;sync(level)
  applyPieces();lighting()
  if(properties.open&&picked===o)updateSample()
  if(active)build()
  else draw()
  if(editing){$('undoPiece').disabled=false;$('redoPiece').disabled=true;queueBoard()}
  if(!savePlan())value.textContent='未保存'
 }
 input.oninput=()=>sync(+input.value)
 input.onchange=()=>apply(+input.value)
 button.onclick=()=>apply(stripLevel(o)?0:75)
 sync(stripLevel(o));el.replaceChildren(button,input,value)
}
function loadProperty(){
 studio?.clearDirty()
 const piece=typeof picked!=='string',o=piece?picked:null
 const material=$('propMaterial')
 $('propError').textContent=$('propResult').textContent=''
 showProductSpec('propProduct',piece?o.type:null)
 stripControls($('propStrip'),o)
 if(!piece){productControls(null);builtInControls(null)}
 $('pieceFields').hidden=!piece;$('propDegrees').disabled=!piece
 for(let k of 'XYZ')$('size'+k).disabled=!piece
 $('faceField').hidden=piece||surfaceCatalog.get(picked).id!==0
 $('propShell').hidden=$('faceField').hidden||editing
 $('netFromPiece').hidden=!piece
 $('propArrange').hidden=!piece||editing
 const service=piece&&isService(o)
 $('propArrange').textContent=service?'移动、替换与管线检查':'查看距墙与通道'
 $('deleteService').hidden=!service
 if(service)$('deleteService').textContent=integralParts(o).length?'删除柜体和关联配套':'删除 '+o.type
 material.replaceChildren()
 if(piece){
  syncPlace('prop',o)
  $('propTitle').textContent=o.type
  $('propScope').textContent=pieceName(o)+' · '+ +(o.r*90).toFixed(4)+'° · '+mountLabel(o.mount)
  if(studio)directEdit.listGaps(o)
  else $('propGaps').textContent=gapSummary(o)
  dimensions(o).forEach((n,i)=>$('size'+'XYZ'[i]).value=+n.toFixed(4))
  for(let option of $('finishPiece').options)material.add(new Option(option.text,material.length))
  material.selectedIndex=o.mat;customTint=o.tint;setColor(baseColor(o))
  productControls(o)
  const attached=integralParts(o)
  $('propHint').textContent=attached.length?'随柜体移动和删除 · '+attached.map(p=>p.type).join('、')+'。可先单独移开。':o.type===gaming?'总高 1190–1270 mm 时按气压杆调节，范围外按比例缩放。':
   '仅修改这一件。若超出地面或与其他物体相撞，尺寸将保持原值。'
 }else{
  const {b,id,label}=surfaceCatalog.get(picked),value=surfaces[picked]
  $('propTitle').textContent=id?label:'墙面 · '+label
  $('propScope').textContent=zoneKey(picked)?zones[+picked.slice(3)-1].area.toFixed(2)+' m² · 淋浴湿区单独选材':id?'仅应用到这个地面分区。':'墙段长 × 高 × 厚　'+sizeText([Math.max(b[4]-b[1],b[5]-b[2]),b[6]-b[3],Math.min(b[4]-b[1],b[5]-b[2])],gapMM)+' mm · 背面独立'
  if(!id){
   $('faceSide').replaceChildren(...sides.map(s=>new Option('朝'+s,wallKey(b,s))))
   $('faceSide').value=picked
  }
  material.add(new Option('跟随全屋','-1'))
  surfaceOptions(id).forEach(([name,,size],i)=>material.add(new Option(name+(size?' · '+size+' mm':''),i)))
  material.value=String(value?.index??-1)
  customTint=value?.tint;setColor(surfaceLook(picked).color)
  $('propHint').textContent='选择材质后可以再调颜色。还原并应用后，重新跟随全屋。'
 }
}
function isFrame(name){
 return typeof name==='string'&&(name.startsWith('房门/')||name.startsWith('窗框/')&&name.endsWith('移门'))&&frameGroups.has(name.slice(3))
}
function inspect(target,event){
 if(studio&&!studio.canLeave())return
 if(typeof target==='string'&&target.startsWith('装饰/'))return openDecor(target.slice(3))
 if(isPane(target))return openShell(null,null,target.slice(3))
 if(isFrame(target))return openShell(null,target.slice(3))
 release();$('opts').hidden=$('finishes').hidden=true
 const fromShell=$('shellDialog').open
 if(fromShell)$('shellDialog').close()
 $('returnShell').hidden=!fromShell
 picked=target
 const dot=$('pickDot')
 dot.hidden=!event
 if(event){dot.style.left=event.clientX+'px';dot.style.top=event.clientY+'px'}
 properties.classList.toggle('leftSide',!!event&&event.clientX>innerWidth*.6)
 properties.classList.toggle('upper',!!event&&event.clientY>innerHeight*.58)
 loadProperty()
 if(studio&&!document.querySelector('dialog:modal'))studio.showProperty()
 else{properties.showModal();properties.scrollTop=0}
}
inspectOverview=(b,side,e)=>{
 if(b.service){
  const o=serviceFromHit(b.service)
  if(o)inspect(o,e)
  return
 }
 if(studio&&!studio.canLeave())return
 if(b.accessory&&!b.owner)return openDecor(b.accessory)
 if(isPane(b[0]))openShell(null,null,b[0].slice(3))
 else if(isFrame(b[0]))openShell(null,b[0].slice(3))
 else if(b.owner)inspect(b.owner,e)
 else if(b[3]===-120)inspect(b[0],e)
 else if(b[0].startsWith('墙体/'))inspect(wallKey(b,side||((b[4]-b[1])>(b[5]-b[2])?'南':'东')),e)
}
$('returnShell').onclick=()=>{
 if(studio&&!studio.canLeave())return
 properties.close()
 $('shellDialog').showModal()
 drawShell()
}
$('propClose').onclick=()=>properties.close()
$('faceSide').onchange=e=>{picked=e.target.value;$('pickDot').hidden=true;loadProperty()}
$('propColor').oninput=e=>customTint=e.target.value
$('propMaterial').onchange=e=>{
 if(typeof picked!=='string')return
 const id=surfaceCatalog.get(picked).id
 customTint=null;setColor(surfaceOptions(id)[+e.target.value]?.[1]||M.P[id])
}
$('propReset').onclick=()=>{
 $('propMaterial').selectedIndex=0;customTint=null
 if(typeof picked==='string')setColor(M.P[surfaceCatalog.get(picked).id])
 else{
  dimensions({type:picked.type}).forEach((n,i)=>$('size'+'XYZ'[i]).value=+n.toFixed(4))
  setColor(baseColor({...picked,tint:null}))
  productControls({type:picked.type,rests:picked.type===g513?0:undefined})
 }
 $('propResult').textContent='已填入默认值，点击应用修改生效。'
 $('propError').textContent=''
}
$('resizePiece').onclick=()=>inspect(focusPiece)
$('propArrange').onclick=()=>{
 properties.close();openLayout();focusPiece=picked;editRoom=roomOf(picked);$('zone').value=String(editRoom)
 if(isService(picked)){refresh();return}
 $('roomChecks').open=true;syncChecks();refresh();$('roomChecks').scrollIntoView({block:'nearest'})
}
$('propForm').onsubmit=e=>{
 e.preventDefault()
 if(linkedMotion){$('motorInfo').textContent='请先停止场景联动';return}
 $('propResult').textContent=''
 if(typeof picked==='string'){
  const index=+$('propMaterial').value
  if(index===-1&&!customTint){
   delete surfaces[picked]
   if(zoneMode()&&zoneKey(picked))delete surfaces[rooms[zones[+picked.slice(3)-1].source][0]]
  }
  else surfaces[picked]={index,tint:customTint||null}
 }else{
  const size=Array.from('XYZ',k=>+$('size'+k).value)
  const same=(a,b)=>a.every((n,i)=>Math.abs(n-b[i])<.0001)
  const before=copyState()
  const setup=builtInDraft(picked)
  if(picked.group&&(setup?.face||Math.abs(wrapAngle(+$('propDegrees').value)/90-picked.r)>1e-8||+$('propRoom').value!==roomOf(picked))){
   $('propError').textContent='此家具在组 '+picked.group+' 中，请在多选组合内整体移动或旋转。';return
  }
  if(!validSize(size)){$('propError').textContent='请核对家具尺寸。';return}
  const rests=picked.type===g513?pendingRests:undefined
  const changed=picked.type===g513&&JSON.stringify(pendingPose)!==JSON.stringify(picked.recline)
  if(setup||changed||rests!==picked.rests||!same(size,dimensions(picked))||Math.abs(wrapAngle(+$('propDegrees').value)/90-picked.r)>1e-8||+$('propRoom').value!==roomOf(picked)){
   const {candidate,error}=placeCandidate(picked,'prop',size,null,rests,pendingPose,setup)
   if(error){$('propError').textContent=error;return}
   if(setup?.cabinet){
    const hit=caseSweep(picked,picked,candidate)(0,1)
    if(hit){$('propError').textContent=hit;return}
    resetLeaves()
   }
   if((changed||rests!==picked.rests||products.get(picked.type)?.rise&&size[2]!==dimensions(picked)[2])&&
     candidate.r===picked.r&&roomOf(picked)===roomOf(candidate)){
    const issue=motionIssue(picked,picked,candidate,motionScene(picked))
    if(issue){$('propError').textContent='运动途中'+issue+'，未应用。';return}
   }
   if(!candidate.recline)delete picked.recline
   Object.assign(picked,candidate);moveFurniture(picked,candidate)
   if(editing)followRoom(picked)
  }
  if(same(size,dimensions({type:picked.type})))delete picked.size
  else picked.size=size
  picked.tint=customTint||null;picked.mat=+$('propMaterial').value
  if(before!==copyState()){
   const error=confirmMove(before,picked)
   if(error){$('propError').textContent=error;return}
  }
  if(editing)refresh()
  else palette(theme)
 }
 const geometry=zoneKey(picked)&&!zoneMode()
 if(geometry)palette(theme)
 savePlan()
 if(!editing){
  if(!active)draw()
  else if(geometry)build()
  else if(typeof picked==='string')refreshSurface(picked)
  else{build();if(!free(X,Y)&&!warp(X,Y))go(0)}
  if($('shellDialog').open)drawShell()
 }
 loadProperty();$('propResult').textContent='已应用，可继续调整。'+(items.includes(picked)?fitWarning(picked):'')
}
// Keep the existing quarter-turn storage unit, allowing fractional turns.
for(const prefix of ['prop','move']){
 $(prefix+'Angle').replaceChildren(...[0,90,180,270].map((angle,i)=>new Option(angle+'°',i)))
 const angle=$(prefix+'Angle'),input=$(prefix+'Degrees')
 angle.add(new Option('自定','custom'))
 angle.onchange=()=>{if(angle.value!=='custom')input.value=+angle.value*90;else input.focus()}
 input.oninput=()=>angle.value=input.valueAsNumber%90?'custom':String(wrapAngle(+input.value)/90)

}

;
/* src/ui/products.js */
const catalogView=previewCanvas('catalogView',$('seriesSize'))
function previewChoice(){
 const type=$('pieceType').value
 productPreview(catalogView,{type,mat:0,...catalogOptions(type)})
}
$('seriesSize').onchange=$('fridgeTone').onchange=previewChoice

const selectedView=previewCanvas('selectedView',$('propStrip'))
let pendingRests,pendingPose
function seriesOptions(type,field){
 const sizes=products.get(type)?.sizes||[]
 field.replaceChildren(...sizes.map((v,i)=>{
  const [w,d]=v
  const note=type===g513?' · '+(w>=3300?'四座':'三座')+(d===1560?'展开':'收起'):
   type===vanity?' · 盆宽 '+bowls.get(w):''
  const label=field.id==='propSeries'&&products.get(type).rise?'桌板 '+w+' × '+d:v.join(' × ')
  return new Option(label+' mm'+note,i)
 }))
 field.hidden=!sizes.length
}
function updateSample(recall=false){
 if(!products.has(picked?.type))return
 const size=Array.from('XYZ',k=>+$('size'+k).value)
 if(!validSize(size))return
 const o={...picked,size,tint:customTint,mat:+$('propMaterial').value}
 if(o.type===g513){
  o.rests=pendingRests;o.recline=pendingPose
  const pose=sofaPose(o)
  motorFields.forEach((id,i)=>{
   const el=$(id)
   el.value=pose[i];el.previousElementSibling.textContent=pose[i]+'%'
  })
  for(const [id,bit] of [['leftRest',1],['rightRest',2]]){
   const open=!!(footrests(o)&bit)
   UI.pressed($(id),open)
   $(id).textContent=(open?'收起':'展开')+(bit===1?'左':'右')+'脚托'
  }
 }
 const range=deskRange(o.type,size[0])
 if(range){
  const slider=$('deskHeight')
  slider.min=range[0];slider.max=range[1];slider.value=size[2]
  $('deskReadout').textContent=size[2]+' mm'
 }
 const sizes=products.get(o.type).sizes
 if(sizes){
  const i=sizes.findIndex(v=>v[0]===size[0]&&v[1]===size[1]&&(range||v[2]===size[2]))
  const field=$('propSeries'),solo=o.type===g513&&[1,2].includes(footrests(o))
  field.options[0].text=solo?size[0]+' mm · '+(footrests(o)===1?'左':'右')+'脚托 '+Math.max(...sofaPose(o).slice(0,2))+'%':'自定规格'
  field.value=i<0||solo?'':String(i)
 }
 if(cabinetTypes[o.type])drawCabinet()
 motorPreview(o,recall===true)
}
function productControls(o){
 builtInControls(o)
 cancelMotor()
 memoryControls(o)
 pendingPose=o?.recline?.slice()
 const product=products.get(o?.type)
 if(!product){productPreview(selectedView,null);$('productTools').hidden=true;return}
 pendingRests=o.rests
 $('productTools').hidden=false
 seriesOptions(o.type,$('propSeries'))
 $('propSeries').prepend(new Option('自定规格',''))
 $('propSeries').options[0].disabled=true
 $('reclineControls').hidden=$('footControls').hidden=o.type!==g513
 $('liftControl').hidden=!product.rise
 const colors=Object.entries(product.tones||{})
 $('propTone').hidden=!colors.length
 $('propTone').replaceChildren(new Option('自定颜色',''),...colors.map(([name,value])=>new Option(name,value)))
 $('propTone').options[0].disabled=true
 $('propTone').value=colors.find(([,value])=>baseColor(o)===value)?.[1]||''
 updateSample()
}
$('propSeries').onchange=e=>{
 if(!e.target.value)return
 const size=products.get(picked.type).sizes[+e.target.value].slice()
 const range=deskRange(picked.type,size[0])
 if(range)size[2]=clamp(+$('sizeZ').value,...range)
 if(picked.type===g513){pendingPose=undefined;pendingRests=size[1]===1560?3:0}
 size.forEach((v,i)=>$('size'+'XYZ'[i]).value=v)
 updateSample()
}
$('propTone').onchange=e=>{
 if(e.target.value){customTint=e.target.value;setColor(customTint);updateSample()}
}
$('deskHeight').oninput=e=>{$('sizeZ').value=e.target.value;updateSample()}
function changeChannel(i,value){
 const depth=$('sizeY')
 const old=sofaPose({rests:pendingRests,size:[0,+depth.value,0],recline:pendingPose})
 const next=old.slice()
 next[i]=value
 pendingRests=restMask(next)
 pendingPose=next.some((v,j)=>v&& (j>=2||v!==100))?next:undefined
 depth.value=+(+depth.value*sofaSpan(next).depth/sofaSpan(old).depth).toFixed(4)
 depth.dispatchEvent(new window.Event('input',{bubbles:true}))
}
for(const [i,id] of ['leftRest','rightRest'].entries())$(id).onclick=()=>changeChannel(i,+$(motorFields[i]).value?0:100)
for(const id of ['sizeX','sizeY','sizeZ','propColor','propMaterial']){
 $(id).addEventListener('input',e=>{
  if(!products.has(picked?.type))return
  if(id==='propColor'){$('propTone').value='';customTint=e.target.value}
  updateSample()
 })
}


;
/* src/ui/case-motion.js */
function writeLeaves(ranges,owner,amount,geo){
 if(!geo)return false
 const {position:p,normal,norm}=geo.attributes,n=normal||norm
 let lo=Infinity,hi=0
 for(const range of ranges){
  const {rig,start,end}=range
  if(owner!==rig.owner)continue
  const move=leafTransform(rig,amount(rig)-rig.base)
  range.home??=Array.from({length:end-start},(_,k)=>[p.getX(start+k),p.getY(start+k),n.getX(start+k),n.getY(start+k)])
  for(let i=start;i<end;i++){
   const [x,y,a,b]=range.home[i-start]
   p.setXY(i,...move(x,y));n.setXY(i,...move(a,b,true))
  }
  lo=Math.min(lo,start);hi=Math.max(hi,end)
 }
 if(lo>=hi)return false
 for(const a of new Set([p.data||p,n.data||n])){
  const stride=a.stride||3
  a.addUpdateRange(lo*stride,(hi-lo)*stride)
  a.needsUpdate=true
 }
 return true
}
function leafPath(from,to,m,t){
 const a=leafAmount(from,m),b=leafAmount(to,m)
 if(m.drawer&&from.cabinet?.opened?.[m.bay]&&to.cabinet.opened?.[m.bay]&&
  from.cabinet.opened[m.bay]!==to.cabinet.opened[m.bay])
  return a*Math.max(0,1-2*t)+b*Math.max(0,2*t-1)
 return a+(b-a)*t
}
// Bound each interval by the midpoint rectangle expanded by the maximum
// corner travel. Refine only potential contacts, down to 0.25 mm.
function sweepLeaf(m,a,b,obs){
 if(a===b||!obs.length)return
 const mid=(a+b)/2,box=leafBox(m,mid),q=box.quad
 const speed=m.drawer?m.reach:Math.max(...q.map(([x,y])=>Math.hypot(x-m.x,y-m.y)))*Math.PI/2
 const pad=speed*Math.abs(b-a)/2
 const broad=obs.filter(e=>e[3]<box[6]&&e[6]>box[3]&&e[1]<box[4]+pad&&e[4]>box[1]-pad&&e[2]<box[5]+pad&&e[5]>box[2]-pad)
 if(!broad.length)return
 const outer=orientedBox(box,q.map(([x,y],i)=>{
  let u=x,v=y
  for(const j of [(i+1)%4,(i+3)%4]){
   const dx=x-q[j][0],dy=y-q[j][1],k=pad/Math.hypot(dx,dy)
   u+=dx*k;v+=dy*k
  }
  return [u,v]
 }))
 const hits=broad.filter(e=>collides(outer,e))
 if(!hits.length)return
 if(pad<=.25)return hits[0]
 return sweepLeaf(m,a,mid,hits)||sweepLeaf(m,mid,b,hits)
}
function caseSweep(host,from,to){
 const parts=solids(to).filter(b=>b.rig),obs=obstacleList(host)
 return (start,end)=>{
  for(const {rig:m} of parts){
   const a=leafPath(from,to,m,start),b=leafPath(from,to,m,end)
   const hit=sweepLeaf(m,a,b,obs)
   if(hit)return '第 '+(m.bay+1)+' 格运动途中碰到'+(hit.owner?.type||hit[0].split('/').pop())+'，请减小开度或移开障碍。'
  }
 }
}
let caseFrame,caseView
function resetLeaves(){
 cancelAnimationFrame(caseFrame)
 if(caseView){
  const {view,owner}=caseView
  caseView=null
  if(view===(active?gpu:plate))view.swing(owner,m=>m.base)
 }
}
properties.addEventListener('close',resetLeaves)
function animateLeaves(from,to,direct){
 const boards=casePreviewParts(to)
 const check=caseSweep(picked,from,to),view=active?gpu:plate,owner=picked
 const canShow=view?.swing&&dimensions(owner).every((v,i)=>v===to.size[i])&&
  ['bays','spans','left'].every(k=>JSON.stringify(owner.cabinet?.[k])===JSON.stringify(to.cabinet[k]))
 if(canShow)caseView={view,owner}
 const start=performance.now(),duration=direct||matchMedia('(prefers-reduced-motion: reduce)').matches?0:650
 let last=0
 function frame(now){
  if(!properties.open||picked!==owner)return
  const time=duration?Math.min(1,Math.max(0,(now-start)/duration)):1
  const next=time*time*(3-2*time),hit=check(last,next)
  if(!hit)last=next
  const amount=m=>leafPath(from,to,m,last)
  paintCase(to,amount,boards)
  if(canShow)view.swing(owner,amount)
  if(hit){previousCase=from;$('caseIssue').textContent=hit;return}
  if(time<1)caseFrame=requestAnimationFrame(frame)
 }
 frame(start)
}

;
/* src/ui/cabinet.js */
const builtInTypes=[...Object.keys(cabinetTypes),wallTV,wallHood,fittingNames.Heater]
$('builtInType').replaceChildren(...builtInTypes.map(t=>new Option(t===fittingNames.Heater?'壁挂热水器':t,t)))
const caseWidth=$('caseWidth')
$('builtInType').onchange=()=>{
 const def=cabinetTypes[$('builtInType').value]
 caseWidth.disabled=caseWidth.hidden=$('widthUnit').hidden=!def
 if(def)caseWidth.value=def.size[0]
}
$('builtInType').onchange()
$('addBuiltIn').onclick=()=>{
 const count=items.length,type=$('builtInType').value
 const def=cabinetTypes[type]
 let initial
 if(def){
  if(!caseWidth.reportValidity())return
  const width=+caseWidth.value
  const bays=def.bays.slice(0,width<1100?1:width<1450?2:def.bays.length)
  initial={size:[width,...def.size.slice(1)],cabinet:{bays,shelves:def.shelves}}
 }
 addPiece(type,null,initial)
 if(items.length>count&&focusPiece?.type===type)inspect(focusPiece)
}
for(let n=0;n<=10;n++){
 if(n&&n<=8)$('bayCount').add(new Option(n,n))
 $('shelfCount').add(new Option(n,n))
}
function builtInControls(o){
 const wall=wallAppliance(o?.type),cabinet=cabinetTypes[o?.type]
 $('cabinetTools').hidden=!cabinet
 $('mountTools').hidden=$('hangHeight').disabled=!wall
 if(wall){
  $('hangHeight').value=o.hang??products.get(o.type).bottom
  availableWalls()
 }
 if(cabinet){
  $('fillKitchen').hidden=o.type!=='定制橱柜'
  const {bays,shelves}=cabinetSpec(o)
  $('bayCount').value=bays.length
  $('shelfCount').value=shelves
  $('caseRate').value=o.cabinet?.rate??180
  editBays(bays,o.cabinet)
 }
}
function availableWalls(){
 if($('mountTools').hidden)return
 const room=+$('propRoom').value,width=+$('sizeX').value,depth=+$('sizeY').value
 const field=$('hangWall')
 field.replaceChildren(new Option(room===roomOf(picked)?mountLabel(picked.mount):'自动寻找墙面',''))
 for(const [host] of currentWalls)for(let side=0;side<4;side++){
  const f=edgeFrame(host,side)
  if(!f||f.len<width)continue
  const along=[width/2,f.len/2,f.len-width/2]
  if(along.some(u=>roomOf({x:f.x+u*f.tx+depth*f.ty/2,y:f.y+u*f.ty-depth*f.tx/2})===room))
   field.add(new Option(host.slice(3)+' · '+Math.round(f.len)+' mm · '+Math.round(f.angle)+'°',host+':'+side))
 }
}
$('propRoom').addEventListener('change',availableWalls)
for(const id of ['sizeX','sizeY'])$(id).addEventListener('change',availableWalls)
function builtInDraft(o){
 if(wallAppliance(o.type))return {hang:+$('hangHeight').value,face:$('hangWall').value}
 if(cabinetTypes[o.type]){
  const rows=Array.from($('bayFields').children)
  const cfg={bays:rows.map(row=>row.querySelector('select').value),shelves:+$('shelfCount').value}
  const spans=rows.map(row=>+row.querySelector('.span').value)
  const levels=rows.map(row=>{
   const field=row.querySelector('.levels')
   return !field.disabled&&field.value.trim()?field.value.trim().split(/[,，\s]+/).map(Number):[]
  })
  const opened=rows.map(row=>+row.querySelector('.openBay').value)
  if(spans.some(Boolean))cfg.spans=spans
  if(levels.some(v=>v.length))cfg.levels=levels
  if(opened.some(Boolean))cfg.opened=opened
  const travel=rows.map(r=>+r.querySelector('.travel').value||100)
  const left=rows.map(r=>r.querySelector('.hinge').checked)
  if(travel.some(v=>v!==100))cfg.travel=travel
  if(left.some(Boolean))cfg.left=left
  const rate=+$('caseRate').value
  if(rate!==180)cfg.rate=rate
  return {cabinet:cfg}
 }
}
function editBays(bays,cfg={}){
 const options=cabinetOptions(picked.type)
 $('bayFields').replaceChildren(...Array.from({length:+$('bayCount').value},(_,i)=>{
  const label=document.createElement('label'),field=document.createElement('select')
  field.replaceChildren(...options.map(n=>new Option(n,n)))
  field.value=bays[i]||'层板'
  label.append('第 '+(i+1)+' 格',field)
  const row=document.createElement('article')
  row.innerHTML='<label>净宽 mm<input class="span" type="number" min="1" max="14045" placeholder="自动"></label><label>层板高度 mm<input class="levels" placeholder="如 400,850,1300"></label><label>开合<button class="openBay" type="button">关闭</button></label><button type="button" class="shutDrawer" hidden>收回抽屉</button><label><span>开度 <output></output></span><input class="travel" type="range" min="0" max="100"></label><label>左侧铰链<input type="checkbox" class="hinge"></label>'
  row.prepend(label)
  row.querySelector('.span').value=cfg.spans?.[i]||''
  row.querySelector('.levels').value=cfg.levels?.[i]?.join(',')||''
  const button=row.querySelector('button')
  row.querySelector('.travel').value=cfg.travel?.[i]??100
  row.querySelector('.hinge').checked=cfg.left?.[i]??false
  button.value=cfg.opened?.[i]||0
  button.onclick=()=>{
   const count=drawerCount({type:picked.type,size:[0,0,+$('sizeZ').value]},field.value)
   button.value=(+button.value+1)%(count+1)
   button.dispatchEvent(new window.Event('input',{bubbles:true}))
  }
  row.querySelector('.shutDrawer').onclick=()=>{
   button.value=0
   button.dispatchEvent(new window.Event('input',{bubbles:true}))
  }
  field.onchange=()=>{button.value=0;drawCabinet()}
  return row
 }))
 drawCabinet()
}
$('fillKitchen').onclick=()=>{
 $('bayCount').value=4
 $('sizeX').value=Math.max(3100,+$('sizeX').value)
 $('sizeY').value=Math.max(620,+$('sizeY').value)
 $('sizeZ').value=Math.max(900,+$('sizeZ').value)
 editBays(['洗碗机','水槽 780','烤箱','燃气灶'])
 $('sizeX').dispatchEvent(new window.Event('input',{bubbles:true}))
}
$('bayCount').onchange=()=>{
 const {cabinet}=builtInDraft(picked)
 editBays(cabinet.bays,cabinet)
}
$('shelfCount').onchange=$('bayFields').oninput=$('caseRate').oninput=drawCabinet
let previousCase
function drawCabinet(event){
 resetLeaves()
 const from=previousCase
 const size=Array.from('XYZ',k=>+$('size'+k).value)
 for(const row of $('bayFields').children){
  const name=row.querySelector('select').value
  const levels=row.querySelector('.levels'),button=row.querySelector('button')
  levels.parentElement.hidden=levels.disabled=!['柜门','层板'].includes(name)
  const count=drawerCount({type:picked.type,size},name)
  const travel=row.querySelector('.travel')
  if(event?.target===travel)button.value=+travel.value?(+button.value||1):0
  if(+button.value&&!+travel.value)travel.value=100
  travel.parentElement.hidden=!count
  if(!+button.value)travel.value=0
  row.querySelector('output').value=(+button.value?travel.value:0)+'%'
  row.querySelector('.hinge').parentElement.hidden=!count||name==='抽屉'
  button.parentElement.hidden=!count
  if(+button.value>count)button.value=0
  row.querySelector('.shutDrawer').hidden=name!=='抽屉'||!+button.value
  button.textContent=name==='抽屉'?(+button.value?'第 '+button.value+' 屉 · 下一屉':'拉开抽屉'):(+button.value?'关门':'开门')
 }
 const o={...picked,...builtInDraft(picked),size,tint:customTint}
 const canvas=$('caseDrawing')
 const {widths,issue:fit}=cabinetLayout(o)
 const issue=fit||(!validSize(size)||!validCabinet(o)?'请检查净宽、层板（最多 10 块，整数毫米）和单价':'')
 $('caseTotals').textContent=issue||caseBudget(o).text
 $('exportCuts').disabled=!!issue
 $('caseSupply').textContent=o.cabinet.bays.some(n=>inserts[n])?'应用时自动对接水电燃气。默认源点为示例，开孔与管线须复核。':''
 $('caseIssue').textContent=issue||'各格净宽 · '+widths.map(x=>Math.round(x)).join(' / ')+' mm'
 canvas.hidden=!!issue
 previousCase=issue?null:o
 if(issue)return
 for(const [i,row] of Array.from($('bayFields').children).entries()){
  if(widths[i]>650)row.querySelector('.hinge').parentElement.hidden=true
 }
 if(from&&event?.target?.matches('.openBay,.travel'))animateLeaves(from,o,event.target.matches('.travel'))
 else paintCase(o,m=>leafAmount(o,m))
}
function casePreviewParts(o){
 const local={...o,x:0,y:0,r:0},dz=elevation(local)-kit.get(o.type).z
 return cabinetParts(local).map(b=>Object.assign(partBox(local,b,dz),{unit:b.unit}))
}
function paintCase(o,amount,boards=casePreviewParts(o)){
 const canvas=$('caseDrawing'),pen=canvas.getContext('2d')
 pen.clearRect(0,0,canvas.width,canvas.height)
 const [w,d,h]=dimensions(o)
 const extra=Math.max(...o.cabinet.bays.map(n=>n.startsWith('水槽')?385:n==='燃气灶'?37:0))
 const reach=Math.max(420,...cabinetLayout(o).widths.map(n=>n>650?n/2:n))
 const s=Math.min(520/(w+.26*(d+reach)),226/(h+extra+.21*(d+reach)))
 const project=([x,y],z)=>[280+(x+.26*(y+reach/2))*s,242-(z+.21*(y+d/2+reach))*s]
 const parts=boards.map(b=>b.rig?leafBox(b.rig,amount(b.rig)):b)
 pen.lineWidth=1.2;pen.strokeStyle='#524739'
 for(const b of parts.sort((a,b)=>b[2]-a[2]||a[6]-b[6])){
  const q=outline(b),m=b[7]
  const top=q.map(p=>project(p,b[6])),base=q.map(p=>project(p,b[3]))
  const fill=(points,shade)=>{
   pen.beginPath()
   for(const p of points)pen.lineTo(...p)
   pen.closePath()
   pen.fillStyle=m===10?baseColor(o):basePalette[m]
   pen.fill();pen.fillStyle='rgba(34,23,12,'+shade+')';pen.fill();pen.stroke()
  }
  fill(top,0)
  for(let i=0;i<4;i++){
   const j=(i+1)%4
   if(top[j][0]>top[i][0])fill([top[i],top[j],base[j],base[i]],Math.abs(q[i][1]-q[j][1])>1?.23:.07)
  }
  const unit=b.unit
  if(unit&&base[0][1]-top[0][1]>20){
   pen.fillStyle='#fff';pen.textAlign='center';pen.font='bold 17px system-ui'
   pen.fillText(unit.type.split(' ').at(-1),(base[0][0]+base[1][0])/2,(base[0][1]+top[0][1])/2,Math.max(1,base[1][0]-base[0][0]))
  }
 }
}

function caseBudget(draft){
 const rows=[['柜号','柜型','格号','部件','长 mm','宽 mm','厚 mm','单价 元/m²','计价面积 m²','金额 元','中心距柜左 mm','开孔中心距前沿或设备底距地 mm']]
 let total=0,count=0,current=0
 const parts=[]
 for(const [i,item] of items.entries()){
  if(!cabinetTypes[item.type])continue
  const o=item===picked?draft:item,cut=[],rate=o.cabinet?.rate??180
  cabinetParts(o,cut)
  for(const {label,long,short,thick,bay,center,base} of cut){
   const area=thick?long*short/1e6:0,cost=Math.round(area*rate*100)/100
   rows.push([i+1,o.type,bay||'左侧',label,long.toFixed(1),short.toFixed(1),thick.toFixed(1),rate,area.toFixed(4),cost.toFixed(2),center?.toFixed(1),base?.toFixed(1)])
   total+=cost
   if(thick)count++
   if(o===draft){
    current+=cost
    parts.push(label+'  '+[long,short,...(thick?[thick]:[])].map(Math.round).join(' × '))
   }
  }
 }
 return {rows,text:['本柜 ¥'+current.toFixed(2)+' · 全屋 '+count+' 块 ¥'+total.toFixed(2),...parts].join('\n')}
}
$('exportCuts').onclick=()=>{
 const draft={...picked,...builtInDraft(picked),size:Array.from('XYZ',k=>+$('size'+k).value)}
 if(!validSize(draft.size)||!validCabinet(draft))return
 const a=document.createElement('a')
 a.download='全屋柜体拆单-含当前预览.csv'
 a.href=URL.createObjectURL(new Blob(['\ufeff'+caseBudget(draft).rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

;
/* src/ui/motor.js */
// Motor motion is a draft. The property submit path rechecks the entire sweep
// even if Apply is clicked before the first animation frame or motion is reduced.
let linkedMotion=null,motorFrame=0,motorSample,sceneMotor
function restoreMotor(){
 if(!sceneMotor)return
 const {view,owner}=sceneMotor
 sceneMotor=null
 if(items.includes(owner)&&view===(active?gpu:plate))view.pose(owner,owner)
}
const motorFields=['legL','legR','backL','backR']
function cancelMotor(){
 if(linkedMotion){
  const {view,paths}=linkedMotion
  linkedMotion=null
  $('stopMotor').textContent='停止'
  $('propApply').disabled=false
  if(view&&view===(active?gpu:plate))for(const {host} of paths)if(items.includes(host))view.pose(host,host)
 }
 $('motorLimit').hidden=$('useSafe').hidden=true
 $('useSafe').onclick=null
 showMotorGap(null)
 restoreMotor()
 cancelAnimationFrame(motorFrame)
 motorFrame=0;motorSample=null
 $('motorInfo').textContent=''
 $('stopMotor').hidden=true
}
properties.addEventListener('close',cancelMotor)
properties.addEventListener('input',e=>{
 if(linkedMotion&&!e.target.closest('#poseLibrary')){
  cancelMotor()
  productPreview(selectedView,picked)
 }
},true)
function motionPose(host,target,pose){
 const scale=target.size[1]/sofaSpan(sofaPose(target)).depth
 const v={...target,recline:pose,rests:restMask(pose),size:target.size.slice()}
 v.size[1]=scale*sofaSpan(pose).depth
 const [dx,dy]=turnVec(0,sofaShift(host,v),host.r)
 v.x=host.x+dx;v.y=host.y+dy
 return v
}
function motionScene(host){
 const obs=obstacleList(host),loads=[]
 if(products.get(host.type).rise){
  for(const b of [...M.B,...extraSolids()]){
   if(dependsOn(b.owner,host)||dependsOn(accessories.get(b.accessory)?.value,host))loads.push(b)
  }
 }
 return {obs,loads}
}
function motionIssue(host,from,to,scene){
 const {obs,loads}=scene
 let volumes
 if(host.type===g513){
  // Each arm moves in its own strip. Union of both extrema covers the
  // sweep, including a change of the side with the largest extension.
  const end=sofaPose(to),max=sofaPose(from).map((v,i)=>Math.max(v,end[i]))
  const whole=motionPose(host,to,max)
  volumes=solids(whole)
  if(!supported(whole)){scene.hit=null;return '超出地面'}
 }else{
  const a=dimensions(from)[2],b=dimensions(to)[2],origin=dimensions(host)[2]
  const initial=solids({...to,size:[to.size[0],to.size[1],a]})
  volumes=solids(to)
  for(const [i,box] of volumes.entries()){
   box[3]=Math.min(box[3],initial[i][3]);box[6]=Math.max(box[6],initial[i][6])
  }
  for(const box of loads){
   const raised=box.slice()
   raised.quad=box.quad
   raised[3]+=Math.min(a,b)-origin;raised[6]+=Math.max(a,b)-origin
   volumes.push(raised)
  }
 }
 scene.sweep=volumes
 for(const box of volumes){
  if(box[6]>2800.001){
   const at=[(box[1]+box[4])/2,(box[2]+box[5])/2,2800]
   scene.hit={from:at,to:at,gap:0,label:'顶面',blocked:true}
   return '超过层高'
  }
  const hit=(scene.candidates||obs).find(b=>collides(box,b))
  if(hit){
   scene.hit=contactMark(box,hit)
   return '碰到'+obstacleName(hit)
  }
 }
 return ''
}
// Reference speeds in mm/s. Run desks at 10x so the full stroke fits in a short preview.
function deskDuration(o,travel){
 const speed=o.type===activeNames.Wing?36:o.type===activeNames.XD?(o.size[0]===1400?20:28):25
 return Math.abs(travel)*100/speed
}
function motorPreview(o,recall){
 if(o.type!==g513&&!products.get(o.type).rise)return productPreview(selectedView,o)
 if(linkedMotion)cancelMotor()
 drive([{host:picked,target:o}],recall)
}
function drive(targets,recall,name=''){
 cancelAnimationFrame(motorFrame)
 const info=$('motorInfo'),limit=$('motorLimit'),apply=$('useSafe'),owner=picked
 apply.hidden=limit.hidden=true;apply.onclick=null
 const paths=targets.map(({host,target})=>motorPath(host,target,name?host:motorSample||host))
 const o=targets[0].target,sofa=owner.type===g513
 const moving=paths.some(p=>p.a.some((v,i)=>v!==p.b[i]))
 const route=name&&sequencePlan(paths,targets)
 const hit=route?route.hit:moving&&travelLimit(paths)
 if(!moving&&!route)for(const p of paths){p.end=p.at(1);p.delta=p.a.map(()=>0);p.sample=()=>p.end}
 const duration=route?route.duration:strokeTime(owner,paths[0].end,paths[0].delta)
 const view=active?gpu:mode!==1&&plate
 if(name){
  linkedMotion={view,paths,route}
  $('stopMotor').textContent='取消联动'
  $('propApply').disabled=true
 }
 if(moving||name){
  limit.hidden=false
  limit.textContent=(route&&route.order?(route.adjusted?'自动让位 ':'顺序 ')+route.order+' · ':'')+'预检 · '+(hit?'安全上限':'可达')+' · '+paths.map(p=>
   (name?'#'+(items.indexOf(p.host)+1)+' ':'')+poseLabel(poseValue(p.end))).join('，')
 }
 const measures=paths.map(({host,end,scene,delta})=>host.type===g513?
   sofaClearances(host,end,scene,delta):deskClearances(host,end,scene,delta[0]>=0))
 const first=performance.now()
 let previous=first,elapsed=0,previewTime=-Infinity,from=paths.map(p=>p.start)
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 function last(){motorFrame=0;$('stopMotor').hidden=true}
 function finishScene(){
  if(!linkedMotion||picked!==owner||!properties.open)return
  for(const p of paths)p.scene=motionScene(p.host)
  sceneObstacles(paths)
  const blocked=route.verify()||travelIssue(paths,paths.map(p=>p.end),paths.map(p=>p.end))
  if(blocked){cancelMotor();info.textContent='已停止 · '+blocked.issue;return}
  commitScene(paths,name)
  if(route.adjusted)info.textContent+=' · 自动让位 '+route.order
 }
 function tick(now){
  if(picked!==owner||!properties.open&&now>first)return cancelMotor()
  const lastTime=elapsed
  elapsed=reduce?duration:Math.min(duration,elapsed+clamp(now-previous,0,75))
  previous=Math.max(now,previous)
  const t=!duration||reduce?1:Math.min(1,elapsed/duration)
  const frames=route?route.sample(elapsed):paths.map(p=>p.sample(t*t*(3-2*t))),next=frames[0]
  const changed=frames.some((o,i)=>o!==from[i])
  if(!changed&&t<1&&lastTime>0){
   motorFrame=requestAnimationFrame(tick)
   return
  }
  const blocked=duration&&(route?route.verify(lastTime,elapsed,from,frames):travelIssue(paths,from,frames))
  if(blocked){
   last();showMotorGap(blocked.mark);info.textContent='已停止 · '+blocked.issue
   if(name)$('stopMotor').hidden=false
   return
  }
  let nearest=route&&peerClearance(paths,frames)
  for(const [i,p] of paths.entries()){
   const mark=measures[i](frames[i])
   if(mark&&(!nearest||mark.gap<nearest.gap))nearest=mark
   const [w,d]=dimensions(p.host)
   if((t===1||frames[i]!==from[i])&&(moving||name)&&(!editing||name)&&view&&w===frames[i].size[0]&&
     (p.host.type===g513||d===frames[i].size[1])){
    if(active)settle=now+120
    if(view.pose(p.host,frames[i],t<1)&&!name)sceneMotor={view,owner}
   }
  }
  showMotorGap(t===1&&hit?hit.mark:nearest)
  motorSample=next
  if(!sceneMotor&&(duration||hit)){if(active)invalidate();else draw()}
  if(t===1||next!==from[0]&&now-previewTime>=(sceneMotor||name?64:32)){
   previewTime=now;productPreview(selectedView,next)
  }
  from=frames
  if(t===1){
   last()
   if(hit){
    info.textContent='已停止 · '+(name?pieceName(hit.host)+' ':'')+hit.issue
    apply.hidden=!duration
    apply.onclick=name?finishScene:()=>recallPose(poseValue(paths[0].end))
    if(name)$('stopMotor').hidden=false
    $('motorStatus').scrollIntoView({block:'nearest'})
    return
   }
   if(name)return finishScene()
   info.textContent=duration?'预览完成 · 点应用修改保存':''
   if(recall){
    if(canApplyMemory(o))$('propForm').requestSubmit()
    else info.textContent='已调到记忆姿态 · 其他修改需一起应用'
   }
  }else{
   info.textContent=(name?'场景联动':sofa?'电机运行':'升降演示 10×')+' · '+(sofa||name?Math.round(100*t)+'%':Math.round(next.size[2])+' mm')
   $('stopMotor').hidden=false
   motorFrame=requestAnimationFrame(tick)
  }
 }
 tick(first)
 if(name&&motorFrame)$('motorStatus').scrollIntoView({block:'nearest'})
}
$('stopMotor').onclick=()=>{
 if(linkedMotion){cancelMotor();loadProperty();$('motorInfo').textContent='已取消联动';return}
 if(!motorSample)return
 const sample=motorSample
 cancelMotor()
 if(sample.type===g513){
  pendingPose=sofaPose(sample).map(Math.round);pendingRests=restMask(pendingPose)
  $('sizeY').value=+(sample.size[1]*sofaSpan(pendingPose).depth/sofaSpan(sofaPose(sample)).depth).toFixed(4)
 }else $('sizeZ').value=Math.round(sample.size[2])
 motorSample=sample
 updateSample()
 $('motorInfo').textContent='已停止 · 点应用修改保存'
}
motorFields.forEach((id,i)=>$(id).oninput=e=>changeChannel(i,+e.target.value))

;
/* src/ui/memory.js */
function memoryControls(o){
 const row=$('poseMemory'),sofa=o?.type===g513
 row.hidden=!sofa&&!products.get(o?.type)?.rise
 row.replaceChildren()
 presetControls(!row.hidden)
 if(row.hidden)return
 for(const i of [0,1]){
  const pose=picked.memories?.[i],name='记忆 '+(i+1)
  const recall=document.createElement('button'),save=document.createElement('button')
  recall.type=save.type='button'
  recall.disabled=pose==null
  recall.textContent=pose==null?name:sofa?'记忆 '+(i+1)+' ✓':'M'+(i+1)+' · '+pose+' mm'
  recall.title=pose==null?'空记忆位':name+' · '+(sofa?'左右脚托、左右靠背 '+pose.join('% / ')+'%':pose+' mm')+' · 切换并应用'
  recall.setAttribute('aria-label',name+' · '+recall.title)
  save.textContent=pose==null?'保存':'覆盖'
  save.setAttribute('aria-label',save.textContent+name)
  save.onclick=()=>{
   const v=sofa?motorFields.map(id=>+$(id).value):+$('sizeZ').value
   const range=!sofa&&deskRange(picked.type,+$('sizeX').value)
   if(range&&!integer(v,...range)){$('motorInfo').textContent='请将桌高调到升降范围内';return}
   const old=picked.memories,slots=old?old.slice():[null,null]
   slots[i]=v
   const before=copyState()
   picked.memories=slots
   if(!savePlan()){
    if(old)picked.memories=old
    else delete picked.memories
    $('motorInfo').textContent='记忆保存失败，请检查本地存储'
    return
   }
   if(editing)checkpoint(before)
   memoryControls(picked)
   $('motorInfo').textContent='已保存目标到'+name
  }
  recall.onclick=()=>recallPose(pose)
  row.append(recall,save)
 }
}
// Never silently apply an unrelated colour, room, rotation or size draft.
function canApplyMemory(o){
 const [w,d,h]=dimensions(picked)
 return o.mat===picked.mat&&(o.tint||null)===(picked.tint||null)&&o.size[0]===w&&
  (o.type===g513?o.size[2]===h&&Math.abs(o.size[1]/sofaSpan(sofaPose(o)).depth-d/sofaSpan(sofaPose(picked)).depth)<1e-6:o.size[1]===d)&&
  +$('propRoom').value===roomOf(picked)&&wrapAngle(+$('propDegrees').value)===picked.r*90
}
function recallPose(pose){
 const sofa=picked.type===g513
 if(sofa){
  const depth=$('sizeY'),p=motorFields.map(id=>+$(id).value)
  depth.value=+(+depth.value*sofaSpan(pose).depth/sofaSpan(p).depth).toFixed(4)
  pendingPose=pose.slice();pendingRests=restMask(pose)
 }else{
  const range=deskRange(picked.type,+$('sizeX').value)
  if(!integer(pose,...range)){$('motorInfo').textContent='该记忆高度超出当前规格';return}
  $('sizeZ').value=pose
 }
 $('propError').textContent=''
 updateSample(true)
}

;
/* src/ui/presets.js */
// Store a scene's coordinates with each participant, so reordering furniture
// cannot redirect a saved movement to another instance.
const defaultTiming={step:1,delay:0,speed:100}
const scenePreset=(o,name)=>o.presets?.find(p=>p.linked&&p.name===name)
function timingControls(load=false){
 const list=$('sceneTiming'),name=$('poseName').value.trim()
 const members=[items.indexOf(picked),...Array.from($('posePeers').querySelectorAll('input:checked'),e=>+e.value)]
 $('sceneSettings').hidden=members.length<2
 $('saveTiming').hidden=!scenePreset(picked,name)
 const rows=members.map(i=>{
  const old=list.querySelector('[data-member="'+i+'"]')
  if(old&&!load)return old
  const row=document.createElement('fieldset'),title=document.createElement('legend')
  row.dataset.member=i;title.textContent=pieceName(items[i]);row.append(title)
  const timing=scenePreset(items[i],name)?.timing||defaultTiming
  for(const [key,text,value,min,max,step] of [
   ['step','步骤',timing.step,1,200,1],['delay','延时 (秒)',timing.delay/1000,0,60,.001],['speed','速度 (%)',timing.speed,25,300,1]]){
   const label=document.createElement('label'),field=document.createElement('input')
   label.textContent=text
   Object.assign(field,{type:'number',min,max,step,value,required:true})
   field.dataset.timing=key
   // Draft timing must not block the main property form's validation.
   field.setAttribute('form','sceneTimingForm')
   label.append(field);row.append(label)
  }
  return row
 })
 list.replaceChildren(...rows)
}
function readTiming(o){
 const row=$('sceneTiming').querySelector('[data-member="'+items.indexOf(o)+'"]')
 const [step,delay,speed]=Array.from(row.querySelectorAll('input'),el=>el.validity.valid?el.valueAsNumber:NaN)
 return {step,delay:Math.round(delay*1000),speed}
}
$('sceneTimingForm').onsubmit=e=>e.preventDefault()
$('posePeers').onchange=()=>timingControls()
$('saveTiming').onclick=()=>writePreset(true,$('poseName').value.trim(),false,true)
function presetControls(enabled){
 const panel=$('poseLibrary'),peers=$('posePeers'),list=$('poseList')
 panel.hidden=!enabled
 list.replaceChildren();peers.replaceChildren()
 $('poseName').value=''
 if(!enabled)return
 for(const [i,o] of items.entries()){
  if(o===picked||o.type!==g513&&!products.get(o.type)?.rise)continue
  const label=document.createElement('label'),check=document.createElement('input')
  check.type='checkbox';check.value=i
  label.append(check,pieceName(o));peers.append(label)
 }
 $('saveLinked').hidden=!peers.childElementCount
 $('sceneSettings').open=false
 timingControls(true)
 for(const p of picked.presets||[]){
  const row=document.createElement('div'),recall=document.createElement('button'),remove=document.createElement('button')
  recall.type=remove.type='button'
  const label=(p.linked?'联动 · ':'姿态 · ')+p.name
  recall.textContent=label
  recall.title=p.linked?items.filter(o=>scenePreset(o,p.name)).map(pieceName).join('、'):poseLabel(p.value)
  recall.onclick=()=>p.linked?recallScene(p.name):recallPose(p.value)
  remove.textContent='删除';remove.setAttribute('aria-label','删除'+label)
  remove.onclick=()=>writePreset(p.linked,p.name,true)
  row.append(recall)
  if(p.linked){
   const edit=document.createElement('button')
   edit.type='button';edit.textContent='设置';edit.setAttribute('aria-label','设置联动 · '+p.name)
   edit.onclick=()=>{
    $('poseName').value=p.name
    $('poseName').oninput()
    $('sceneSettings').open=true
    $('sceneSettings').scrollIntoView({block:'nearest'})
   }
   row.append(edit)
  }
  row.append(remove);list.append(row)
 }
}
$('poseName').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('savePose').click()}
}
$('poseName').oninput=()=>{
 const name=$('poseName').value.trim()
 if(items.some(o=>scenePreset(o,name))){
  for(const field of $('posePeers').querySelectorAll('input'))field.checked=!!scenePreset(items[+field.value],name)
 }
 timingControls(true)
}
$('savePose').onclick=()=>writePreset(false,$('poseName').value.trim())
$('saveLinked').onclick=()=>writePreset(true,$('poseName').value.trim())
function writePreset(linked,name,remove=false,timingOnly=false){
 const info=$('motorInfo')
 if(linkedMotion)cancelMotor()
 if(!name){info.textContent='请先输入名称';$('poseName').focus();return}
 const members=new Set([picked])
 if(linked&&!remove){
  for(const el of $('posePeers').querySelectorAll('input:checked'))members.add(items[+el.value])
  if(timingOnly&&items.some(o=>members.has(o)!==!!scenePreset(o,name))){
   info.textContent='成员有变动，请用「保存联动场景」更新目标';return
  }
  if(members.size<2){info.textContent='请勾选一起切换的家具';return}
 }
 const changes=[]
 for(const o of items){
  if(!members.has(o)&&!(linked&&scenePreset(o,name)))continue
  const presets=(o.presets||[]).filter(p=>p.linked!==linked||p.name!==name)
  if(!remove&&members.has(o)){
   const value=timingOnly?scenePreset(o,name).value:o===picked?(o.type===g513?motorFields.map(id=>+$(id).value):+$('sizeZ').value):poseValue(o)
   const record={name,linked,value}
   if(linked){
    record.timing=readTiming(o)
    if(!validTiming(record)){
     info.textContent='步骤 1–200，延时 0–60 秒，速度 25–300%'
     $('sceneSettings').open=true;return
    }
   }
   presets.push(record)
   if(!validPresets({...o,presets})){info.textContent='请检查行程，每件家具最多保存 32 组';return}
  }
  changes.push({o,presets,old:o.presets})
 }
 const before=copyState()
 for(const {o,presets} of changes){
  if(presets.length)o.presets=presets
  else delete o.presets
 }
 if(!savePlan()){
  for(const {o,old} of changes){
   if(old)o.presets=old
   else delete o.presets
  }
  info.textContent='记忆保存失败，请检查本地存储';return
 }
 if(editing)checkpoint(before)
 presetControls(true)
 info.textContent=(remove?'已删除 · ':'已保存 · ')+name
}
function recallScene(name){
 const info=$('motorInfo')
 const draft={...picked,mat:+$('propMaterial').value,tint:customTint,size:Array.from('XYZ',k=>+$('size'+k).value)}
 if(picked.type===g513)Object.assign(draft,{rests:pendingRests,recline:pendingPose})
 if(!canApplyMemory(draft)){info.textContent='请先应用其他修改再联动';return}
 const targets=[]
 for(const host of [picked,...items.filter(o=>o!==picked)]){
  const preset=scenePreset(host,name)
  if(!preset)continue
  const target={...host,size:dimensions(host).slice()}
  if(host.type!==g513&&!integer(preset.value,...deskRange(host.type,target.size[0]))){
   info.textContent=pieceName(host)+' 超出当前升降范围';return
  }
  targets.push({host,timing:preset.timing||defaultTiming,target:poseAt(host,target,[preset.value].flat())})
 }
 cancelMotor()
 drive(targets,true,name)
}
function commitScene(paths,name){
 const before=copyState(),index=items.indexOf(picked),focus=items.indexOf(focusPiece)
 cancelMotor()
 for(const {host,end} of paths){
  host.size=end.size.slice()
  if(host.type===g513)Object.assign(host,{x:end.x,y:end.y,recline:end.recline,rests:end.rests})
 }
 const error=followSurfaces()
 if(error||!savePlan()){
  restoreObjects(before)
  picked=items[index]
  if(focus>=0)focusPiece=items[focus]
  loadProperty()
  $('propError').textContent=error||'场景保存失败，已恢复';return
 }
 if(editing){checkpoint(before);refresh()}
 else{palette(theme);if(active)build();else draw()}
 loadProperty()
 $('motorInfo').textContent='已联动 '+paths.length+' 件 · '+name
}

;
/* src/ui/travel.js */
function poseValue(o){return o.type===g513?sofaPose(o):dimensions(o)[2]}
function poseLabel(value){
 return Array.isArray(value)?'脚托 '+value.slice(0,2).join('% / ')+'% · 靠背 '+value.slice(2).join('% / ')+'%':value+' mm'
}
function poseAt(host,target,values){
 return host.type===g513?motionPose(host,target,values):{...target,size:[target.size[0],target.size[1],values[0]]}
}
function motorPath(host,target,start){
 const a=[poseValue(start)].flat(),b=[poseValue(target)].flat()
 const at=(t,round=false,cap)=>poseAt(host,target,b.map((v,i)=>{
  if(t===1)return cap?cap[i]:v
  if(!t||v===a[i])return a[i]
  const x=a[i]+(v-a[i])*t
  if(cap)return v>a[i]?Math.min(x,cap[i]):Math.max(x,cap[i])
  return round?(v>a[i]?Math.floor(x):Math.ceil(x)):x
 }))
 const scene=motionScene(host)
 if(a.some((v,i)=>v!==b[i])){
  // Only obstacles intersecting the entire travel envelope can block a
  // shorter step. Keep the complete list for distance annotations.
  motionIssue(host,start,at(1),scene)
  if(scene.sweep)scene.candidates=scene.obs.filter(box=>scene.sweep.some(v=>collides(v,box)))
 }
 return {host,start,scene,at,a,b}
}
// Check entire swept volumes, including carried loads, not just end positions.
// For simultaneous movements also compare each pair's travel envelopes.
function travelIssue(paths,from,to){
 for(const [i,p] of paths.entries()){
  const issue=motionIssue(p.host,from[i],to[i],p.scene)
  if(issue)return {issue,mark:p.scene.hit,host:p.host}
  for(let j=0;j<i;j++){
   const other=paths[j]
   for(const box of p.scene.sweep){
    const hit=other.scene.sweep.find(b=>collides(box,b))
    if(hit)return {peer:other.host,issue:'碰到'+pieceName(other.host),mark:contactMark(box,hit),host:p.host}
   }
  }
 }
}
function travelLimit(paths){
 const from=paths.map(p=>p.start)
 function probe(t){
  return travelIssue(paths,from,paths.map(p=>p.at(t)))
 }
 let hit=probe(1),lo=hit?0:1,hi=1
 if(hit){
  // The sweep grows monotonically. Leave contact itself outside the
  // reachable range before rounding inwards to whole actuator steps.
  for(let i=0;i<20;i++){
   const mid=(lo+hi)/2,blocked=probe(mid)
   if(blocked){hi=mid;hit=blocked}
   else lo=mid
  }
  const stroke=Math.max(...paths.flatMap(p=>p.b.map((v,i)=>Math.abs(v-p.a[i]))))
  lo=Math.max(0,lo-.01/stroke)
 }
 for(const p of paths){
  p.end=p.at(lo,true)
  const b=[poseValue(p.end)].flat()
  p.delta=b.map((v,i)=>v-p.a[i])
  p.sample=t=>t===1?p.end:poseAt(p.host,p.end,p.a.map((v,i)=>v+t*p.delta[i]))
 }
 return hit
}

;
/* src/ui/sequence.js */
// The stage clock uses the slowest original stroke as its 100% duration.
// This preserves the common progress of plans saved before timing controls.
function strokeTime(host,target,delta){
 return host.type===g513?Math.max(...delta.map((v,i)=>Math.abs(v)*(i<2?17:21))):deskDuration(target,delta[0])
}
function sceneObstacles(paths){
 // Peers and their loads are checked at their actual stage position below.
 const hosts=new Set(paths.map(p=>p.host))
 function staticBox(box){
  let o=accessories.get(box.accessory)?.value||box.owner
  if(hosts.has(box.owner))return false
  for(let i=0;i<items.length&&o?.mount?.kind==='table';i++){
   o=items[o.mount.host]
   if(hosts.has(o))return false
  }
  return true
 }
 for(const p of paths){
  p.scene.obs=p.scene.obs.filter(staticBox)
  if(p.scene.candidates)p.scene.candidates=p.scene.candidates.filter(staticBox)
 }
}
function sequencePlan(paths,targets){
 sceneObstacles(paths)
 const moves=paths.map((p,i)=>{
  const delta=p.b.map((v,j)=>v-p.a[j])
  return {i,...targets[i].timing,ms:strokeTime(p.host,targets[i].target,delta)}
 }).filter(m=>m.ms).sort((a,b)=>a.step-b.step)
 const start=paths.map(p=>p.start)
 const stages=[]
 for(const m of moves){
  if(stages.at(-1)?.[0].step!==m.step)stages.push([])
  stages.at(-1).push(m)
 }
 for(const group of stages){
  const base=Math.max(...group.map(m=>m.ms))
  for(const m of group)m.ms=base*100/m.speed
 }
 function stage(from,group){
  const duration=Math.max(...group.map(m=>m.delay+m.ms))
  let end,caps
  function sample(time,round=false){
   const frame=from.slice()
   for(const {i,delay,ms} of group){
    if(time<=delay)continue
    if(end&&time>=delay+ms){frame[i]=end[i];continue}
    const t=Math.min((time-delay)/ms,1)
    frame[i]=paths[i].at(t*t*(3-2*t),round,caps?.[i])
   }
   return frame
  }
  end=sample(duration)
  // A union covering the whole stage can intersect even if the two
  // actuators never share that space at the same time. Split only on demand.
  function check(a,b,low,high,depth=0){
   const hit=travelIssue(paths,a,b)
   if(!hit||!hit.peer||depth>=9)return hit
   const mid=(low+high)/2,frame=sample(mid)
   return check(a,frame,low,mid,depth+1)||check(frame,b,mid,high,depth+1)
  }
  // Cap individual channels at their rounded stop. A final draft must
  // never move backwards by a fraction of a millimetre to reach that stop.
  function truncate(time){
   end=sample(Math.max(0,time-.1),true)
   caps=end.map(o=>[poseValue(o)].flat())
   return {from,group,duration:time,sample,end,check}
  }
  return {from,group,duration,sample,end,check,truncate}
 }
 const parts=[]
 let from=start,hit,failed
 for(const group of stages){
  const part=stage(from,group)
  hit=part.check(from,part.end,0,part.duration)
  if(hit){failed=part;break}
  parts.push(part);from=part.end
 }
 // A folded footrest may free space for a second one. Try safe individual
 // strokes in requested priority order before accepting a partial route.
 let adjusted=false
 if(hit?.peer){
  const pending=moves.slice(),alternate=[]
  let state=start
  while(pending.length){
   const index=pending.findIndex(m=>{
    const part=stage(state,[m])
    if(travelIssue(paths,state,part.end))return false
    alternate.push(part);state=part.end
    return true
   })
   if(index<0)break
   pending.splice(index,1)
  }
  if(!pending.length){
   parts.splice(0,parts.length,...alternate)
   adjusted=true;hit=null;from=state
  }
 }
 if(hit){
  let low=0,high=failed.duration
  for(let j=0;j<27;j++){
   const mid=(low+high)/2
   const blocked=failed.check(from,failed.sample(mid),0,mid)
   if(blocked){hit=blocked;high=mid}
   else low=mid
  }
  // Exclude contact itself, even at a whole mm or percentage point.
  const partial=failed.truncate(low)
  if(!partial.check(from,partial.end,0,low)&&partial.end.some((o,i)=>String(poseValue(o))!==String(poseValue(from[i])))){
   parts.push(partial)
   from=partial.end
  }
 }
 let duration=0
 for(const part of parts){
  part.begin=duration;duration+=part.duration
 }
 paths.forEach((p,i)=>{
  p.end=from[i];p.delta=[poseValue(p.end)].flat().map((v,j)=>v-p.a[j])
 })
 function sample(time){
  const part=parts.find(p=>time<p.begin+p.duration)
  return part?part.sample(time-part.begin):from
 }
 function verify(low=0,high=duration,previous,current){
  for(const part of parts){
   const a=Math.max(0,low-part.begin),b=Math.min(high-part.begin,part.duration)
   if(b<=a)continue
   const first=a?previous||part.sample(a):part.from
   const last=b===part.duration?part.end:current||part.sample(b)
   const blocked=part.check(first,last,a,b)
   if(blocked)return blocked
  }
 }
 const order=parts.map(p=>p.group.map(m=>'#'+(items.indexOf(paths[m.i].host)+1)).join(' + ')).join(' → ')
 return {sample,verify,duration,hit,order,adjusted}
}

;
/* src/ui/motor-gap.js */
// Distances use the same oriented solids as the swept collision check.
let motorMark
const obstacleName=b=>b.owner?.type||b[0].split('/').pop()
function contactXY(a,b){
 if(!a.quad&&!b.quad)return [1,2].map(i=>(Math.max(a[i],b[i])+Math.min(a[i+3],b[i+3]))/2)
 let poly=outline(a)
 const q=outline(b)
 for(let i=0;i<4;i++){
  const next=[]
  for(let j=0;j<poly.length;j++){
   const p=poly[j],r=poly[(j+1)%poly.length]
   const u=cross2(q[i],q[(i+1)%4],p),v=cross2(q[i],q[(i+1)%4],r)
   if(u>=0)next.push(p)
   if((u<0)!==(v<0))next.push(p.map((x,k)=>x+(r[k]-x)*u/(u-v)))
  }
  poly=next
 }
 return [0,1].map(i=>poly.reduce((sum,p)=>sum+p[i],0)/poly.length)
}
function contactMark(a,b){
 const at=[...contactXY(a,b),(Math.max(a[3],b[3])+Math.min(a[6],b[6]))/2]
 return {from:at,to:at,gap:0,label:obstacleName(b),blocked:true}
}
// The XY overlap and the nearest overhead / lower obstacle are constant
// during a lift. Only the vertical separation changes between frames.
function deskClearances(host,target,scene,up){
 const dz=dimensions(target)[2]-dimensions(host)[2]
 const parts=solids(target),n=parts.length
 const start=solids({...target,size:[target.size[0],target.size[1],dimensions(host)[2]]})
 const measures=[]
 for(const [i,a] of parts.concat(scene.loads).entries()){
  const face=up?6:3
  if(i<n&&a[face]===start[i][face]&&dz)continue
  const z=i<n?start[i][face]:a[face]
  let dest=up?2800:0,hit
  for(const b of scene.obs){
   const edge=b[up?3:6]
   if((up?edge>=z&&edge<dest:edge<=z&&edge>dest)&&planarOverlap(a,b)){dest=edge;hit=b}
  }
  const xy=hit?contactXY(a,hit):[(a[1]+a[4])/2,(a[2]+a[5])/2]
  measures.push({xy,dest,i,label:(i>=n?'桌上物品':i?'桌架':'桌板')+' → '+(hit?obstacleName(hit):up?'顶面':'地面')})
 }
 return sample=>{
  const boxes=solids(sample),delta=dimensions(sample)[2]-dimensions(host)[2]
  let best
  for(const {i,xy,dest,label} of measures){
   const face=up?6:3,z=i<n?boxes[i][face]:scene.loads[i-n][face]+delta
   const gap=Math.abs(dest-z)
   if(!best||gap<best.gap)best={gap,from:[...xy,z],to:[...xy,dest],label}
  }
  return best
 }
}
// Clip each obstacle to the horizontal width of a single seat in sofa space.
function sofaClearances(host,target,scene,delta){
 const full=motionPose(host,target,[100,100,100,100])
 const k=kit.get(g513),[sx]=scaleFactors(full),measures=[]
 const sy=dimensions(full)[1]/sofaSpan(sofaPose(full)).depth
 const strips=pieceParts(full,k).slice(-4)
 for(const [j,strip] of strips.entries()){
  const i=[0,2,1,3][j]
  if(delta.some(Boolean)&&!delta[i])continue
  const sign=i<2?-1:1,base=sofaSpan([100,100,100,100]).offset*sy
  const left=strip[1]*sx,right=strip[4]*sx,box=partBox(full,strip,elevation(host)-k.z)
  let best
  for(const b of scene.obs){
   if(b[3]>=box[6]||b[6]<=box[3])continue
   const ring=outline(b).map(([x,y])=>turnVec(x-full.x,y-full.y,(4-full.r)%4))
   if(ring.every(p=>p[0]<=left)||ring.every(p=>p[0]>=right))continue
   for(let m=0;m<4;m++){
    const [x,y]=ring[m],[u,v]=ring[(m+1)%4]
    if(Math.max(x,u)<left||Math.min(x,u)>right)continue
    for(const a of [clamp(x,left,right),clamp(u,left,right)]){
     const d=sign*(y+(u===x?0:(v-y)*(a-x)/(u-x))-base)
     if(d<515*sy-.001||best&&d>=best.d)continue
     best={d,x:a,z:(Math.max(box[3],b[3])+Math.min(box[6],b[6]))/2,label:['左脚托','右脚托','左靠背','右靠背'][i]+' → '+obstacleName(b)}
    }
   }
  }
  if(best)measures.push({i,...best,sign,base})
 }
 return sample=>{
  let nearest
  const p=sofaPose(sample)
  for(const {i,d,x,z,label,sign,base} of measures){
   const front=(515+(i<2?5.3:1.85)*p[i])*sy,gap=Math.max(0,d-front)
   if(nearest&&nearest.gap<=gap)continue
   const at=y=>{const [dx,dy]=turnVec(x,base+sign*y,full.r);return [full.x+dx,full.y+dy,z]}
   nearest={gap,from:at(front),to:at(d),label}
  }
  return nearest
 }
}
// Scene peers leave the static obstacle list before planning. Measure
// current positions (including loads), never the whole swept envelope.
function peerClearance(paths,frames){
 const boxes=frames.map((o,i)=>{
  const parts=solids(o),p=paths[i]
  for(const b of p.scene.loads){
   const dz=dimensions(o)[2]-dimensions(p.host)[2],box=b.slice()
   box.quad=b.quad;box[3]+=dz;box[6]+=dz
   parts.push(box)
  }
  return parts
 })
 let nearest
 for(const [i,p] of paths.entries()){
  if(!p.delta.some(Boolean))continue
  const scene={loads:p.scene.loads,obs:boxes.filter((_,j)=>j!==i).flat()}
  const measure=p.host.type===g513?sofaClearances(p.host,p.end,scene,p.delta):
   deskClearances(p.host,p.end,scene,p.delta[0]>=0)
  const mark=measure(frames[i])
  if(mark&&(!nearest||mark.gap<nearest.gap))nearest=mark
 }
 return nearest
}
function showMotorGap(mark){
 const el=$('motorGap')
 motorMark=mark
 el.hidden=!mark
 if(!mark)return
 el.classList.toggle('blocked',!!mark.blocked)
 const pos=mark.blocked?' · XYZ '+mark.to.map(Math.round).join(' / ')+' mm':''
 const text=(mark.blocked?'碰撞':'净距')+' '+mm(mark.gap)+' mm · '+mark.label+pos
 if(el.textContent!==text)el.textContent=text
}
function drawMotorGap(ctx,project,d){
 if(!motorMark||!properties.open)return
 const {from,to,blocked,gap}=motorMark
 const [x,y,z]=project(...from),[a,b,c]=project(...to)
 if(active&&Math.min(z,c)<24)return
 ctx.save()
 ctx.lineWidth=2*d;ctx.strokeStyle=blocked?'#ff714d':'#49e4c1'
 ctx.fillStyle='#13282b';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
 for(const [u,v] of [[x,y],[a,b]]){
  ctx.beginPath();ctx.arc(u,v,(blocked?7:3)*d,0,2*PI);ctx.fill();ctx.stroke()
 }
 const label=blocked?'碰撞点':mm(gap)+' mm'
 ctx.font='bold '+12*d+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
 const w=ctx.measureText(label).width+16*d
 const u=clamp((a+x)/2,w/2,ctx.canvas.width-w/2),v=clamp((b+y)/2-18*d,12*d,ctx.canvas.height-12*d)
 ctx.beginPath();ctx.roundRect(u-w/2,v-11*d,w,22*d,5*d);ctx.fill()
 ctx.fillStyle=ctx.strokeStyle;ctx.fillText(label,u,v);ctx.restore()
}

;
/* src/layout/rooms.js */
function destinations(){
 return zoneMode()?zones.map(z=>[z.name,z.bounds]):rooms.map(b=>[b[0].slice(3),b])
}
function roomOptions(el){
 if(el.dataset.shell===zoneStamp)return
 el.dataset.shell=zoneStamp
 el.replaceChildren(...destinations().map(([name],i)=>new Option(name,i)))
 if(el.id==='zone')el.prepend(new Option('全屋','-1'))
}
function syncPlace(prefix,o){
 roomOptions($(prefix+'Room'))
 $(prefix+'Degrees').value=+(o.r*90).toFixed(6)
 $(prefix+'Angle').value=Number.isInteger(o.r)?String(o.r):'custom'
 $(prefix+'Room').value=String(roomOf(o))
}
function followRoom(o){
 if(editRoom>=0){editRoom=roomOf(o);$('zone').value=String(editRoom)}
}
// Search target room inside-out. Keep the original item untouched until validation succeeds.
function placeCandidate(o,prefix,size,anchor,rests,recline,setup){
 const target=prefix?+$(prefix+'Room').value:roomOf(o),r=prefix?wrapAngle(+$(prefix+'Degrees').value)/90:o.r
 const candidate={...o,...anchor,size,r}
 if(setup?.cabinet)candidate.cabinet=setup.cabinet
 if(setup?.hang!=null)candidate.hang=setup.hang
 if(cabinetTypes[o.type]){
  const {issue}=cabinetLayout(candidate)
  if(issue)return {error:issue}
  if(!validCabinet(candidate))return {error:'请检查净宽、层板高度和板材单价'}
 }
 if(wallAppliance(o.type)&&!validCabinet(candidate))return {error:'请核对设备底高和层高'}
 if(rests!=null){
  candidate.rests=rests
  if(recline)candidate.recline=recline.slice()
  else delete candidate.recline
  const shift=sofaShift(o,candidate)
  const [dx,dy]=turnVec(0,shift,r)
  candidate.x+=dx;candidate.y+=dy
 }
 const obs=obstacleList(o)
 if(setup?.face){
  candidate.r=0
  if(!placeOnWall(candidate,target,obs,setup.face))return {error:'该墙面放不下设备，请换墙或调整尺寸。'}
  return {candidate}
 }
 if(target!==roomOf(o)){
  candidate.lift=0;delete candidate.mount
  if(products.get(o.type)?.wall)return placeOnWall(candidate,target,obs)?{candidate}:{error:'该朝向没有合适墙面，请换方向或腾出空间。'}
  const [,x,y,,u,v]=destinations()[target][1],cx=(x+u)/2,cy=(y+v)/2
  const [l,m,u0,v0]=foot(candidate),a=(u0-l)/2,b=(v0-m)/2
  const pts=[]
  for(let i=x+a;i<=u-a;i+=50)for(let j=y+b;j<=v-b;j+=50)pts.push([i,j,(i-cx)**2+(j-cy)**2])
  pts.sort((a,b)=>a[2]-b[2])
  const passages=doors.map(d=>verticalDoor(d)?[d[1]-160,d[2],d[4]+160,d[5]]:[d[1],d[2]-160,d[4],d[5]+160])
  for(const [x,y] of pts){
   if(zoneMode()&&zoneAt(x,y)!==zones[target])continue
   candidate.x=x;candidate.y=y
   if(passages.some(b=>overlap(foot(candidate),b)))continue
   if(allowed(candidate,obs)&&solids(candidate).every(b=>b[6]<=2800.001))return {candidate}
  }
  return {error:'该朝向找不到足够空位，请换方向、缩小尺寸或腾出空间。'}
 }
 if(anchor){
  const box=footprint(candidate)
  if(o.mount?.kind==='table'){
   const seat=tableSeat(box,o,.001,items[o.mount.host])
   if(!seat)return {error:'尺寸超出支撑面'}
   candidate.mount=tableLink(candidate,seat)
  }else{
   const seat=faceSeat(box,elevation(o),size[2],false,.001)
   candidate.mount=seat&&anchor.snap?wallLink(candidate,seat):{kind:'floor'}
  }
  delete candidate.snap
 }else if(candidate.mount){
  candidate.mount={...candidate.mount,turn:wrapAngle((candidate.mount.turn||0)+(candidate.r-o.r)*90)}
  const error=alignAttached(candidate)
  if(error)return {error}
 }
 if(candidate.lift&&Math.abs((tableSeat(footprint(candidate),o,.01)?.z||0)-candidate.lift)>.01)return {error:'尺寸超出支撑面，请先移至地面。'}
 const blocked=solids(candidate).find(a=>a[6]>2800.001||obs.some(b=>collides(a,b)))
 if(!supported(candidate)||blocked){
  const obstacle=blocked&&obs.find(b=>collides(blocked,b))
  const cause=obstacle?'碰到'+(obstacle.owner?.type||obstacle[0].split('/').pop()):blocked?'超过层高':'超出地面'
  return {error:cause+'，未应用。请缩小尺寸或先移动家具。'}
 }
 return {candidate}
}
function roomOf(o){
 if(!zoneMode()||!zones.length)return getRoom(o.x,o.y)
 const z=zoneAt(o.x,o.y)
 if(z)return z.id-1
 return zones.reduce((a,b)=>Math.hypot(o.x-a.x,o.y-a.y)<Math.hypot(o.x-b.x,o.y-b.y)?a:b).id-1
}
function pieceName(o){return o.type+' · '+(destinations()[roomOf(o)]?.[0]||'室内')+' #'+(items.indexOf(o)+1)}
// Project the whole footprint onto the local axes of the support. A centre
// inside a tabletop isn't enough: the other corners must fit, too.

;
/* src/layout/mounts.js */
function tableSeat(box,owner,maxGap=95,target=null){
 let best
 for(const b of M.B){
  if(target&&b.owner!==target||owner&&b.owner===owner||b.accessory||b[6]<200||b[6]>1550||
     !b.owner?.type.includes('床头柜')&&!/^(北橱柜|西橱柜|南橱柜|主卫洗手台|公卫洗手台)$/.test(b.owner?.type)&&!products.get(b.owner?.type)?.rise&&b.owner?.type!==studyDesk&&b.owner?.type!==walnutTV&&b.owner?.type!==sideTea&&!/^(家具\/(茶几|餐桌|工作室电脑桌|儿童学习桌|电视柜|.*床头柜)|柜体\/.*床头柜|厨卫\/.*台面)$/.test(b[0]))continue
  if(b.owner&&kit.get(b.owner.type)?.service&&b.source[3]!==840)continue
  if(products.get(b.owner?.type)?.rise&&b.source[6]!==750)continue
  if(b.owner?.type===studyDesk&&b.source[6]!==740)continue
  if(b.owner?.type===sideTea&&![360,380].includes(b.source[6]))continue
  const ring=outline(b),a=ring[0]
  let dx=0,dy=0,fit=true
  for(const i of [1,3]){
   const length=distance2(a,ring[i])
   if(length<160){fit=false;break}
   const x=(ring[i][0]-a[0])/length,y=(ring[i][1]-a[1])/length
   const values=outline(box).map(p=>(p[0]-a[0])*x+(p[1]-a[1])*y)
   const lo=Math.min(...values),hi=Math.max(...values)
   if(hi-lo>length+.001){fit=false;break}
   const slide=lo<0?-lo:hi>length?length-hi:0
   dx+=slide*x;dy+=slide*y
  }
  const gap=Math.hypot(dx,dy)
  if(fit&&gap<=maxGap&&(!best||gap<best.gap||gap===best.gap&&b[6]>best.z))
   best={dx,dy,gap,z:b[6],owner:b.owner,name:b.owner?.type||b[0].slice(3)}
 }
 return best
}
function faceSeat(box,z,height,turn=false,reach=115,host=null){
 let best
 const cx=(box[1]+box[4])/2,cy=(box[2]+box[5])/2,points=outline(box)
 for(const wall of wallBases){
  if(host&&wall[0]!==host||wall[6]<=z||wall[3]>=z+height)continue
  const ring=outline(wall)
  for(let i=0;i<4;i++){
   const a=ring[i],b=ring[(i+1)%4],len=distance2(a,b)
   if(len<100)continue
   const tx=(b[0]-a[0])/len,ty=(b[1]-a[1])/len
   const along=(cx-a[0])*tx+(cy-a[1])*ty
   if(along<0||along>len)continue
   const d=(cx-a[0])*ty-(cy-a[1])*tx
   if(d<0)continue
   const half=turn?Math.min(distance2(points[0],points[1]),distance2(points[0],points[3]))/2:
    Math.max(...points.map(([x,y])=>(cx-x)*ty-(cy-y)*tx))
   const gap=d-half
   if(Math.abs(gap)>reach||best&&Math.abs(gap)>=best.gap)continue
   const angle=wrapAngle(Math.atan2(ty,tx)*180/PI-(distance2(points[0],points[1])<distance2(points[0],points[3])?90:0))
   best={dx:-gap*ty,dy:gap*tx,gap:Math.abs(gap),name:wall[0].slice(3),angle,host:wall[0],side:i}
  }
 }
 return best
}
// Attachment coordinates are relative to the host, never to a temporary room number.
// A table reference uses the plan's own item order, remapped on removal.
function mountLabel(m){
 if(!m)return '独立放置'
 if(m.lost)return '待重新吸附 · '+m.name
 return m.kind==='floor'?'跟随地面':'跟随 '+m.name
}
function tableLink(p,seat){
 const o=seat?.owner
 if(!o)return
 const [w,d]=dimensions(o),[x,y]=rotated(p.x-o.x,p.y-o.y,0,0,-90*o.r)
 return {kind:'table',host:items.indexOf(o),name:o.type,u:x/w,v:y/d,turn:(p.angle??90*p.r)-90*o.r}
}
function edgeFrame(name,side){
 const b=currentWalls.get(name)
 if(!b||shell.removed.includes(name))return
 const ring=outline(twist(b,b,shell.angles?.[name]))
 const [x,y]=ring[side],[u,v]=ring[(side+1)%4],len=Math.hypot(u-x,v-y)
 return {x,y,len,tx:(u-x)/len,ty:(v-y)/len,h:b[6],angle:Math.atan2(v-y,u-x)*180/PI}
}
function wallLink(p,wall){
 const f=edgeFrame(wall.host,wall.side)
 if(!f)return
 return {kind:'wall',name:wall.name,side:wall.side,u:clamp(((p.x-f.x)*f.tx+(p.y-f.y)*f.ty)/f.len,0,1),
  v:(p.z||0)/f.h,turn:(p.angle??90*p.r)-f.angle}
}
function setTurn(p,angle){
 if(p.r!=null)p.r=wrapAngle(angle)/90
 else if(Math.abs(wrapAngle(angle-p.angle+180)-180)>1e-8)p.angle=wrapAngle(angle)
}
function floorZ(box){
 const mat=items.find(o=>rug(o)&&!pref.hideRug&&!muted('客厅地毯',o)&&planarOverlap(box,footprint(o)))
 return mat?dimensions(mat)[2]:0
}
function alignAttached(p,e){
 const m=p.mount,prop=p.r==null
 const box=()=>prop?decorBox(p,e):footprint(p)
 if(m.kind==='floor'){
  if(prop)p.z=p.type==='地毯'?0:floorZ(box())
  return ''
 }
 if(m.kind==='table'){
  const o=items[m.host]
  if(!o||o===p||o.type!==m.name)return '找不到原台面'
  const [w,d]=dimensions(o),[x,y]=rotated(w*m.u,d*m.v,0,0,90*o.r)
  p.x=o.x+x;p.y=o.y+y;setTurn(p,m.turn+90*o.r)
  const seat=tableSeat(box(),p,Infinity,o)
  if(!seat)return '台面过小'
  p.x+=seat.dx;p.y+=seat.dy
  if(prop)p.z=seat.z
  else p.lift=seat.z
  return ''
 }
 const f=edgeFrame('墙体/'+m.name,m.side)
 if(f){
  setTurn(p,f.angle+m.turn)
  const b=box(),q=outline(b)
  const width=Math.max(...q.map(([x,y])=>Math.abs((x-p.x)*f.tx+(y-p.y)*f.ty)))
  const depth=Math.max(...q.map(([x,y])=>Math.abs((x-p.x)*f.ty-(y-p.y)*f.tx)))
  const height=b[6]-b[3]
  if(width*2>f.len+.01||m.v&&height>f.h)return '墙面空间不足'
  const along=clamp(m.u*f.len,width,f.len-width)
  p.x=f.x+along*f.tx+depth*f.ty;p.y=f.y+along*f.ty-depth*f.tx
  if(prop)p.z=m.v?Math.min(f.h-height,m.v*f.h):floorZ(box())
  const z=prop?p.z:elevation(p)
  const support=faceSeat(box(),z,height,false,.1,'墙体/'+m.name)
  if(support&&support.side===m.side){delete m.lost;return ''}
 }
 // Missing wall or an opening at the anchor. Seek a neighbouring face on the
 // same side of the room. Never drop a wall light or picture onto the floor.
 const b=box(),wall=faceSeat(b,prop?p.z:elevation(p),b[6]-b[3],prop&&/画|窗帘|层板/.test(p.type),450)
 if(wall){
  p.x+=wall.dx;p.y+=wall.dy
  if(prop&&/画|窗帘|层板/.test(p.type))p.angle=wall.angle
  p.mount=wallLink(p,wall)
 }else m.lost=true
 return ''
}
function mountedObjects(){
 const list=items.filter(o=>o.mount).map(p=>({p,name:p.type}))
 for(const e of accessories.values()){
  const p=e.index!=null?dress.added[e.index]:(e.owner?e.owner.decor:dress.overrides)?.[e.key]
  if(p?.mount)list.push({p,id:e.id,name:e.label})
 }
 return list
}
function dependsOn(p,host){
 for(let i=0;i<items.length&&p?.mount?.kind==='table';i++){
  p=items[p.mount.host]
  if(p===host)return true
 }
 return false
}
function followSurfaces(){
 if(!items.some(o=>o.mount)&&!hasDress())return ''
 applyPieces()
 const queue=mountedObjects(),visited=new Set(),checking=new Set()
 function place(node){
  const {p,id,name}=node
  if(visited.has(p))return ''
  if(checking.has(p))return '不能循环关联台面'
  checking.add(p)
  if(p.mount.kind==='table'){
   const parent=queue.find(n=>n.p===items[p.mount.host])
   const error=parent&&place(parent)
   if(error)return error
  }
  const error=alignAttached(p,accessories.get(id))
  if(error)return name+' · '+error
  visited.add(p)
  if(!id&&queue.some(n=>n.p.mount.kind==='table'&&items[n.p.mount.host]===p))applyPieces()
  return ''
 }
 for(const node of queue){
  const error=place(node)
  if(error)return error
 }
 if(queue.length)applyPieces()
 for(const e of accessories.values()){
  if(!e.value?.anchorSize)continue
  if(!fitsPose(e.value,e))return e.label+' · 跟随家具后超出房屋范围'
  const error=decorConflict(decorBox(e.value,e),e,e.value.type==='原件'?e.label:e.value.type)
  if(error)return e.label+' · '+error
 }
 for(const {p,id,name} of queue){
  const e=accessories.get(id)
  if(id&&!e)continue
  if(e){
   const error=!fitsPose(p,e)?'高度或位置超限':decorConflict(decorBox(p,e),e,p.type==='原件'?name:p.type)
   if(error)return name+' · '+error
  }else{
   const parts=solids(p),hit=obstacleList(p).find(b=>parts.some(a=>collides(a,b)))
   if(!supported(p)||parts.some(a=>a[6]>2800.01)||hit)return name+' · '+(hit?'碰到'+(hit.owner?.type||hit[0].slice(3)):'超出房屋范围')
  }
 }
 return ''
}
function restoreObjects(state){
 const data=JSON.parse(state)
 items=data.items;dress=data.dress
 applyPieces()
}
function confirmMove(before,edited){
 pruneGroups()
 const issue=followSurfaces()||(edited&&updateCaseLines(edited))
 if(!issue){checkpoint(before);return ''}
 const index=items.indexOf(focusPiece),selected=items.indexOf(picked)
 restoreObjects(before)
 if(index>=0)focusPiece=items[index]
 if(selected>=0)picked=items[selected]
 return issue+'，已保留原位置'
}

;
/* src/layout/collision.js */
function integralParts(o){
 return items.filter(p=>serviceHosts[p.type]&&kit.get(o.type)?.service&&p.mount?.kind==='table'&&items[p.mount.host]===o)
}
function deleteLabel(o){
 const n=integralParts(o).length
 return n?'删除 '+(n+1)+' 件':'删除'
}
$('deleteService').onclick=()=>{
 if(!items.includes(picked))return
 const before=copyState()
 removeHost(picked)
 const issue=confirmMove(before)
 if(issue){$('propError').textContent=issue;return}
 properties.close()
 focusPiece=items.find(q=>roomOf(q)===roomOf(picked))||null
 savePlan()
 if(editor.open)refresh()
 else{
  palette(theme)
  if(active)build()
  else draw()
 }
}
function removeHost(o){
 // Integral sink and hob inserts leave with the cabinet. Freestanding
 // tabletop objects keep the ordinary floor fallback.
 for(const part of integralParts(o))removeHost(part)
 const index=items.indexOf(o)
 updateCaseLines(o,true)
 for(const p of planObjects(items,dress)){
  if(p?.mount?.kind!=='table')continue
  if(p.mount.host===index){
   p.mount={kind:'floor'}
   if(p.r==null)p.z=0
   else delete p.lift
  }else if(p.mount.host>index)p.mount.host--
 }
 for(const u of dress.utilities||[]){
  if(u.link?.host===index)delete u.link
  else if(u.link?.host>index)u.link.host--
 }
 items.splice(index,1)
}


function furnitureSeat(o,x,y,snap,obs){
 const candidate={...o,x,y}
 delete candidate.lift;delete candidate.mount
 let label=''
 const box=footprint(candidate)
 const seat=!rug(o)&&!cabinetTypes[o.type]&&!products.get(o.type)?.wall&&snap&&tableSeat(box,o)
 if(seat){
  candidate.x+=seat.dx;candidate.y+=seat.dy;candidate.lift=seat.z
  candidate.mount=tableLink(candidate,seat)
  label=seat.name+' 台面 '+Math.round(seat.z)+' mm'
 }else if(snap){
  const wall=faceSeat(box,elevation(candidate),box[6])
  if(wall){
   candidate.x+=wall.dx;candidate.y+=wall.dy;candidate.mount=wallLink(candidate,wall);label='贴墙 '+wall.name
  }else{candidate.mount={kind:'floor'};label=elevation(candidate)?'地毯':'地面'}
 }
 const parts=solids(candidate)
 const hit=obs.find(b=>parts.some(a=>collides(a,b)))
 const issue=seat?.owner&&dependsOn(seat.owner,o)?'不能循环关联台面':!supported(candidate)?'超出地面':parts.some(a=>a[6]>2800.001)?'超过层高':
  hit?'碰到'+(hit.owner?.type||hit[0].split('/').pop()):''
 return {candidate,label,issue}
}
function moveFurniture(o,candidate){
 o.x=candidate.x;o.y=candidate.y
 if(candidate.mount)o.mount=candidate.mount
 else delete o.mount
 if(candidate.lift)o.lift=candidate.lift
 else delete o.lift
}
// Scripted originals (such as tableware) don't have a CAD solid.
function extraSolids(){
 const modeled=new Set(M.B.map(b=>b.accessory))
 const out=[]
 for(const e of accessories.values()){
  if(e.value===false||modeled.has(e.id))continue
  const box=decorBox(decorPose(e),e)
  box[0]='饰品/'+e.label;box.accessory=e.id;box.owner=e.owner;out.push(box)
 }
 return out
}
function decorConflict(box,e,name){
 if(!onFloor(box))return '轮廓超出地面'
 for(const b of [...M.B,...extraSolids()]){
  if(b[3]<0||e&&b.accessory===e.id||b[0].includes('地毯')&&!name.includes('地毯'))continue
  if(b[0].startsWith('房门/')&&b[3]!==0)continue
  if(!collides(box,b))continue
  // Some original soft goods deliberately intersect their own upholstery.
  if(e?.owner&&b.owner===e.owner&&!b.accessory&&/枕|被|毯/.test(name))continue
  return '碰到'+(accessories.get(b.accessory)?.label||b.owner?.type||b[0].split('/').pop())
 }
 return ''
}
function fitOrnament(p,e,mode){
 const name=p.type==='原件'?e.label:p.type,box=decorBox(p,e),height=box[6]-box[3]
 const hanging=/吊灯|吸顶|筒灯|线性灯|顶灯|轨道|纸灯|洗墙灯/.test(name)||p.type==='原件'&&e.light&&box[6]>=2600
 const wallPiece=/画|层板|窗帘|挂|搁板|灯带/.test(name)
 const low=p.type!=='原件'||/花|摆件|绿植|餐盘|书册|落地灯|台灯/.test(name)
 let label=''
 if(mode==='retain'&&p.mount){
  p.mount={...p.mount}
  if(p.mount.kind!=='floor')p.mount.turn=wrapAngle(p.mount.turn+p.angle-e.value.angle)
  const error=alignAttached(p,e)
  if(error)return {issue:error}
  label=mountLabel(p.mount)
 }else delete p.mount
 if(mode!=='manual'&&mode!=='retain'){
  const table=mode==='table'||mode==='auto'&&!hanging&&!wallPiece&&low&&!/落地灯|地毯/.test(name)
  const seat=table&&tableSeat(box)
  if(seat){
   p.x+=seat.dx;p.y+=seat.dy;p.z=seat.z
   p.mount=tableLink(p,seat)
   label=seat.name+' 台面 '+Math.round(p.z)+' mm'
  }else if(mode==='table')return {issue:'请移到足够大的桌面内'}
  else{
   if(mode==='floor'||mode==='auto'&&low&&!hanging&&!wallPiece){
    p.z=name==='地毯'?0:floorZ(box);label=p.z?'地毯':'地面'
    p.mount={kind:'floor'}
   }
   if(mode==='wall'||mode==='auto'&&!hanging){
    const wall=faceSeat(box,p.z,height,wallPiece,mode==='wall'?450:115)
    if(wall){
     p.x+=wall.dx;p.y+=wall.dy
     if(wallPiece)p.angle=wall.angle
     p.mount=wallLink(p,wall)
     label='贴墙 '+wall.name+(label?' · '+label:'')
    }else if(mode==='wall')return {issue:'移至墙边 450 mm 以内再贴墙'}
   }
  }
 }
 if(p.mount){delete p.anchor;delete p.anchorSize}
 const issue=!fitsPose(p,e)?'中心超出户型或高度超过 2800 mm':decorConflict(decorBox(p,e),e,name)
 return {label,issue}
}

function obstacleList(o){
 let list=M.B.filter(b=>!b.owner&&b[3]>=0&&b[6]>0&&(!b[0].startsWith('房门/')||b[3]===0)&&(!b[0].includes('移门')||b[0].startsWith('墙体/')||b[0].startsWith('窗框/')&&walkVisible(b))&&!b[0].includes('地毯'))
 for(let {o:q,boxes} of placed)if(o!==q&&rug(q)===rug(o))list.push(...boxes)
 for(const b of extraSolids())if(b.owner!==o&&!rug(o))list.push(b)
 for(let i=list.length-1;i>=0;i--){
  const b=list[i],e=accessories.get(b.accessory)
  if(b.customDecor&&e?.owner===o||dependsOn(b.owner,o)||dependsOn(e?.value,o))list.splice(i,1)
 }
 if($('persons').checked)for(let [,h,x,y] of people)list.push(['人物',x-205,y-150,0,x+205,y+150,h,0])
 return list
}
function supported(o){
 if(!Number.isInteger(o.r))return onFloor(footprint(o))
 let [x,y,u,v]=foot(o),area=0
 for(let [,a,b,,d,e] of rooms)area+=Math.max(0,Math.min(u,d)-Math.max(x,a))*Math.max(0,Math.min(v,e)-Math.max(y,b))
 return area>=(u-x)*(v-y)-.1
}
function solids(o){
 let k=kit.get(o.type),dz=elevation(o)-k.z
 return pieceParts(o,k).filter(b=>!muted(originalDecoration(b),o)).map(b=>partBox(o,b,dz))
}
function collides(a,b){
 return a[3]<b[6]-.001&&a[6]>b[3]+.001&&planarOverlap(a,b)
}
function allowed(o,obs){
 if(!supported(o)||o.lift&&Math.abs((tableSeat(footprint(o),o,.01)?.z||0)-o.lift)>.01)return false
 let parts=solids(o)
 return !obs.some(b=>parts.some(a=>collides(a,b)))
}
function slide(o,axis,d,obs){
 if(!d)return
 let i=axis==='x'?1:2,j=3-i,limit=d
 for(let a of solids(o))for(let b of obs){
  if(a.quad||b.quad)continue
  if(a[j]>=b[j+3]||b[j]>=a[j+3]||a[3]>=b[6]||b[3]>=a[6])continue
  if(d>0&&b[i]>=a[i+3]-.001)limit=Math.min(limit,b[i]-a[i+3])
  if(d<0&&a[i]>=b[i+3]-.001)limit=Math.max(limit,b[i+3]-a[i])
 }
 const angled=!Number.isInteger(o.r)||obs.some(b=>b.quad)
 let start=o[axis]
 for(let s=1,count=Math.max(1,Math.ceil(Math.abs(limit)/30));s<=count;s++){
  let prev=o[axis];o[axis]=start+limit*s/count
  if(angled?!allowed(o,obs):!supported(o)){o[axis]=prev;break}
 }
 if(!allowed(o,obs))o[axis]=start
 if(Math.abs(o[axis]-start-d)>.1)hoverMsg='已停在障碍物或地面边界，可沿边拖动'
}
let boardFrame=0
function moveTo(o,x,y,obs){
 hoverMsg=''
 slide(o,'x',x-o.x,obs);slide(o,'y',y-o.y,obs)
 if(gesture)queueBoard()
}
function queueBoard(){
 if(boardFrame)return
 boardFrame=requestAnimationFrame(()=>{
  boardFrame=0
  if(gesture){applyPieces();info()}
  paintBoard()
 })
}

;
/* src/layout/clearances.js */
const mm=n=>+n.toFixed(1)

function directionalGaps(o,barriers){
 const bounds=foot(o),base=footprint(o)
 return ['西','南','东','北'].map((label,i)=>{
  const axis=i%2,j=1-axis,sign=i<2?-1:1
  let best=null
  for(const b of barriers){
   const lo=Math.max(b[1+j],bounds[j]),hi=Math.min(b[4+j],bounds[j+2])
   if(lo>=hi)continue
   const cuts=[(lo+hi)/2,lo,hi,...outline(base).map(p=>p[j]),...outline(b).map(p=>p[j])]
   for(const mid of cuts){
    if(mid<lo||mid>hi)continue
    const wall=spanAt(b,axis,mid)?.[sign<0?1:0],start=spanAt(base,axis,mid)?.[sign<0?0:1]
    const gap=(wall-start)*sign
    if(!Number.isFinite(gap)||gap<-.01||best&&gap>=best.gap)continue
    best={box:b,axis,sign,gap:Math.max(0,gap),from:axis?[mid,start]:[start,mid],to:axis?[mid,wall]:[wall,mid]}
   }
  }
  return {label,...best}
 })
}
function wallDistances(o,boxes=M.B){
 const z=elevation(o),top=z+dimensions(o)[2]
 return directionalGaps(o,boxes.filter(b=>b[0].startsWith('墙体/')&&b[3]<top-.001&&b[6]>z+.001))
}
function gapSummary(o){
 return '距墙 mm　'+wallDistances(o).map(g=>g.label+' '+(g.from?gapMM(g.gap):'—')).join(' / ')
}
function measurementLine(from,to,label,color){
 const {x,y,scale:s}=projection
 const a=x+from[0]*s,b=y-from[1]*s,c=x+to[0]*s,d=y-to[1]*s
 if(Math.min(a,c)<0||Math.min(b,d)<0||Math.max(a,c)>board.clientWidth||Math.max(b,d)>board.clientHeight)return
 pen.save();pen.lineWidth=1.3;pen.strokeStyle=color;pen.fillStyle=color
 pen.beginPath();pen.moveTo(a,b);pen.lineTo(c,d);pen.stroke()
 for(let [u,v] of [[a,b],[c,d]]){
  pen.beginPath();pen.arc(u,v,2.5,0,2*PI);pen.fill()
 }
 pen.textAlign='center';pen.textBaseline='middle';pen.font='600 11px system-ui'
 let w=pen.measureText(label).width+10
 let u=clamp((a+c)/2,w/2+1,board.clientWidth-w/2-1)
 let v=clamp((b+d)/2+($('roomChecks').open?(a===c?-13:13):0),10,board.clientHeight-11)
 pen.beginPath();pen.roundRect(u-w/2,v-9,w,18,4);pen.fill()
 pen.fillStyle='#fff';pen.fillText(label,u,v);pen.restore()
}
// Transform into hinge coordinates, clip the obstacle to the swept quadrant,
// then measure the closest point on its remaining sides.
function sweepDistance(poly){
 for(const axis of [0,1]){
  const clipped=[]
  if(poly.every(p=>p[axis]<=.001))return Infinity
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length]
   if(a[axis]>=0)clipped.push(a)
   if((a[axis]<0)!==(b[axis]<0)){
    const k=a[axis]/(a[axis]-b[axis])
    clipped.push(a.map((x,j)=>x+k*(b[j]-x)))
   }
  }
  poly=clipped
 }
 let min=Infinity
 for(let i=0;i<poly.length;i++){
  const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length],a=u-x,b=v-y
  const t=clamp(-(x*a+y*b)/(a*a+b*b||1),0,1)
  min=Math.min(min,Math.hypot(x+a*t,y+b*t))
 }
 return min
}
function checkDoors(){
 const obstacles=M.B.filter(b=>b[3]<2700&&b[6]>12&&!b[0].startsWith('房门/')&&!(b.owner&&rug(b.owner)&&pref.hideRug))
 return doors.map(door=>{
  const {x,y,dx,dy,r,angle,a,b}=hinge(door)
  const hits=new Set()
  let nearest=Infinity
  for(const box of obstacles){
   if(box[3]>=door[6])continue
   const distance=sweepDistance(outline(box).map(([u,v])=>{
    const q=rotated(u-x,v-y,0,0,-angle)
    return [q[a-1]*dx,q[b-1]*dy]
   }))
   nearest=Math.min(nearest,distance)
   if(distance<r-.001)hits.add(box.owner?box.owner.type+' #'+(items.indexOf(box.owner)+1):box[0].split('/')[1])
  }
  return {door,x,y,dx,dy,r,angle,hits:[...hits],nearest}
 })
}

function passageAt(point){
 const [x,y]=point,spans=[[-Infinity,Infinity],[-Infinity,Infinity]]
 for(let b of M.B){
  if(b[3]>=2000||b[6]<=20)continue
  if(b[0].startsWith('房门/')&&b[3]!==0)continue
  if(b.owner?rug(b.owner)&&pref.hideRug:b[0].includes('移门')&&!walkVisible(b))continue
  if(inBox(b,x,y))return {blocked:b.owner?.type||b[0].split('/')[1]}
  for(let axis=0;axis<2;axis++){
   const span=spanAt(b,axis,point[1-axis])
   if(!span)continue
   let range=spans[axis]
   if(span[1]<point[axis])range[0]=Math.max(range[0],span[1])
   if(span[0]>point[axis])range[1]=Math.min(range[1],span[0])
  }
 }
 return {spans}
}
function drawChecks(){
 const {scale:s,x,y}=projection
 const report=$('passageReport')
 let message='尚未选择通道测点。',warning=false
 if(probe){
  const [px,py]=probe,{blocked,spans}=passageAt(probe)
  if(blocked){message='测点被'+blocked+'占用，请重选空地。';warning=true}
  else message=spans.map(([lo,hi],axis)=>{
   const width=hi-lo,label=axis?'南北':'东西'
   if(!Number.isFinite(width))return label+'缺少边界'
   const short=width<clearance
   if(short)warning=true
   measurementLine(axis?[px,lo]:[lo,py],axis?[px,hi]:[hi,py],label+' '+mm(width),short?'#a63d1c':'#155d75')
   return label+' '+mm(width)+' mm'+(short?' · 不足':' · 满足目标')
  }).join('　')
  message=(zoneAt(px,py)?.name||'墙边')+' · '+message
  pen.fillStyle=warning?'#a63d1c':'#155d75';pen.beginPath();pen.arc(x+px*s,y-py*s,4,0,2*PI);pen.fill()
 }
 if(report.textContent!==message)report.textContent=message
 report.classList.toggle('warn',warning)
 $('clearProbe').disabled=!probe
 checkDoors().forEach(({door,x:a,y:b,dx,dy,r,angle,hits,nearest},i)=>{
  let button=$('doorResults').children[i],selected=$('hingeDoor').selectedIndex===i
  let outside=door[0]==='房门/入户'&&dy>0
  let warn=hits.length>0||r<clearance||outside
  let status=door[0].slice(3)+' · '+mm(r)+' mm'+(r<clearance?' · 偏窄':'')+' · '+(hits.length?'受阻于 '+hits.join('、'):outside?'室外待复核':'未见干涉')
  if(hits.length)status+='（距门轴 '+mm(nearest)+' mm）'
  if(button.textContent!==status)button.textContent=status
  button.classList.toggle('warn',warn);button.classList.toggle('current',selected)
  button.setAttribute('aria-pressed',String(selected))
  pen.save();pen.translate(x+a*s,y-b*s);pen.rotate(-angle*PI/180);if(verticalDoor(door))pen.transform(0,-1,-1,0,0,0);pen.scale(dx,-dy)
  pen.fillStyle=warn?'#dc502335':'#13806f30';pen.strokeStyle=warn?'#a83413':'#126956';pen.lineWidth=selected?3:1.4
  pen.beginPath();pen.moveTo(0,0);pen.arc(0,0,r*s,0,PI/2);pen.closePath();pen.fill();pen.stroke()
  pen.fillStyle=pen.strokeStyle;pen.beginPath();pen.arc(0,0,3,0,PI*2);pen.fill();pen.restore()
 })
}
function syncDoorList(){
 const selected=$('hingeDoor').selectedOptions[0]?.text
 $('hingeDoor').replaceChildren();$('doorResults').replaceChildren()
 for(let [i,b] of doors.entries()){
 $('hingeDoor').add(new Option(b[0].slice(3),i))
 let button=document.createElement('button')
 button.onclick=()=>{$('hingeDoor').selectedIndex=i;$('hingeDoor').onchange()}
 $('doorResults').append(button)
}
 const index=doors.findIndex(b=>b[0].slice(3)===selected)
 if(index>=0)$('hingeDoor').selectedIndex=index
}
function syncChecks(){
 syncDoorList()
 const door=doors[$('hingeDoor').selectedIndex]
 $('hingeDoor').disabled=$('swingDoor').disabled=!door
 $('swingDoor').replaceChildren()
 if(door){
  const labels=swingOptions(door)
  $('swingDoor').add(new Option('推定 '+labels[defaultSwing(door)],'-1'))
  labels.forEach((label,i)=>$('swingDoor').add(new Option(label,i)))
  $('swingDoor').value=String(swings[door[0]]??-1)
 }
 $('editTip').textContent=$('roomChecks').open?'点空地测净宽 · 红色需复核 · 单位 mm':'拖动家具 · 碰墙自动停下 · 方向键微调'
}
$('roomChecks').ontoggle=()=>{syncChecks();paintBoard()}
function showAll(){
 editRoom=-1;$('zone').value='-1';paintBoard()
}
$('hingeDoor').onchange=()=>{syncChecks();showAll()}
$('swingDoor').onchange=e=>{
 const name=doors[$('hingeDoor').selectedIndex][0]
 if(+e.target.value<0)delete swings[name]
 else swings[name]=+e.target.value
 savePlan();syncChecks();paintBoard()
}
$('clearWidth').onchange=e=>{
 if(!e.target.reportValidity()){e.target.value=clearance;return}
 clearance=+e.target.value;savePlan();paintBoard()
}
$('allDoors').onclick=showAll
$('clearProbe').onclick=()=>{probe=null;savePlan();paintBoard()}

;
/* src/layout/spacing.js */
// Distances follow the same four plan directions as the wall schedule.
// Only project neighbours that overlap the selected piece in height.
function nearbyPieces(o){
 const z=elevation(o),top=z+dimensions(o)[2],boxes=[]
 const neighbors=dress.services?items:items.concat(serviceKits().map(k=>({type:k.type,x:k.x,y:k.y,lift:k.z,r:0})))
 for(const other of neighbors){
  if(other===o||rug(other)||o.group&&o.group===other.group||dependsOn(other,o)||dependsOn(o,other))continue
  const base=elevation(other),box=footprint(other)
  if(base>=top-.001||base+box[6]<=z+.001)continue
  box.owner=other
  boxes.push(box)
 }
 return boxes
}
let lastClearances
function pieceGaps(o){
 if(lastClearances?.model===M.B&&lastClearances.piece===o)return lastClearances.gaps
 const walls=wallDistances(o),others=directionalGaps(o,nearbyPieces(o))
 const gaps=[]
 for(const [kind,rows] of [['wall',walls],['piece',others]])rows.forEach((g,i)=>{
  if(!g.from||kind==='piece'&&g.gap>=(walls[i].gap??Infinity))return
  const name=kind==='wall'?g.box[0].slice(3):g.box.owner.type
  gaps.push({...g,kind,name,id:kind+'-'+i})
 })
 lastClearances={model:M.B,piece:o,gaps}
 return gaps
}

// Sweeping a convex rectangle along a vector covers the start/end shapes
// and the parallelograms traced by the leading edges. Final pose checks
// alone miss thin walls when a large numeric change jumps across them.
function pathBlocked(box,dx,dy,obstacles){
 const ring=outline(box)
 for(let i=0;i<4;i++){
  const a=ring[i],b=ring[(i+1)%4]
  if((b[0]-a[0])*dy-(b[1]-a[1])*dx>=0)continue
  const sweep=orientedBox(box,[b,a,[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy]])
  if(obstacles.some(q=>collides(sweep,q)))return true
 }
 return false
}
function adjustGap(o,g,value){
 const delta=g.sign*(g.gap-value),dx=g.axis?0:delta,dy=g.axis?delta:0
 const all=batchRows(),rows=all.filter(r=>o.group?r.p.group===o.group:r.p===o)
 const work=payload(rows,all),moving=new Set(work.map(r=>r.p))
 for(const row of work){
  const obs=obstacleList(row.p).filter(b=>!moving.has(b.owner)&&!(row.e&&b.accessory===row.e.id))
  const boxes=row.e?[row.box]:solids(row.p)
  if(boxes.some(b=>pathBlocked(b,dx,dy,obs)))return {error:'移动路径有障碍，无法穿过墙体或其他物件。'}
 }
 const verify=()=>{
  const next=pieceGaps(o).find(q=>q.id===g.id)
  const ref=g.box.owner
  if(!next||next.name!==g.name||ref&&items.includes(ref)&&next.box.owner!==ref||Math.abs(next.gap-value)>.01)
   return '净距受吸附或其他物件限制'
  return ''
 }
 return batchTransform(new Set(rows.map(r=>r.id)),dx,dy,0,false,false,{verify})
}

function resizeProposal(t,length,snap){
 const {o,axis,sign,size,obs}=t
 const current=size[axis],max=axis===2?2800:14045
 let value=clamp(Math.round(length),1,max),label=''
 const direction=rotated(axis===0?sign:0,axis===1?sign:0,0,0,o.r*90)
 const [ux,uy]=direction
 if(snap){
  // Align the moving face, not the centre. Compare only parallel faces
  // whose lateral spans overlap. Keep a small screen-independent tolerance.
  let best=21
  const test=(n,name)=>{
   const error=Math.abs(n-length)
   if(n>=1&&n<=max&&error<best){value=n;best=error;label=name}
  }
  for(const b of t.references){
   const ring=outline(b)
   if(axis===2){
    if(b.owner&&Math.hypot(b.owner.x-o.x,b.owner.y-o.y)<3000)
     test(elevation(b.owner)+b[6]-elevation(o),'顶面平齐')
    continue
   }
   const side=ring.map(([x,y])=>(x-o.x)*uy-(y-o.y)*ux)
   if(Math.min(...side)>size[1-axis]/2+100||Math.max(...side)<-size[1-axis]/2-100)continue
   const ext=ring.map(([x,y])=>(x-o.x)*ux+(y-o.y)*uy)
   for(let i=0;i<4;i++)if(Math.abs(ext[i]-ext[(i+1)%4])<.01)
    test(ext[i]+current/2,b.owner?'对齐 '+b.owner.type:'贴墙')
  }
  if(!label)value=clamp(Math.round(length/5)*5,1,max)
 }
 const next=size.slice()
 next[axis]=value
 const x=o.x+ux*(value-current)/2,y=o.y+uy*(value-current)/2
 const candidate={...o,x,y,size:next},box=footprint(candidate)
 box[3]=elevation(candidate);box[6]+=box[3]
 const blocked=box[6]>2800.001||!allowed(candidate,obs)
 return {value,size:next,box,anchor:{x,y,snap},label,blocked}
}

;
/* src/layout/board.js */
function frame(){
 let r=destinations()[editRoom]?.[1]
 let box=r?[r[1]-320,r[2]-320,r[4]+320,r[5]+320]:[-80,-80,14130,10500]
 let w=board.clientWidth,h=board.clientHeight
 let scale=Math.min((w-18)/(box[2]-box[0]),(h-42)/(box[3]-box[1]))
 const {k,x,y}=planView(board)
 return {scale:scale*k,x:(w/2-(box[0]+box[2])/2*scale)*k+x*w,y:(h/2-10+(box[1]+box[3])/2*scale)*k+y*h}
}
function paintBoard(){
 if(!editing||!board.clientWidth||!board.clientHeight)return
 let d=Math.min(devicePixelRatio,2),w=Math.round(board.clientWidth*d),h=Math.round(board.clientHeight*d)
 if(board.width!==w||board.height!==h){board.width=w;board.height=h}
 let {scale:s,x,y}=projection=frame()
 pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h)
 function rect(a,b,u,v,color,line,lw=1){
  let left=x+a*s,top=y-v*s,W=(u-a)*s,H=(v-b)*s
  if(color){pen.fillStyle=color;pen.fillRect(left,top,W,H)}
  if(line){pen.strokeStyle=line;pen.lineWidth=lw;pen.strokeRect(left,top,W,H)}
 }
 for(let [n,a,b,z,u,v,,m] of fixed){
  if(z<0&&!zoneKey(n))rect(a,b,u,v,surfaces[n]?surfaceLook(n).color:M.P[m])
 }
 function paintFoot(box,color,line,width=1){
  pen.save();pen.translate(x,y);pen.scale(s,-s);traceBox(pen,box)
  if(color){pen.fillStyle=color;pen.fill()}
  if(line){pen.strokeStyle=line;pen.lineWidth=width/s;pen.stroke()}
  pen.restore()
 }
 for(const box of fixed)if(box.patch)paintFoot(box,surfaceLook(box[0]).color)
 for(const box of fixed)if(box[7]===26)paintFoot(box,surfaceLook(box[0]).color)
 for(const box of M.B){
  if(box.owner||box.patch)continue
  const [n,a,b,z,u,v]=box
  if(z<0||z>=2000||n.startsWith('灯具/')||n.startsWith('房门/'))continue
  if(box.quad){paintFoot(box,n.startsWith('墙体/')?'#405650':'#81b6bf');continue}
  if(n.startsWith('墙体/'))rect(a,b,u,v,'#405650')
  else if(n.startsWith('玻璃/'))rect(a,b,u,v,'#81b6bf','#81b6bf')
  else if(!n.includes('移门'))rect(a,b,u,v,'#a1ada5','#87968e')
 }
 for(let {o,boxes} of [...placed].sort((a,b)=>+rug(b.o)-+rug(a.o))){
  if(!boxes.length)continue
  let [a,b,u,v]=foot(o)
  paintFoot(footprint(o),baseColor(o),'#827663')
  for(const box of boxes)paintFoot(box,M.P[box[7]],'#36251128',.6)
  if(o===focusPiece)paintFoot(footprint(o),'#1cb39930','#007b68',2.5)
  let label=o.type.replace('家具/',''),len=Math.min(12,(u-a)*s/label.length)
  if(!measurements.objectDims&&len>=8&&(v-b)*s>14){
   pen.font='600 '+len+'px system-ui';pen.textAlign='center';pen.textBaseline='middle'
   pen.fillStyle=o===focusPiece?'#075f50':'#ffffffda'
   let px=x+o.x*s,py=y-o.y*s
   pen.fillRect(px-len*label.length/2-2,py-8,len*label.length+4,16)
   pen.fillStyle=o===focusPiece?'white':'#283c36';pen.fillText(label,px,py)
  }
 }
 if(focusPiece){
  paintFoot(footprint(focusPiece),null,'#057665',2.5)
  for(const {p,id} of mountedObjects()){
   if(!id||!dependsOn(p,focusPiece))continue
   const m=p.mount,host=items[m.host],[a,b]=dimensions(host)
   const [u,v]=rotated(m.u*a,m.v*b,0,0,host.r*90)
   paintFoot(decorBox({...p,x:host.x+u,y:host.y+v},accessories.get(id)),'#e6ffefbd','#007b68',1.5)
  }
 }
 if(dress.utilities?.length){
  pen.save();pen.translate(x,y);pen.scale(s,-s)
  for(const line of dress.utilities)markUtility(pen,line,false)
  pen.restore()
 }
 const occupied=[]
 sizeLabels(pen,(a,b)=>[x+a*s,y-b*s],w/d,h/d,1,-1,occupied,focusPiece)
 if($('roomChecks').open){
  drawChecks()
  if(focusPiece&&!probe){
   pen.save()
   const ruler=dimensionLayer(pen,w/d,h/d,1,occupied,false)
   for(const gap of wallDistances(focusPiece)){
    if(!gap.from||gap.gap<.01)continue
    const project=([a,b])=>[x+a*s,y-b*s],label=()=>{}
    label.gap=gap.label+' '+gapMM(gap.gap)+' mm'
    ;[12,-12,34,-34].some(k=>ruler.span(project(gap.from),project(gap.to),gap.gap,k,false,label))
   }
   pen.restore()
  }
 }
 pen.fillStyle='#36544e';pen.font='12px system-ui';pen.textAlign='left';pen.fillText('↑ 北',12,17)
}
$('hideTones').innerHTML=hides.map((c,i)=>'<button style="flex:1;padding:5px 0;background:'+c+';color:'+(i===0||i===4?'white':'#282522')+'" data-hide="'+i+'">'+(i+1)+'号色</button>').join('')
$('hideTones').onclick=e=>{let i=e.target.dataset.hide;if(i!=null)edit(o=>{o.tint=hides[i];o.mat=3})}
function info(){
 let o=focusPiece
 if(o){
  const h=dimensions(o)[2]
  $('pieceSize').textContent=dimensions(o).map(mm).join(' × ')+' mm　'+ +(o.r*90).toFixed(4)+'°'+
   (o.type===studyDesk&&h>=1490&&h<=1700?' · 桌高 '+mm(h-850)+' mm':o.type===studyChair&&h>=790&&h<=990?' · 座高 '+mm(h-440)+' mm':'')+
   (o.type===gaming&&h>=1190&&h<=1270?' · 座高 '+mm(h-750)+' mm':'')
 }
 $('wallGaps').textContent=o?gapSummary(o):''
 $('fitNotice').textContent=fitWarning(o)||(dress.utilities?.length?'未发现安装干涉':'未录入管线，点击上方设置')
 $('editStatus').textContent=hoverMsg||(o?'中心坐标 '+Math.round(o.x)+' / '+Math.round(o.y)+' mm · '+(o.lift?'台面 '+mm(o.lift)+' mm':wallAppliance(o.type)?'底高 '+mm(elevation(o))+' mm':elevation(o)?'地毯上':'落地'):'从下方目录添加家具')
}
function refresh(msg='',moved=false){
 if(studio&&directNet){applyPieces();return}
 hoverMsg=msg
 applyPieces()
 let o=focusPiece
 syncItemMount(o)
 $('resizePiece').textContent=cabinetTypes[o?.type]?'设计分格与尺寸':wallAppliance(o?.type)?'调整墙面与高度':'编辑尺寸与材质'
 stripControls($('boardStrip'),o)
 $('undoPiece').disabled=!undo.length;$('redoPiece').disabled=!redo.length
 if(moved){
  let option=$('pieceList').selectedOptions[0],label=pieceName(o)
  if(option.textContent!==label)option.textContent=label
  syncPlace('move',o);info();queueBoard();return
 }
 serviceOptions()
 $('deletePiece').textContent=o?deleteLabel(o):'删除'
 $('pieceList').innerHTML=items.map((q,i)=>'<option value="'+i+'">'+pieceName(q)+'</option>').join('')
 $('pieceList').value=String(items.indexOf(o))
 for(let id of ['moveDegrees','moveAngle','moveRoom','placePiece','resizePiece','spinPiece','copyPiece','deletePiece','clearPiece','finishPiece','tintPiece','moveLeft','moveRight','moveUp','moveDown'])$(id).disabled=!o
 $('pieceSize').textContent=o?'':'在图上点击家具，或从列表选择'
 $('hideCard').hidden=o?.type!=='沙发'
 showProductSpec('productSpec',o?.type)
 if(o){syncPlace('move',o);$('tintPiece').value=baseColor(o);$('finishPiece').selectedIndex=o.mat}
 info();paintBoard()
}
function syncItemMount(o){
 $('itemLine').hidden=!o
 if(!o)return
 const n=mountedObjects().filter(({p})=>dependsOn(p,o)).length
 $('itemMount').textContent=(o.group?'组 '+o.group+' · ':'')+mountLabel(o.mount)+(n?' · 承托 '+n+' 件':'')
 $('itemLine').toggleAttribute('data-lost',!!o.mount?.lost)
 $('attachItem').textContent=o.mount&&!o.mount.lost?'解除关联':'吸附关联'
}
$('attachItem').onclick=()=>edit(o=>{
 if(o.mount&&!o.mount.lost){
  delete o.mount;hoverMsg='已解除关联，保留当前位置';return
 }
 const fit=furnitureSeat(o,o.x,o.y,true,obstacleList(o))
 if(fit.issue){refresh(fit.issue);return}
 moveFurniture(o,fit.candidate);hoverMsg=mountLabel(o.mount)
})
function restore(from,to){
 if(!from.length||gesture)return
 const index=items.indexOf(focusPiece),before=copyState()
 restoreObjects(from.at(-1))
 const issue=followSurfaces()
 if(issue){
  restoreObjects(before);focusPiece=items[index]
  if(batch.open)batchPanel(issue,true)
  else refresh(issue+'，无法恢复')
  return
 }
 to.push(before);from.pop()
 if(items[index]&&items[index].type===focusPiece?.type)focusPiece=items[index]
 else focusPiece=items.find(o=>roomOf(o)===editRoom&&!rug(o))||items[0]
 if(editor.open){
  if(focusPiece)followRoom(focusPiece)
  refresh()
 }
 const saved=savePlan()
 if(batch.open){
  if(libraryPanel.open)refreshDecor('')
  if(active)build();else draw()
  editPath=[];selection.clear();batchPanel(saved?'已恢复并保存':'已恢复，保存失败，请备份')
 }
}
function edit(fn,moved=false){
 if(!focusPiece||gesture)return
 let before=copyState();hoverMsg="";fn(focusPiece)
 if(before!==copyState()){
  const error=confirmMove(before)
  if(!error)savePlan()
  refresh(error||hoverMsg,moved&&!error)
 }
 else if(moved)info()
}
// Leave unedited v1 plans and all their original item indices intact.

;
/* src/layout/services.js */
function appendServices(list){
 const units=new Map()
 for(const {x,y,type} of list){
  const o={type,x,y,r:0,mat:0,tint:null}
  items.push(o);units.set(type,o)
 }
 for(const [name,host] of Object.entries(serviceHosts)){
  const o=units.get(name),owner=units.get(host)
  if(!o)continue
  o.lift=kit.get(name).z;o.mount=tableLink(o,{owner})
 }
 dress.services=true
}
function stageServices(){
 const list=serviceKits()
 if(items.length+list.length>200){
  alert('启用厨卫编辑需要 '+list.length+' 个家具名额，请先减少家具数量。')
  return false
 }
 appendServices(list)
 applyPieces()
 return true
}
function enableServices(){
 if(dress.services)return true
 const before=copyState()
 if(!stageServices())return false
 checkpoint(before)
 savePlan()
 return true
}
function serviceFromHit(name){
 if(!enableServices())return null
 return items.find(o=>o.type===name)
}
function serviceTurn(type){
 if(/坐便器|西橱柜|公卫洗手台/.test(type))return 1
 return type==='南橱柜'||type==='洗衣机'?2:0
}
const serviceProducts=[smartmi,fridge,vanity,...Object.values(fittingNames),wallHood]
function isService(o){return o&&(kit.get(o.type)?.service||serviceProducts.includes(o.type))}
const catalog=$('serviceCatalog')
catalog.replaceChildren(...[...serviceProducts,...serviceKits().map(k=>k.type)].map(type=>new Option(type,type)))
$('addService').onclick=()=>addPiece(catalog.value)
$('replaceService').onclick=()=>placeService(catalog.value,true)
function catalogOptions(type){
 const product=products.get(type),selected=$('pieceType').value===type,options={}
 if(product?.sizes)options.size=product.sizes[selected?+$('seriesSize').value:0].slice()
 if(selected&&product?.tones)options.tint=$('fridgeTone').value
 return options
}
function fitCounter(o,owner,obs,previous){
 const model=kit.get(o.type)
 const [w,d]=dimensions(owner),axis=w>d?0:1
 const [x,y]=previous?[previous.x,previous.y]:
  model.service&&owner.type===serviceHosts[o.type]?position(owner,model.x,model.y):[owner.x,owner.y]
 for(const turn of previous?[previous.r-owner.r]:[0,1,3]){
  o.r=wrapAngle((owner.r+turn)*90)/90
  for(let i=0;i<=Math.ceil(Math.max(w,d)/25);i++){
   const [a,b]=rotated((i%2?1:-1)*Math.ceil(i/2)*50,0,0,0,(owner.r+axis)*90)
   o.x=x+a;o.y=y+b
   const seat=tableSeat(footprint(o),o,50,owner)
   if(!seat)continue
   o.x+=seat.dx;o.y+=seat.dy;o.lift=seat.z
   if(!allowed(o,obs))continue
   o.mount=tableLink(o,seat)
   return true
  }
 }
 return false
}
function placeService(type,replace){
 const old=replace?focusPiece:null
 if(replace&&!isService(old))return
 if(old?.type===type)return refresh('请选择另一款厨卫配套')
 if(!enableServices())return
 if(!replace&&items.length>=200)return refresh('当前方案最多容纳 200 件家具')
 const before=copyState(),index=items.indexOf(old)
 const model=kit.get(type),o={type,x:model.x,y:model.y,r:0,mat:0,tint:null,...catalogOptions(type)}
 const obs=obstacleList(old||o)
 if(old){
  if(!!old.lift!==!!serviceHosts[type])return refresh('台面配件与独立设备请分别替换')
  if(old.group){o.group=old.group;if(old.inside)o.inside=old.inside.slice()}
  // Keep the rear installation plane when switching between side- and front-facing toilets.
  const turn=serviceTurn(old.type),side=serviceTurn(type)
  o.r=wrapAngle((old.r+turn-side)*90)/90
  const offset=dimensions(o)[1-side%2]-dimensions(old)[1-turn%2]
  const [dx,dy]=rotated(0,-offset/2,0,0,(old.r+turn)*90)
  o.x=old.x;o.y=old.y
  if(old.lift)o.lift=old.lift
  if(type===fittingNames.Bowl&&old.mount?.kind==='table'){
   if(!fitCounter(o,items[old.mount.host],obs,old))return refresh('原台面放不下水槽，请先腾出空间')
  }else if(!allowed(o,obs)){o.x+=dx;o.y+=dy}
  if(!allowed(o,obs))return refresh('新型号放不下，请先腾出安装空间')
  if(old.mount?.kind==='table')o.mount=tableLink(o,{owner:items[old.mount.host]})
  else if(old.mount?.kind==='wall'){
   o.mount={...old.mount,turn:wrapAngle(old.mount.turn+90*(o.r-old.r))}
  }
  else if(old.mount)o.mount={kind:'floor'}
  items[index]=o
  for(const u of dress.utilities||[])if(u.link?.host===index)u.link.name=type
  for(const q of planObjects(items,dress))if(q?.mount?.kind==='table'&&q.mount.host===index)q.mount.name=type
 }else{
  const hosts=items.filter(h=>isService(h)&&/橱柜|洗手台/.test(h.type)&&(editRoom<0||roomOf(h)===editRoom))
  hosts.sort((a,b)=>+(b.type===serviceHosts[type])-+(a.type===serviceHosts[type]))
  for(const owner of hosts)if(fitCounter(o,owner,obs))break
  if(!o.mount)return refresh('没有可用台面，请切换房间或先放置合适的橱柜、洗手台')
  items.push(o)
 }
 focusPiece=o
 const issue=confirmMove(before)
 if(issue)return refresh(issue)
 followRoom(o)
 refresh((replace?'已替换为 ':'已添加 ')+type)
 savePlan()
}
function serviceOptions(){
 const field=$('serviceList')
 $('replaceService').disabled=!isService(focusPiece)
 const models=dress.services?[]:serviceKits()
 const list=items.filter(isService)
 field.replaceChildren(new Option('厨卫配套 · '+(models.length+list.length)+' 件',''),
  ...models.map(k=>new Option(k.type,k.type)),...list.map(o=>new Option(o.type+' · #'+(items.indexOf(o)+1),items.indexOf(o))))
 if(isService(focusPiece))field.value=String(items.indexOf(focusPiece))
}
$('serviceList').onchange=e=>{
 const id=e.target.value
 if(!id)return
 const o=kit.has(id)?serviceFromHit(id):items[+id]
 if(!o)return
 focusPiece=o
 followRoom(o)
 const parts=integralParts(o)
 refresh(parts.length?'随柜体移动和删除 · '+parts.map(p=>p.type).join('、')+'。可先单独移开。':'已选 '+o.type+' · 可拖动、微调或删除。可选择新型号替换。')
}

function pickZone(j){
 planView(board).reset?.()
 editRoom=j;$('zone').value=String(j)
 focusPiece=items.find(o=>roomOf(o)===j&&!rug(o))||(j===-1?items.find(o=>!rug(o)):null)
 refresh()
}
function placeOnWall(o,room,obs,face){
 const [w,d,h]=dimensions(o),base=elevation(o),requested=o.r
 for(const [host] of currentWalls)for(let side=0;side<4;side++){
  if(face&&face!==host+':'+side)continue
  const f=edgeFrame(host,side)
  if(!f||f.len<w||f.h<base+h)continue
  const r=wrapAngle(f.angle)/90
  if(requested&&Math.abs(requested-r)>.001)continue
  for(let u=w/2;u<=f.len-w/2;u+=80){
   o.x=f.x+u*f.tx+d*f.ty/2;o.y=f.y+u*f.ty-d*f.tx/2
   if(roomOf(o)!==room)continue
   o.r=r
   if(!allowed(o,obs)||!faceSeat(footprint(o),base,h,false,.1,host))continue
   o.mount=wallLink(o,{host,side,name:host.slice(3)})
   return true
  }
 }
 o.r=requested
 return false
}
function addPiece(type,src,initial){
 if(!src&&serviceHosts[type])return placeService(type,false)
 if(kit.get(type)?.service&&!enableServices())return
 if(items.length>=200)return refresh('当前方案最多容纳 200 件家具')
 if(!src&&!$('addAngle').reportValidity())return
 let o={type,x:0,y:0,r:src?.r??wrapAngle(+$('addAngle').value)/90,mat:src?.mat||0,tint:src?.tint||null,...(src?.size?{size:src.size.slice()}:{})}
 if(!src)Object.assign(o,catalogOptions(type),initial)
 if(!src&&cabinetTypes[type])o.mat=1
 if(src?.cabinet)o.cabinet=structuredClone(src.cabinet)
 if(src?.hang!=null)o.hang=src.hang
 if(src?.rests!=null)o.rests=src.rests
 if(src?.recline)o.recline=src.recline.slice()
 if(src?.presets?.some(p=>!p.linked))o.presets=structuredClone(src.presets.filter(p=>!p.linked))
 if(src?.memories)o.memories=structuredClone(src.memories)
 if(src?.strip!=null)o.strip=src.strip
 const paired=!src&&type===studyDesk&&$('withChair').checked
 if(paired&&items.length>198)return refresh('桌椅组合需要两个空位')
 function chairPose(){
  const [a,b]=turnVec(0,-690,o.r)
  return {type:studyChair,x:o.x+a,y:o.y+b,r:(o.r+2)%4,mat:0,tint:null}
 }
 let obs=obstacleList(o),found=false
 const home=kit.get(type)
 if(home.service&&!src&&(editRoom<0||editRoom===roomOf(home))){
  o.x=home.x;o.y=home.y;found=allowed(o,obs)
 }
 let order=editRoom<0?[...new Set([src?roomOf(src):10,10,9,7,11,0,2,8,12,5,4,1,3,6,13,14])]:[editRoom]
 const list=destinations()
 if(zoneMode()&&editRoom<0)order=[...new Set([src?roomOf(src):roomOf({x:X,y:Y}),...list.keys()])]
 if(editRoom<0&&!src&&(Object.values(fittingNames).includes(type)||wallAppliance(type)||cabinetTypes[type])){
  const preferred=type===fittingNames.Rain?/卫/:type===wallTV?/客厅/:type==='定制衣柜'?/卧/:type==='定制书柜'?/工作室|书房/:/厨房/
  order.sort((a,b)=>+preferred.test(list[b][0])-+preferred.test(list[a][0]))
 }
 outer:for(let j of order){
  if(found)break
  if(products.get(type)?.wall){
   found=placeOnWall(o,j,obs)
   if(found)break
   continue
  }
  let [,x,y,,u,v]=list[j][1]
  let cx=src&&roomOf(src)===j?src.x:(x+u)/2,cy=src&&roomOf(src)===j?src.y:(y+v)/2
  let pts=[]
  for(let a=x+50;a<=u;a+=80)for(let b=y+50;b<=v;b+=80)pts.push([a,b,(a-cx)**2+(b-cy)**2])
  pts.sort((a,b)=>a[2]-b[2])
  for(let r of o.r||src?[o.r]:[0,1]){
   o.r=r
   for(let [a,b] of pts){
    if(zoneMode()&&zoneAt(a,b)!==zones[j])continue
    o.x=a;o.y=b
    if(products.has(type)&&items.some(q=>!rug(q)&&overlap(foot(o),foot(q))))continue
    if(allowed(o,obs)&&(!paired||allowed(chairPose(),obs))&&!fixed.some(b=>b[0].startsWith('房门/')&&overlap(foot(o),[b[1],b[2]-160,b[4],b[5]+160]))){found=true;break outer}
   }
  }
 }
 if(!found)return refresh('该区域空间不足，请换房间或移开其他家具')
 const before=copyState(),hidden=pref.hideRug
 if(snapEnabled&&!o.mount)o.mount={kind:'floor'}
 items.push(o)
 if(paired){
  o.group=groupAllocator()()
  items.push({...chairPose(),group:o.group})
 }
 if(rug(o))pref.hideRug=false
 const issue=confirmMove(before,o)
 if(issue){pref.hideRug=hidden;refresh(issue);return}
 focusPiece=o
 refresh('已添加 '+type);savePlan()
}

;
/* src/layout/gestures.js */
function pointer(e){
 let b=board.getBoundingClientRect(),p=projection
 return [(e.clientX-b.left-p.x)/p.scale,(p.y-e.clientY+b.top)/p.scale]
}
board.onpointerdown=e=>{
 if(gesture||!projection||e.button>0)return
 let [x,y]=pointer(e)
 if(!dress.services&&fixed.some(b=>b.service&&inBox(b,x,y))&&!enableServices())return
 if($('roomChecks').open&&getRoom(x,y)>=0&&!items.some(q=>!rug(q)&&overlap(foot(q),[x,y,x,y]))){
  probe=[x,y];savePlan();paintBoard();return
 }
 let o=items.filter(q=>inBox(footprint(q),x,y)).reverse().sort(topFirst)[0]
 if(!o)return
 if(e.shiftKey){openBatch('f'+items.indexOf(o));return}
 if(o.group){
  board.setPointerCapture(e.pointerId)
  focusPiece=o
  gesture={id:e.pointerId,x,y,team:groupIds('f'+items.indexOf(o))}
  refresh();return
 }
 board.setPointerCapture(e.pointerId)
 focusPiece=o;gesture={axes:anchors({o}),id:e.pointerId,x:x-o.x,y:y-o.y,state:copyState(),obs:obstacleList(o)}
 refresh()
}
board.onpointermove=e=>{
 if(!gesture||gesture.id!==e.pointerId)return
 let [x,y]=pointer(e)
 if(gesture.team){
  const t=gesture,rows=batchRows().filter(r=>t.team.has(r.id))
  const snap=snapEnabled&&!e.altKey
  const [dx,dy]=snap?snapBatch(rows,mm(x-t.x),mm(y-t.y)):[mm(x-t.x),mm(y-t.y)]
  if(Math.hypot(x-t.x,y-t.y)<40)return
  t.move={dx,dy,snap}
  paintBoard()
  pen.save()
  pen.setTransform(board.width/board.clientWidth,0,0,board.height/board.clientHeight,0,0)
  pen.strokeStyle='#006044';pen.lineWidth=2;pen.setLineDash([6,4])
  for(const box of transformedBoxes(rows,dx,dy,0)){
   pen.beginPath()
   for(const [a,b] of outline(box))pen.lineTo(projection.x+a*projection.scale,projection.y-b*projection.scale)
   pen.closePath();pen.stroke()
  }
  pen.restore()
  $('editStatus').textContent=rows.length+' 件 · '+mm(dx)+' / '+mm(dy)+' mm'
  return
 }
 const o=focusPiece,delta=[x-gesture.x-o.x,y-gesture.y-o.y]
 const fit=dragSeat(o,footprint(o),delta,snapEnabled&&!e.altKey,gesture)
 if(fit.issue){
  hoverMsg=fit.issue+' · 保留上次有效位置'
 }else{
  moveFurniture(o,fit.candidate);hoverMsg=fit.label
 }
 queueBoard()
}
board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
 if(!gesture||gesture.id!==e.pointerId)return
 if(gesture.team){
  const t=gesture
  gesture=null
  if(e.type!=='pointerup')return refresh('已取消')
  if(!t.move)return openBatch('f'+items.indexOf(focusPiece))
  return moveTeam(t.move.dx,t.move.dy,0,t.move.snap)
 }
 if(e.type!=='pointerup'){
  const index=items.indexOf(focusPiece)
  restoreObjects(gesture.state);focusPiece=items[index];hoverMsg='已取消'
 }else if(copyState()!==gesture.state){
  const error=confirmMove(gesture.state)
  if(error)hoverMsg=error
  else savePlan()
 }
 cancelAnimationFrame(boardFrame);boardFrame=0;gesture=null;refresh(hoverMsg)
}
$('zone').onchange=e=>pickZone(+e.target.value)
$('pieceList').onchange=e=>{
 focusPiece=items[+e.target.value]
 followRoom(focusPiece)
 refresh()
}
$('addPiece').onclick=()=>addPiece($('pieceType').value)
function moveTeam(dx,dy,angle,snap=snapEnabled){
 const ids=groupIds('f'+items.indexOf(focusPiece))
 const result=batchTransform(ids,dx,dy,angle,false,snap)
 if(!result.error)followRoom(focusPiece)
 refresh(result.error||result.text)
}
$('copyPiece').onclick=()=>focusPiece.group?openBatch('f'+items.indexOf(focusPiece)):addPiece(focusPiece.type,focusPiece)
$('deletePiece').onclick=()=>edit(o=>{removeHost(o);focusPiece=items.find(q=>roomOf(q)===roomOf(o))||null})
$('undoPiece').onclick=()=>restore(undo,redo)
$('redoPiece').onclick=()=>restore(redo,undo)
$('resetPieces').onclick=()=>{
 const before=copyState(),index=items.indexOf(focusPiece)
 for(const p of planObjects([],dress))if(p?.mount?.kind==='table'){p.mount={kind:'floor'};p.z=0}
 delete dress.services
 items=defaults()
 for(const u of dress.utilities||[])delete u.link
 const issue=confirmMove(before)
 if(issue){focusPiece=items[index];refresh(issue);return}
 chairOut=false;pickZone(editRoom);savePlan()
}
$('placePiece').onclick=()=>focusPiece?.group?
 $('moveDegrees').reportValidity()&&(roomOf(focusPiece)===+$('moveRoom').value?
 moveTeam(0,0,+$('moveDegrees').value-focusPiece.r*90):openBatch('f'+items.indexOf(focusPiece))):edit(o=>{
 if(!$('moveDegrees').reportValidity())return
 const {candidate,error}=placeCandidate(o,'move',o.size)
 if(error){$('editStatus').textContent=error;return}
 moveFurniture(o,candidate);o.r=candidate.r;followRoom(o)
 hoverMsg='已放置到'+destinations()[roomOf(o)][0]+' · '+ +(o.r*90).toFixed(4)+'°'
})
$('spinPiece').onclick=()=>focusPiece?.group?moveTeam(0,0,90):edit(o=>{
 let prev=o.r;o.r=(prev+1)%4
 if(o.mount&&o.mount.kind!=='floor'){
  o.mount.turn=wrapAngle(o.mount.turn+90)
  return
 }
 if(!allowed(o,obstacleList(o))){o.r=prev;refresh('旋转后会碰撞，请先移到空地')}
})
$('finishPiece').onchange=e=>edit(o=>o.mat=e.target.selectedIndex)
$('tintPiece').oninput=e=>edit(o=>o.tint=e.target.value)
$('clearPiece').onclick=()=>edit(o=>{o.mat=0;o.tint=null})
const tones=['#ede5d4','#c69e70','#804b33','#617d6a','#526a82','#c78266','#424544','#202328']
$('swatches').innerHTML=tones.map(c=>'<button style="background:'+c+'" title="'+c+'" aria-label="'+c+'"></button>').join('')
$('swatches').onclick=e=>{if(tones.includes(e.target.title))edit(o=>o.tint=e.target.title)}
for(let [key,dx,dy] of [['Left',-1,0],['Right',1,0],['Up',0,1],['Down',0,-1]]){
 $('move'+key).onclick=()=>focusPiece?.group?
  $('stepPiece').reportValidity()&&moveTeam(dx*+$('stepPiece').value,dy*+$('stepPiece').value,0):edit(o=>{
  let input=$('stepPiece')
  if(!input.reportValidity())return
  let step=+input.value,x=o.x,y=o.y
  moveTo(o,x+dx*step,y+dy*step,obstacleList(o))
  if(o.mount&&(x!==o.x||y!==o.y)){
   if(o.mount.kind==='table')o.mount=tableLink(o,tableSeat(footprint(o),o,.01))
   if(o.mount?.kind==='wall'){
    const wall=faceSeat(footprint(o),0,dimensions(o)[2],false,.1)
    o.mount=wall?wallLink(o,wall):{kind:'floor'}
   }
  }
  if(hoverMsg){
   hoverMsg='遇阻，实际向'+({Left:'西',Right:'东',Up:'北',Down:'南'})[key]+'移动 '+Number(Math.hypot(o.x-x,o.y-y).toFixed(2))+' mm'
  }
 },true)
}
editor.onkeydown=e=>{
 if(['SELECT','INPUT'].includes(e.target.tagName)||properties.open)return
 if(e.key.startsWith('Arrow')){e.preventDefault();$('move'+e.key.slice(5)).click()}
 if(e.key==='Delete')$('deletePiece').click()
 if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();$('undoPiece').click()}
}
window.addEventListener('resize',paintBoard)
function sceneDress(){
 const copy={...dress}
 delete copy.utilities;delete copy.install
 return copy
}
const finishCuts=()=>JSON.stringify(dress.utilities?.filter(u=>u.track).map(u=>[channels(u),u.groove])||[])
let beforeCuts
function layoutState(){return JSON.stringify([items,sceneDress(),pref.hideRug])}
function openLayout(){
 $('clearWidth').value=clearance
 release();$('opts').hidden=$('finishes').hidden=true
 roomOptions($('zone'))
 $('pieceType').replaceChildren(...[...products.keys(),...[...kit.keys()].filter(t=>!products.has(t))].filter(t=>!cabinetTypes[t]&&t!==wallTV&&t!==wallHood).map(t=>new Option(t,t)))
 $('pieceType').onchange=()=>{
  const type=$('pieceType').value
  seriesOptions(type,$('seriesSize'))
  $('deskPair').hidden=type!==studyDesk
  const tones=Object.entries(products.get(type)?.tones||{})
  $('fridgeTone').replaceChildren(...tones.map(([label,color])=>new Option(label,color)))
  $('fridgeTone').hidden=!tones.length
  previewChoice()
  showProductSpec('catalogSpec',type)
 }
 $('pieceType').value='餐椅1'
 $('pieceType').onchange()
 beforeCuts=finishCuts();beforeEdit=layoutState();editing=true
 if(studio&&directNet){
  focusPiece=items.find(o=>!rug(o)&&(!active||roomOf(o)===roomOf({x:X,y:Y})))
  return
 }
 syncChecks();editor.showModal();pickZone(active?roomOf({x:X,y:Y}):-1)
 requestAnimationFrame(paintBoard)
}
$('arrangePlan').onclick=$('arrangeTour').onclick=openLayout
$('finishEdit').onclick=()=>editor.close()
editor.onclose=()=>{
 editing=false;gesture=null
 cancelAnimationFrame(boardFrame);boardFrame=0
 if(beforeEdit===layoutState()){
  if(active&&beforeCuts!==finishCuts())build()
  return
 }
 $('fur').checked=$('wf').checked=true;savePlan()
 palette(theme)
 if(active){build();if(!free(X,Y)&&!warp(X,Y))go(0)}
 else draw()
}

;
/* src/lighting/annual.js */
function computeYear({site,sky,panes,casters,cols,rows,pitch}){
 const project=projector(cols,rows,pitch,pitch/2)
 const beam=new Float32Array(cols*rows)
 const months=Array.from({length:12},()=>new Float32Array(beam.length*2))
 const year=Number(site.date.slice(0,4)),start=Date.UTC(year,0,1),end=Date.UTC(year+1,0,1)
 const solids=casters.concat(neighbors(sky))
 for(let date=start;date<end;date+=86400000){
  const civil=new Date(date)
  site.date=civil.toISOString().slice(0,10)
  const month=months[civil.getUTCMonth()]
  for(site.minute=15;site.minute<1440;site.minute+=30){
   const sun=siteSun(site)
   if(sun.z<=0)continue
   project.windows(beam,sun,panes,sky)
   if(!beam.some(v=>v>0))continue
   for(const b of solids)project.shade(beam,sun,b)
   for(let i=0;i<beam.length;i++)if(beam[i]>0){
    month[i]+=.5
    month[i+beam.length]+=.5*beam[i]
   }
  }
  if(civil.getUTCDate()===1)postMessage({progress:(date-start)/(end-start)})
 }
 postMessage({months})
}
const cols=70,rows=52,pitchCell=200
let annualJob,annualData,annualKey,heatPoint
function stopYear(){
 annualJob?.terminate();annualJob=null
}
$('heatDialog').onclose=stopYear
function showYear(){
 if(!solar){$('solarOpen').click();return}
 release()
 const site={...solar,date:solar.date.slice(0,4)+'-01-01',minute:0}
 const data={site,sky:outside,panes:apertures,casters:[...shellCasters,...movableCasters],cols,rows,pitch:pitchCell}
 const key=JSON.stringify([data,shell])
 const dialog=$('heatDialog')
 $('yearTitle').textContent=site.date.slice(0,4)+' · 全年日照'
 dialog.showModal()
 if(annualKey===key&&annualData){showHeat();return}
 $('heatBody').hidden=true
 $('yearStatus').textContent='正在本机计算全年日照…'
 $('yearProgress').hidden=false;$('yearProgress').value=0
 const source=['const rad=Math.PI/180,wrapAngle='+wrapAngle+';',solarPosition,siteSun,neighbors,transmission,projector,computeYear,
  'onmessage=e=>computeYear(e.data)'].join('\n')
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
 function fail(){
  stopYear();$('yearProgress').hidden=true
  $('yearStatus').textContent='计算未完成，请从本机 HTTP 站点打开后重试。'
 }
 try{
  const worker=annualJob=new Worker(url)
  worker.onerror=fail
  worker.onmessage=({data})=>{
   if(worker!==annualJob)return
   if(!data.months){$('yearProgress').value=data.progress;return}
   annualKey=key;annualData=data.months;heatPoint=null;stopYear();showHeat()
  }
  worker.postMessage(data)
 }catch{fail()}finally{URL.revokeObjectURL(url)}
}
const heatMap=$('heatMap')
for(let i=1;i<=12;i++)$('heatMonth').add(new Option(i+' 月',i))
$('heatMonth').onchange=$('heatKind').onchange=showHeat
heatMap.onclick=e=>{
 const p=mapPoint(heatMap,e)
 heatPoint=[Math.floor(p[0]/pitchCell),Math.floor(p[1]/pitchCell)]
 showHeat()
}
function showHeat(){
 $('yearProgress').hidden=true;$('heatBody').hidden=false
 const month=+$('heatMonth').value,kind=+$('heatKind').value
 const totals=new Float32Array(cols*rows)
 const floor=zones.map(()=>({sum:0,n:0,max:0}))
 const samples=month?[annualData[month-1]]:annualData
 const ctx=planBase(heatMap)
 let max=0
 for(let i=0;i<totals.length;i++){
  const x=(i%cols+.5)*pitchCell,y=(Math.floor(i/cols)+.5)*pitchCell
  const room=zoneAt(x,y)?.id
  if(!room){totals[i]=-1;continue}
  let value=0
  for(const sample of samples)value+=sample[i+totals.length*kind]
  totals[i]=value;max=Math.max(max,value)
  const stats=floor[room-1]
  stats.n++;stats.sum+=value;stats.max=Math.max(stats.max,value)
 }
 const palette=[[217,230,231],[91,166,166],[249,209,115],[219,93,48],[140,36,52]]
 for(let i=0;i<totals.length;i++){
  if(totals[i]<0)continue
  const t=max?Math.sqrt(totals[i]/max)*4:0,a=Math.min(3,Math.floor(t))
  ctx.fillStyle='rgb('+palette[a].map((c,j)=>Math.round(c+(palette[a+1][j]-c)*(t-a))).join(',')+')'
  ctx.fillRect(i%cols*pitchCell,Math.floor(i/cols)*pitchCell,pitchCell+1,pitchCell+1)
 }
 planWalls(ctx,wallBases)
 const table=$('heatRows');table.replaceChildren()
 floor.forEach((s,i)=>{
  if(!s.n)return
  const row=table.insertRow()
  for(const value of [zones[i].name,(s.sum/s.n).toFixed(1),s.max.toFixed(1)])row.insertCell().textContent=value
 })
 $('heatPeak').textContent=max.toFixed(1)+' h'
 $('heatMid').textContent=(max*.25).toFixed(1)
 $('yearStatus').textContent='每 30 分钟采样 · 200 mm 网格 · '+(kind?'按外窗可见光透射率折算':'透光口可见直射时长')
 let label='点选图中位置，查看该处累计小时数'
 if(heatPoint){
  const [x,y]=heatPoint,i=y*cols+x
  if(x>=0&&x<cols&&y>=0&&y<rows&&totals[i]>=0){
   const a=(x+.5)*pitchCell,b=(y+.5)*pitchCell
   ctx.beginPath();ctx.arc(a,b,124,0,2*PI);ctx.strokeStyle='#132c29';ctx.lineWidth=52;ctx.stroke()
   label=zoneAt(a,b).name+' · '+totals[i].toFixed(1)+' 小时'
  }else label='请点选户型内的地面'
 }
 $('heatValue').textContent=label
}
for(const b of document.querySelectorAll('.design [data-dismiss]'))b.onclick=()=>b.closest('dialog').close()

;
/* src/lighting/environment.js */
const environmentFields=['floor','cloud','glass','backGlass']
const siteField=id=>$(id==='floor'?'siteFloor':id)
const blockFields={x:'中心 X',y:'中心 Y',width:'宽度',depth:'进深',height:'总高'}
function fillEnvironment(o){
 for(const k of environmentFields)siteField(k).value=o[k]
 const list=$('blockList')
 list.replaceChildren()
 $('blockCount').textContent='周边楼栋 · '+o.blocks.length+' / 8'
 $('addBlock').disabled=o.blocks.length>=8
 o.blocks.forEach((b,i)=>{
  const row=document.createElement('article')
  row.innerHTML='<div class="dRow"><strong>楼栋 '+(i+1)+'</strong><button type="button">移除</button></div><div class="dFields"></div>'
  for(const [key,text] of Object.entries(blockFields)){
   const label=document.createElement('label'),input=document.createElement('input')
   label.textContent=text;input.type='number';input.step='any';input.required=true
   input.value=b[key];input.name=key
   label.append(input);row.lastChild.append(label)
  }
  row.querySelector('button').onclick=()=>{
   const draft=readEnvironment()
   draft.blocks.splice(i,1);fillEnvironment(draft)
  }
  list.append(row)
 })
 drawSite(o)
}
function readEnvironment(){
 const o=Object.fromEntries(environmentFields.map(k=>[k,siteField(k).valueAsNumber]))
 o.blocks=[...$('blockList').children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.name,input.valueAsNumber])))
 return o
}
function drawSite(o){
 const c=$('siteMap'),ctx=c.getContext('2d')
 ctx.clearRect(0,0,c.width,c.height)
 $('envError').textContent=''
 if(!validSite(o)){
  $('envError').textContent='请检查参数。楼栋不可与本户相交。中心坐标 ±500 m，宽深 1–250 m，高 1–600 m。'
  return
 }
 const scale=Math.min(13,...o.blocks.map(b=>Math.min(426/(Math.abs(b.x)+b.width/2),315/(Math.abs(b.y)+b.depth/2))))
 ctx.fillStyle='#d9e3da'
 for(let a=0;a<960;a+=10*scale)for(const sign of [-1,1]){
  ctx.fillRect(480+a*sign,0,1,760);ctx.fillRect(0,380+a*sign,960,1)
 }
 ctx.fillStyle='#155547';ctx.textAlign='center';ctx.font='26px system-ui'
 ctx.fillText('图上方 ↑　'+(solar?wrapAngle(solar.bearing+180).toFixed(1)+'°':'朝向未设置'),480,40)
 ctx.fillText('客厅阳台 ↓　·　每格 10 m',480,733)
 ctx.fillRect(480-7*scale,380-5.21*scale,14*scale,10.42*scale)
 o.blocks.forEach((b,i)=>{
  ctx.fillStyle='#bc8251';ctx.fillRect(480+scale*(b.x-b.width/2),380-scale*(b.y+b.depth/2),scale*b.width,scale*b.depth)
  ctx.fillStyle='#152f2a';ctx.fillText((i+1)+' 号 · '+b.height+' m',480+b.x*scale,389-b.y*scale)
 })
}
$('envOpen').onclick=()=>{release();fillEnvironment(outside);$('envDialog').showModal()}
$('addBlock').onclick=()=>{
 const draft=readEnvironment()
 draft.blocks.push({x:0,y:-28-20*draft.blocks.length,width:24,depth:12,height:32})
 fillEnvironment(draft)
 $('blockList').lastChild.querySelector('input').focus()
}
$('envReset').onclick=()=>fillEnvironment(defaultSite())
$('envForm').oninput=()=>drawSite(readEnvironment())
$('envForm').onsubmit=e=>{
 e.preventDefault()
 const draft=readEnvironment()
 if(!validSite(draft)){drawSite(draft);return}
 outside=draft;$('envDialog').close();relight()
}
$('heatOpen').onclick=showYear

;
/* src/layout/decor.js */
const libraryPanel=$('decorDialog')
let decorFilter='all'
function inCategory(e){
 if(decorFilter==='all')return true
 if(e.value===false)return decorFilter==='removed'
 return decorFilter===(decorDimensions(decorPose(e),e)[3]?'light':'item')
}
for(const button of $('decorFilter').children)button.onclick=()=>{
 decorFilter=button.dataset.filter
 refreshDecor('')
}
function formDecor(){
 return {type:$('decorType').value,scale:+$('decscale').value/100,...Object.fromEntries(['x','y','z','angle','power'].map(k=>[k,$('dec'+k).valueAsNumber]))}
}
function selectDecor(id){
 const entry=accessories.get(id),value=entry&&decorPose(entry)
 $('decorList').value=entry?id:''
 $('decorLine').hidden=!entry||entry.value===false
 $('decorLine').toggleAttribute('data-lost',!!value?.mount?.lost)
 $('decorMount').textContent=(value?.group?'组 '+value.group+' · ':'')+(entry?.owner&&!value?.mount&&(!entry.value||value.anchor)?'随家具 · '+entry.owner.type:mountLabel(value?.mount))
 $('detachDecor').hidden=!value?.mount&&!value?.anchor
 $('supportMode').value='auto'
 const type=$('decorType')
 type.querySelector('[value="原件"]')?.remove()
 if(entry&&entry.value!==false&&entry.index==null&&value.type==='原件')type.add(new Option('保留原件 · '+entry.label,'原件'),0)
 type.value=entry?.value===false?(entry.light?'吸顶灯':'陶瓷花器'):value?.type||'陶瓷花器'
 setPose(value||{x:8800,y:5550,z:0,angle:0,power:100})
 $('decorReset').hidden=!entry||entry.index!=null||entry.value===undefined
 $('decorDelete').hidden=!entry||entry.value===false
 $('decorReplace').disabled=!entry
 $('decorHint').removeAttribute('data-error')
 $('decorHint').textContent=entry?'拖动预览或输入精确数值。选择其他款式即可替换。':'点击平面图设置中心，再选择款式。'
 drawDecor()
}
function setPose(p){
 for(const k of ['x','y','z','angle','power'])$('dec'+k).value=mm(p[k])
 $('decscale').value=mm((p.scale??1)*100)
}
function drawDecor(){
 const ctx=planBase($('decorMap'))
 for(const {o} of placed){traceBox(ctx,footprint(o));ctx.fillStyle='#deddd2';ctx.fill()}
 planWalls(ctx,wallBases)
 for(const e of accessories.values()){
  if(e.value===false||!inCategory(e))continue
  const p=decorPose(e)
  ctx.fillStyle=decorDimensions(p,e)[3]?'#bc7621':'#30679c'
  ctx.beginPath();ctx.arc(p.x,p.y,115,0,2*PI);ctx.fill()
 }
 const p=formDecor(),{type,x,y,angle}=p,entry=accessories.get($('decorList').value)
 if(!type||!p.scale)return
 const [w,h,isTall,light]=decorDimensions(p,entry)
 const m=entry?.value?.mount
 if(m&&m.kind!=='floor'){
  const host=m.kind==='table'?items[m.host]:currentWalls.get('墙体/'+m.name)
  if(host&&!m.lost){
   const box=m.kind==='table'?footprint(host):twist(host,host,shell.angles?.[host[0]])
   ctx.save();traceBox(ctx,box);ctx.fillStyle='#189a7030';ctx.fill()
   ctx.strokeStyle='#0d664f';ctx.lineWidth=40;ctx.stroke()
   ctx.setLineDash([68,52]);ctx.beginPath();ctx.moveTo(x,y)
   ctx.lineTo((box[1]+box[4])/2,(box[2]+box[5])/2);ctx.stroke();ctx.restore()
  }
 }
 $('decorReplace').textContent=entry?.index!=null||type==='原件'?'应用':'替换'
 $('decorAdd').disabled=type==='原件'
 $('decpower').disabled=!light
 $('decorSize').textContent='宽 × 深 × 高　'+[w,h,isTall].map(Math.round).join(' × ')+' mm'
 if(!Number.isFinite(x+y+angle))return
 const b=['',x-w/2,y-h/2,0,x+w/2,y+h/2]
 traceBox(ctx,twist(b,b,angle));ctx.strokeStyle='#bf4520';ctx.lineWidth=52;ctx.stroke()
 ctx.beginPath();ctx.arc(x,y,218,0,2*PI);ctx.stroke()
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(...rotated(x+Math.max(350,w/2),y,x,y,angle));ctx.stroke()
}
function refreshDecor(id){
 const select=$('decorList'),item=accessories.get(id)
 if(item&&!inCategory(item))decorFilter='all'
 for(const button of $('decorFilter').children)button.setAttribute('aria-pressed',String(button.dataset.filter===decorFilter))
 select.replaceChildren(new Option('新物件 · 点平面图定位',''))
 let lights=0,count=0
 for(const a of accessories.values()){
  const p=decorPose(a),light=decorDimensions(p,a)[3]
  if(a.value!==false){count++;if(light)lights++}
  if(!inCategory(a))continue
  const name=(p.mount?.lost?'⚠ 待吸附 · ':'')+(a.owner?a.owner.type+' '+(items.indexOf(a.owner)+1)+' · ':'')+a.label
  const text=(a.value===false?'已移除':light?'灯':'饰')+' · '+name+(a.value&&p.type!=='原件'&&a.index==null?' → '+p.type:'')+' · '+(zoneAt(p.x,p.y)?.name||rooms[getRoom(p.x,p.y)]?.[0].slice(3)||'室内')
  select.add(new Option(text,a.id))
 }
 $('decorSummary').textContent=lights+' 件灯具及配件 · '+(count-lights)+' 件装饰 · '+lamps.length+' 个光源'
 selectDecor(id)
}
function openDecor(id=''){
 release();$('opts').hidden=true
 $('supportMode').value='auto';decorFilter='all';choosePose('move');refreshDecor(id);libraryPanel.showModal()
}
$('decorOpen').onclick=$('decorPlan').onclick=()=>openDecor()
$('decorType').replaceChildren(...Object.entries(decorTypes).map(([name,v])=>new Option((v[3]?'灯 · ':'饰 · ')+name,name)))
$('decorType').onchange=()=>{
 const type=$('decorType').value
 if(type==='原件')return selectDecor($('decorList').value)
 $('decscale').value=100
 const [,,h,light]=decorTypes[type]
 const defaultZ=({'台灯':730,'吊灯':1790,'落地灯':0,'装饰画':1300,'层板':1300})[type]??(light?2800-h:0)
 if(!$('decorList').value||+$('decz').value+h>2800||light&&+$('decz').value===0)$('decz').value=defaultZ
 drawDecor()
}
$('decorList').onchange=e=>selectDecor(e.target.value)
let poseTool='move'
function choosePose(tool){
 poseTool=tool
 $('dragHint').removeAttribute('data-error')
 if(tool!=='end')$('wallPins').hidden=true
 else if(pinWall)showPins()
 for(const button of document.querySelectorAll('[data-pose]'))UI.pressed(button,button.dataset.pose===tool)
 if(!$('dragPanel').hidden)$('dragHint').textContent=tool==='end'?'点墙显示 A / B · 拖动一端改墙长和方向':tool==='move'?'拖动物件 · Alt 暂停吸附':tool==='rotate'?'按住家具、饰品或灯具左右拖动 · 每格 5°':'按住物件左拖缩小、右拖放大 · 宽深高同步'
}
UI.actions(document,'data-pose',choosePose)
choosePose('move')
function fitsPose(p,e){
 return validDecor(p,!!e)&&p.z+decorDimensions(p,e)[2]<=2800.01
}
function poseProposal(e,u,dx,dy,snap){
 const p={...decorPose(e)},delta=snap?Math.round(u/5)*5:u
 let text
 if(poseTool==='rotate'){
  p.angle=mm(wrapAngle(p.angle+delta))
  text=p.angle+'°'
 }else if(poseTool==='scale'){
  const top=p.z+decorDimensions(p,e)[2]
  p.scale=clamp(Math.round(100*(p.scale??1)+delta)/100,.25,3)
  if(top>=2660)p.z=Math.max(0,top-decorDimensions(p,e)[2])
  text=Math.round(p.scale*100)+'%'
 }else{
  const quantize=a=>snap?Math.round(a/25)*25:mm(a)
  if(Math.abs(dx)>.1)p.x=quantize(p.x+dx)
  if(Math.abs(dy)>.1)p.y=quantize(p.y+dy)

 }
 const mode=poseTool!=='move'?'retain':snap?(libraryPanel.open?$('supportMode').value:'auto'):'manual'
 const {issue,label}=fitOrnament(p,e,mode)
 if(poseTool==='move')text=mm(p.x)+' × '+mm(p.y)+' mm'
 return {next:p,dx:0,dy:0,issue,text:e.label+' · '+(issue||(label?label+' · ':'')+text)}
}
const decorMap=$('decorMap')
let poseDrag
decorMap.onpointerdown=e=>{
 if(e.button!==0||poseDrag)return
 const [x,y]=mapPoint(decorMap,e)
 let best,d=Math.max(185,11*14400/decorMap.clientWidth)/planView(decorMap).k
 for(const item of accessories.values()){
  if(item.value===false||!inCategory(item))continue
  const p=decorPose(item),delta=Math.hypot(p.x-x,p.y-y)
  if(delta<d||delta===d&&item.id===$('decorList').value){best=item;d=delta}
 }
 if(!best){
  if(getRoom(x,y)>=0){$('decx').value=Math.round(x);$('decy').value=Math.round(y);drawDecor()}
  return
 }
 if(e.shiftKey||best.value?.group)return openBatch('d'+best.id)
 if($('decorList').value!==best.id)selectDecor(best.id)
 poseDrag={entry:best,x,y,start:e.clientX,id:e.pointerId}
 decorMap.setPointerCapture(e.pointerId)
}
decorMap.onpointermove=e=>{
 const t=poseDrag
 if(!t||t.id!==e.pointerId)return
 const [x,y]=mapPoint(decorMap,e)
 if(!t.move&&Math.hypot(x-t.x,y-t.y)*planView(decorMap).k<65)return
 t.move=poseProposal(t.entry,e.clientX-t.start,x-t.x,y-t.y,snapEnabled&&!e.altKey)
 setPose(t.move.next);drawDecor()
 $('decorHint').toggleAttribute('data-error',!!t.move.issue)
 $('decorHint').textContent=t.move.text
}
decorMap.onpointerup=decorMap.onpointercancel=decorMap.onlostpointercapture=e=>{
 const t=poseDrag
 if(!t||t.id!==e.pointerId)return
 if(e.type==='pointerup')decorMap.onpointermove(e)
 poseDrag=null
 if(e.type==='pointerup'&&t.move&&!t.move.issue)saveDecor('replace',t.entry,t.move.next,t.entry.id,t.move.text)
 else{
  selectDecor(t.entry.id)
  if(t.move?.issue){$('decorHint').setAttribute('data-error','');$('decorHint').textContent=t.move.issue}
 }
}

$('decorForm').oninput=e=>{
 if(e.target.id==='decz')$('supportMode').value='manual'
 drawDecor()
}
$('supportMode').onchange=()=>{
 if(!snapEnabled&&$('supportMode').value!=='manual')$('snapDecor').click()
 const entry=accessories.get($('decorList').value),p=formDecor()
 if(!$('decorForm').checkValidity())return
 const fit=fitOrnament(p,entry,$('supportMode').value)
 if(!fit.issue){setPose(p);drawDecor()}
 $('decorHint').toggleAttribute('data-error',!!fit.issue)
 $('decorHint').textContent=fit.issue||fit.label||'手动设置离地高度，仍检查碰撞'
}
$('detachDecor').onclick=()=>{
 const item=accessories.get($('decorList').value)
 const draft={...item.value}
 delete draft.mount;delete draft.anchor;delete draft.anchorSize
 saveDecor('detach',item,draft,item.id,'保留当前位置')
 $('supportMode').value='manual'
}
function changeDecor(action){
 const item=accessories.get($('decorList').value),draft=formDecor()
 let id=item?.id
 if(action==='add'||action==='replace'){
  if(!$('decorForm').reportValidity())return
  const mode=snapEnabled?$('supportMode').value:'manual'
  const old=item?.value
  if(action==='replace'&&old?.group&&(Math.hypot(draft.x-old.x,draft.y-old.y)>.15||Math.abs(draft.angle-old.angle)>.1)){
   $('decorHint').textContent='此物件在组 '+old.group+' 中，请用多选组合移动或旋转。';return
  }
  if(action==='replace'&&old?.type===draft.type&&old.replica)Object.assign(draft,{replica:old.replica,template:old.template})
  const retain=action==='replace'&&mode==='auto'&&old?.mount&&draft.type===old.type&&
   Math.hypot(draft.x-old.x,draft.y-old.y)<.15&&Math.abs(draft.z-old.z)<.1
  if(retain)draft.mount=old.mount
  const fit=fitOrnament(draft,action==='add'?null:item,retain?'retain':mode)
  $('decorHint').toggleAttribute('data-error',!!fit.issue)
  if(fit.issue){$('decorHint').textContent=fit.issue+'，未更改。';return}
  saveDecor(action,item,draft,id,fit.label);return
 }
 saveDecor(action,item,draft,id)
}
function saveDecor(action,item,draft,id=item?.id,label=''){
 const before=copyState()
 if(draft&&action!=='add'&&item?.value){
  assignPath(draft,chain(item.value))
  if(item.value.replica&&item.value.type===draft.type)Object.assign(draft,{replica:item.value.replica,template:item.value.template})
 }
 if(action==='add'){
  if(dress.added.length>=200){$('decorHint').textContent='最多新增 200 件。';return}
  id='+'+dress.added.length;dress.added.push(draft)
 }else if(item?.index!=null){
  if(action==='delete'){dress.added.splice(item.index,1);id=''}
  else dress.added[item.index]=draft
 }else if(item){
  if(item.owner){
   if(action!=='detach'&&!draft.mount&&action!=='delete'&&action!=='reset'){
    draft.anchor=[item.owner.x,item.owner.y,item.owner.r]
    draft.anchorSize=[...dimensions(item.owner),elevation(item.owner)]
   }
  }
  const changes=item.owner?(item.owner.decor??={}):dress.overrides
  if(action==='reset'){
   delete changes[item.key]
   if(item.owner&&!Object.keys(changes).length)delete item.owner.decor
  }
  else changes[item.key]=action==='delete'?false:draft
 }
 palette(theme)
 const issue=confirmMove(before)
 if(issue){
  palette(theme)
  if(libraryPanel.open)$('decorHint').textContent=issue
  else storageStatus(issue,true)
  return false
 }
 if(active)build()
 else draw()
 const saved=savePlan()
 if(!libraryPanel.open)return saved
 refreshDecor(id)
 $('decorHint').textContent=saved?(label?label+' · ':'')+'已应用并保存到本地方案。':'已应用，写入失败，请备份。'
}
for(const action of ['Add','Replace','Delete','Reset'])$('decor'+action).onclick=()=>changeDecor(action.toLowerCase())


// The selection is transient. Membership lives on plan objects so reordering
// a list never changes a group. Built-in props acquire an override on first edit.

;
/* src/groups/selection.js */
const batch=$('batch'),batchMap=$('batchMap')
let selection=new Set(),batchDrag=null
function batchRows(){
 const rows=items.map((p,i)=>{
  const box=footprint(p),z=elevation(p)
  box[3]+=z;box[6]+=z
  return {id:'f'+i,p,i,label:p.type,kind:'家具',box}
 })
 for(const e of accessories.values()){
  if(e.value===false)continue
  const p=decorPose(e),light=p.type==='原件'?e.light:decorTypes[p.type][3]
  rows.push({id:'d'+e.id,e,p,label:p.type==='原件'?e.label:p.type,kind:light?'灯具':'饰品',box:decorBox(p,e)})
 }
 return rows
}
// Existing plans have only the outer group. A path gives every subgroup
// one parent without a second list of mutable object indices.
let editPath=[]
function assignPath(p,path){
 if(path.length)p.group=path[0]
 else delete p.group
 if(path.length>1)p.inside=path.slice(1)
 else delete p.inside
}
function inScope(row){
 const path=chain(row.p)
 return editPath.every((n,i)=>path[i]===n)
}
function layer(r){return chain(r.p)[editPath.length]}
function cohort(rows,row){
 const n=layer(row)
 return n?rows.filter(r=>layer(r)===n):[row]
}
function batchPivot(rows){
 const [x,y,,u,v]=bounds(rows.map(r=>r.box))
 return [(x+u)/2,(y+v)/2]
}
function groupAllocator(){
 const used=new Set(planObjects(items,dress).flatMap(chain))
 let n=0
 return ()=>{do{n++}while(used.has(n));return n}
}
function pruneGroups(){
 const all=planObjects(items,dress).filter(p=>p?.group),children=new Map()
 for(const p of all){
  const path=chain(p)
  path.forEach((n,i)=>{
   if(!children.has(n))children.set(n,new Set())
   children.get(n).add(path[i+1]||p)
  })
 }
 for(const p of all)assignPath(p,chain(p).filter(n=>children.get(n).size>1))
}
function writeProp(e,p){
 if(e.index!=null)dress.added[e.index]=p
 else (e.owner?(e.owner.decor??={}):dress.overrides)[e.key]=p
}
function setMembership(row,path){
 const e=row.e
 if(!e)return assignPath(row.p,path)
 const p={...row.p}
 if(e.owner&&!p.mount){
  p.anchor=[e.owner.x,e.owner.y,e.owner.r]
  p.anchorSize=[...dimensions(e.owner),elevation(e.owner)]
 }
 assignPath(p,path)
 writeProp(e,p)
}
function changeLayer(join){
 const before=copyState(),rows=selectedRows(),n=join?groupAllocator()():0
 for(const r of rows){
  const path=chain(r.p)
  if(join)path.splice(editPath.length,0,n)
  else path.splice(editPath.length,1)
  setMembership(r,path)
 }
 const error=validLinks({items,dress})?'':'最多嵌套 16 层'
 const msg=batchResult(before,error,items.indexOf(focusPiece))
 batchPanel(error?msg:(join?'已创建组 '+n:'已解除本层组合，保留内层与支撑关联')+' · '+msg,!!error)
}
function payload(rows,all){
 const chosen=new Set(rows),hosts=rows.filter(r=>!r.e).map(r=>r.p)
 const follows=p=>hosts.some(o=>p===o||dependsOn(p,o))
 return all.filter(r=>!follows(r.e?.owner)&&(chosen.has(r)||follows(r.p)))
}
// Templates are independent of plan indices. Built-ins travel with their
// furniture, or become portable replicas when saved on their own.
function portable(rows,all){
 const work=payload(rows,all),furniture=work.filter(r=>!r.e)
 const slot=new Map(furniture.map((r,i)=>[r.i,i]))
 const data={items:[],dress:blankDress(),center:batchPivot(rows)}
 const single=layer(rows[0])&&rows.every(r=>layer(r)===layer(rows[0]))
 function localize(p){
  if(!p)return
  const path=chain(p).slice(editPath.length)
  assignPath(p,single?(path[0]===layer(rows[0])?path:[layer(rows[0])]):[1000001,...path])
  if(p.mount?.kind==='table'){
   if(slot.has(p.mount.host))p.mount.host=slot.get(p.mount.host)
   else {p.mount={kind:'floor'};delete p.lift}
  }
 }
 for(const row of work){
  const p=structuredClone(row.p),e=row.e
  if(!e){
   data.items.push(p)
   for(const d of Object.values(p.decor||{}))localize(d)
  }else{
   delete p.anchor;delete p.anchorSize
   if(p.type==='原件'){
    p.type=e.light?(/吊|纸/.test(e.label)?'吊灯':e.z>2000?'吸顶灯':'台灯'):
     /画/.test(e.label)?'装饰画':/帘/.test(e.label)?'窗帘':/绿植/.test(e.label)?'绿植':
     /枕/.test(e.label)?'靠枕':/花/.test(e.label)?'陶瓷花器':/盘/.test(e.label)?'餐盘':/书/.test(e.label)?'书籍':'艺术摆件'
    p.replica=[...e.size];p.template=e.key
   }
   data.dress.added.push(p)
  }
  localize(p)
 }
 // Use dense local IDs, including any selected children of a larger group.
 const ids=new Map()
 for(const p of planObjects(data.items,data.dress))if(p){
  assignPath(p,chain(p).map(n=>{
   if(!ids.has(n))ids.set(n,ids.size+1)
   return ids.get(n)
  }))
 }
 return data
}
function insertModel(data,dx,dy,angle,snap,scale=1){
 const base=items.length,start=dress.added.length
 if(base+data.items.length>200||start+data.dress.added.length>200)return {error:'复制后超过方案容量'}
 const before=copyState(),next=groupAllocator(),numbers=new Map()
 const copy=structuredClone(data)
 for(const p of planObjects(copy.items,copy.dress))if(p){
  if(p.mount?.kind==='table')p.mount.host+=base
  const path=chain(p).map(k=>{
   if(!numbers.has(k))numbers.set(k,next())
   return numbers.get(k)
  })
  if(path.length+editPath.length>16)return {error:'最多嵌套 16 层'}
  assignPath(p,[...editPath,...path])
 }
 const ids=new Set()
 for(const p of copy.items){ids.add('f'+items.length);items.push(p)}
 for(const p of copy.items){
  const error=updateCaseLines(p)
  if(error){restoreObjects(before);return {error}}
 }
 for(const p of copy.dress.added){ids.add('d+'+dress.added.length);dress.added.push(p)}
 applyPieces()
 const result=batchTransform(ids,dx,dy,angle,false,snap,{before,pivot:data.center,scale})
 if(result.ids){
  for(const r of batchRows())if(r.e?.owner&&ids.has('f'+items.indexOf(r.e.owner))&&r.p.group)result.ids.add(r.id)
  if(copy.dress.added.some(p=>p.replica))result.text='原件副本在原模型不可用时显示同尺寸简化外形 · '+result.text
 }
 return result
}

function batchResult(before,issue,focus){
 if(issue){
  restoreObjects(before)
  focusPiece=items[focus]
  return issue+'，整组保持原位'
 }
 pruneGroups()
 applyPieces()
 if(before!==copyState())checkpoint(before)
 const saved=savePlan()
 if(active){build();if(!free(X,Y)&&!warp(X,Y))go(0)}
 else draw()
 if(editor.open)refresh()
 if(libraryPanel.open)refreshDecor($('decorList').value)
 return saved?['已保存到本地方案',fitWarning(items[focus])].filter(Boolean).join(' · '):'已应用，本地存储失败，请备份'
}
// Stage every subassembly before checking any collision. One transaction,
// including the table followers, covers align, distribute, copy and resize.

;
/* src/groups/transform.js */
function projectScalePivot(work,pivot){
  const planes=[]
  for(const {p} of work){
   const m=p.mount
   if(m?.kind!=='wall'||m.lost)continue
   const face=edgeFrame('墙体/'+m.name,m.side)
   if(!face)continue
   const {x,y,tx,ty}=face
   const gap=(pivot[0]-x)*ty-(pivot[1]-y)*tx
   if(planes.some(n=>Math.abs(n.tx*ty-n.ty*tx)<1e-6))continue
   if(planes.length&&Math.abs(planes[0].tx*tx+planes[0].ty*ty)>1e-6)continue
   pivot[0]-=gap*ty;pivot[1]+=gap*tx
   planes.push(face)
  }
}
function batchTransform(ids,dx,dy,angle,copy=false,snap=false,options={}){
 const all=batchRows(),rows=all.filter(r=>ids.has(r.id))
 if(!rows.length)return {error:'请先选择物件'}
 const {scale=1,offsets,pivot=batchPivot(rows),before=copyState()}=options
 if(copy)return insertModel(portable(rows,all),dx,dy,angle,snap,scale)
 const focus=items.indexOf(focusPiece),work=payload(rows,all)
 const moving=new Set(work.filter(r=>!r.e).map(r=>r.p))
 // Scaling about the projection of the centre onto the support plane
 // preserves wall contact without moving individual members independently.
 if(scale!==1){
  projectScalePivot(work,pivot)
 }
 const reject=message=>({error:batchResult(before,message,focus)})
 for(const row of work){
  const e=row.e,p=e?structuredClone(row.p):row.p
  if(e){
   delete p.anchor;delete p.anchorSize
   writeProp(e,p)
  }
  row.target=p
  const linked=p.mount?.kind==='table'&&moving.has(items[p.mount.host])
  if(scale!==1){
   if(e){
    const top=row.box[6]
    p.scale=(p.scale??1)*scale
    if(!linked&&!p.mount&&top>=2600)p.z=top-decorDimensions(p,e)[2]
   }else{
    const size=dimensions(p)
    for(const d of Object.values(p.decor||{}))if(d?.anchor&&!d.mount){
     d.anchorSize??=[...size,elevation(p)]
     if(d.type!=='原件')d.scale=(d.scale??1)*scale
    }
    p.size=size.map(n=>n*scale)
    if(!validSize(p.size))return reject(row.label+' · 尺寸超限')
   }
  }
  if(linked)continue
  const [x,y]=rotated(p.x-pivot[0],p.y-pivot[1],0,0,angle)
  const [a,b]=offsets?.get(row.id)||[dx,dy]
  p.x=pivot[0]+x*scale+a;p.y=pivot[1]+y*scale+b
  setTurn(p,(e?p.angle:p.r*90)+angle)
  row.oldMount=p.mount
  if(p.mount?.kind==='wall'||p.mount?.kind==='table'){
   if(!e)delete p.lift
   delete p.mount
  }
 }
 applyPieces()
 for(const {target:p,oldMount,id,e:prop,label} of work){
  if(p.mount?.kind==='table')continue
  const e=prop&&accessories.get(id.slice(1))
  const b=e?decorBox(p,e):footprint(p)
  const fixed=oldMount?.kind==='table'
  const seat=(snap||fixed)&&tableSeat(b,p,.01)
  if(seat?.owner&&!dependsOn(seat.owner,p)&&!moving.has(seat.owner)&&
     !rug(p)&&!['地毯','落地灯','装饰画','窗帘','层板'].includes(p.type)&&
     (fixed||(e?p.z<1550:dimensions(p)[2]<550))){
   p.mount=tableLink(p,seat)
   continue
  }
  if(fixed&&e)p.mount={kind:'floor'}
  const face=(snap||oldMount?.kind==='wall')&&faceSeat(b,b[3],b[6]-b[3],false,.1)
  if(face)p.mount=wallLink(p,face)
  if(scale!==1&&oldMount?.kind==='wall'&&!oldMount.lost&&face?.name!==oldMount.name)
   return reject(label+' · 缩放后无法保持贴墙')
  if(!e&&!p.mount)p.mount={kind:'floor'}
  if(e&&oldMount?.kind==='wall'&&!face&&/画|帘|层板/.test(label))
   return reject(label+' · 请贴墙放置或先解除吸附')
 }
 let error=followSurfaces()
 if(!error)applyPieces()
 for(const {target:p,id,e:prop,label} of work){
  if(error)break
  if(prop){
   const e=accessories.get(id.slice(1))
   const reason=!e||!fitsPose(p,e)?'高度或位置超限':decorConflict(decorBox(p,e),e,label)
   if(reason)error=label+' · '+reason
  }else if(!allowed(p,obstacleList(p)))error=label+' · 碰到障碍物或超出地面'
 }
 if(!error&&options.verify)error=options.verify()
 if(!error&&!validLinks({items,dress}))error='不支持循环关联或超过嵌套上限'
 if(!error&&(!validItems(items)||!validDress(dress)))error='尺寸或安装位置超限'
 if(error)return reject(error)
 return {ids,text:batchResult(before,'',focus)}
}

function arrangeSelection(action){
 const rows=selectedRows(),units=new Map()
 // Union current-level subgroups and supports, even when one table spans
 // two different subgroups. No child can receive a second displacement.
 const parts=new Map(rows.map(r=>[r,[r]]))
 for(const a of rows)for(const b of rows){
  const left=parts.get(a),right=parts.get(b)
  if(left===right)continue
  if(layer(a)&&layer(a)===layer(b)||!a.e&&(a.p===b.e?.owner||dependsOn(b.p,a.p))){
   left.push(...right)
   for(const r of right)parts.set(r,left)
  }
 }
 const axis=action[0]==='x'?0:1,op=action.slice(1),offsets=new Map()
 for(const unit of parts.values())if(!units.has(unit)){
  const box=bounds(unit.map(r=>r.box))
  units.set(unit,{unit,min:box[axis],max:box[axis+3]})
 }
 const list=[...units.values()].sort((a,b)=>a.min-b.min)
 const distribute=op==='gap'
 if(list.length<(distribute?3:2))return batchPanel('请选择至少 '+(distribute?3:2)+' 个独立物件或子组，承托件与台面合计一项。',true)
 const lo=list[0].min,hi=Math.max(...list.map(u=>u.max))
 const gap=(hi-lo-list.reduce((sum,u)=>sum+u.max-u.min,0))/(list.length-1)
 if(distribute&&gap<-.001)return batchPanel('净空不足，请先拉开两端再分布。',true)
 let cursor=lo
 for(const {unit,min,max} of list){
  const d=distribute?cursor-min:op==='min'?lo-min:op==='max'?hi-max:(lo+hi-min-max)/2
  for(const r of unit)offsets.set(r.id,axis?[0,d]:[d,0])
  cursor+=max-min+gap
 }
 const r=batchTransform(selection,0,0,0,false,snapEnabled,{offsets})
 batchPanel(r.error||((distribute?'净距 '+mm(gap)+' mm':'已对齐')+' · '+r.text),!!r.error)
}

function groupIds(id){
 const rows=batchRows(),row=rows.find(r=>r.id===id)
 return new Set(row&&inScope(row)?cohort(rows,row).map(r=>r.id):[])
}
function selectedRows(){
 return batchRows().filter(r=>selection.has(r.id))
}
function toggleRow(id){
 const remove=selection.has(id)
 for(const key of groupIds(id))remove?selection.delete(key):selection.add(key)
}
function transformedBoxes(rows,dx,dy,angle,scale=1){
 const pivot=batchPivot(rows)
 if(scale!==1)projectScalePivot(rows,pivot)
 return rows.map(({box})=>{
  const result=orientedBox(box,outline(box).map(([x,y])=>{
   const [a,b]=rotated(x,y,...pivot,angle)
   return [pivot[0]+(a-pivot[0])*scale+dx,pivot[1]+(b-pivot[1])*scale+dy]
  }))
  const height=(box[6]-box[3])*scale
  if(box[6]>=2600&&box[3]>0)result[3]=box[6]-height
  else result[6]=box[3]+height
  return result
 })
}
let placing=false,modelGhost
const modelKey='tianqiong.floor2.models.v1'

;
/* src/groups/library.js */
function readModels(){
 const raw=localStorage.getItem(modelKey)
 const models=raw===null?[]:JSON.parse(raw)
 if(!Array.isArray(models)||!models.every(m=>m&&typeof m.name==='string'&&m.name.trim()&&m.name.length<=32&&
    Array.isArray(m.center)&&m.center.length===2&&m.center.every(Number.isFinite)&&validItems(m.items)&&
    validDress(m.dress)&&!Object.keys(m.dress.overrides).length&&m.items.length+m.dress.added.length>0&&validLinks(m)))
  throw Error('模型库数据无效')
 return models
}
function refreshModels(name=$('models').value){
 const list=$('models')
 let entries=[]
 try{entries=readModels()}catch{
  $('batchStatus').textContent='本地模型库不可读，未覆盖原数据。'
 }
 list.replaceChildren(...entries.map(m=>new Option(m.name+' · '+(m.items.length+m.dress.added.length)+' 件',m.name)))
 if(entries.some(m=>m.name===name))list.value=name
 if(!entries.length)list.add(new Option('尚未保存组合',''))
 for(const k of ['placeModel','autoModel','dropModel','models'])$(k).disabled=!entries.length
}
function modifyModels(remove){
 const name=remove?$('models').value:$('modelName').value.trim()
 if(!name)return batchPanel('请填写组合名称。',true)
 try{
  const entries=readModels(),index=entries.findIndex(m=>m.name===name)
  if(remove){
   if(index<0)return batchPanel('模型已被移除，请重新打开模型库。',true)
   if(!confirm('从本地模型库删除「'+name+'」？已放置的副本会保留。'))return
   entries.splice(index,1)
  }else{
   if(index>=0)return batchPanel('已有同名模型，请使用其他名称。',true)
   const all=batchRows(),rows=all.filter(r=>selection.has(r.id))
   if(!rows.length)return batchPanel('请先选择要保存的物件。',true)
   const data=portable(rows,all)
   if(!validItems(data.items)||!validDress(data.dress)||!validLinks(data))return batchPanel('无法保存，请检查尺寸、数量及组合层数。',true)
   entries.push({...data,name})
  }
  localStorage.setItem(modelKey,JSON.stringify(entries))
 }catch{return batchPanel('模型库写入失败，请检查本地存储空间或数据。',true)}
 $('modelName').value=''
 stopPlacing();refreshModels(name)
 batchPanel((remove?'已从库中删除 · ':'已保存到本机模型库 · ')+name)
}
function stopPlacing(){
 placing=false;modelGhost=null;$('placeModel').setAttribute('aria-pressed','false')
 $('placeModel').textContent='点图放置'
}
function addModel(point){
 stopPlacing()
 let data
 try{data=readModels().find(m=>m.name===$('models').value)}catch{}
 if(!data)return batchPanel('模型不可用，请重新打开模型库。',true)
 const [x,y]=data.center
 const positions=point?[point]:[data.center]
 if(!point){
  for(const room of rooms){
   const [,a,b,,u,v]=room
   positions.push([(a+u)/2,(b+v)/2])
  }
 }
 let result
 for(const [a,b] of positions){
  result=insertModel(data,a-x,b-y,0,snapEnabled)
  if(!result.error)break
 }
 if(result.ids)selection=result.ids
 batchPanel(result.error?(point?result.error:'原位及房间中心放不下，请点图指定位置。'):data.name+' · '+result.text,!!result.error)
}
$('saveModel').onclick=()=>modifyModels(false)
$('dropModel').onclick=()=>modifyModels(true)
$('autoModel').onclick=()=>addModel()
$('placeModel').onclick=()=>{
 if(placing){stopPlacing();batchPanel();return}
 let template
 try{template=readModels().find(m=>m.name===$('models').value)}catch{return batchPanel('模型库不可读。',true)}
 if(!template)return batchPanel('模型已移除，请重新打开模型库。',true)
 modelGhost={center:template.center,boxes:[...template.items.map(footprint),...template.dress.added.map(p=>decorBox(p))]}
 focusLayer=false;placing=true;$('placeModel').setAttribute('aria-pressed','true');$('placeModel').textContent='取消放置'
 batchPanel('点击平面图指定中心位置，Esc 取消。')
}
$('models').onchange=()=>{stopPlacing();batchPanel()}
const toolsList=['Move','Layout','Shelf']
function showTool(key){
 stopPlacing()
 for(const t of toolsList){
  $('tool'+t).setAttribute('aria-pressed',String(key===t))
  $('pane'+t).hidden=key!==t
 }
 if(key==='Shelf')refreshModels()
}
for(const k of toolsList)$('tool'+k).onclick=()=>{batchPanel();showTool(k)}
let focusLayer=false
$('layerFocus').onclick=()=>{focusLayer=!focusLayer;planView(batchMap).reset?.();batchPanel()}
function batchPoint(e){
 const r=batchMap.getBoundingClientRect(),m=batchMap.getContext('2d').getTransform()
 return [((e.clientX-r.left)*batchMap.width/r.width-m.e)/m.a,((e.clientY-r.top)*batchMap.height/r.height-m.f)/m.d]
}
$('memberApply').onclick=()=>{
 const row=selectedRows()[0]
 if(!row||row.e&&!$('memberPower').reportValidity())return
 const before=copyState()
 if(row.e){
  const p={...row.p,power:$('memberPower').valueAsNumber}
  if(p.anchor)p.anchor=[row.e.owner.x,row.e.owner.y,row.e.owner.r]
  if(p.anchorSize)p.anchorSize=[...dimensions(row.e.owner),elevation(row.e.owner)]
  writeProp(row.e,p)
 }else row.p.tint=$('memberColor').value
 batchPanel(row.label+' · '+batchResult(before,''))
}
function updateLayer(chosen,rows){
 const member=chosen.length===1?chosen[0]:null
 $('memberBar').hidden=!member||member.kind==='饰品'
 if(member){
  $('memberName').textContent=member.label
  $('memberPowerField').hidden=!member.e
  $('memberColorField').hidden=!!member.e
  if(member.e)$('memberPower').value=member.p.power
  else $('memberColor').value=baseColor(member.p)
 }
 if(placing||!chosen.length&&!editPath.length)focusLayer=false
 $('layerFocus').disabled=placing||!editPath.length&&!chosen.length
 $('layerFocus').setAttribute('aria-pressed',String(focusLayer))
 $('layerFocus').textContent=focusLayer?'全屋视图':'聚焦'
 const id=chosen.length&&layer(chosen[0]),same=id&&chosen.every(r=>layer(r)===id)
 $('layerBack').disabled=!editPath.length
 $('layerEnter').disabled=!same
 $('batchJoin').disabled=chosen.length<2||!!same
 $('batchSplit').disabled=!chosen.some(layer)
 $('applyScale').disabled=$('saveModel').disabled=!chosen.length
 $('layerLabel').textContent=['全屋',...editPath.map(n=>'组 '+n)].join('  ›  ')
 $('layerInfo').textContent=chosen.length?(()=>{
  const [x,y,,u,v]=bounds(chosen.map(r=>r.box))
  return mm(u-x)+' × '+mm(v-y)+' mm'
 })():rows.filter(inScope).length+' 件可选'
 for(const b of $('paneLayout').querySelectorAll('button'))b.disabled=chosen.length<(b.dataset.align.endsWith('gap')?3:2)
}
function navigateLayer(back){
 const id=back?editPath.pop():layer(selectedRows()[0])
 if(!back)editPath.push(id)
 focusLayer=!!editPath.length
 selection=new Set(back?batchRows().filter(r=>layer(r)===id).map(r=>r.id):[])
 $('batchKind').selectedIndex=0;$('batchSearch').value=''
 $('batchList').scrollTop=0
 showTool('Move')
 batchPanel(back?'已返回上层，保留组合选择。':'请选择组内物件，移动、旋转或缩放不会拆组。')
}
$('layerBack').onclick=()=>navigateLayer(true)
$('layerEnter').onclick=()=>navigateLayer(false)
$('applyScale').onclick=()=>{
 const el=$('batchScale')
 if(!el.reportValidity())return
 const r=batchTransform(selection,0,0,0,false,snapEnabled,{scale:el.valueAsNumber/100})
 if(!r.error)el.value=100
 batchPanel(r.error||r.text,!!r.error)
}
for(const b of $('paneLayout').querySelectorAll('button'))b.onclick=()=>arrangeSelection(b.dataset.align)

;
/* src/groups/board.js */
function drawBatch(){
 const rows=batchRows(),chosen=rows.filter(r=>selection.has(r.id))
 const focus=focusLayer?(editPath.length?rows.filter(inScope):chosen):[]
 const ctx=planBase(batchMap,focus)
 const pixel=.1/ctx.getTransform().a
 planWalls(ctx,wallBases)
 for(const r of rows){
  const picked=selection.has(r.id)
  ctx.globalAlpha=inScope(r)?1:.26
  if(r.e&&!picked&&(!focus.length||!inScope(r))){
   ctx.beginPath();ctx.arc(r.p.x,r.p.y,73*pixel,0,2*PI)
   ctx.fillStyle=r.kind==='灯具'?'#ad6915':'#366c95';ctx.fill()
   ctx.lineWidth=13*pixel;ctx.strokeStyle='#fff';ctx.stroke()
   continue
  }
  traceBox(ctx,r.box)
  ctx.fillStyle=picked?'#1596747a':rug(r.p)?'#b29a7822':'#b29a7866'
  ctx.fill();ctx.strokeStyle=picked?'#005b47':'#927f69'
  ctx.lineWidth=pixel*(picked?42:12);ctx.stroke()
  if(r.e){
   ctx.beginPath();ctx.arc(r.p.x,r.p.y,76*pixel,0,2*PI);ctx.fillStyle=picked?'#006950':r.kind==='灯具'?'#af6613':'#325e92';ctx.fill()
  }
 }
 ctx.globalAlpha=1
 const labels=[]
 for(const r of chosen){
  let y=r.p.y+218*pixel
  while(labels.some(([a,b])=>Math.abs(b-y)<258*pixel&&Math.abs(a-r.p.x)<1090*pixel))y+=270*pixel
  if(y>10480)continue
  labels.push([r.p.x,y])
  ctx.fillStyle='#004636';ctx.font='bold 187px system-ui';ctx.textAlign='center'
  ctx.save();ctx.translate(r.p.x,y);ctx.scale(pixel,-pixel)
  ctx.strokeStyle='#fff';ctx.lineWidth=50;ctx.strokeText(r.label,0,0);ctx.fillText(r.label,0,0);ctx.restore()
 }
 if(chosen.length){
  const [x,y]=batchPivot(chosen)
  ctx.fillStyle='#ab3616';ctx.save();ctx.translate(x,y);ctx.scale(pixel,pixel)
  ctx.fillRect(-157,-17,314,34);ctx.fillRect(-17,-157,34,314);ctx.restore()
 }
 if(placing&&modelGhost?.point){
  ctx.save()
  ctx.translate(modelGhost.point[0]-modelGhost.center[0],modelGhost.point[1]-modelGhost.center[1])
  ctx.strokeStyle='#035649';ctx.fillStyle='#06a67b55';ctx.lineWidth=29;ctx.setLineDash([94,40])
  for(const box of modelGhost.boxes){traceBox(ctx,box);ctx.fill();ctx.stroke()}
  ctx.restore()
 }
 const t=batchDrag
 if(!t?.move)return
 ctx.strokeStyle='#007359';ctx.lineWidth=34*pixel;ctx.setLineDash([92*pixel,58*pixel])
 if(t.rect)ctx.strokeRect(t.x,t.y,t.dx,t.dy)
 else for(const b of transformedBoxes(chosen,t.dx,t.dy,0)){traceBox(ctx,b);ctx.stroke()}
}
function batchPanel(message='',error=false){
 const list=$('batchList'),top=list.scrollTop,rows=batchRows(),chosen=rows.filter(r=>selection.has(r.id))
 const filter=$('batchKind').value,word=$('batchSearch').value.trim().toLowerCase()
 list.replaceChildren()
 for(const r of rows){
  if(!inScope(r))continue
  const on=selection.has(r.id),id=layer(r)
  const room=zoneAt(r.p.x,r.p.y)?.name||rooms[getRoom(r.p.x,r.p.y)]?.[0].slice(3)||'室内'
  const label=r.label+' · '+room
  if(!label.toLowerCase().includes(word)||!(filter==='全部'||filter===r.kind||filter==='已选'&&on||filter==='已组合'&&id))continue
  const line=document.createElement('label'),box=document.createElement('input'),tag=document.createElement('small')
  box.type='checkbox';box.checked=on;box.value=r.id
  box.onchange=()=>{toggleRow(r.id);batchPanel();list.querySelector('input[value="'+CSS.escape(r.id)+'"]')?.focus({preventScroll:true})}
  tag.textContent=id?'组 '+id+(chain(r.p).length>editPath.length+1?' ›':''):r.kind
  line.append(box,label,tag);list.append(line)
 }
 if(!list.children.length)list.textContent='没有匹配的物件'
 list.scrollTop=top
 const n=chosen.length
 $('batchCount').textContent='已选 '+n+' 件'
 updateLayer(chosen,rows)
 for(const k of ['Apply','Rotate','Copy','Clear'])$('batch'+k).disabled=!n
 $('batchUndo').disabled=!undo.length;$('batchRedo').disabled=!redo.length
 $('batchStatus').toggleAttribute('data-error',error)
 $('batchStatus').textContent=message||'选中组合后可进入组内。复制时偏移和角度都为 0 会自动找空位。'
 drawBatch()
}
function openBatch(id){
 release();$('opts').hidden=true
 editPath=[];focusLayer=false
 if(id)selection=groupIds(id)
 else selection.clear()
 $('batchKind').selectedIndex=0;$('batchSearch').value=''
 for(const k of ['X','Y','Angle'])$('batch'+k).value=0
 $('batchScale').value=100;showTool('Move')
 batch.showModal();batchPanel()
}
function editBatch(dx,dy,angle,copy=false,snap=snapEnabled){
 let move
 if(!dx&&!dy&&!angle){
  if(!copy)return batchPanel('请输入偏移或角度，或直接拖动选中物件。',true)
  const [x,y,,u,v]=bounds(selectedRows().map(r=>r.box)),w=u-x+90,d=v-y+90
  for(const [a,b] of [[w,0],[-w,0],[0,d],[0,-d]]){
   move=batchTransform(selection,a,b,0,true,snap)
   if(!move.error)break
  }
  if(move.error)return batchPanel('附近没有可用位置，请指定复制偏移量。',true)
 }else move=batchTransform(selection,dx,dy,angle,copy,snap)
 if(move.ids)selection=move.ids
 batchPanel(move.error||move.text,!!move.error)
}
$('batchJoin').onclick=()=>changeLayer(true)
$('batchSplit').onclick=()=>changeLayer(false)
for(const id of ['Apply','Copy'])$('batch'+id).onclick=()=>{
 const fields=['X','Y','Angle'].map(k=>$('batch'+k))
 if(fields.every(f=>f.reportValidity()))editBatch(...fields.map(f=>f.valueAsNumber),id==='Copy')
}
$('batchRotate').onclick=()=>editBatch(0,0,90)
$('batchSearch').oninput=$('batchKind').onchange=()=>batchPanel()
$('batchClear').onclick=()=>{selection.clear();batchPanel()}
$('batchDone').onclick=()=>batch.close()
$('batchRoom').onclick=()=>openBatch(focusPiece?'f'+items.indexOf(focusPiece):null)
$('batchDecor').onclick=()=>openBatch($('decorList').value?'d'+$('decorList').value:null)
$('batchPlan').onclick=$('batchWalk').onclick=()=>openBatch()
batch.onclose=()=>{stopPlacing();batchDrag=null;editPath=[];selection.clear()}
$('batchUndo').onclick=()=>restore(undo,redo)
$('batchRedo').onclick=()=>restore(redo,undo)
batch.onkeydown=e=>{
 if(e.key==='Escape'&&placing){stopPlacing();batchPanel('已取消放置');e.preventDefault();return}
 if(e.key==='Escape'&&batchDrag){batchDrag=null;drawBatch();e.preventDefault();return}
 if(e.target.matches('input:not([type=checkbox]),select'))return
 const step=e.shiftKey?100:10
 const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowDown:[0,-step],ArrowUp:[0,step]}[e.key]
 if(delta&&selection.size){e.preventDefault();editBatch(...delta,0)}
 if(e.key==='z'&&(e.metaKey||e.ctrlKey)){e.preventDefault();$(e.shiftKey?'batchRedo':'batchUndo').click()}
}
function snapBatch(rows,dx,dy){
 let best=66,offset
 for(const r of rows){
  const b=transformedBoxes([r],dx,dy,0)[0]
  if(r.e&&r.p.mount?.kind==='table'&&!rows.some(q=>!q.e&&dependsOn(r.p,q.p))){
   const seat=tableSeat(b,r.p,best,items[r.p.mount.host])
   if(seat&&seat.gap<best){best=seat.gap;offset=seat}
  }
  const wall=faceSeat(b,b[3],b[6]-b[3],false,best)
  if(wall&&wall.gap<best){best=wall.gap;offset=wall}
 }
 return offset?[dx+offset.dx,dy+offset.dy]:[dx,dy]
}
batchMap.onpointerdown=e=>{
 if(batchDrag||e.button!==0)return
 const [x,y]=batchPoint(e)
 if(placing)return addModel([x,y])
 const row=batchRows().filter(r=>inScope(r)&&inBox(r.box,x,y,4.5/batchMap.getContext('2d').getTransform().a)).sort((a,b)=>b.box[6]-a.box[6])[0]
 batchDrag={x,y,id:e.pointerId,row,rect:!row}
 batchMap.setPointerCapture(e.pointerId)
}
batchMap.onpointerleave=()=>{if(placing){modelGhost.point=null;drawBatch()}}
batchMap.onpointermove=e=>{
 if(placing){modelGhost.point=batchPoint(e);drawBatch();return}
 const t=batchDrag
 if(!t||e.pointerId!==t.id)return
 const [x,y]=batchPoint(e)
 let dx=mm(x-t.x),dy=mm(y-t.y)
 if(!t.move&&Math.hypot(dx,dy)*batchMap.getContext('2d').getTransform().a<8.5)return
 if(!t.move&&t.row&&!selection.has(t.row.id)){
  if(focusLayer&&!editPath.length)return
  selection=groupIds(t.row.id)
 }
 if(t.row&&snapEnabled&&!e.altKey)[dx,dy]=snapBatch(selectedRows(),dx,dy)
 Object.assign(t,{move:true,dx,dy})
 $('batchStatus').textContent=t.rect?'框选中心在框内的物件':'平移 '+mm(dx)+' / '+mm(dy)+' mm，松手检查碰撞'
 drawBatch()
}
batchMap.onpointerup=batchMap.onpointercancel=batchMap.onlostpointercapture=e=>{
 const t=batchDrag
 if(!t||t.id!==e.pointerId)return
 if(e.type==='pointerup')batchMap.onpointermove(e)
 batchDrag=null
 if(e.type!=='pointerup')return batchPanel('已取消')
 if(!t.move){
  if(t.row)toggleRow(t.row.id);else selection.clear()
 }else if(t.rect){
  const rows=batchRows().filter(inScope)
  for(const r of rows)if((r.p.x-t.x)*(r.p.x-t.x-t.dx)<=0&&(r.p.y-t.y)*(r.p.y-t.y-t.dy)<=0){
   for(const q of cohort(rows,r))selection.add(q.id)
  }
 }else return editBatch(t.dx,t.dy,0,false,snapEnabled&&!e.altKey)
 batchPanel()
}

;
/* src/network/segments.js */
function outletBox(u){
 const b=['',u.x-u.w/2,u.y-u.d/2,u.z-u.h/2,u.x+u.w/2,u.y+u.d/2,u.z+u.h/2]
 return twist(b,b,u.angle)
}
// Clip a finite 3-D segment against the oriented envelope expanded by its radius.
// The square expansion at corners deliberately errs on the side of review.
function lineHit(u,o,w,d,h,z){
 if(u.via?.length)return pieces(u).some(v=>lineHit(v,o,w,d,h,z))
 return !!clipLine(u,o,w,d,h,z)
}
function clipLine(u,o,w,d,h,z){
 const a=rotated(u.x-o.x,u.y-o.y,0,0,-o.r*90),b=rotated(u.x2-o.x,u.y2-o.y,0,0,-o.r*90)
 let lo=0,hi=1
 for(const [p,q,span] of [[a[0],b[0],w],[a[1],b[1],d],[u.z-z-h/2,u.z2-z-h/2,h]]){
  const half=(span+u.dia)/2,v=q-p
  if(Math.abs(v)<1e-8){if(Math.abs(p)>half)return false;continue}
  const t=(-half-p)/v,k=(half-p)/v
  lo=Math.max(lo,Math.min(t,k));hi=Math.min(hi,Math.max(t,k))
  if(lo>hi)return false
 }
 return [lo,hi]
}
const terminal=(u,end)=>end?[u.x2,u.y2,u.z2]:[u.x,u.y,u.z]
function equipmentLink(u,o,end){
 const [x,y,z]=terminal(u,end),[w,d,h]=dimensions(o)
 const [a,b]=rotated(x-o.x,y-o.y,0,0,-90*o.r)
 return {host:items.indexOf(o),name:o.type,end,a:clamp(a/w,-.5,.5),b:clamp(b/d,-.5,.5),c:clamp((z-elevation(o))/h,0,1)}
}
function joint(u){
 const l=u.link,o=items[l.host],[w,d,h]=dimensions(o)
 const port=l.bay==null?l:cabinetPorts(o).find(p=>p.bay===l.bay&&p.type===u.type)||l
 const [dx,dy]=rotated(port.a*w,port.b*d,0,0,90*o.r)
 const target=[o.x+dx,o.y+dy,elevation(o)+port.c*h],point=terminal(u,l.end)
 return {target,point,gap:Math.hypot(...point.map((v,i)=>v-target[i]))}
}
// Closest points are either on a boundary or the unconstrained minimum
// inside both finite segments. Work in mm, including vertical risers.
function pipeDistance(u,v){
 if(u.via?.length||v.via?.length){
  let min=Infinity
  for(const a of pieces(u))for(const b of pieces(v))min=Math.min(min,pipeDistance(a,b))
  return min
 }
 const a=terminal(u,0),b=terminal(v,0)
 const sub=(x,y)=>x.map((n,i)=>n-y[i]),dot=(x,y)=>x.reduce((s,n,i)=>s+n*y[i],0)
 const r=sub(a,b),p=sub(terminal(u,1),a),q=sub(terminal(v,1),b)
 const A=dot(p,p),B=dot(p,q),C=dot(q,q),D=dot(p,r),E=dot(q,r),det=A*C-B*B
 const dist=(s,t)=>Math.hypot(...r.map((n,i)=>n+clamp(s,0,1)*p[i]-clamp(t,0,1)*q[i]))
 let best=Math.min(dist(0,E/(C||1)),dist(1,(E+B)/(C||1)),dist(-D/(A||1),0),dist((B-D)/(A||1),1))
 if(det>A*C*1e-12)best=Math.min(best,dist((B*E-C*D)/det,(A*E-B*D)/det))
 return best
}
// A route owns its endpoints. Interior bends are regenerated on commit,
// never in the animation loop. Parent indices always precede their branches.
const pipePoints=u=>[terminal(u,0),...u.via||[],terminal(u,1)]
const distance3=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
const segment=(u,[x,y,z],[x2,y2,z2])=>({type:u.type,dia:u.dia,x,y,z,x2,y2,z2})
function pieces(u){
 if(!u.via?.length)return [u]
 const points=pipePoints(u)
 return points.slice(1).map((p,i)=>segment(u,points[i],p))
}
function nearestPoint(p,a,b){
 const v=b.map((n,i)=>n-a[i]),dot=v.reduce((s,n,i)=>s+n*(p[i]-a[i]),0)
 const t=clamp(dot/(v.reduce((s,n)=>s+n*n,0)||1),0,1)
 return a.map((n,i)=>n+t*v[i])
}
function branchPoint(main,target){
 if(!pipeKind(main))return terminal(main,0)
 let best,dist=Infinity
 for(const part of pieces(main)){
  const p=nearestPoint(target,terminal(part,0),terminal(part,1)),d=distance3(p,target)
  if(d<dist){best=p;dist=d}
 }
 return best
}
function setTerminal(u,end,[x,y,z]){
 if(end)Object.assign(u,{x2:x,y2:y,z2:z})
 else Object.assign(u,{x,y,z})
}
function simplifyPath(points){
 const path=[]
 for(const q of points){
  const p=path.at(-1),a=path.at(-2)
  if(p&&distance3(p,q)<.001)continue
  if(a&&Math.abs(distance3(a,p)+distance3(p,q)-distance3(a,q))<.0001)path.pop()
  path.push(q)
 }
 return path
}
function routeWalls(){
 return M.B.filter(b=>b[0].startsWith('墙体/')).map(b=>{
  const [a,c,d]=outline(b),dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  return [b,{x:(a[0]+d[0])/2,y:(a[1]+d[1])/2,r:Math.atan2(c[1]-a[1],c[0]-a[0])*2/PI},dist(a,c),dist(c,d)]
 })
}
function routeUnits(){
 const list=items.filter(o=>!rug(o))
 if(!dress.services)for(const {type,x,y,z} of serviceKits())list.push({type,x,y,lift:z,r:0})
 return list
}
function wallTrack(a,b,groove,walls){
 let best,cost=Infinity
 for(const [box,,w,d] of walls){
  if(box[6]-box[3]<groove.w||Math.min(w,d)<groove.d)continue
  const ring=outline(box)
  for(const side of w>=d?[0,2]:[1,3]){
   const p=ring[side],q=ring[(side+1)%4]
   const shift=[(box[1]+box[4]-p[0]-q[0])/2,(box[2]+box[5]-p[1]-q[1])/2]
   function project(v){
    const xy=nearestPoint([v[0],v[1],0],[...p,0],[...q,0])
    return [...shift.map((n,i)=>xy[i]+n*groove.d/Math.min(w,d)),clamp(v[2],box[3]+groove.w/2,box[6]-groove.w/2)]
   }
   const start=project(a),end=project(b)
   if(distance3(start,end)<1)continue
   const score=distance3(a,start)+distance3(b,end)
   if(score<cost){
    cost=score
    best={wall:box[0],normal:[...shift.map(n=>n*2/Math.min(w,d)),0],points:simplifyPath([start,[end[0],end[1],start[2]],end])}
   }
  }
 }
 return best
}
function channels(u){return u.track?[u.track,...u.moreTracks||[]]:[]}
function runLength(path){
 let sum=0
 for(let i=1;i<path.length;i++)sum+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
 return sum
}
// Orthogonal A* with exact terminal axes. Index expanded obstacles once per
// route, then test the whole edge (thin, rotated partitions included).

;
/* src/network/routing.js */
function roomRoute(u,a,b,{blocks},prior,h){
 function axis(i,max){
  const marks=new Set([a[i],b[i]])
  for(let x=0;x<=max;x+=100)marks.add(x)
  return [...marks].sort((x,y)=>x-y)
 }
 const xs=axis(0,14100),ys=axis(1,10500),w=xs.length,size=w*ys.length
 const id=p=>xs.indexOf(p[0])+w*ys.indexOf(p[1]),start=id(a),goal=id(b)
 const buckets=new Map(),key=(x,y)=>Math.floor(x/500)+64*Math.floor(y/500)
 function register(x,y,r,s,pad,test){
  for(let i=Math.floor((x-pad)/500);i<=Math.floor((r+pad)/500);i++)
   for(let j=Math.floor((y-pad)/500);j<=Math.floor((s+pad)/500);j++){
    const k=i+64*j
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(test)
   }
 }
 for(const [box,o,dx,dy] of blocks){
  const wall=String(box[0]).startsWith('墙体/'),z=wall?Math.max(1,h):h
  if(box[3]>z+u.dia/2||box[6]<z-u.dia/2)continue
  register(box[1],box[2],box[4],box[5],u.dia/2+101,(v,k,j)=>{
   if(!wall&&items[u.link?.host]===o&&(u.link.end?j===goal:k===start))return 0
   const edge=z===h?v:{...v,z,z2:z}
   return lineHit(edge,o,dx,dy,box[6]-box[3],box[3])?wall?(u.mode==='cross'?180:18000):40000:0
  })
 }
 for(const main of prior)for(const v of pieces(main)){
  const gap=(v.dia+u.dia)/2
  if(h+gap<Math.min(v.z,v.z2)||h-gap>Math.max(v.z,v.z2))continue
  const x=Math.min(v.x,v.x2),y=Math.min(v.y,v.y2),r=Math.max(v.x,v.x2),s=Math.max(v.y,v.y2)
  const parallel=(x===r||y===s)&&(v.z===v.z2||x===r&&y===s)
  const dz2=Math.max(0,Math.min(v.z,v.z2)-h,h-Math.max(v.z,v.z2))**2
  const joins=compatibleFeed(u,main)
  register(x,y,r,s,gap+101,(edge,k,j)=>{
   if(joins&&(k===start||j===goal))return 0
   // Exact distance between two axis-aligned segments, including risers.
   if(!parallel)return pipeDistance(edge,v)<=gap?25000:0
   const dx=Math.max(0,x-Math.max(edge.x,edge.x2),Math.min(edge.x,edge.x2)-r)
   const dy=Math.max(0,y-Math.max(edge.y,edge.y2),Math.min(edge.y,edge.y2)-s)
   return dx*dx+dy*dy+dz2<=gap*gap?25000:0
  })
 }
 const dist=new Float64Array(size).fill(Infinity),prev=new Int32Array(size).fill(-1),heap=[]
 const pos=k=>[xs[k%w],ys[Math.floor(k/w)],h]
 function push(k,cost){
  const [x,y]=pos(k),entry=[cost+Math.abs(b[0]-x)+Math.abs(b[1]-y),k,cost]
  dist[k]=cost
  let i=heap.length
  while(i&&heap[(i-1)>>1][0]>entry[0]){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
  heap[i]=entry
 }
 push(start,0)
 while(heap.length){
  const [,k,cost]=heap[0],last=heap.pop()
  if(heap.length){
   let i=0
   while(2*i+1<heap.length){
    let child=2*i+1
    if(heap[child+1]?.[0]<heap[child][0])child++
    if(heap[child][0]>=last[0])break
    heap[i]=heap[child];i=child
   }
   heap[i]=last
  }
  if(cost>dist[k])continue
  if(k===goal){
   const points=[]
   for(let i=k;i>=0;i=prev[i])points.push(pos(i))
   const path=simplifyPath(points.reverse())
   return path.length<=100?path:null
  }
  const p=pos(k),tests=buckets.get(key(p[0],p[1]))
  for(const j of [k-1,k+1,k-w,k+w]){
   if(j<0||j>=size||Math.abs(j%w-k%w)>1||dist[j]<=cost)continue
   const q=pos(j)
   let next=cost+distance3(p,q)+(prev[k]>=0&&k-prev[k]!==j-k?55:0)
   if(next>=dist[j])continue
   if(getRoom(q[0],q[1])<0)next+=90000
   if(tests){
    const v=segment(u,p,q)
    for(const test of tests)next+=test(v,k,j)
   }
   if(next<dist[j]){prev[j]=k;push(j,next)}
  }
 }
 return null
}
function wallFaces(g,walls){
 const faces=[]
 for(const [box,,w,d] of walls){
  if(box[6]-box[3]<g.w||Math.min(w,d)<g.d)continue
  const ring=outline(box)
  for(const i of w>=d?[0,2]:[1,3]){
   const p=ring[i],q=ring[(i+1)%4]
   const normal=[(box[1]+box[4]-p[0]-q[0])/Math.min(w,d),(box[2]+box[5]-p[1]-q[1])/Math.min(w,d),0]
   const inset=v=>[v[0]+normal[0]*g.d/2,v[1]+normal[1]*g.d/2,0]
   faces.push({wall:box[0],normal,p:inset(p),q:inset(q),low:box[3]+g.w/2,high:box[6]-g.w/2})
  }
 }
 return faces
}
function wallAnchor(v,faces){
 let result,best=Infinity
 for(const face of faces){
  const p=nearestPoint(v,face.p,face.q)
  p[2]=clamp(v[2],face.low,face.high)
  const d=distance3(v,p)
  if(d<best){best=d;result={face,p}}
 }
 return result
}
// Connect inset wall faces only at real joints, never across a door gap.
function wallJoint(a,b,z){
 if(z<b.low||z>b.high||a.wall===b.wall)return
 const [x,y]=a.p,dx=a.q[0]-x,dy=a.q[1]-y
 const [r,s]=b.p,dr=b.q[0]-r,ds=b.q[1]-s,det=dx*ds-dy*dr
 if(Math.abs(det)<.001){
  if(a.normal[0]*b.normal[0]+a.normal[1]*b.normal[1]<.999)return
  for(const p of [a.p,a.q,b.p,b.q])if(distance3(p,nearestPoint(p,a.p,a.q))<1&&distance3(p,nearestPoint(p,b.p,b.q))<1)return [p[0],p[1],z]
 }else{
  const t=((r-x)*ds-(s-y)*dr)/det,k=((r-x)*dy-(s-y)*dx)/det
  if(t>=0&&t<=1&&k>=0&&k<=1)return [x+t*dx,y+t*dy,z]
 }
}
function wallChain(first,last,faces){
 const queue=[first],seen=new Set([first.face])
 for(const entry of queue){
  const {face,p}=entry
  if(face===last.face){
   const tracks=[]
   let end=last.p
   for(let node=entry;node;node=node.prev){
    const {wall,normal}=node.face
    const points=simplifyPath([node.p,[end[0],end[1],node.p[2]],end])
    if(points.length>1)tracks.unshift({wall,normal,points})
    end=node.p
   }
   if(tracks.length<=33)return tracks
   break
  }
  for(const next of faces)if(!seen.has(next)){
   const joint=wallJoint(face,next,p[2])
   if(joint){queue.push({face:next,p:joint,prev:entry});seen.add(next)}
  }
 }
 return []
}
function acrossRooms(u,env,prior,level=null){
 delete u.track;delete u.moreTracks
 const a=terminal(u,0),b=terminal(u,1),g=u.groove
 let from=a,to=b
 const legs=[]
 if(g&&g.kind!=='floor'){
  const faces=wallFaces(g,env.walls),start=wallAnchor(a,faces),end=wallAnchor(b,faces)
  if(start&&end){
   if(g.kind==='wall'){
    const chain=wallChain(start,end,faces)
    if(chain.length){
     u.track=chain[0]
     if(chain.length>1)u.moreTracks=chain.slice(1)
     return simplifyPath([a,...chain.flatMap(t=>t.points),b])
    }
    // Preserve the single-wall projection when two surfaces are disconnected.
    const single=wallTrack(a,b,g,env.walls)
    if(single){
     u.track={...single,partial:true}
     return simplifyPath([a,...single.points,b])
    }
   }else{
    from=start.p;to=end.p
    for(const {p,face} of [start,end]){
     const {wall,normal,low}=face
     if(low<=g.w/2&&p[2]>0)legs.push({wall,normal,points:[p,[p[0],p[1],0]]})
    }
   }
  }
 }
 if(u.house&&u.link&&!g){
  // Leave room for the riser outside the appliance footprint.
  const o=items[u.link.host],k=u.link.end,p=k?b:a
  const [dx,dy]=rotated(0,u.dia/2+12,0,0,(o.r+serviceTurn(o.type))*90)
  const stub=[clamp(Math.round(p[0]+dx),-2000,16000),clamp(Math.round(p[1]+dy),-2000,13000),p[2]]
  if(k)to=stub
  else from=stub
 }
 const buried=g&&g.kind!=='wall',h=buried?-g.d/2:(level??a[2])
 const path=roomRoute(u,from,to,env,prior,h)
 if(!path)return autoPath({...u,groove:undefined},env,prior)
 if(buried&&path.length>1){
  u.track={points:path}
  if(legs.length)u.moreTracks=legs
 }
 return simplifyPath([a,from,...path,to,b])
}

// Positive per-mille fall applies to horizontal distance only. Never silently
// move a linked appliance or a branch inlet to make an impossible run fit.

;
/* src/network/grade.js */
function gradeRoute(u,path){
 if(!u.slope)return path
 const original=path,bed=channels(u).find(t=>!t.wall)
 const start=path[0],end=path.at(-1),fall=runLength(path)*u.slope/1000
 const lockEnd=u.link?.end===1
 const fixed=lockEnd&&u.parent!=null
 let high=lockEnd&&!fixed?end[2]+fall:start[2]
 if(bed){
  path=bed.points
  high=path[0][2]
 }
 const graded=[]
 let z=high
 for(const [i,p] of path.entries()){
  if(i)z-=Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1])*u.slope/1000
  graded.push([p[0],p[1],z])
 }
 if(high>5000||z< -2000)return original
 if(bed){
  const legs=u.moreTracks||[]
  const anchor=i=>legs.find(t=>distance3([...t.points[0].slice(0,2),path[i][2]],path[i])<.01)?.points[0]
  return simplifyPath([start,anchor(0),...graded,anchor(path.length-1),end].filter(Boolean))
 }
 let previous=start,level=high
 for(const track of channels(u))track.points=track.points.map(p=>{
  level-=runLength([previous,p])*u.slope/1000
  previous=p
  return [p[0],p[1],level]
 })
 if(u.house&&drainage(u))graded.push(end)
 else if(!lockEnd)setTerminal(u,1,graded.at(-1))
 else if(!fixed)setTerminal(u,0,graded[0])
 else graded.push(end)
 return simplifyPath(graded)
}
function crossingPoints(u,walls){
 const cuts=channels(u),points=[]
 for(const v of pieces(u))for(const [b,o,w,d] of walls){
  const p=terminal(v,0),q=terminal(v,1)
  // Locate the centre of the clipped portion, also for an oblique partition.
  const edge=u.mode&&u.groove&&v.z<0&&v.z2<0?{...v,z:1,z2:1}:v
  const span=clipLine(edge,o,w,d,b[6]-b[3],b[3])
  if(!span)continue
  const k=(span[0]+span[1])/2
  const centre=p.map((x,i)=>x+k*(q[i]-x))
  // A channel may touch this wall at a terminal and pierce it elsewhere.
  if(cuts.some(t=>t.wall===b[0]&&t.points.some((end,i)=>i&&
   distance3(centre,nearestPoint(centre,t.points[i-1],end))<=(u.groove.d+u.dia)/2+.01)))continue
  points.push({wall:b[0],p:centre})
 }
 return points
}
function autoPath(u,env,prior){
 const a=terminal(u,0),b=terminal(u,1),[x,y,z]=a,[r,s,t]=b
 const g=u.groove
 delete u.track
 if(g?.kind==='wall'){
  const track=wallTrack(a,b,g,env.walls)
  if(track){u.track=track;return simplifyPath([a,...track.points,b])}
 }
 const floor=g?.kind==='floor'
 const levels=floor?[-g.d/2]:[...new Set([z,t])]
 let best,score=Infinity,bed
 const obstacles=env.blocks.filter(([box])=>box[1]<Math.max(x,r)+1500&&box[4]>Math.min(x,r)-1500&&
  box[2]<Math.max(y,s)+1500&&box[5]>Math.min(y,s)-1500)
 const margin=u.dia/2+12
 // Cull remote segments before the finite 3-D distance check.
 const nearby=prior.flatMap(pieces).filter(v=>{
  const pad=1500+(u.dia+v.dia)/2
  return Math.max(v.x,v.x2)>=Math.min(x,r)-pad&&Math.min(v.x,v.x2)<=Math.max(x,r)+pad&&
   Math.max(v.y,v.y2)>=Math.min(y,s)-pad&&Math.min(v.y,v.y2)<=Math.max(y,s)+pad
 })
 function tryPath(points){
  const route=simplifyPath([a,...points,b])
  if(route.length<2)return
  let cost=55*(route.length-2)
  for(let i=1;i<route.length;i++){
   const p=route[i-1],q=route[i],v=segment(u,p,q)
   cost+=distance3(p,q)
   if(cost>=score)return
   if(getRoom((p[0]+q[0])/2,(p[1]+q[1])/2)<0)cost+=200000
   for(const [box,o,w,d] of obstacles){
    if(items[u.link?.host]===o&&(u.link.end?i===route.length-1:i===1))continue
    if(lineHit(v,o,w,d,box[6]-box[3],box[3]))cost+=50000
   }
   for(const other of nearby){
    if(pipeDistance(v,other)>(u.dia+other.dia)/2)continue
    if(other.type===u.type&&[p,q].some(pt=>distance3(pt,branchPoint(other,pt))<=1))continue
    cost+=30000
   }
  }
  if(cost<score){best=route;score=cost;bed=points}
 }
 for(const h of levels){
  const start=[x,y,h],end=[r,s,h]
  tryPath([start,[r,y,h],end])
  tryPath([start,[x,s,h],end])
  if(score<30000)continue
  const xs=new Set(),ys=new Set()
  for(const [box] of obstacles){
   if(box[3]>h+margin||box[6]<h-margin)continue
   if(box[1]>Math.max(x,r)+margin||box[4]<Math.min(x,r)-margin||box[2]>Math.max(y,s)+margin||box[5]<Math.min(y,s)-margin)continue
   xs.add(Math.floor(box[1]-margin));xs.add(Math.ceil(box[4]+margin))
   ys.add(Math.floor(box[2]-margin));ys.add(Math.ceil(box[5]+margin))
  }
  for(const k of xs)if(k>0&&k<14045)tryPath([start,[k,y,h],[k,s,h],end])
  for(const k of ys)if(k>0&&k<10420)tryPath([start,[x,k,h],[r,k,h],end])
 }
 // If a crossing remains, also try changing elevation at both terminals.
 if(score>=30000&&!g&&nearby.length&&u.type!=='下水'&&u.type!=='排污'){
  const offset=Math.ceil(margin+Math.max(...nearby.map(v=>v.dia/2)))
  for(const h of [Math.min(z,t)-offset,Math.max(z,t)+offset]){
   if(h<margin||h>2800-margin)continue
   tryPath([[x,y,h],[r,y,h],[r,s,h]])
   tryPath([[x,y,h],[x,s,h],[r,s,h]])
  }
 }
 if(floor&&bed&&distance3(bed[0],bed.at(-1))>=1)u.track={points:simplifyPath(bed)}
 return best||[a,b]
}

;
/* src/network/power.js */
function circuitLoads(lines,settings){
 const groups=new Map()
 for(const [i,u] of lines.entries())if(electrical(u)){
  const name=u.circuit||'未分回路'
  if(!groups.has(name))groups.set(name,{name,watts:0,length:0,missing:0})
  const group=groups.get(name)
  if(pipeKind(u)){
   for(const v of pieces(u))group.length+=distance3(terminal(v,0),terminal(v,1))/1000
  }
  // A generated wire starting at a panel has its load on the panel.
  if(u.watts!=null)group.watts+=u.watts
  else if(u.type!=='开关'&&!(u.house&&u.parent!=null&&!pipeKind(lines[u.parent]))&&
   !lines.some(v=>v.parent===i&&v.watts!=null&&!pipeKind(u)))group.missing++
 }
 for(const g of groups.values()){
  g.spec=branchSpec(settings,g.name)
  const {voltage,pf,drop,breaker,amps}=g.spec
  g.current=g.watts/(voltage*pf)
  g.alerts=[]
  if(settings.board){
   const b=g.spec
   if(b.device==='待核'||b.curve==='待核')g.alerts.push('断路器或曲线待核')
   if(!hasLeak(b))g.alerts.push('漏电保护待复核')
   else if(!b.leak||b.type==='待核')g.alerts.push('漏电动作电流或类型待填')
   if(b.device==='MCB+RCCB'){
    if(!b.rccb)g.alerts.push('独立漏保额定电流待核')
    else if(b.rccb<g.current||b.rccb<breaker)g.alerts.push('独立漏保额定值与负载或断路器不匹配，请复核')
   }
  }
  if(g.missing)g.alerts.push(g.missing+' 项未填功率')
  if(!g.length)g.alerts.push('未布线')
  if(g.name==='未分回路')g.alerts.push('请指定回路')
  if(breaker==null)g.alerts.push('未填保护额定值')
  else if(g.current>breaker)g.alerts.push('超过保护额定值')
  if(!g.watts||!g.length||g.missing||g.name==='未分回路')continue
  // Single-phase copper, concentrated load at total route length. The
  // installation-specific corrected ampacities must be supplied separately.
  const loss=s=>200*g.current*g.length/1000*(23.7*pf/s+.08*Math.sqrt(1-pf*pf))/voltage
  g.minimum=sections.find(s=>loss(s)<=drop)
  if(!g.minimum)g.alerts.push('压降超出规格表')
  if(amps.every(a=>a==null))g.alerts.push('缺修正载流量')
  else if(breaker!=null&&g.current<=breaker&&g.minimum){
   g.area=sections.find((s,i)=>s>=g.minimum&&amps[i]!=null&&amps[i]>=breaker)
   if(!g.area)g.alerts.push('所填规格均不满足')
  }
  const size=g.area||g.minimum
  if(size){g.diameter=Math.sqrt(4*size/Math.PI);g.loss=loss(size)}
 }
 return [...groups.values()]
}
function checkLimits(u,rules,warn){
 if(drainage(u)){
  const slopes=[]
  for(const v of pieces(u)){
   const distance=Math.hypot(v.x2-v.x,v.y2-v.y)
   if(distance>.01)slopes.push(1000*(v.z-v.z2)/distance)
  }
  if(slopes.length){
   const min=Math.min(...slopes),max=Math.max(...slopes)
   if(min<=0)warn('存在平坡或倒坡')
   if(rules.minFall==null||rules.maxFall==null)warn('待补排水坡度范围')
   if(rules.minFall!=null&&min<rules.minFall-1e-5)warn('最低坡度 '+min.toFixed(2)+'‰ 低于下限')
   if(rules.maxFall!=null&&max>rules.maxFall+1e-5)warn('最高坡度 '+max.toFixed(2)+'‰ 超过上限')
  }
 }
 const g=u.groove
 if(!g)return
 for(const key of ['wall','floor'])if(g.kind===key||g.kind==='mixed'){
  const limit=rules[key+'Limit'],label=key==='wall'?'墙槽':'地槽'
  if(limit==null)warn(label+'允许深度待核')
  else if(g.d>limit)warn(label+'深 '+g.d+' mm 超过限值 '+limit+' mm')
 }
 if(u.type==='燃气')warn('燃气开槽需专项复核')
}

function utilityNeeds(type){
 const needs=[]
 if(/水槽|副槽|卫盆|洗漱台|洗衣机|洗碗机|花洒|热水器|坐便器|马桶/.test(type))needs.push('上水')
 if(/水槽|副槽|卫盆|洗漱台|洗衣机|洗碗机|花洒/.test(type))needs.push('下水')
 if(/坐便器|马桶/.test(type))needs.push('排污')
 if(/灶具|燃气热水器/.test(type))needs.push('燃气')
 if(/冰箱|电脑桌|学习桌|洗漱台|洗衣机|洗碗机|智能马桶|热水器|烘干机|空调|钢琴|电视柜|烤箱|升降桌|电动沙发/.test(type))needs.push('电线')
 return needs
}
// Each embedded connection is keyed by cabinet, compartment and network.
// Its normalized coordinates are recalculated after a divider moves.
function cabinetPorts(o){
 if(o.type!=='定制橱柜')return []
 const [w,,h]=dimensions(o),{widths}=cabinetLayout(o),ports=[]
 let left=18-w/2
 cabinetSpec(o).bays.forEach((name,bay)=>{
  const center=left+widths[bay]/2
  left+=widths[bay]+18
  if(!inserts[name])return
  for(const type of utilityNeeds(inserts[name][0])){
   const x=center+(type==='上水'?-90:type==='电线'?90:0)
   ports.push({type,name,bay,end:drainage({type})?0:1,a:x/w,b:.5,c:(type==='下水'?150:type==='燃气'?h-110:350)/h})
  }
 })
 return ports
}
function connectCase(lines,o,rules){
 const host=items.indexOf(o)
 for(const {type,name,...port} of cabinetPorts(o)){
  const index=supplyTypes.indexOf(type)
  const match=lines.find(u=>u.link?.host===host&&u.link.bay===port.bay&&u.type===type)
  if(match){
   if(type==='电线'&&match.link.appliance!==name){
    if(name==='洗碗机')match.watts=1828
    else delete match.watts
   }
   Object.assign(match.link,port,{appliance:name})
   continue
  }
  const u={type,auto:true,house:true,mode:rules.mode,dia:[25,50,110,25,20][index],link:{...port,host,name:o.type,appliance:name}}
  if(type==='电线'){
   u.cores=3;u.circuit='厨房'
   if(name==='洗碗机')u.watts=1828
  }
  if(drainage(u)&&rules.minFall!=null)u.slope=rules.minFall
  if(rules.slot&&['上水','电线'].includes(type))u.groove={kind:rules.slot,w:u.dia+20,d:u.dia+10}
  setTerminal(u,1-port.end,rules.sources[index])
  setTerminal(u,port.end,joint(u).target)
  lines.push(u)
 }
}
function updateCaseLines(o,remove=false){
 if(o.type!=='定制橱柜')return ''
 const host=items.indexOf(o),ports=remove?[]:cabinetPorts(o)
 const lines=dress.utilities||[],next=[],remap=new Map()
 for(const [i,u] of lines.entries()){
  if(u.link?.host===host&&u.link.bay!=null&&!ports.some(p=>p.bay===u.link.bay&&p.type===u.type))continue
  remap.set(i,next.length)
  next.push(u)
 }
 if(next.length===lines.length&&!ports.length)return ''
 if(ports.filter(p=>!next.some(u=>u.link?.host===host&&u.link.bay===p.bay&&u.type===p.type)).length+next.length>200)return '管线超过 200 项，未应用'
 for(const u of next)if(u.parent!=null){
  if(remap.has(u.parent))u.parent=remap.get(u.parent)
  else delete u.parent
 }
 if(!remove)connectCase(next,o,dress.engineering||engineeringDefaults)
 dress.utilities=next
 return ''
}
function wholeNetwork(old,rules){
 // Manual records and any upstream segments they depend on form a stable
 // prefix. Regenerating never consumes furniture slots twice.
 const keep=new Set(),remap=new Map(),lines=[]
 for(let i=old.length-1;i>=0;i--){
  if(old[i].house&&!keep.has(i))continue
  keep.add(i)
  if(old[i].parent!=null)keep.add(old[i].parent)
 }
 for(const i of [...keep].reverse()){
  const u=structuredClone(old[i])
  if(u.parent!=null)u.parent=remap.get(u.parent)
  remap.set(i,lines.length);lines.push(u)
 }
 const fixed=lines.length
 function add(type,point,circuit,link,parent){
  const idx=supplyTypes.indexOf(type),port=rules.sources[idx],out=type==='下水'||type==='排污'
  const u={type,auto:true,mode:rules.mode,house:true,dia:[25,50,110,25,20][idx]}
  if(type==='电线')u.cores=3
  if(circuit)u.circuit=circuit
  if(link)u.link=link
  if(parent!=null)u.parent=parent
  setTerminal(u,0,out||parent!=null?point:port)
  setTerminal(u,1,out||parent!=null?port:point)
  if(out&&rules.minFall!=null)u.slope=rules.minFall
  if(rules.slot&&type!=='燃气'&&!out&&circuit!=='照明')u.groove={kind:rules.slot,w:u.dia+20,d:u.dia+10}
  const previous=old.find(v=>v.house&&v.type===type&&(link?v.link?.host===link.host:
   parent!=null?v.parent!=null&&remap.get(v.parent)===parent:!v.link&&v.circuit===circuit&&distance3(terminal(v,1),point)<1))
  if(previous?.watts!=null)u.watts=previous.watts
  else if(type==='电线'&&link?.name===fittingNames.Washer)u.watts=1828
  lines.push(u)
 }
 for(const [host,o] of items.entries())for(const type of utilityNeeds(o.type)){
  if(lines.some(v=>v.link?.host===host&&(v.type===type||type==='电线'&&v.type==='插座')))continue
  const out=drainage({type}),[w,d,h]=dimensions(o),turn=serviceTurn(o.type)
  // Separate the different connections on the rear face, including kits
  // whose CAD depth axis is X. These are editable nominal positions.
  const side=turn%2?d:w,depth=turn%2?w:d
  const offset=type==='上水'?-1:type==='电线'&&utilityNeeds(o.type).length>1?1:0
  const [dx,dy]=rotated(offset*Math.min(120,side*.3),depth/2,0,0,(o.r+turn)*90)
  const point=[o.x+dx,o.y+dy,elevation(o)+Math.min(out?150:350,h)]
  const circuit=type==='电线'?(/冰箱|厨房|洗碗机|烤箱/.test(o.type)?'厨房':/洗漱台|洗衣机|马桶/.test(o.type)?'厨卫':'普通插座'):''
  add(type,point,circuit,equipmentLink(segment({type},point,point),o,out?0:1))
 }
 for(const o of items)if(o.type==='定制橱柜')connectCase(lines,o,rules)
 for(let i=0;i<fixed;i++){
  const v=lines[i]
  if(pipeKind(v)||lines.some(u=>u.type==='电线'&&(u.parent===i||
    compatibleFeed(u,v)&&[0,1].some(k=>distance3(terminal(u,k),terminal(v,0))<1))))continue
  add('电线',terminal(v,0),v.circuit,null,i)
 }
 // Strip emitters are samples of an appliance already counted above.
 for(const [x,y,z,,,kind] of lamps){
  if(kind===3||z<1800)continue
  const p=[x,y,z].map(Math.round)
  if(!lines.some(u=>u.type==='电线'&&[0,1].some(k=>distance3(terminal(u,k),p)<1)))add('电线',p,'照明')
 }
 if(lines.length>200)throw Error('自动规划后超过 200 项，请减少端点。')
 return {lines,fixed}
}
function designReview(lines,rules){
 const circuits=circuitLoads(lines,rules)
 const warnings=routeChecks(lines,rules)
 warnings.push(...powerWarnings(circuits,rules))
 for(const check of installChecks(lines)){
  const first=check.conflicts.find(c=>lines[c.index].auto)
  warnings.push({i:first?.index,text:check.text})
 }
 return {lines,rules,circuits,warnings}
}
function designDraft(rules,generate){
 const original={items,dress}
 try{
  items=items.slice()
  dress=structuredClone(dress)
  dress.engineering=rules
  const old=dress.utilities||[]
  let fixed=old.length
  if(generate){
   if(!dress.services){
    const list=serviceKits()
    if(items.length+list.length>200)throw Error('启用厨卫配套后超过 200 件，请减少物件。')
    appendServices(list)
   }
   const result=wholeNetwork(old,rules)
   dress.utilities=result.lines;fixed=result.fixed
   planNetwork(result.lines)
  }
  if(!validUtilities(dress))throw Error('请检查接口坐标、坡度、回路和管径。')
  return {...designReview(dress.utilities||[],rules),items,dress,fixed,generate}
 }finally{items=original.items;dress=original.dress}
}

;
/* src/network/repair.js */
function routeEnvironment(){
 const walls=routeWalls(),blocks=walls.slice()
 for(const o of routeUnits()){
  const box=footprint(o)
  box[3]=elevation(o);box[6]+=box[3]
  blocks.push([box,o,...dimensions(o).slice(0,2)])
 }
 return {walls,blocks}
}
// Replay the ordinary plan first so a saved local bypass cannot influence
// unrelated paths. A moved terminal invalidates its former bypass.
function restoreBypasses(lines,saved,env){
 const changed=new Set()
 for(const [i,u] of lines.entries()){
  if(!u.auto)continue
  const prev=saved.get(i)
  if(changed.has(u.parent))setTerminal(u,0,branchPoint(lines[u.parent],terminal(u,1)))
  if(prev&&prev.parent===u.parent&&[0,1].every(k=>distance3(terminal(prev,k),terminal(u,k))<.01)){
   lines[i]=prev
   changed.add(i)
  }else if(changed.has(u.parent)){
   const prior=lines.slice(0,i).filter(pipeKind)
   const path=u.mode?acrossRooms(u,env,prior):autoPath(u,env,prior)
   u.via=gradeRoute(u,path).slice(1,-1)
   changed.add(i)
  }
 }
}
function inDraft(data,fn){
 const original={items,dress}
 try{items=data.items;dress=data.dress;return fn()}
 finally{items=original.items;dress=original.dress}
}
function pathIssues(lines,rules,scope){
 const issues=routeChecks(lines,rules,scope)
 for(const check of installChecks(lines,undefined,scope)){
  for(const detail of check.conflicts)issues.push({i:detail.index,text:check.o.type+' · '+detail.text,host:check.host})
 }
 return issues
}
function repairTarget(lines,index,issues,rules,strict){
 const u=lines[index]
 if(!u?.auto||!pipeKind(u))return
 const moving=new Set([index])
 for(const [i,v] of lines.entries())if(moving.has(v.parent))moving.add(i)
 const obstacles=lines.filter((v,i)=>pipeKind(v)&&!moving.has(i))
 const env=routeEnvironment()
 const levels=[null]
 // Preserve sloped beds and groove geometry. Only free runs may change level.
 if(!drainage(u)&&!u.groove){
  const shift=Math.ceil(u.dia+Math.max(50,...obstacles.map(v=>v.dia)))
  for(const h of [u.z+shift,u.z-shift,u.z2])if(h>u.dia/2&&h<2800-u.dia/2&&!levels.includes(h))levels.push(h)
 }
 const code=w=>[w.host,w.i,w.text].join('|')
 const existing=new Set(issues.map(code))
 const unchanged=issues.filter(w=>!w.connection&&!moving.has(w.i)&&!moving.has(w.other))
 let best
 for(const h of levels){
  const trial=lines.slice(),prior=obstacles.slice()
  for(const i of moving){
   const v=trial[i]=structuredClone(lines[i])
   if(i!==index)setTerminal(v,0,branchPoint(trial[v.parent],terminal(v,1)))
   const path=acrossRooms(v,env,prior,i===index?h:null)
   v.via=gradeRoute(v,path).slice(1,-1)
   v.local=true
   prior.push(v)
  }
  if([...moving].some(i=>[0,1].some(k=>(k||i===index)&&distance3(terminal(lines[i],k),terminal(trial[i],k))>.01)))continue
  if(!validUtilities({utilities:trial})||JSON.stringify(pipePoints(u))===JSON.stringify(pipePoints(trial[index])))continue
  const checks=unchanged.concat(pathIssues(trial,rules,moving))
  if(checks.length>issues.length||strict&&checks.length===issues.length||checks.some(w=>!existing.has(code(w))))continue
  const length=pieces(trial[index]).reduce((n,v)=>n+distance3(terminal(v,0),terminal(v,1)),0)
  if(!best||checks.length<best.issues.length||checks.length===best.issues.length&&length<best.length)
   best={lines:trial,issues:checks,length}
  if(!checks.some(w=>w.i===index||w.other===index))break
 }
 return best
}



function planNetwork(lines,first=0){
 if(!lines.some(u=>u.auto))return
 const {walls,blocks}=routeEnvironment()
 const saved=new Map()
 const prior=lines.filter(u=>pipeKind(u)&&!u.auto)
 for(const [i,u] of lines.entries())if(u.auto){
  if(i<first){prior.push(u);continue}
  if(u.local){saved.set(i,structuredClone(u));delete u.local}
  if(u.link){
   const target=joint(u).target.map((v,i)=>clamp(Math.round(v),-2000,[16000,13000,5000][i]))
   setTerminal(u,u.link.end,target)
  }
  // Tie the next fixture into a closer upstream run when possible.
  // Gravity drains retain their independent outlet and fall.
  if(u.house&&dress.engineering&&!drainage(u)&&(u.parent==null||pipeKind(lines[u.parent]))){
   const port=dress.engineering.sources[supplyTypes.indexOf(u.type)],target=terminal(u,1)
   let best=distance3(port,target)
   delete u.parent
   setTerminal(u,0,port)
   for(let j=0;j<i;j++){
    const v=lines[j]
    if(!v.house||!compatibleFeed(u,v)||v.link?.end===0||v.parent!=null&&!pipeKind(lines[v.parent]))continue
    const gap=distance3(branchPoint(v,target),target)
    if(gap>=1&&gap<best){best=gap;u.parent=j}
   }
  }
  if(u.parent!=null)setTerminal(u,0,branchPoint(lines[u.parent],terminal(u,1)))
  const path=u.mode?acrossRooms(u,{walls,blocks},prior):autoPath(u,{walls,blocks},prior)
  u.via=gradeRoute(u,path).slice(1,-1)
  prior.push(u)
 }
 if(saved.size)restoreBypasses(lines,saved,{walls,blocks})
}

;
/* src/network/checks.js */
function takeoff(lines){
 const rows=new Map(),nodes=new Map()
 for(const u of lines){
  const pipe=pipeKind(u),spec=pipe?u.type+' Ø'+u.dia:u.type,label=spec+(u.circuit?' · '+u.circuit:'')
  if(!rows.has(label))rows.set(label,{label,spec,circuit:u.circuit||'未分回路',wire:0,count:0,length:0,bends:0,tee:0,join:0,wall:0,floor:0,volume:0})
  const row=rows.get(label)
  if(!pipe){row.count++;continue}
  const path=pipePoints(u)
  for(let i=1;i<path.length;i++){
   const length=distance3(path[i],path[i-1])
   row.length+=length
   if(u.type==='电线')row.wire+=length*(u.cores||1)
  }
  row.bends+=path.length-2
  for(const {points:cut,wall} of channels(u))for(let i=1;i<cut.length;i++){
   const length=distance3(cut[i-1],cut[i])
   row[wall?'wall':'floor']+=length
   row.volume+=length*u.groove.w*u.groove.d/1e6
  }
  for(const end of [0,1]){
   const point=terminal(u,end),key=u.type+'|'+(u.circuit||'')+'|'+point.map(Math.round).join('/')
   if(!nodes.has(key))nodes.set(key,{row,legs:[]})
   const node=nodes.get(key)
   node.legs.push((end?path.at(-2):path[1]).map((n,i)=>n-point[i]))
   if(!end&&u.parent!=null){
    const parent=lines[u.parent]
    if(pipeKind(parent)&&[0,1].every(k=>distance3(point,terminal(parent,k))>1))node.branch=true
   }
  }
 }
 for(const {row,legs,branch} of nodes.values()){
  if(branch||legs.length>2)row.tee++
  else if(legs.length===2){
   const [a,b]=legs
   if(a.reduce((s,n,i)=>s+n*b[i],0)<-.99999*Math.hypot(...a)*Math.hypot(...b))row.join++
   else row.bends++
  }
 }
 return [...rows.values()]
}

let routeKey='',networkReport=[]
syncNetwork=()=>{
 const lines=dress.utilities
 if(!lines?.length){networkReport=[];routeKey='';return}
 const signature=()=>JSON.stringify([lines,dress.engineering,items.map(o=>[o.type,o.x,o.y,o.r,o.size,o.lift,o.hang,o.cabinet]),shell,dress.services])
 if(signature()===routeKey)return
 planNetwork(lines)
 routeKey=signature()
 networkReport=routeChecks(lines)
}
// Cache segments for this check, and prune pairs separated along any axis.
function pipeOverlap(parts,others,gap){
 for(const a of parts)for(const b of others){
  if(Math.max(a.x,a.x2)+gap<Math.min(b.x,b.x2)||Math.max(b.x,b.x2)+gap<Math.min(a.x,a.x2)||
     Math.max(a.y,a.y2)+gap<Math.min(b.y,b.y2)||Math.max(b.y,b.y2)+gap<Math.min(a.y,a.y2)||
     Math.max(a.z,a.z2)+gap<Math.min(b.z,b.z2)||Math.max(b.z,b.z2)+gap<Math.min(a.z,a.z2))continue
  if(pipeDistance(a,b)<=gap)return true
 }
 return false
}
function routeChecks(lines,rules=dress.engineering||engineeringDefaults,scope){
 const warnings=[],walls=routeWalls()
 const byLine=lines.map(pieces)
 const ends=lines.map(u=>pipeKind(u)?[terminal(u,0),terminal(u,1)]:[terminal(u,0)])
 for(const [i,u] of lines.entries()){
  if(!pipeKind(u))continue
  const warn=(t,other,connection=false)=>warnings.push({i,other,connection,text:u.type+' #'+(i+1)+' · '+t})
  if(!scope||scope.has(i)){
   checkLimits(u,rules,warn)
   if(u.type==='燃气')warn('燃气走向、净距及审批须专项复核')
   if(Math.hypot(u.x-u.x2,u.y-u.y2,u.z-u.z2)<1)warn('零长度，请移动端点')
   if(u.groove){
    if(u.track?.partial)warn('墙面中断，仅匹配单墙，跨墙请改选墙地联通')
    if(!u.track)warn('未匹配到连续槽段，请检查门洞或改选墙地联通')
    if(u.groove.w<u.dia||u.groove.d<u.dia)warn('槽尺寸小于管径')
   }
   if(pieces(u).some(v=>getRoom((v.x+v.x2)/2,(v.y+v.y2)/2)<0))warn('部分路径在户型外')
   if(!u.auto&&Math.min(Math.abs(u.x2-u.x),Math.abs(u.y2-u.y))>1)warn('斜向布线，复核走向')
   if((u.type==='下水'||u.type==='排污')&&pieces(u).some(v=>v.z2>v.z))warn('局部走向上升，复核排水方向')
   const crossed=[...new Set(crossingPoints(u,walls).map(c=>c.wall.slice(3)))]
   if(crossed.length)warn('碰到墙体 '+crossed.join('、')+' · 穿越待复核')
   if(u.groove?.kind==='mixed'&&u.moreTracks?.length!==2)warn('墙地槽未连续，请检查两侧墙脚')
   if(u.slope){
    const bed=channels(u).find(t=>!t.wall)
    if(!bed&&u.groove?.kind==='wall'&&channels(u).some(t=>t.points.some(p=>{
     const box=walls.find(([b])=>b[0]===t.wall)?.[0]
     return !box||p[2]<box[3]+u.groove.w/2||p[2]>box[6]-u.groove.w/2
    })))warn('坡降超出墙面范围')
    if(bed&&runLength(bed.points)*u.slope/1000>(u.groove.d-u.dia)/2)warn('坡降超出槽深')
    if(pieces(u).some(v=>{
     const run=Math.hypot(v.x2-v.x,v.y2-v.y)
     return run>0&&Math.abs(v.z-v.z2-run*u.slope/1000)>.01
    }))warn('端点或高度范围限制，坡度未满足')
   }
  }
  const connected=ends[i].map((_,k)=>u.link?.end===k&&joint(u).gap<=1)
  if(u.house){
   if(u.circuit==='照明'&&!u.link&&pipeKind(lines[u.parent]||u)){
    connected[1]=lamps.some(p=>distance3(p.slice(0,3),terminal(u,1))<=1)
   }
   const port=rules.sources[supplyTypes.indexOf(u.type)]
   for(const k of [0,1])if(distance3(terminal(u,k),port)<1)connected[k]=true
  }
  for(const [j,v] of lines.entries()){
   if(j===i)continue
   const same=u.type===v.type&&compatibleFeed(u,v),socket=u.type==='电线'&&!pipeKind(v)&&compatibleFeed(u,v)
   let joined=u.parent===j||v.parent===i
   if(u.parent===j)connected[0]=true
   if(same||socket)ends[i].forEach((p,k)=>{
    if(ends[j].some(q=>Math.hypot(...p.map((n,t)=>n-q[t]))<=1))joined=connected[k]=true
   })
   if(scope&&!scope.has(i)&&!scope.has(j))continue
   if(joined){
    if(same&&i<j&&u.dia!==v.dia)warn('与 #'+(j+1)+' 接口外径不同',j)
   }else if(pipeKind(v)&&i<j&&pipeOverlap(byLine[i],byLine[j],(u.dia+v.dia)/2))warn('与 '+v.type+' #'+(j+1)+' 管身相交',j)
   else if(!pipeKind(v)&&lineHit(u,{...v,r:v.angle/90},v.w,v.d,v.h,v.z-v.h/2))warn('穿过 '+v.type+' #'+(j+1))
  }
  if(!connected.every(Boolean))warn(['起点','终点'].filter((_,k)=>!connected[k]).join('、')+' 未接续',undefined,true)
 }
 return warnings
}

function installChecks(lines=dress.utilities||[],space=dress.install||installDefaults,scope){
 const results=[]
 const units=routeUnits()
 const plates=lines.map(u=>pipeKind(u)?null:outletBox(u))
 const blocks=units.map(o=>{
  const b=footprint(o)
  b[3]=elevation(o);b[6]+=b[3]
  return b
 })
 for(const [i,o] of units.entries()){
  const [w,d,h]=dimensions(o),box=blocks[i],z=box[3],warnings=[],conflicts=[]
  const appliance=isService(o)||o.type===vanity||/冰箱|烘干机|洗碗机|热水器|空调/.test(o.type)
  let area=box,blocker,envelope
  if(appliance&&!serviceHosts[o.type]&&!/花洒/.test(o.type)){
   const {front,side,back,top}=space,turn=serviceTurn(o.type)
   const [dx,dy]=rotated(0,(back-front)/2,0,0,(o.r+turn)*90)
   const size=turn%2?[d,w]:[w,d]
   envelope={x:o.x+dx,y:o.y+dy,r:o.r+turn,size:[size[0]+side*2,size[1]+front+back,h+top]}
   area=footprint(envelope)
   area[3]=z;area[6]+=z
   if(area[6]>2800)warnings.push('上方余量不足')
   const wall=wallBases.find(b=>collides(area,b))
   if(wall)warnings.push('安装空间碰到'+wall[0].slice(3))
   const other=blocks.findIndex((b,j)=>j!==i&&collides(area,b)&&!dependsOn(units[j],o)&&
    !(units[j].lift&&serviceHosts[units[j].type]===o.type&&!dress.services))
   if(other>=0){blocker=units[other];warnings.push('安装空间碰到'+blocker.type)}
  }
  for(const [j,u] of lines.entries()){
   if(scope&&!scope.has(j))continue
   const flag=text=>{warnings.push(text);conflicts.push({index:j,text})}
   if(u.link&&items[u.link.host]===o){
    const gap=joint(u).gap
    if(gap>1)flag(u.type+' #'+(j+1)+' 接口偏离 '+Math.round(gap)+' mm')
    else if(!pipeKind(u))continue
    else{
     const parts=pieces(u),tail=u.link.end?parts.pop():parts.shift()
     const suffix=u.link.end?'2':'',p=terminal(tail,u.link.end),q=terminal(tail,!u.link.end)
     const length=Math.hypot(...q.map((n,k)=>n-p[k]))
     const trim=Math.min(1,(u.dia+12)/(length||1)),body={...tail}
     ;['x','y','z'].forEach((k,t)=>body[k+suffix]=p[t]+trim*(q[t]-p[t]))
     if(!lineHit(body,o,w,d,h,z)&&!parts.some(v=>lineHit(v,o,w,d,h,z)))continue
    }
   }
   const conflict=pipeKind(u)?lineHit(u,o,w,d,h,z):collides(box,plates[j])
   if(conflict)flag(u.type+' #'+(j+1)+(pipeKind(u)?' 相交':' 被遮挡'))
   else if(envelope&&(plates[j]?collides(area,plates[j]):lineHit(u,envelope,...envelope.size,z)))
    flag(u.type+' #'+(j+1)+' 占用余量')
  }
  if(warnings.length)results.push({o,box,blocker,conflicts,host:i,text:o.type+' · '+warnings.join('、')})
 }
 return results
}
function fitWarning(o){
 if(gesture&&dress.utilities?.some(u=>u.auto))return '松手后更新管线并检查安装空间'
 syncNetwork?.()
 const checks=installChecks()
 const concern=o&&(checks.find(c=>c.o===o||dependsOn(c.o,o))||checks.find(c=>c.blocker===o))
 return concern?.text||(networkReport.length?'布线 · '+networkReport[0].text:'')||(checks.length?'全屋 '+checks.length+' 件待复核':'')
}
let netDirty=false
const netMap=$('netMap'),netList=$('netList'),netType=$('netType'),netEnd=$('netEnd')
const netColors=['#127bb7','#34766d','#935431','#bf6417','#df3648','#7543b6','#c13271']
const netFields={netStart:{x:'X 东',y:'Y 北',z:'Z 高'},netPipe:{x2:'终点 X',y2:'终点 Y',z2:'终点 Z',dia:'外径'},
 netPlate:{w:'宽',d:'厚',h:'高',angle:'旋转 °'},netSpace:{front:'前方',side:'每侧',back:'后方',top:'上方'}}
const netInput=k=>$('net_'+k)
for(const [id,fields] of Object.entries(netFields)){
 for(const [k,title] of Object.entries(fields)){
  const label=document.createElement('label'),input=document.createElement('input')
  label.textContent=title
  const axis=k[0],position=/^[xyz]2?$/.test(k)
  input.type='number';input.id='net_'+k;input.required=true;input.step='any'
  input.min=position?-2000:k==='angle'?-360:id==='netSpace'?0:1
  input.max=position?({x:16000,y:13000,z:5000})[axis]:k==='angle'?360:k==='dia'?1000:id==='netSpace'?3000:2000
  label.append(input);$(id).append(label)
 }
}
netType.replaceChildren(...utilityKinds.map(t=>new Option(t,t)))

;
/* src/network/viewport.js */
function netValues(id){
 return Object.fromEntries(Object.keys(netFields[id]).map(k=>[k,netInput(k).valueAsNumber]))
}
function netDraft(){
 const type=netType.value
 const u={type,...netValues('netStart'),...netValues(pipeKind({type})?'netPipe':'netPlate')}
 captureRoute(u)
 if(netLink)u.link=netLink
 return u
}
function markUtility(ctx,u,chosen){
 const color=netColors[utilityKinds.indexOf(u.type)]
 ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap='round'
 if(pipeKind(u)){
  ctx.beginPath();ctx.moveTo(u.x,u.y);for(const p of u.via||[])ctx.lineTo(p[0],p[1]);ctx.lineTo(u.x2,u.y2)
  ctx.lineWidth=Math.max(u.dia,chosen?75:42);ctx.stroke()
 }else{
  traceBox(ctx,outletBox(u));ctx.lineWidth=40;ctx.stroke()
 }
 for(const suffix of pipeKind(u)?['','2']:['']){
  ctx.beginPath();ctx.arc(u['x'+suffix],u['y'+suffix],chosen?92:54,0,PI*2)
  ctx.fill()
  if(chosen){ctx.strokeStyle='#fff';ctx.lineWidth=24;ctx.stroke()}
 }
}
let netLink,continuing=false,inScene=false,looking=false,netDrag,netLegs=[],netHits=[],directNet=false
let savedCamera
const netBackdrop=document.createElement('canvas')
function cameraScale(){
 return Math.max(netMap.height,netMap.width*.58)*.5/Math.tan(+$('fov').value*PI/360)
}
function netDepth([x,y,z]){
 return ((x-X)*Math.sin(yaw)+(y-Y)*Math.cos(yaw))*Math.cos(pitch)+(z-Z)*Math.sin(pitch)
}
function projectNet([x,y,z]){
 if(!inScene){
  const v=planView(netMap)
  return [(x+200)*v.k/10+v.x*netMap.width,(10600-y)*v.k/10+v.y*netMap.height]
 }
 const dx=x-X,dy=y-Y,dz=z-Z,forward=dx*Math.sin(yaw)+dy*Math.cos(yaw)
 const depth=netDepth([x,y,z])
 if(depth<24)return null
 const f=cameraScale()/depth
 return [netMap.width/2+f*(dx*Math.cos(yaw)-dy*Math.sin(yaw)),netMap.height/2-f*(dz*Math.cos(pitch)-forward*Math.sin(pitch))]
}
function worldNet([x,y],z){
 if(!inScene){
  const v=planView(netMap)
  return [10*(x-v.x*netMap.width)/v.k-200,10600-10*(y-v.y*netMap.height)/v.k,z]
 }
 const side=(x-netMap.width/2)/cameraScale(),up=(netMap.height/2-y)/cameraScale()
 const fw=Math.cos(pitch)-up*Math.sin(pitch),t=(z-Z)/(Math.sin(pitch)+up*Math.cos(pitch))
 if(!(t>=24&&t<23000))return null
 return [X+t*(fw*Math.sin(yaw)+side*Math.cos(yaw)),Y+t*(fw*Math.cos(yaw)-side*Math.sin(yaw)),z]
}
function captureNet(){
 paint(looking)
 const source=gpu?.canvas||cv
 netBackdrop.width=netMap.width=1440
 netBackdrop.height=netMap.height=Math.round(1440*source.height/source.width)
 netBackdrop.getContext('2d').drawImage(source,0,0,1440,netMap.height)
}
function setLook(on){
 looking=on
 $('netLook').setAttribute('aria-pressed',String(on))
 netMap.style.cursor=on?'grab':'crosshair'
}
function setScene(on){
 inScene=on;setLook(false)
 if(netMap.nextElementSibling?.classList.contains('planZoom'))netMap.nextElementSibling.hidden=on
 $('netScene').setAttribute('aria-pressed',String(on))
 $('netScene').textContent=on?'切回平面图':'三维视角'
 $('netAim').hidden=$('netDown').hidden=$('netLook').hidden=!on
 if(on){
  screen.hidden=false
  build()
  if(X===undefined)go(0)
  savedCamera=[X,Y,Z,yaw,pitch]
  captureNet()
 }else{
  ;[X,Y,Z,yaw,pitch]=savedCamera
  screen.hidden=!active;netMap.height=1080
  netBackdrop.width=0
 }
 netMode()
}
$('netScene').onclick=()=>setScene(!inScene)
$('netLook').onclick=()=>{setLook(!looking);captureNet();previewNet()}
$('netDown').onclick=()=>{pitch=-1.15;setLook(false);captureNet();previewNet()}
$('netAim').onclick=()=>{
 const u=netDraft()
 if(!validUtilities({utilities:[...(dress.utilities||[]).slice(0,+netList.value),u]}))return
 const [x,y,z]=terminal(u,+!!netEnd.value)
 yaw=0
 X=x;Y=y-600;Z=clamp(z+1700,250,2660)
 pitch=Math.atan2(z-Z,600)
 setLook(false);captureNet();previewNet()
}
$('netWalk').onclick=()=>{
 directNet=true;openLayout();$('openUtilities').click();setScene(true)
}
$('utilities').onclose=()=>{
 netDrag=null
 if(inScene)setScene(false)
 if(directNet){directNet=false;if(editor.open)editor.close();else editor.onclose()}
 if(active)invalidate()
}
let netDisplay
function renderNet(lines,selected,checks){
 netDisplay=[lines,selected,checks]
 const ctx=netMap.getContext('2d')
 if(inScene)ctx.drawImage(netBackdrop,0,0)
 else{
  planBase(netMap)
  ctx.fillStyle='#dce4df'
  for(const b of M.B)if(b.owner||b.service){traceBox(ctx,b);ctx.fill()}
  planWalls(ctx,wallBases)
  ctx.strokeStyle='#b34128';ctx.lineWidth=40
  for(const {box} of checks){traceBox(ctx,box);ctx.stroke()}
  for(const u of lines)if(!pipeKind(u))markUtility(ctx,u,false)
  ctx.resetTransform()
 }
 netHits=[];netLegs=[]
 function stroke(a,b,color,size){
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke()
 }
 function line(u,i){
  const color=netColors[utilityKinds.indexOf(u.type)],chosen=i===selected
  const pts=(pipeKind(u)?[0,1]:[0]).map(k=>projectNet(terminal(u,k)))
  const [a,b]=pts
  netHits.push({i,u,a,b})
  for(const track of channels(u))drawGroove(ctx,{...u,track},chosen)
  if(chosen&&u.mode)for(const {p} of crossingPoints(u,routeWalls())){
   const point=projectNet(p)
   if(point){ctx.beginPath();ctx.arc(...point,14,0,2*PI);ctx.strokeStyle='#bb5716';ctx.lineWidth=6;ctx.stroke()}
  }
  for(const part of pipeKind(u)?pieces(u):[]){
   const a=projectNet(terminal(part,0)),b=projectNet(terminal(part,1))
   if(a&&b)netLegs.push({i,a,b,part})
   if(inScene&&!!a!==!!b){
   const front=terminal(part,!a),back=terminal(part,!!a)
   const k=(netDepth(front)-24.01)/(netDepth(front)-netDepth(back))
   const cut=projectNet(front.map((n,j)=>n+k*(back[j]-n)))
   if(cut)stroke(a||b,cut,color,chosen?10:6)
  }
  if(a&&b){
   ctx.lineCap='round'
   stroke(a,b,'#ffffffcd',chosen?16:10);stroke(a,b,color,chosen?10:6)
  }
  }
  if(u.parent!=null&&a){
   ctx.strokeStyle='#17473e';ctx.lineWidth=5;ctx.strokeRect(a[0]-22,a[1]-22,44,44)
  }
  if(u.link){
   const p=pts[u.link.end],q=projectNet(joint(u).target)
   if(p&&q){ctx.setLineDash([10,9]);stroke(p,q,'#ec7523',6);ctx.setLineDash([])}
  }
  for(const [k,p] of pts.entries())if(p){
   ctx.beginPath();ctx.arc(...p,chosen?18:12,0,2*PI)
   ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke()
   if(chosen){
    ctx.textAlign='center';ctx.font='bold 21px system-ui';ctx.fillStyle='white'
    ctx.fillText(pipeKind(u)?(k?'终':'起'):'电',p[0],p[1]+7)
   }
  }
 }
 lines.forEach((u,i)=>{if(i!==selected)line(u,i)})
 if(lines[selected])line(lines[selected],selected)
}

function nearestFeed(u){
 if(!pipeKind(u)||u.link?.end===0)return
 const target=u.link?joint(u).target:terminal(u,1)
 let best,dist=Infinity
 for(const [i,main] of (dress.utilities||[]).entries()){
  if(i>=+netList.value)break
  if(!compatibleFeed(u,main))continue
  const p=branchPoint(main,target),d=distance3(p,target)
  if(d>=1&&d<dist){dist=d;best=i}
 }
 return best
}
function connectFeed(i){
 branchParent=i
 $('netAuto').checked=true
 $('netPort').value='1';netEnd.value='2'
 writePoint(0,branchPoint(dress.utilities[i],terminal(netDraft(),1)))
 $('netForm').oninput()
}
$('netConnect').onclick=()=>{
 const i=nearestFeed(netDraft())
 if(i!=null)connectFeed(i)
}
function previewNet(dragging=false){
 syncTools()
 const lines=structuredClone(dress.utilities||[]),i=+netList.value,u=netDraft()
 const valid=netDirty&&validUtilities({utilities:[...lines.slice(0,i),u]})
 if(valid){
  for(const v of lines)if(v.parent===i&&!compatibleFeed(v,u))delete v.parent
  // Earlier automatic routes cannot depend on a later automatic branch.
  const start=u.auto&&(!lines[i]||lines[i].auto)?i:0
  lines[i]=u
  if(!dragging){
   planNetwork(lines,start)
   if(u.auto){
    if(u.parent!=null)writePoint(0,terminal(u,0))
    if(u.slope&&(!u.groove||u.groove.kind==='wall')&&!(u.link?.end===1&&u.parent!=null))netInput(u.link?.end===1?'z':'z2').value=Number((u.link?.end===1?u.z:u.z2).toFixed(4))
    if(u.link)writePoint(u.link.end,terminal(u,u.link.end))
   }
  }
 }
 if(dragging){
  renderNet(lines,i,[])
  $('netSummary').textContent='松手后复核连接、走向和安装空间'
  return
 }
 const space=netValues('netSpace')
 const checks=installChecks(lines,validUtilities({install:space})?space:undefined)
 renderNet(lines,i,checks)
 showTakeoff(lines)
 checks.unshift(...routeChecks(lines))
 $('netGap').textContent=u.auto?'自动对接设备，起点可接已有线路。':u.link&&(!netDirty||valid)?'距关联点 '+Math.round(joint(u).gap)+' mm · 偏离超过 1 mm 提醒。对接后点保存。':'手绘线路固定，接口跟随设备。'
 $('netSummary').textContent=(!netDirty?'已保存的管线 '+lines.length+' 项':valid?'预览':'输入无效，显示已保存结果')+' · '+checks.length+' 项待复核'
 $('netWarnings').replaceChildren(...checks.map(({text,i})=>{
  const row=document.createElement(i===undefined?'div':'button')
  if(i!==undefined)row.onclick=()=>{loadNet(i);if(inScene)$('netAim').click()}
  row.textContent=text;return row
 }))
}

;
/* src/network/inspector.js */
function netMode(){
 const pipe=pipeKind({type:netType.value})
 $('netPipe').hidden=!pipe;$('netPlate').hidden=pipe
 for(const id of ['netPipe','netPlate'])for(const input of $(id).querySelectorAll('input'))input.disabled=$(id).hidden
 netEnd.disabled=!pipe;netEnd.options[0].textContent=pipe?'起点':'中心'
 if(!pipe)netEnd.value=''
 $('netNext').disabled=!pipe
 $('netPort').disabled=!pipe
 $('netJoin').disabled=!netLink
 $('netHelp').textContent=(inScene?'透视标注 · 在设定 Z 高度上绘制，可切换俯视。':'')+
 (pipe?'拖动画线，松手保存。拖圆点改端点，拖线身平移。Shift 调高，Alt 取消吸附。':'拖动面板中心，或点图定位后保存。')
 previewNet()
}
function loadNet(i,message=''){
 netDirty=false
 const list=dress.utilities||[],u=list[i]
 netList.replaceChildren(new Option('＋ 新建管线或面板',list.length),...list.map((v,j)=>
  new Option(v.type+' #'+(j+1)+(v.circuit?' '+v.circuit:'')+(v.parent!=null?' 支线':v.auto?' 自动':'')+' · '+(v.link?.name||[v.x,v.y,v.z].join(' / ')),j)))
 netList.value=String(i)
 const x=Math.round(focusPiece?.x??6000),y=Math.round(focusPiece?.y??8000)
 const values={x,y,z:350,x2:x,y2:y,z2:350,dia:25,w:86,d:20,h:86,angle:0,...u}
 for(const group of ['netStart','netPlate','netPipe'])for(const k of Object.keys(netFields[group]))netInput(k).value=values[k]
 netType.value=u?.type||'上水';netEnd.value=''
 loadRouting(u)
 netLink=u?.link
 fillNetHosts()
 $('netHost').value=netLink?.host??''
 $('netPort').value=netLink?.end??+pipeKind({type:netType.value})
 continuing=false
 $('netDelete').hidden=!u;$('netApply').textContent=u?'保存修改':'确认新增'
 $('netSaved').textContent=message
 netMode()
}
$('openUtilities').onclick=()=>{
 for(const k of Object.keys(installDefaults))netInput(k).value=(dress.install||installDefaults)[k]
 loadNet(0)
 $('utilities').showModal();$('utilities').scrollTop=0
 $('netForm').scrollTop=0;netMap.parentElement.scrollTop=0
}
let branchParent
$('netJump').onclick=()=>{
 const form=$('netForm'),view=form.getBoundingClientRect().top-$('utilities').getBoundingClientRect().top<100
 if(view)$('utilities').scrollTop=0
 else form.scrollIntoView({block:'start'})
}
$('utilities').onscroll=()=>{
 $('netJump').textContent=$('netForm').getBoundingClientRect().top-$('utilities').getBoundingClientRect().top<100?'画布':'参数'
}
function syncTools(){
 const pipe=pipeKind({type:netType.value}),saved=dress.utilities?.[+netList.value]
 const draft={type:netType.value}
 $('fallField').hidden=$('netSlope').disabled=!drainage(draft)
 $('circuitFields').hidden=$('netWatts').disabled=!electrical(draft)
 $('coreField').hidden=$('netCores').disabled=draft.type!=='电线'
 const groove=pipe&&$('groove').value
 for(const end of [0,1]){
  const fixed=pipe&&$('netAuto').checked&&(netLink?.end===end||!end&&branchParent!=null)
  const derived=drainage(draft)&&$('netSlope').valueAsNumber>0&&(!groove||groove==='wall')&&end===(netLink?.end===1?0:1)
  for(const k of ['x','y','z'])netInput(k+(end?'2':'')).readOnly=fixed||k==='z'&&derived
 }
 $('routing').hidden=!pipe
 $('cutSize').hidden=!groove
 $('netBranch').disabled=!pipe||!saved||netDirty
 $('netDetach').hidden=branchParent==null
 const feed=branchParent==null?nearestFeed(netDraft()):undefined
 $('netConnect').hidden=feed==null
 if(feed!=null)$('netConnect').textContent='就近接入 '+dress.utilities[feed].type+' #'+(feed+1)
 $('netPort').disabled=!pipe||branchParent!=null
 $('netJoin').hidden=!!(pipe&&$('netAuto').checked)
 $('netNext').disabled=!pipe||!saved||netDirty
 $('netAuto').disabled=!!groove||branchParent!=null||drainage(draft)&&!!$('netSlope').value
 $('pathMode').hidden=!$('netAuto').checked
 $('pathMode').options[2].hidden=!!$('pathMode').value
 $('netAutoNow').hidden=$('netAuto').checked&&!!$('pathMode').value
 $('netAutoNow').textContent=saved?'一键重排':'规划并保存'
 $('netUndo').disabled=!undo.length||netDirty
 $('netClose').textContent=netDirty?'保存并完成':'完成'
 $('netDiscard').hidden=!netDirty
 for(const el of $('cutSize').querySelectorAll('input'))el.disabled=!groove
}
function loadRouting(u){
 $('pathMode').value=u?.mode??(u?.auto?'':'open')
 $('netSlope').value=u?.slope??''
 $('netCores').value=u?.cores??1
 $('netCircuit').value=u?.circuit||''
 $('netWatts').value=u?.watts??''
 const names=new Set((dress.utilities||[]).map(v=>v.circuit).filter(Boolean))
 $('circuitList').replaceChildren(...Array.from(names,name=>new Option(name,name)))
 branchParent=u?.parent
 $('netAuto').checked=!!u?.auto
 $('groove').value=u?.groove?.kind||''
 $('grooveWidth').value=u?.groove?.w??45
 $('grooveDepth').value=u?.groove?.d??35
}
function captureRoute(u){
 if(electrical(u)&&$('netWatts').value!=='')u.watts=$('netWatts').valueAsNumber
 if(electrical(u)&&$('netCircuit').value.trim())u.circuit=$('netCircuit').value.trim()
 if(u.type==='电线'&&$('netCores').valueAsNumber!==1)u.cores=$('netCores').valueAsNumber
 if(!pipeKind(u)||!$('netAuto').checked)return
 u.auto=true
 if($('pathMode').value)u.mode=$('pathMode').value
 if(drainage(u)&&$('netSlope').value!=='')u.slope=$('netSlope').valueAsNumber
 if(branchParent!=null)u.parent=branchParent
 const kind=$('groove').value
 if(kind)u.groove={kind,w:$('grooveWidth').valueAsNumber,d:$('grooveDepth').valueAsNumber}
}
$('netBranch').onclick=()=>{
 const parent=+netList.value,u=dress.utilities[parent]
 nextLine(true)
 branchParent=parent
 loadRouting({...u,parent,auto:true,watts:undefined})
 netLink=undefined
 $('netPort').value='1'
 $('netSaved').textContent='点图选择支线终点，或关联设备后保存。接入点自动匹配。'
 netMode()
}
$('netDetach').onclick=()=>{
 branchParent=undefined;continuing=false
 $('netForm').oninput()
}
$('netDiscard').onclick=()=>loadNet(+netList.value)
$('netUndo').onclick=()=>{
 restore(undo,redo)
 if(inScene){build();captureNet()}
 for(const k of Object.keys(installDefaults))netInput(k).value=(dress.install||installDefaults)[k]
 loadNet(Math.min(+netList.value,dress.utilities?.length||0),'已撤销上一次布置操作')
}
$('netClose').onclick=()=>{
 if(!netDirty||saveNet('apply'))$('utilities').close()
}
$('netAutoNow').onclick=()=>{
 $('netAuto').checked=true
 if(!$('pathMode').value)$('pathMode').value='open'
 netDirty=true
 saveNet('apply')
}
function drawGroove(ctx,u,chosen){
 const {points}=u.track
 const path=points.map(projectNet)
 ctx.save();ctx.lineCap='butt';ctx.lineJoin='bevel'
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i]
  if(!a||!b)continue
  const start=points[i-1],end=points[i],n=u.track.normal||[0,0,-1]
  const [x,y,z]=end.map((v,k)=>(v-start[k])/(distance3(start,end)||1))
  const side=[y*n[2]-z*n[1],z*n[0]-x*n[2],x*n[1]-y*n[0]]
  function edge(sign,depth){
   return [start,end].map(p=>projectNet(p.map((v,k)=>v+(side[k]*sign*u.groove.w+n[k]*depth*u.groove.d)/2)))
  }
  function face([a,b],[c,d],fill){
   if(!a||!b||!c||!d)return
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...d);ctx.lineTo(...c)
   ctx.closePath();ctx.fillStyle=fill;ctx.fill()
  }
  const left=edge(-1,1),right=edge(1,1)
  face(left,right,chosen?'#f0b671':'#dec29e')
  face(left,edge(-1,-1),'#996338')
  face(right,edge(1,-1),'#be8451')
  // At plan scale the channel is often narrower than the route marker.
  const scale=inScene?cameraScale()/netDepth(points[i]):.1
  if(u.groove.w*scale>17)continue
  const width=17
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b)
  ctx.lineWidth=width+5;ctx.strokeStyle='#70462e';ctx.stroke()
  ctx.lineWidth=width;ctx.strokeStyle=chosen?'#ffcc81':'#e5be8c';ctx.stroke()
 }
 ctx.restore()
}
function previewSection(u){
 const c=$('grooveSection')
 c.hidden=!u?.groove||!$('groove').value
 if(c.hidden)return
 const {w,d,kind}=u.groove,scale=Math.min(204/w,96/d,92/u.dia)
 const ctx=c.getContext('2d'),x=148-w*scale/2
 ctx.clearRect(0,0,c.width,c.height)
 ctx.fillStyle='#d4b894';ctx.fillRect(14,14,268,112)
 ctx.clearRect(x,14,w*scale,d*scale)
 ctx.beginPath();ctx.arc(148,14+d*scale/2,u.dia*scale/2,0,2*PI)
 ctx.fillStyle=u.dia>Math.min(w,d)?'#af3623':netColors[utilityKinds.indexOf(u.type)]
 ctx.fill()
 ctx.fillStyle='#173f36';ctx.font='24px system-ui'
 ctx.fillText((kind==='wall'?'墙槽':kind==='mixed'?'墙地槽':'地槽')+' · Ø'+u.dia,304,53)
 ctx.fillText(w+' × '+d+' mm',304,94)
}

;
/* src/network/materials.js */
function materials(rows,circuits=[],rules={}){
 const bill=new Map()
 function add(name,quantity,unit='个'){
  if(!quantity)return
  const item=bill.get(name)||{name,quantity:0,unit}
  item.quantity+=quantity
  bill.set(name,item)
 }
 for(const r of rows){
  if(r.count)add(r.spec,r.count)
  else{
   const group=r.wire&&circuits.find(g=>g.name===r.circuit)
   const wire=group?.area?'铜导线 '+group.area+' mm²':'导线 · '+r.spec
   add(r.wire?wire:r.spec,(r.wire||r.length)/1000,'m')
   if(group)add(r.spec.replace('电线','线管'),r.length/1000,'m')
   add('弯头 · '+r.spec,r.bends)
   add('三通 · '+r.spec,r.tee)
   add('直通 · '+r.spec,r.join)
   add('墙槽',r.wall/1000,'m')
   add('地槽',r.floor/1000,'m')
  }
 }
 const box=rules.board
 if(box){
  if(box.ways)add('配电箱 '+box.ways+' 路',1,'台')
  if(box.main)add('总开关 '+box.main+' A',1)
  for(const g of circuits)for(const part of protection(g.spec))add(part,1)
  for(const item of bill.values())if(item.unit==='m'&&!['墙槽','地槽'].includes(item.name)){
   item.net=item.quantity
   item.quantity*=1+box.margin/100
  }
 }
 return [...bill.values()]
}
// Keep legacy price keys but never label a conduit diameter as wire size.
function materialLabel(name){
 return name.replace(/^导线 · 电线 Ø/,'导线（截面待核）· 线管 Ø')
}
function priceBill(rows,lines){
 const entries=materials(rows,circuitLoads(lines,dress.engineering||engineeringDefaults),dress.engineering)
 const tbody=$('priceTable').tBodies[0]
 function update(){
  const quote=quoteLines(entries,dress.prices)
  entries.forEach((v,i)=>v.cell.textContent=quote.rows[i][3])
  $('billCost').textContent=quote.total
 }
 tbody.replaceChildren()
 for(const item of entries){
  const tr=tbody.insertRow(),input=document.createElement('input')
  tr.insertCell().textContent=materialLabel(item.name)
  tr.insertCell().textContent=(item.unit==='m'?item.quantity.toFixed(3):item.quantity)+' '+item.unit
  Object.assign(input,{type:'number',min:'0',max:'10000000',step:'0.01',placeholder:'待报价',value:dress.prices?.[item.name]??''})
  input.setAttribute('aria-label',materialLabel(item.name)+' 单价')
  tr.insertCell().append(input)
  item.cell=tr.insertCell()
  input.onchange=()=>{
   if(!input.reportValidity()){input.value=dress.prices?.[item.name]??'';return}
   checkpoint()
   dress.prices??={}
   if(input.value==='')delete dress.prices[item.name]
   else dress.prices[item.name]=input.valueAsNumber
   update()
   if(!savePlan())$('billCost').textContent+=' · 本地写入失败'
   syncTools()
  }
 }
 update()
}
function routeRooms(u){
 const names=new Set()
 for(const v of pieces(u)){
  const count=Math.ceil(Math.hypot(v.x2-v.x,v.y2-v.y)/150)||1
  for(let j=0;j<=count;j++){
   const x=v.x+(v.x2-v.x)*j/count,y=v.y+(v.y2-v.y)*j/count
   const name=zoneAt(x,y)?.name||rooms[getRoom(x,y)]?.[0].slice(3)
   if(name)names.add(name)
  }
 }
 return [...names].join(' → ')
}
function showTakeoff(lines){
 const rows=takeoff(lines),total=key=>rows.reduce((sum,r)=>sum+r[key],0)
 const metres=n=>(n/1000).toFixed(3)
 $('netTotal').textContent='用量与费用 · 管线 '+metres(total('length'))+' m · 槽 '+metres(total('wall')+total('floor'))+' m'
 $('netTotal').onclick=()=>{priceBill(rows,lines);$('bill').showModal()}
 $('netBill').replaceChildren(...rows.map(row=>{
  const tr=document.createElement('tr')
  for(const value of [row.label,row.count?row.count+' 个':metres(row.length),row.wire?metres(row.wire):'—',row.bends,row.tee,row.join,metres(row.wall),metres(row.floor),row.volume.toFixed(2)]){
   const td=document.createElement('td');td.textContent=value;tr.append(td)
  }
  return tr
 }))
 const u=lines[+netList.value]
 previewSection(u)
 $('routeInfo').textContent=!u||!pipeKind(u)?'':[
  u.auto?'自动':'手绘',metres(pieces(u).reduce((n,p)=>n+distance3(terminal(p,0),terminal(p,1)),0))+' m',
  (u.via?.length||0)+' 处转弯',u.parent!=null?'接 #'+(u.parent+1):'',channels(u).length?channels(u).length+' 段槽':'',
  u.slope?'设计坡降 '+(runLength(pipePoints(u))*u.slope/1000).toFixed(1)+' mm':'',u.auto?routeRooms(u):''
 ].filter(Boolean).join(' · ')
}
$('netCSV').onclick=()=>{
 const rows=Array.from($('netTable').rows,r=>Array.from(r.cells,c=>c.textContent).join(','))
 rows.push('',...Array.from($('priceTable').rows,r=>Array.from(r.cells,c=>c.querySelector('input')?.value??c.textContent).join(',')),$('billCost').textContent)
 const link=document.createElement('a')
 link.download='天穹-管线用量.csv'
 link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}))
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('billClose').onclick=()=>$('bill').close()
function openNetwork(sceneMode,host){
 directNet=!editing
 if(directNet)openLayout()
 $('openUtilities').click()
 if(host){
  const i=items.indexOf(host)
  const match=dress.utilities?.findIndex(u=>u.link?.host===i)??-1
  if(match>=0)loadNet(match)
  else{
   loadNet(dress.utilities?.length||0)
   netType.value=/冰箱|学习桌/.test(host.type)?'电线':'上水'
   $('netAuto').checked=true
   $('netHost').value=i
   const [,d,h]=dimensions(host),[dx,dy]=rotated(0,d/2,0,0,host.r*90)
   writePoint(1,[host.x+dx,host.y+dy,elevation(host)+Math.min(350,h)])
   changeLink();netEnd.value=''
   const feed=nearestFeed(netDraft())
   if(feed!=null)connectFeed(feed)
   $('netSaved').textContent=host.type+(feed==null?' · 点图指定起点后保存':' · 已预接 #'+(feed+1)+'，确认后保存')
  }
 }
 if(sceneMode)setScene(true)
}
$('netQuick').onclick=()=>openNetwork(true)
$('netPlan').onclick=()=>openNetwork(false)
$('netFromPiece').onclick=()=>{
 const host=picked
 properties.close()
 openNetwork(active&&!editing,host)
}
for(const id of ['pieceList','serviceList','pieceType']){
 const jump=document.createElement('button')
 jump.textContent=({pieceList:'调整',serviceList:'厨卫',pieceType:'添加'})[id]
 jump.onclick=()=>{$(id).scrollIntoView({block:'center'});$(id).focus()}
 $('editShortcuts').append(jump)
}

netList.onchange=()=>loadNet(+netList.value)
$('netNew').onclick=()=>loadNet(dress.utilities?.length||0)
netType.onchange=()=>{
 $('netWatts').value=''
 $('netSlope').value=''
 if(!electrical({type:netType.value}))$('netCircuit').value=''
 branchParent=undefined;continuing=false
 $('netPort').value=pipeKind({type:netType.value})?'1':'0'
 changeLink();netMode()
}
$('netForm').oninput=e=>{
 if(e&&(e.target===netEnd||e.target===netList||e.target===$('netHost')||e.target===$('netPort')))return
 if(e?.target===$('pathMode')||e?.target===$('netSlope')&&$('netSlope').value)$('netAuto').checked=true
 if(!$('pathMode').value&&($('groove').value==='mixed'||$('netSlope').value))$('pathMode').value='open'
 if(e?.target===$('netCircuit')&&branchParent!=null&&!compatibleFeed(netDraft(),dress.utilities[branchParent]))branchParent=undefined
 if(e?.target===$('groove')&&$('groove').value)$('netAuto').checked=true
 if(!e||!e.target.closest('#netSpace'))netDirty=true
 $('netSaved').textContent='预览中，尚未保存';previewNet()
}
function fillNetHosts(){
 $('netServices').hidden=!!dress.services
 $('netHost').replaceChildren(new Option('不关联',''),...items.map((o,k)=>new Option(o.type+' · '+(k+1),k)))
}
$('netServices').onclick=()=>{
 if(!enableServices())return
 refresh();fillNetHosts();$('netHost').value=netLink?.host??''
 previewNet()
}
function changeLink(){
 const u=netDraft(),host=$('netHost').value
 if(!validUtilities({utilities:[...(dress.utilities||[]).slice(0,+netList.value),{...u,link:undefined}]})){
  $('netSaved').textContent='请先补齐位置与尺寸'
  $('netHost').value=netLink?.host??'';return
 }
 netLink=host===''?undefined:equipmentLink(u,items[+host],+$('netPort').value)
 $('netForm').oninput();netMode()
}
$('netHost').onchange=$('netPort').onchange=changeLink
function writePoint(end,p){
 ;['x','y','z'].forEach((axis,i)=>netInput(axis+(end?'2':'')).value=Math.round(p[i]))
}
$('netJoin').onclick=()=>{
 writePoint(netLink.end,joint(netDraft()).target)
 $('netForm').oninput()
}
function nextLine(connect){
 const u=netDraft()
 if(connect&&(netDirty||!dress.utilities?.[+netList.value])){
  $('netSaved').textContent='请先保存当前段，再接着画';return
 }
 loadNet(dress.utilities?.length||0)
 netType.value=u.type;if(pipeKind(u))netInput('dia').value=u.dia
 if(!connect&&electrical(u))loadRouting({circuit:u.circuit,cores:u.cores})
 netInput('z').value=connect?u.z2:u.z
 if(pipeKind(u))netInput('z2').value=u.z2
 if(connect){
  loadRouting({...u,parent:undefined,watts:undefined})
  writePoint(0,terminal(u,1));netEnd.value='2';continuing=true
 }
 setLook(false);netMode()
 $('netSaved').textContent=connect?'单击新终点续画并保存':'拖动绘制新段，或依次点选起点和终点'
}
$('netNext').onclick=()=>nextLine(true)
$('netDraw').onclick=()=>nextLine(false)
const whole=$('whole')

;
/* src/network/circuits.js */
let study,studyInvalid
function inputNumber(label,id,value,min,max,required=false){
 const control=document.createElement('input'),field=document.createElement('label')
 Object.assign(control,{type:'number',step:'any',min,max,required,id,value:value??'',placeholder:'待填'})
 field.textContent=label;field.append(control)
 return field
}
function readRules(){
 const v=structuredClone(engineeringDefaults)
 const number=id=>$(id).value===''?null:$(id).valueAsNumber
 v.mode=$('wholeMode').value;v.slot=$('wholeSlot').value
 for(const k of ['minFall','maxFall','wallLimit','floorLimit','voltage','pf','drop','breaker'])v[k]=number('rule_'+k)
 v.sources=v.sources.map((p,i)=>p.map((_,j)=>number('port_'+i+'_'+j)))
 v.amps=sections.map((_,i)=>number('amp_'+i))
 v.board={name:$('boardTitle').value.trim(),ways:number('boardWays'),main:number('boardMain'),margin:number('boardMargin')}
 v.branches=customBranches
 return v
}
function fillRules(v){
 customBranches=structuredClone(v.branches||[])
 const b=v.board||boxDefaults
 const label=document.createElement('label'),name=document.createElement('input')
 label.textContent='配电箱编号';label.append(name)
 Object.assign(name,{id:'boardTitle',pattern:'.*\\S.*',maxLength:24,required:true,value:b.name})
 $('boardInputs').replaceChildren(label,inputNumber('出线容量 · 路','boardWays',b.ways,1,500),inputNumber('总开关 A','boardMain',b.main,.01,1000))
 $('boardWays').step=1
 $('lossInput').replaceChildren(inputNumber('管材与导线损耗 %','boardMargin',b.margin,0,100,true))
 $('wholeMode').value=v.mode;$('wholeSlot').value=v.slot
 $('ports').replaceChildren(...v.sources.map((p,i)=>{
  const row=document.createElement('div')
  row.textContent=['入水','下水','排污','燃气','配电箱'][i]
  for(const [j,n] of p.entries()){
   const field=inputNumber('XYZ'[j],'port_'+i+'_'+j,n,-2000,[16000,13000,5000][j],true)
   field.lastChild.setAttribute('aria-label',row.firstChild.textContent+' '+'XYZ'[j])
   row.append(field)
  }
  return row
 }))
 for(const [id,fields] of [
  ['limits',[['minFall','坡度下限 ‰'],['maxFall','坡度上限 ‰'],['wallLimit','允许墙槽深 mm'],['floorLimit','允许地槽深 mm']]],
  ['powerRules',[['voltage','相电压 V',1,500],['pf','功率因数',.01,1],['drop','允许压降 %',.01,100],['breaker','保护额定值 A',.01,1000]]]
 ])$(id).replaceChildren(...fields.map(([k,name,min=0,max=1000])=>inputNumber(name,'rule_'+k,v[k],min,max,id==='powerRules'&&k!=='breaker')))
 $('capacities').replaceChildren(...sections.map((s,i)=>inputNumber(s+' mm²','amp_'+i,v.amps[i],0,1000)))
}
function wireSummary(g){
 const size=g.area||g.minimum
 return !size?'截面待核':(g.area?'候选 ':'仅压降 ')+size+' mm² · 等效实心直径 '+g.diameter.toFixed(2)+' mm · 压降 '+g.loss.toFixed(2)+'%'
}
function projectBudget(){
 const entries=materials(takeoff(study.lines),study.circuits,study.rules)
 const prices=study.dress.prices??={}
 const total=()=>$('projectCost').textContent=quoteLines(entries,prices).total
 $('projectPrices').replaceChildren(...entries.map(({name,quantity,unit},i)=>{
  const label=materialLabel(name)+' · '+(unit==='m'?quantity.toFixed(3):quantity)+' '+unit
  const field=inputNumber(label,'unit_'+i,prices[name],0,1e7)
  const input=field.lastChild
  input.step='.01'
  input.placeholder='待报价'
  input.oninput=()=>{
   if(!input.validity.valid)return
   if(input.value==='')delete prices[name]
   else prices[name]=input.valueAsNumber
   total()
  }
  return field
 }))
 total()
}
let customBranches=[],beforeRepair,busyRepair=false
function branchControls(rules){
 const selector=$('branchName'),name=selector.value,host=$('branchEdit')
 if(!name){host.replaceChildren();return}
 host.dataset.name=name
 const b=branchSpec(rules,name)
 function choice(key,label,values){
  const el=document.createElement('select'),field=document.createElement('label')
  el.id='branch_'+key
  el.replaceChildren(...values.map(v=>new Option(v,v)))
  el.value=b[key];field.textContent=label;field.append(el)
  return field
 }
 const number=(key,label,min,max,required=false)=>inputNumber(label,'branch_'+key,b[key],min,max,required)
 host.replaceChildren(
  choice('device','保护器',protectionTypes),number('breaker','额定电流 A',.01,1000),
  choice('curve','脱扣曲线',['待核','B','C','D']),number('leak','漏电动作 mA',.01,1000),
  choice('type','漏电类型',rcdTypes),number('rccb','独立漏保额定 A',.01,1000),
  number('voltage','相电压 V',1,500,true),
  number('pf','功率因数',.01,1,true),number('drop','允许压降 %',.01,100,true),
  ...sections.map((n,i)=>inputNumber(n+' mm² · A','limit_'+i,b.amps[i],0,1000)))
 toggleLeak()
 $('inheritBranch').disabled=!customBranches.some(c=>c.name===name)
}
function toggleLeak(){
 $('branch_rccb').disabled=$('branch_device').value!=='MCB+RCCB'
 const disabled=!hasLeak({device:$('branch_device').value})
 for(const id of ['branch_type','branch_leak'])$(id).disabled=disabled
}
function chooseCircuit(){
 const el=$('branchName'),last=el.value
 const names=study.circuits.map(g=>g.name).filter(s=>s!=='未分回路')
 $('branches').hidden=!names.length
 el.replaceChildren(...names.map(s=>new Option(s,s)))
 if(names.includes(last))el.value=last
 branchControls(study.rules)
}
function recalculate(){
 const rules=readRules()
 if(!study||studyInvalid||!validUtilities({engineering:rules}))return
 study.dress.engineering=study.rules=rules
 Object.assign(study,reviewPower(study));refreshStudy()
}
function changeBranch(e){
 const name=$('branchName').value
 if(e.target.id==='branchName'){
  const bad=$('branchEdit').querySelector('input:invalid')
  if(bad){$('branchName').value=$('branchEdit').dataset.name;bad.reportValidity();return}
  branchControls(study.rules);return
 }
 if(e.target.id==='branch_device')toggleLeak()
 if(e.target.id!=='inheritBranch'&&$('branchEdit').querySelector('input:invalid'))return
 const spec={name}
 const val=input=>input.value===''?null:input.valueAsNumber
 for(const el of $('branchEdit').querySelectorAll('[id^="branch_"]'))
  spec[el.id.slice(7)]=el.tagName==='SELECT'?el.value:val(el)
 spec.amps=sections.map((_,i)=>val($('limit_'+i)))
 customBranches=customBranches.filter(b=>b.name!==name)
 if(e.target.id!=='inheritBranch')customBranches.push(spec)
 recalculate()
 if(e.target.id==='inheritBranch')branchControls(study.rules)
 else $('inheritBranch').disabled=false
}
$('inheritBranch').onclick=changeBranch
function selectRoute(i){
 const select=$('repairIndex')
 select.value=String(i)
 if(select.value!=='')$('houseLayer').value=trade(study.lines[i].type)
 $('repairRun').textContent=select.value===''?'修复冲突':'局部重排'
 studyMap()
}
function repairMenu(){
 const select=$('repairIndex'),last=select.value
 select.replaceChildren(new Option('全部自动线路',''))
 for(const [i,u] of study.lines.entries())if(u.auto)
  select.append(new Option('#'+(i+1)+' '+u.type+' · '+(u.link?.name||u.circuit||'管段'),i))
 if(last)select.value=last
 $('repairRun').disabled=select.options.length<2
 $('repairRun').textContent=select.value===''?'修复冲突':'局部重排'
}
function swapRoutes(lines){
 // Retain the objects bound to wattage fields, even on undo.
 for(const [i,v] of lines.entries()){
  const u=study.lines[i]
  if(v===u)continue
  for(const key of ['local','track','moreTracks','via'])delete u[key]
  const watts=u.watts
  Object.assign(u,v)
  if(watts==null)delete u.watts
  else u.watts=watts
 }
 Object.assign(study,inDraft(study,()=>designReview(study.lines,study.rules)))
 refreshStudy();studyMap()
}
$('repairIndex').onchange=e=>selectRoute(e.target.value)
$('repairBack').onclick=()=>{
 swapRoutes(beforeRepair)
 beforeRepair=null
 $('repairBack').hidden=true
 $('repairStatus').textContent='已撤回本次修复'
}
$('repairRun').onclick=async()=>{
 if(!readyStudy())return
 const draft=study,all=$('repairIndex').value==='',output=$('repairStatus')
 const busy=on=>{
  busyRepair=on
  for(const el of whole.querySelectorAll('.wholeBody,footer'))el.inert=on
 }
 busy(true)
 try{
  let lines=study.lines,issues=inDraft(draft,()=>pathIssues(lines,draft.rules))
  const original=draft.warnings.length,changed=[]
  const candidates=all?lines.map((u,i)=>i).filter(i=>lines[i].auto&&issues.some(w=>w.i===i||w.other===i)):[+$('repairIndex').value]
  for(const [k,i] of candidates.entries()){
   if(all&&!issues.some(w=>w.i===i||w.other===i))continue
   output.textContent='检查 #'+(i+1)+' · '+(k+1)+' / '+candidates.length
   await new Promise(resolve=>setTimeout(resolve,0))
   if(!whole.open||study!==draft)return
   const next=inDraft(draft,()=>repairTarget(lines,i,issues,draft.rules,all))
   if(next){lines=next.lines;issues=next.issues;changed.push(i+1)}
  }
  if(!changed.length){output.textContent='未找到可改善的替代路径，已保留原线。';return}
  beforeRepair=structuredClone(draft.lines)
  swapRoutes(lines)
  $('repairBack').hidden=false
  output.textContent='已试改 #'+changed.join('、')+' · 待复核 '+original+' → '+draft.warnings.length+'，应用后保存'
 }catch(e){output.textContent='重排失败 · '+e.message}
 finally{busy(false)}
}

;
/* src/network/preview.js */
function openBranch(name){
 $('branches').open=true
 $('branchName').value=name
 changeBranch({target:$('branchName')})
 if(!$('branchEdit').querySelector('input:invalid'))$('branchName').focus()
}
function refreshStudy(){
 const board=boardReport(study.circuits,study.rules)
 $('boardStatus').textContent=[board.text,...board.alerts].join(' · ')
 projectBudget()
 $('circuitSummary').replaceChildren(...study.circuits.map(g=>{
  const box=document.createElement('article'),title=document.createElement(g.name==='未分回路'?'b':'button'),alert=document.createElement('small')
  if(title.tagName==='BUTTON'){
   title.type='button'
   title.title='编辑此回路保护与线径'
   title.onclick=()=>openBranch(g.name)
  }
  title.textContent=g.name+' · '+(g.missing?'已填 ':'')+g.watts+' W · '+g.current.toFixed(2)+' A'
  if(title.tagName==='BUTTON')title.textContent+=' · 设置'
  alert.textContent=g.alerts.join(' · ')
  box.append(title,document.createElement('br'),wireSummary(g),document.createElement('br'),protection(g.spec).join(' + ')||'保护器待核',alert)
  return box
 }))
 $('houseIssueCount').textContent=study.warnings.length+' 项待复核'
 $('houseWarnings').replaceChildren(...study.warnings.map(w=>{
  const i=study.lines[w.i]?.auto?w.i:w.other
  const branch=w.branch&&w.branch!=='未分回路'
  const row=document.createElement(study.lines[i]?.auto||branch||w.panel?'button':'div')
  if(row.tagName==='BUTTON'){
   row.type='button'
   row.onclick=()=>{
    $('houseIssues').open=false
    if(branch)openBranch(w.branch)
    else if(w.panel){$('panelSettings').open=true;$('boardWays').focus()}
    else{selectRoute(i);$('repairRun').focus()}
   }
  }
  row.textContent=w.text
  return row
 }))
}
function studyMap(){
 const layer=$('houseLayer').value
 if(!study)return
 const index=$('repairIndex').value
 $('houseMap').replaceChildren(sheetDrawing(study,layer,index===''?null:+index))
 planView($('houseMap')).refresh?.()
 const u=study.lines[index]
 $('lineInfo').textContent=u?'#'+(+index+1)+' · '+u.type+' Ø'+u.dia+' · Z '+Math.round(u.z)+' → '+Math.round(u.z2)+' mm · '+(pieces(u).reduce((n,v)=>n+distance3(terminal(v,0),terminal(v,1)),0)/1000).toFixed(2)+' m':'尺寸为水平投影 mm · 点图中编号局部重排'
 $('houseLegend').replaceChildren(...utilityKinds.filter(t=>!layer||trade(t)===layer).map(type=>{
  const key=document.createElement('span')
  key.style.borderColor=netColors[utilityKinds.indexOf(type)];key.textContent=type
  return key
 }))
}
function studyPreview(generate){
 studyInvalid=true
 $('houseMessage').textContent=''
 const invalid=whole.querySelector('input:invalid')
 if(invalid){invalid.closest('details').open=true;invalid.reportValidity();return}
 const rules=readRules()
 if(!validUtilities({engineering:rules})){
  $('houseMessage').textContent='请检查输入范围，坡度下限不能大于上限。'
  return
 }
 try{
  const next=designDraft(rules,generate)
  if(study){
   next.dress.prices=study.dress.prices
   // Manual records retain their order. Generated records may move after
   // the fixed prefix, so match them by fixture or lamp, not array index.
   function key(u,i){
    if(!u.house)return 'm'+i
    return u.link?'d'+u.link.host:'p'+terminal(u,1)
   }
   const edits=new Map()
   study.lines.forEach((u,i)=>{if(electrical(u))edits.set(key(u,i),u.watts)})
   next.lines.forEach((u,i)=>{
    if(!electrical(u)||!edits.has(key(u,i)))return
    const watts=edits.get(key(u,i))
    if(watts==null)delete u.watts
    else u.watts=watts
   })
   Object.assign(next,reviewPower(next))
  }
  study=next;studyInvalid=false
  beforeRepair=null;$('repairBack').hidden=true;$('repairStatus').textContent=''
  chooseCircuit();repairMenu()
 }catch(e){$('houseMessage').textContent=e.message;return}
 $('houseCount').textContent=generate?'试排 '+(study.lines.length-study.fixed)+' 条 · 保留 '+study.fixed+' 项':'当前方案 · '+study.lines.length+' 项'
 $('houseHelp').textContent=generate?'预览未保存。点待复核项定位管线或回路，示例接口需复尺。':'点待复核项定位管线或回路。试排全屋会更新自动线，保留手绘线。'
 $('loadRows').replaceChildren()
 for(const [i,u] of study.lines.entries())if(electrical(u)&&!(u.house&&u.parent!=null&&!pipeKind(study.lines[u.parent]))){
  const f=inputNumber('#'+(i+1)+' '+(u.link?.name||u.type)+' · '+(u.circuit||'未分回路'),'watts_'+i,u.watts,0,1e6)
  $('loadRows').append(f)
  const field=f.lastChild
  field.oninput=()=>{
   if(!field.validity.valid)return
   if(field.value==='')delete u.watts
   else u.watts=field.valueAsNumber
   Object.assign(study,reviewPower(study));refreshStudy()
  }
 }
 $('loads').hidden=!$('loadRows').childElementCount
 studyMap();refreshStudy()
}
function reviewPower(s){
 const circuits=circuitLoads(s.lines,s.rules)
 return {circuits,warnings:[...s.warnings.filter(w=>!w.power),...powerWarnings(circuits,s.rules)]}
}
function powerWarnings(circuits,rules){
 const panel=boardReport(circuits,rules)
 const alerts=circuits.filter(g=>g.alerts.length).map(g=>({power:true,branch:g.name,text:g.name+' · '+g.alerts.join('、')}))
 if(panel.alerts.length)alerts.push({power:true,panel:true,text:panel.text+' · '+panel.alerts.join('、')})
 return alerts
}
$('houseOpen').onclick=()=>{
 if(netDirty){$('netSaved').textContent='请先保存或取消当前修改';$('netSaved').scrollIntoView({block:'center'});return}
 study=null
 $('repairIndex').replaceChildren()
 fillRules(dress.engineering||engineeringDefaults)
 $('houseLayer').value=''
 for(const box of whole.querySelectorAll('details'))box.open=false
 for(const col of whole.querySelectorAll('section,.wholePlan'))col.scrollTop=0
 whole.showModal()
 studyPreview(!dress.utilities?.length)
 whole.scrollTop=0
}
$('houseMap').onclick=e=>{
 if(e.target.hasAttribute('data-route'))selectRoute(e.target.dataset.route)
}
$('houseLayer').onchange=()=>{
 $('repairIndex').value=''
 selectRoute('')
}
$('wholeForm').onchange=e=>{
 if(e.target.closest('#branches')){changeBranch(e);return}
 if(e.target.closest('#loadRows,#projectPrices,#repairTools')||e.target.id==='houseLayer')return
 if(!e.target.validity.valid||whole.querySelector('input:invalid'))return
 if(e.target.closest('#powerRules,#capacities,#boardInputs,#lossInput')){
  recalculate()
  if(e.target.closest('#powerRules,#capacities'))branchControls(study.rules)
  return
 }
 const reroute=e.target.closest('#ports')||['wholeMode','wholeSlot'].includes(e.target.id)
 studyPreview(!study||study.generate||!!reroute)
}
$('houseClose').onclick=()=>whole.close()
whole.onclose=()=>{study=null}
$('houseGenerate').onclick=()=>studyPreview(true)
function readyStudy(){
 if(busyRepair)return false
 const bad=$('wholeForm').querySelector('input:invalid')
 if(bad){bad.closest('details').open=true;bad.reportValidity();return false}
 if(studyInvalid||!study||JSON.stringify(study.rules)!==JSON.stringify(readRules())){
  $('houseMessage').textContent='参数已变化或无效，请检查后重新试排。'
  return false
 }
 return true
}
$('wholeForm').noValidate=true
$('wholeForm').onsubmit=e=>{
 e.preventDefault()
 if(!readyStudy())return
 const before=copyState(),oldItems=items,oldDress=dress
 items=study.items;dress=study.dress
 applyPieces()
 if(!validPlan(snapshot())||!savePlan()){
  items=oldItems;dress=oldDress;applyPieces();routeKey=''
  $('houseMessage').textContent='无法写入本地，请检查方案、存储空间及其他标签页。'
  return
 }
 if(before!==copyState())checkpoint(before)
 whole.close()
 if(inScene){build();captureNet()}
 refresh();fillNetHosts();loadNet(0,'全屋设置已保存，可撤销')
}

;
/* src/export/drawings.js */
const trade=type=>type==='燃气'?'燃气':electrical({type})?'电气':'给排水'
function sheetDrawing(data,layer,selected=null){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('role','img');svg.setAttribute('aria-label',(layer||'综合')+'管线平面图')
 function shape(tag,attrs,text){
  const el=document.createElementNS(svg.namespaceURI,tag)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  if(text!=null)el.textContent=text
  svg.append(el)
  return el
 }
 const all=data.lines.flatMap(u=>pipeKind(u)?pipePoints(u):[terminal(u,0)])
 const left=Math.min(0,...all.map(p=>p[0])),right=Math.max(14100,...all.map(p=>p[0]))
 const bottom=Math.min(0,...all.map(p=>p[1])),top=Math.max(10420,...all.map(p=>p[1]))
 svg.setAttribute('viewBox',[left-430,10000-top,right-left+820,top-bottom+900].join(' '))
 const xy=([x,y])=>[Math.round(x),10420-Math.round(y)]
 const coords=pts=>pts.map(p=>xy(p).join(',')).join(' ')
 const label=(x,y,text,size=206,fill='#475e55')=>shape('text',{x,y,fill,'font-size':size,'text-anchor':'middle','dominant-baseline':'middle'},text)
 for(const [name,b] of destinations()){
  label((b[1]+b[4])/2,10420-(b[2]+b[5])/2,name,235,'#73847d')
 }
 for(const [b] of routeWalls())if(b[3]<1200)shape('polygon',{points:coords(outline(b)),fill:'#405750'})
 for(let i=0;i<=14000;i+=2000){
  label(i,10700,i)
  if(i<=10000)label(-188,10420-i,i,144)
 }
 label(1020,-190,'Y ↑     X →     mm',220)
 shape('path',{d:'M11700 -280v130h2000v-130',stroke:'#253d35','stroke-width':28,fill:'none'})
 label(12700,-278,'2 m')
 const used=[]
 for(const [i,u] of data.lines.entries()){
  if(layer&&trade(u.type)!==layer)continue
  const color=netColors[utilityKinds.indexOf(u.type)],pts=pipeKind(u)?pipePoints(u):[terminal(u,0)]
  for(const t of channels(u))shape('polyline',{points:coords(t.points),fill:'none',stroke:'#c58332','stroke-width':100,opacity:.48})
  if(selected===i)shape('polyline',{points:coords(pts),fill:'none',stroke:'#f5b338','stroke-width':176,'stroke-linejoin':'round'})
  if(pts.length>1)shape('polyline',{points:coords(pts),fill:'none',stroke:color,'stroke-width':46,'stroke-linejoin':'round'})
  for(const p of [pts[0],pts.at(-1)]){
   const [cx,cy]=xy(p)
   shape('circle',{cx,cy,r:72,fill:'#fff',stroke:color,'stroke-width':39})
  }
  const [x,y]=xy(pts[drainage(u)||u.house&&u.parent!=null&&!pipeKind(data.lines[u.parent])?0:pts.length-1])
  let cx=x,cy=y
  for(let j=0;j<50;j++){
   const angle=j*2.4,r=255+82*Math.sqrt(j)
   cx=clamp(x+r*Math.cos(angle),0,14100);cy=clamp(y+r*Math.sin(angle),0,10300)
   if(used.every(q=>Math.hypot(cx-q[0],cy-q[1])>370))break
  }
  used.push([cx,cy])
  shape('line',{x1:x,y1:y,x2:cx,y2:cy,stroke:color,'stroke-width':21})
  shape('circle',{cx,cy,r:175,fill:color,stroke:'#fff','stroke-width':15})
  label(cx,cy+8,i+1,190,'white')
  if(u.auto&&data===study&&whole.open){
   const target=shape('circle',{cx,cy,r:178,fill:'transparent','data-route':i})
   target.style.cursor='pointer'
  }
 }
 for(const [i,t] of supplyTypes.entries())if((!layer||trade(t)===layer)&&data.lines.some(u=>u.house&&u.type===t)){
  const [x,y]=xy(data.rules.sources[i])
  shape('rect',{x:x-96,y:y-96,width:192,height:192,fill:netColors[i],stroke:'#fff','stroke-width':22})
 }
 // Offset long runs from their centre lines. Keep dense risers and short
 // segments in the numbered cutting schedule instead of stacking labels.
 const marks=[]
 for(const [i,u] of data.lines.entries()){
  if(!pipeKind(u)||(layer&&trade(u.type)!==layer)||selected!==null&&selected!==i)continue
  for(const v of pieces(u)){
   const [x,y]=xy(terminal(v,0)),[x2,y2]=xy(terminal(v,1))
   const dx=x2-x,dy=y2-y,len=Math.hypot(dx,dy)
   if(len<(selected!==null?450:1350))continue
   const nx=-dy/len,ny=dx/len
   for(const offset of [-174,174,-380,380]){
    const cx=(x+x2)/2+nx*offset,cy=(y+y2)/2+ny*offset
    if([...used,...marks].some(([a,b])=>Math.abs(cx-a)<540&&Math.abs(cy-b)<375))continue
    if(cx<0||cx>14200||cy<0||cy>10400)continue
    const ax=x+nx*offset,ay=y+ny*offset,bx=ax+dx,by=ay+dy
    const ink={stroke:'#38514d','stroke-width':12,fill:'none'}
    shape('path',{...ink,d:'M'+x+' '+y+' L'+ax+' '+ay+' L'+bx+' '+by+' L'+x2+' '+y2})
    for(const [a,b] of [[ax,ay],[bx,by]])shape('path',{...ink,d:'M'+(a-42)+' '+(b+42)+'l84 -84'})
    const angle=Math.atan2(dy,dx)*180/PI
    const text=shape('text',{x:cx,y:cy,fill:'#173b34',stroke:'#fff','stroke-width':53,
     'paint-order':'stroke','font-size':164,'font-weight':600,'text-anchor':'middle','dominant-baseline':'middle',
     transform:'rotate('+(angle>90||angle< -90?angle+180:angle)+' '+cx+' '+cy+')'},Math.round(len))
    text.setAttribute('class','dimension')
    marks.push([cx,cy])
    break
   }
  }
 }
 if(!layer||layer==='电气'){
  const [cx,cy]=xy(data.rules.sources[4])
  shape('rect',{x:cx-143,y:cy-118,width:286,height:236,fill:'#233f37',stroke:'white','stroke-width':19})
  label(cx,cy,'DB',145,'white')
 }

 return svg
}
function quoteLines(entries,prices){
 let cents=0,missing=0
 const rows=entries.map(({name,quantity,unit})=>{
  const price=prices?.[name],amount=price==null?null:Math.round(price*quantity*100)
  if(amount==null)missing++
  else cents+=amount
  return [materialLabel(name),(unit==='m'?quantity.toFixed(3):quantity)+' '+unit,price??'待报价',amount==null?'待报价':(amount/100).toFixed(2)]
 })
 return {rows,total:(missing?'已计价':'合计')+' ¥'+(cents/100).toFixed(2)+(missing?' · '+missing+' 项待报价':'')}
}
function planDocument(data){
 const doc=document.implementation.createHTMLDocument('水电施工图 · 复核稿')
 doc.documentElement.lang='zh-CN'
 function add(tag,text,parent=doc.body){
  const el=doc.createElement(tag)
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
 }
 add('meta',null,doc.head).setAttribute('charset','utf-8')
 const meta=add('meta',null,doc.head);meta.name='viewport';meta.content='width=device-width, initial-scale=1'
 add('style','@page{size:A3 landscape;margin:14mm}body{max-width:1280px;margin:2rem auto;font:15px/1.5 system-ui;color:#163f39}section{break-before:page}h1,h2,table{margin:10px 0}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}td,th{padding:6px;border:1px solid #adbbb6;text-align:left;overflow-wrap:anywhere}tr{break-inside:avoid}svg{width:100%;height:68vh}p{margin:6px 0}small{color:#8b431d}@media print{body{font-size:11pt;margin:0;max-width:none}svg{height:216mm}}',doc.head)
 const name=library?.plans[library.active].name||'当前方案'
 const {lines,rules:r,circuits,warnings}=data
 function table(headers,rows){
  const table=add('table'),head=table.createTHead().insertRow()
  for(const key of headers)add('th',key,head)
  const body=table.createTBody()
  for(const row of rows){
   const tr=body.insertRow()
   for(const v of row)tr.insertCell().textContent=v??'待核'
  }
 }
 const fmt=p=>p.map(n=>+n.toFixed(2)).join(' / ')
 const warning='复核稿 · 接口、管径及设计条件须现场核实。未校核结构、防水、燃气许可和电气保护配合，请勿直接据此施工。'
 for(const [i,layer] of ['','给排水','电气','燃气'].entries()){
  if(layer&&!lines.some(u=>trade(u.type)===layer))continue
  if(i)add('section')
  add('h1','0'+(i+1)+'　'+name+' · '+(layer||'综合')+'施工图')
  add('small',warning)
  doc.body.append(sheetDrawing({...data},layer))
  const keys=utilityKinds.filter(t=>!layer||trade(t)===layer)
  const legend=add('p','圆号见明细　方块为示例或指定接口　赭色为槽段　')
  for(const t of keys)add('b',' ■ '+t+'　',legend).style.color=netColors[utilityKinds.indexOf(t)]
  add('p','尺寸线为水平投影 mm · 短段、竖段和密集处查分段表 · 左下角为原点 · DB 配电箱 '+(r.board||boxDefaults).name+' · A3 横向')
 }
 add('section');add('h2','管线定位与开槽明细')
 add('p','坐标按 X / Y / Z 从起点列至终点，排水箭头指向排放点，标高相对于地面。')
 add('p',supplyTypes.map((t,i)=>t+' '+fmt(r.sources[i])).join('　'))
 table(['编号','系统 / 设备','回路 / 输入','管径或面板 mm','逐点坐标 mm','长度 m','坡度 ‰','开槽宽 × 深 mm'],lines.map((u,i)=>{
  const path=pipeKind(u)?pipePoints(u):[terminal(u,0)]
  const length=path.slice(1).reduce((n,p,k)=>n+distance3(path[k],p),0)
  const grades=drainage(u)?pieces(u).filter(v=>runLength(pipePoints(v))>.01).map(v=>((v.z-v.z2)*1000/runLength(pipePoints(v))).toFixed(1)):[]
  return [i+1,u.type+' '+(u.link?.name||'')+(u.parent==null?'':' 接 #'+(u.parent+1)),electrical(u)?(u.circuit||'未分')+' · '+(u.watts??'待填')+' W':'—',
   pipeKind(u)?'Ø'+u.dia+(u.type==='电线'?' · '+(u.cores||1)+' 根':''):[u.w,u.d,u.h].join('×')+' · '+u.angle+'°',path.map(fmt).join(' → '),(length/1000).toFixed(3),grades.join(' / ')||'—',u.groove?({wall:'墙',floor:'地',mixed:'墙地'})[u.groove.kind]+u.groove.w+'×'+u.groove.d:'—']
 }))
 add('section');add('h2','管段尺寸表 · mm')
 add('p','编号与图纸对应。水平投影与实际中心线长度分列，未扣管件占长。')
 table(['编号.段','方向','水平投影','起点 Z','终点 Z','高差','中心线长'],lines.flatMap((u,i)=>!pipeKind(u)?[]:pieces(u).map((v,j)=>{
  const dx=v.x2-v.x,dy=v.y2-v.y
  return [(i+1)+'.'+(j+1),dx&&dy?'斜向':dx?'X':dy?'Y':'竖向',Math.hypot(dx,dy).toFixed(1),v.z.toFixed(1),v.z2.toFixed(1),(v.z2-v.z).toFixed(1),distance3(terminal(v,0),terminal(v,1)).toFixed(1)]
 })))
 add('section');add('h2','配电箱与回路保护')
 add('p',boardReport(circuits,r).text+' · 单相同时使用估算，容量按出线回路计，另核实模数和保护配合。')
 table(['回路','电压 V','功率因数','压降限值','断路器 / 漏电保护','修正载流量 mm² / A'],circuits.map(g=>{
  const b=g.spec
  return [g.name,b.voltage,b.pf,b.drop+'%',protection(b).join(' + ')||'待核',sections.flatMap((n,i)=>b.amps[i]==null?[]:[n+' / '+b.amps[i]]).join('，')||'待填']
 }))
 add('h2','共用条件与试算')
 add('p','单相铜线 '+r.voltage+' V · 功率因数 '+r.pf+' · 允许压降 '+r.drop+'% · 保护额定值 '+(r.breaker??'待填')+' A')
 add('p','修正载流量　'+sections.map((s,i)=>s+' mm² / '+(r.amps[i]??'待填')+' A').join('　'))
 add('p','坡度 '+(r.minFall??'待填')+' 至 '+(r.maxFall??'待填')+'‰ · 墙槽 / 地槽限深 '+(r.wallLimit??'待填')+' / '+(r.floorLimit??'待填')+' mm')
 table(['回路','已填 W','已计 A','计算线长 m','试算','待核'],circuits.map(g=>[g.name,g.watts,g.current.toFixed(2),(g.length/1000).toFixed(3),wireSummary(g),g.alerts.join('、')]))
 add('section');add('h2','材料预算清单')
 add('p','电线外径为线管外径。导线按根数计，截面待核时按所穿线管规格归类，等效直径不含绝缘层。')
 const entries=materials(takeoff(lines),circuits,r)
 const quote=quoteLines(entries,data.dress.prices)
 table(['项目','净用量','含损耗','单价 ¥','金额 ¥'],quote.rows.map(([name,qty,...cost],i)=>[name,entries[i].net?entries[i].net.toFixed(3)+' m':qty,qty,...cost]))
 add('p',quote.total+' · 管线损耗 '+(r.board?.margin||0)+'% · 管件、面板和开槽按净量。未扣交叠，未列工费。')
 add('h2','待复核 '+warnings.length+' 项')
 for(const w of warnings)add('p',w.text)
 add('small',warning)
 return '<!DOCTYPE html>'+doc.documentElement.outerHTML
}
$('houseDownload').onclick=()=>{
 if(!readyStudy())return
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([planDocument(study)],{type:'text/html;charset=utf-8'}))
 link.download='天穹-水电施工图与预算-复核稿.html'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

;
/* src/network/gestures.js */
function netPixel(e){
 const r=netMap.getBoundingClientRect()
 return [(e.clientX-r.left)*netMap.width/r.width,(e.clientY-r.top)*netMap.height/r.height]
}
const netDist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
function pickNet(p){
 let hit,limit=13*netMap.width/netMap.clientWidth
 for(const {i,a,b} of netHits)for(const [end,q] of [a,b].entries()){
  if(q&&netDist(p,q)<=limit){limit=netDist(p,q);hit={i,end}}
 }
 if(hit)return hit
 for(const {i,a,b,part} of netLegs){
  const dx=b[0]-a[0],dy=b[1]-a[1]
  const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1)
  const gap=netDist(p,[a[0]+t*dx,a[1]+t*dy])
  if(gap<=limit){limit=gap;hit={i,end:-1,part}}
 }
 return hit
}
netMap.onpointerdown=e=>{
 if(netDrag||e.button!==0)return
 const p=netPixel(e),hit=!looking&&!continuing&&pickNet(p)
 if(hit&&hit.i!==+netList.value)loadNet(hit.i)
 if(hit&&hit.end>=0&&netInput(hit.end?'x2':'x').readOnly){
  $('netSaved').textContent='此端点自动跟随，请移动关联设备或脱离干线'
  return
 }
 if(hit&&hit.end<0&&inScene){
  const u=hit.part,a=projectNet(terminal(u,0)),b=projectNet(terminal(u,1))
  const f=clamp(netDist(p,a)/(netDist(a,b)||1),0,1)
  const d=netDepth(terminal(u,0)),e=netDepth(terminal(u,1))
  hit.height=u.z+(u.z2-u.z)*f*d/(e*(1-f)+f*d)
 }
 netMap.setPointerCapture(e.pointerId)
 netDrag={id:e.pointerId,p,hit,index:+netList.value,u:netDraft(),dirty:netDirty,yaw,pitch,moved:false}
}
function updateNet(e,finish){
 const t=netDrag
 if(!t||e.pointerId!==t.id)return
 const p=netPixel(e),{hit,u}=t
 if(netDist(p,t.p)>4*netMap.width/netMap.clientWidth)t.moved=true
 if(!finish&&!t.moved)return
 if(looking){
  yaw=t.yaw+(t.p[0]-p[0])*.002;pitch=clamp(t.pitch+(p[1]-t.p[1])*.002,-1.42,1.42)
  captureNet();previewNet(!finish);return
 }
 if(hit&&!t.moved){
  if(hit.end>=0)netEnd.value=hit.end?'2':''
  return
 }
 function locate(pixel,z){
  let q=worldNet(pixel,z),limit=11*netMap.width/netMap.clientWidth
  if(!e.altKey)for(const h of netHits){
   if(h.i===+netList.value||!compatibleFeed(u,h.u))continue
   for(const [k,r] of [h.a,h.b].entries())if(r&&netDist(pixel,r)<limit){
    limit=netDist(pixel,r);q=terminal(h.u,k)
   }
  }
  return q
 }
 const bad=()=>{
  if(finish)netMap.onpointercancel()
  $('netSaved').textContent='落点超出视野，请俯视或调整 Z 高度'
 }
 if(e.shiftKey&&hit&&hit.end>=0){
  const pt=terminal(u,hit.end)
  pt[2]=clamp(pt[2]+(t.p[1]-p[1])*3,-2000,5000)
  writePoint(hit.end,pt)
 }else if(hit?.end===-1){
  const z=hit.height??(u.z+u.z2)/2,a=worldNet(t.p,z),b=worldNet(p,z)
  if(!a||!b)return bad()
  for(const k of [0,1])writePoint(k,terminal(u,k).map((v,i)=>v+b[i]-a[i]))
 }else if(!hit&&t.moved&&!continuing&&pipeKind(u)){
  if(!t.newLine){
   if(dress.utilities?.[+netList.value]){
    nextLine(false);netInput('z2').value=u.z2
    loadRouting({...u,parent:undefined,watts:undefined})
   }
   t.newLine=true
  }
  const a=locate(t.p,u.z),b=locate(p,netInput('z2').valueAsNumber)
  if(!a||!b)return bad()
  writePoint(0,a);writePoint(1,b)
 }else{
  const end=hit?hit.end:+!!netEnd.value
  const q=locate(p,end?u.z2:u.z)
  if(!q)return bad()
  writePoint(end,q)
  if(finish&&!netEnd.disabled)netEnd.value=end?'':'2'
 }
 netDirty=true
 if(finish&&(t.moved||continuing))saveNet('apply')
 else{
  $('netSaved').textContent='预览中，尚未保存'
  previewNet(!finish)
 }
}
netMap.onpointermove=e=>updateNet(e,false)
netMap.onpointerup=e=>{
 if(e.pointerId!==netDrag?.id)return
 updateNet(e,true);netDrag=null
}
netMap.onpointercancel=()=>{
 if(!netDrag)return
 if(netDrag.newLine&&netDrag.index!==+netList.value)loadNet(netDrag.index)
 const {u,dirty}=netDrag
 writePoint(0,terminal(u,0))
 if(pipeKind(u))writePoint(1,terminal(u,1))
 netDirty=dirty;netDrag=null;previewNet()
}

function saveNet(action){
 const cuts=finishCuts()
 const before=copyState(),list=structuredClone(dress.utilities||[]),i=+netList.value
 if(action==='space'){
  for(const k of Object.keys(installDefaults))if(!netInput(k).reportValidity())return
  dress.install=netValues('netSpace')
 }else{
  if(action==='delete')list.splice(i,1)
  else list[i]=netDraft()
  for(const u of list)if(u.parent!=null){
   if(u.parent===i&&(action==='delete'||!compatibleFeed(u,list[i])))delete u.parent
   else if(action==='delete'&&u.parent>i)u.parent--
  }
  if(!validUtilities({utilities:list})){previewNet();$('netSaved').textContent='检查尺寸、坐标或回路名（用中文、字母、数字），最多 200 项';return}
  if(list.length)dress.utilities=list
  else delete dress.utilities
 }
 if(before!==copyState())checkpoint(before)
 const success=savePlan()
 if(inScene&&cuts!==finishCuts()){build();captureNet()}
 const message=success?'已保存到本地':'写入失败，请下载备份。'
 refresh()
 if(action==='space'){$('netSaved').textContent='安装余量 · '+message+(netDirty?'管线仍在预览中。':'');previewNet()}
 else loadNet(i,message)
 return success
}
$('netForm').onsubmit=e=>{e.preventDefault();saveNet('apply')}
$('netDelete').onclick=()=>saveNet('delete')
$('netSet').onclick=()=>saveNet('space')

;
/* src/structure/endpoints.js */
function planBase(c,focus=[]){
 const ctx=c.getContext('2d')
 ctx.resetTransform()
 ctx.clearRect(0,0,c.width,c.height)
 if(focus.length){
  const [a,b,,u,v]=bounds(focus.map(r=>r.box))
  const k=Math.max(.1,Math.min(.88,1050/(u-a),780/(v-b)))
  ctx.setTransform(k,0,0,-k,720-k*(a+u)/2,540+k*(b+v)/2)
 }else ctx.setTransform(c.width/14400,0,0,-c.height/10800,c.width/72,c.height*10600/10800)
 const {k,x,y}=planView(c),m=ctx.getTransform()
 ctx.setTransform(k*m.a,0,0,k*m.d,k*m.e+x*c.width,k*m.f+y*c.height)
 ctx.fillStyle='#fffdf6'
 for(const [,x,y,,u,v] of rooms)ctx.fillRect(x,y,u-x,v-y)
 return ctx
}
function mapPoint(canvas,e){
 const r=canvas.getBoundingClientRect(),m=canvas.getContext('2d').getTransform()
 return [((e.clientX-r.left)*canvas.width/r.width-m.e)/m.a,((e.clientY-r.top)*canvas.height/r.height-m.f)/m.d]
}
function planWalls(ctx,boxes){
 ctx.fillStyle='#214741'
 for(const b of boxes){traceBox(ctx,b);ctx.fill()}
}
let frameMode=false,shellHistory=[],wallPicking=null,wallRect=null
const frameDefault=g=>({width:+g.width.toFixed(3),height:g.height,shift:0,mode:'frame'})
function currentGroup(){return frameGroups.get($('frameSelect').value)}
function frameInput(){
 return {width:$('frameW').valueAsNumber,height:$('frameH').valueAsNumber,shift:$('frameShift').valueAsNumber,mode:$('frameMode').value}
}
// Keep the original wall's local axes so doors, windows and side finishes
// stay on the same side even when the free end is dragged past the fixed end.
function endpoints(b,angle=shell.angles?.[b[0]]||0){
 const [,x,y,,u,v]=b,cx=(x+u)/2,cy=(y+v)/2
 const q=v-y>u-x?[[cx,y],[cx,v]]:[[x,cy],[u,cy]]
 return q.map(p=>rotated(...p,cx,cy,angle))
}
const distance2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function endpointWalls(){
 return [...currentWalls.values()].filter(b=>b[3]===0&&!shell.removed.includes(b[0])&&Math.max(b[4]-b[1],b[5]-b[2])>=100)
}
function closestJoint(point,skip,limit=170){
 let best
 const walls=endpointWalls().filter(b=>!skip.has(b[0]))
 function consider(p,b,kind){
  const d=distance2(p,point)
  if(d>=limit)return
  best={point:p,name:b[0],kind};limit=d
 }
 for(const b of walls)for(const p of endpoints(b))consider(p,b,'接端点')
 if(best)return best
 for(const b of walls){
  const [a,c]=endpoints(b),dx=c[0]-a[0],dy=c[1]-a[1]
  const t=((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy)
  if(t>0&&t<1)consider([a[0]+t*dx,a[1]+t*dy],b,'接墙身')
 }
 return best
}
function setEndpoint(next,b,end,point){
 const pair=endpoints(b)
 pair[end]=point
 const [[x,y],[u,v]]=pair,len=distance2(...pair),cx=(x+u)/2,cy=(y+v)/2
 const w=b[4]-b[1],d=b[5]-b[2],vertical=d>w,thick=Math.min(w,d)
 if(len<Math.max(100,thick+.001))return '墙长至少 100 mm 且须大于厚度'
 const a=(vertical?thick:len)/2,c=(vertical?len:thick)/2
 const turn=wrapAngle(Math.atan2(v-y,u-x)*180/PI-(vertical?90:0)+180)-180
 ;(next.walls??={})[b[0]]=[cx-a,cy-c,b[3],cx+a,cy+c,b[6]]
 if(Math.abs(turn)>1e-8)(next.angles??={})[b[0]]=turn
 else if(next.angles)delete next.angles[b[0]]
 return ''
}
function endpointProposal(t,dx,dy,snap){
 const {b,end,name}=t,points=endpoints(b),[x,y]=points[end],other=points[1-end]
 const next=structuredClone(shell),moving=[[b,end]]
 const guides=[],skip=new Set([name])
 let joint,point=[x+dx,y+dy],issue=''
 if(snap){
  for(const wall of endpointWalls()){
   if(wall===b)continue
   const i=endpoints(wall).findIndex(p=>distance2(p,points[end])<.01)
   if(i>=0){moving.push([wall,i]);skip.add(wall[0])}
  }
  joint=closestJoint(point,skip)
  if(joint)point=joint.point
  else point=point.map((v,i)=>{
   if(Math.abs(v-other[i])<80)return guides[i]=other[i]
   return Math.round(v/25)*25
  })
 }
 const outlines=[]
 for(const [wall,i] of moving){
  issue=setEndpoint(next,wall,i,point)
  if(issue)break
  const local=[wall[0],...next.walls[wall[0]]]
  outlines.push(twist(local,local,next.angles?.[wall[0]]))
 }
 issue||=shellIssue(next)
 if(!issue)issue=wallConflict(next,skip)
 const angle=wrapAngle(Math.atan2(point[1]-other[1],point[0]-other[0])*180/PI+(end?0:180))
 const label=joint?joint.kind+' '+joint.name.slice(3):moving.length>1?'联动 '+moving.length+' 段':'墙端'
 return {next,dx:0,dy:0,guides,point,outlines,issue,text:issue||label+' · '+gapMM(distance2(other,point))+' mm · '+mm(angle)+'°'}
}
const endMode=()=>$('endPlan').getAttribute('aria-pressed')==='true'
function pin(ctx,x,y,r,label){
 ctx.beginPath();ctx.arc(x,y,r,0,2*PI)
 ctx.fillStyle='#075a55';ctx.fill();ctx.lineWidth=r*.21;ctx.strokeStyle='white';ctx.stroke()
 if(label){
  ctx.fillStyle='white';ctx.font='bold '+r*1.25+'px system-ui'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x,y)
 }
}
// Keep handles legible on narrow touch screens. Coordinates in the plan are mm.
function pinRadius(){
 return clamp(144000/($('shellMap').clientWidth||475),195,440)/planView(shellSheet).k
}
function planEndpoints(ctx){
 if(frameMode!==false)return
 const current=$('wallSelect').value,r=pinRadius()
 ctx.save();ctx.scale(1,-1)
 for(const b of endpointWalls()){
  if(b[0]===current||!endMode())continue
  for(const [x,y] of endpoints(b))pin(ctx,x,-y,r*.44)
 }
 if(currentWalls.has(current)&&!shell.removed.includes(current)&&!currentWalls.get(current)[3])
  endpoints(currentWalls.get(current)).forEach(([x,y],i)=>pin(ctx,x,-y,r,i?'B':'A'))
 ctx.restore()
}
function planEndTarget(x,y){
 if(frameMode!==false)return
 const current=$('wallSelect').value
 let best,limit=pinRadius()*1.4
 for(const b of endpointWalls()){
  if(!endMode()&&b[0]!==current)continue
  endpoints(b).forEach((p,end)=>{
   const dist=distance2([x,y],p)
   if(dist>limit||dist===limit&&b[0]!==current)return
   best={b,name:b[0],mode:false,end,box:twist(b,b,shell.angles?.[b[0]])};limit=dist
  })
 }
 return best
}
let pinWall=null,screenPins=[]
function showPins(){
 const overlay=$('wallPins')
 screenPins=[]
 overlay.hidden=!pinWall||$('dragPanel').hidden||poseTool!=='end'
 if(overlay.hidden)return
 const b=currentWalls.get(pinWall)
 if(!b||shell.removed.includes(pinWall)){overlay.hidden=true;return}
 const w=overlay.width=cv.clientWidth,h=overlay.height=cv.clientHeight,ctx=overlay.getContext('2d')
 const f=Math.max(h,w*.58)*.5/Math.tan(+$('fov').value*PI/360)
 const z=clamp(Z-240,b[3]+5,b[6]-5)-Z
 endpoints(b).forEach(([x,y],end)=>{
  x-=X;y-=Y
  const fw=x*Math.sin(yaw)+y*Math.cos(yaw),depth=fw*Math.cos(pitch)+z*Math.sin(pitch)
  if(depth<24)return
  const u=w/2+f*(x*Math.cos(yaw)-y*Math.sin(yaw))/depth,v=h/2-f*(z*Math.cos(pitch)-fw*Math.sin(pitch))/depth
  if(v<0||v>h)return
  // On phones, a wall can be wider than the whole field of view.
  const px=clamp(u,28,w-28)
  if(px!==u){
   ctx.beginPath();ctx.moveTo(px,v);ctx.lineTo(u,v)
   ctx.strokeStyle='#075a55';ctx.lineWidth=5;ctx.stroke()
  }
  pin(ctx,px,v,16,end?'B':'A')
  screenPins.push({x:px,y:v,b,name:pinWall,end,depth,box:twist(b,b,shell.angles?.[pinWall]),mode:false})
 })
}
function walkEndTarget(e,hit,t){
 const rect=cv.getBoundingClientRect()
 const handle=!$('wallPins').hidden&&screenPins.find(q=>Math.hypot(q.x+rect.left-e.clientX,q.y+rect.top-e.clientY)<22)
 if(handle)return handle
 if(t?.dec&&/画/.test(t.dec.label)){
  const seat=faceSeat(t.box,t.box[3],t.box[6]-t.box[3])
  if(seat)t=[...dragTargets()].find(q=>q.b&&q.name==='墙体/'+seat.name)
 }
 if(!t?.b||t.b[3]||t.mode!==false)return
 const [a,b]=endpoints(t.b)
 const p=[X+hit.dir.x*hit.range,Y+hit.dir.y*hit.range]
 return {...t,end:distance2(p,a)<=distance2(p,b)?0:1}
}

$('endPlan').onclick=()=>{
 const on=!endMode()
 $('endPlan').setAttribute('aria-pressed',String(on))
 $('endPlan').textContent=on?'只看选中墙端':'显示全部墙端'
 if(frameMode!==false)showShell(false)
 else drawShell()
}
const wallFields=['X','Y','Length','Depth','Height']

;
/* src/structure/walls.js */
function wallInput(){
 const name=$('wallSelect').value,z=currentWalls.get(name)?.[3]||0
 const [x,y,l,d,h]=wallFields.map(k=>$('wall'+k).valueAsNumber)
 const [a,b]=$('wallAxis').value==='x'?[l/2,d/2]:[d/2,l/2]
 return [x-a,y-b,z,x+a,y+b,z+h]
}
const cadRun=Array.from({length:12},(_,i)=>'墙体/CAD'+(50+i))
function changeRun(remove){
 const next=structuredClone(shell)
 next.removed=remove?[...new Set([...next.removed,...cadRun])]:next.removed.filter(n=>!cadRun.includes(n))
 commitShell(next,false,cadRun[0])
}
$('cadRemove').onclick=()=>changeRun(true)
$('cadRestore').onclick=()=>changeRun(false)
$('cadPreview').onclick=()=>{
 $('autoRun').open=false
 const b=$('cadPreview')
 b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'))
 drawShell()
}
// Short CAD slices can run across their longer dimension. Test both axes
// for these and grow a connected interval in the selected wall's frame.
function continuousWalls(name,map=currentWalls,angles=shell.angles||{}){
 const seed=map.get(name)
 if(!seed)return []
 const width=seed[4]-seed[1],depth=seed[5]-seed[2]
 function collect(angle){
  const parts=[]
  for(const [key,b] of map){
   if(Math.abs(Math.sin((angle-(angles[key]||0))*PI/90))>.001||b[3]!==seed[3])continue
   const points=outline(twist(b,b,angles[key])).map(([x,y])=>rotated(x,y,0,0,-angle))
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
   parts.push({key,a:Math.min(...xs),b:Math.max(...xs),lo:Math.min(...ys),hi:Math.max(...ys)})
  }
  const ref=parts.find(p=>p.key===name)
  const thickness=ref.hi-ref.lo
  const row=parts.filter(p=>{
   const diff=Math.abs(p.hi-p.lo-thickness)
   const offset=Math.min(Math.abs(p.lo-ref.lo),Math.abs(p.hi-ref.hi),Math.abs(p.hi+p.lo-ref.hi-ref.lo)/2)
   return diff<=Math.max(12,thickness*.25)&&offset<=2
  }).sort((p,q)=>p.a-q.a)
  let run=[],end=-Infinity
  for(const p of row){
   if(p.a>end+2){
    if(run.includes(name))break
    run=[];end=-Infinity
   }
   run.push(p.key);end=Math.max(end,p.b)
  }
  return run
 }
 const angle=(angles[name]||0)+(depth>width?90:0),main=collect(angle)
 if(Math.max(width,depth)>250)return main
 const other=collect(angle+90)
 return other.length>main.length?other:main
}
const selectedRun=()=>Array.from($('runList').querySelectorAll(':checked'),el=>el.value)
function updateRun(){
 const n=selectedRun().length
 $('runCount').textContent='已选 '+n+' 段'
 for(const el of [$('runRemove'),$('runRestore'),$('runForm').querySelector('button')])el.disabled=!n
}
function populateRun(){
 if(!$('autoRun').open)return
 $('runForm').reset()
 fillWallChecks($('runList'),continuousWalls($('wallSelect').value),true)
 updateRun()
}
function fillWallChecks(list,names,checked){
 UI.choices(list,names.map(n=>[n,n.slice(3)+(shell.removed.includes(n)?' 已拆':'')]),checked)
}
$('autoRun').ontoggle=()=>{populateRun();drawShell()}
$('runList').onchange=()=>{updateRun();drawShell()}
function applyRun(action,names=selectedRun()){
 const next=structuredClone(shell)
 if(!names.length)return
 if(action==='edit'){
  const x=+$('runX').value,y=+$('runY').value,h=+$('runH').value
  next.walls??={}
  for(const n of names){
   const [,a,b,z,u,v,t]=currentWalls.get(n)
   next.walls[n]=[a+x,b+y,z,u+x,v+y,h?z+h:t]
  }
 }else next.removed=action==='remove'?[...new Set([...next.removed,...names])]:next.removed.filter(n=>!names.includes(n))
 const issue=shellIssue(next)||(action!=='remove'&&wallConflict(next,new Set(names)))
 if(issue){$('shellFeedback').textContent=issue;return}
 commitShell(next,false,names[0])
}
$('runRemove').onclick=()=>applyRun('remove')
$('runRestore').onclick=()=>applyRun('restore')
$('runForm').onsubmit=e=>{e.preventDefault();applyRun('edit')}

function loadWall(label){
 const count=cadRun.filter(n=>shell.removed.includes(n)).length
 $('cadPreview').textContent='CAD50–61 · 已拆 '+count+'/12'
 $('cadRemove').disabled=count===12
 $('cadRestore').disabled=!count
 const select=$('wallSelect')
 const draft=label&&!currentWalls.has(label)&&partitionNames.includes(label)
 const names=[...currentWalls.keys()]
 if(draft)names.push(label)
 if(!names.includes(label))label=currentWalls.has(select.value)?select.value:'墙体/CAD34'
 select.replaceChildren(...names.map(n=>new Option(n.slice(3)+(shell.removed.includes(n)?' · 已拆':''),n)))
 select.value=label
 populateRun()
 const [,x,y,z,u,v,t]=currentWalls.get(label)||[label,7440,4950,0,8940,5070,2800]
 const removed=shell.removed.includes(label)
 $('wallAxis').value=v-y>u-x?'y':'x'
 $('wallDegrees').value=+wrapAngle((v-y>u-x?90:0)+(shell.angles?.[label]||0)).toFixed(5)
 const values=[(u+x)/2,(v+y)/2,Math.max(u-x,v-y),Math.min(u-x,v-y),t-z]
 wallFields.forEach((k,i)=>$('wall'+k).value=+values[i].toFixed(7))
 $('wallDesc').textContent=(draft?'新墙预览，应用后可开门窗':'长 × 高 × 厚　'+sizeText([values[2],t-z,values[3]],gapMM)+' · 底高 '+gapMM(z))
 $('wallForm').hidden=removed
 $('wallToggle').hidden=!!draft
 $('wallToggle').textContent=removed?'恢复墙体':'拆除墙体'
 $('wallApply').textContent=draft?'确认新增':'应用墙体'
 $('wallReset').hidden=!draft&&!shell.walls?.[label]
 $('wallReset').textContent=draft?'取消':wallByName.has(label)?'还原':'删除新墙'
 $('newDoor').hidden=removed||!frameGroups.has('新增·'+label.slice(3))
 $('newWindow').hidden=!windowHosts.has(label)
}
function positionMode(on){
 if(on)planView(shellSheet).exitPan?.()
 $('locateWall').setAttribute('aria-pressed',String(on))
 $('locateWall').textContent=on?'拖画或点选':'图上定位'
 $('shellMap').classList.toggle('drawingWall',on)
}
$('locateWall').onclick=()=>positionMode($('locateWall').getAttribute('aria-pressed')!=='true')
function wallTurn(){
 const delta=$('wallDegrees').valueAsNumber-($('wallAxis').value==='y'?90:0)
 return ((delta+540)%360)-180
}
$('wallAxis').onchange=()=>{
 $('wallDegrees').value=$('wallAxis').value==='y'?90:0
 drawShell()
}
$('wallForm').oninput=drawShell
$('addWall').onclick=()=>{
 const id=partitionNames.find(n=>!currentWalls.has(n))
 if(!id){$('shellFeedback').textContent='已达到 48 段新墙上限。';return}
 showShell(false,id,'按住拖画新墙 · Shift 正交 · Alt 取消吸附 · 单击定位中心')
 positionMode(true)
}
$('wallForm').onsubmit=e=>{
 e.preventDefault()
 const next=structuredClone(shell),name=$('wallSelect').value
 if(+$('wallLength').value<+$('wallDepth').value){$('shellFeedback').textContent='墙长不能小于墙厚';return}
 ;(next.walls??={})[name]=wallInput()
 if(wallTurn())(next.angles??={})[name]=wallTurn()
 else if(next.angles)delete next.angles[name]
 const issue=shellIssue(next)
 if(issue){$('shellFeedback').textContent=issue;return}
 const conflict=wallConflict(next,name)
 if(conflict){$('shellFeedback').textContent=conflict;return}
 commitShell(next,false,name)
}

$('wallReset').onclick=()=>{
 const name=$('wallSelect').value,next=structuredClone(shell)
 if(!next.walls?.[name])return showShell(false,'墙体/CAD34')
 delete next.walls[name]
 if(next.angles)delete next.angles[name]
 if(!wallByName.has(name)&&next.frames['新增·'+name.slice(3)]){
  $('shellFeedback').textContent='请先取消该墙上的门洞。';return
 }
 commitShell(next,false,wallByName.has(name)?name:'墙体/CAD34')
}

;
/* src/structure/windows.js */
function winInput(){
 const w={host:$('winHost').value}
 for(const key of ['width','height','sill','offset'])w[key]=$('win'+key[0].toUpperCase()+key.slice(1)).valueAsNumber
 return w
}
function fillWindow(w){
 $('winHost').value=w.host
 for(const key of ['Width','Height','Sill','Offset'])$('win'+key).value=+w[key.toLowerCase()].toFixed(4)
 updateWindow()
}
function defaultWindow(host){
 const g=windowHosts.get(host),width=Math.min(1200,Math.floor(g.hi-g.lo))
 const height=Math.min(1300,g.host[6]),sill=Math.min(900,g.host[6]-height)
 return {host,width,height,sill,offset:Math.floor((g.hi-g.lo-width)/2)}
}
function loadWindow(label,host){
 const names=[...panesByName.keys()]
 if(host)names.push(label)
 if(!names.includes(label))label=panesByName.has($('winSelect').value)?$('winSelect').value:'阳台'
 $('winSelect').replaceChildren(...names.map(n=>new Option(n,n)))
 $('winSelect').value=label
 $('winSymbol').value=shell.symbols?.[label]||''
 const band=windowBands.has(label)
 const list=[...windowHosts.keys()].filter(n=>band?n===label:!windowBands.has(n))
 $('winHost').replaceChildren(...list.map(n=>new Option(band?n+' · 原外窗带':n.slice(3),n)))
 $('winHost').disabled=band
 $('winReset').textContent=band?'还原原窗':host?'取消':'删除新窗'
 fillWindow(host?defaultWindow(host):panesByName.get(label))
}
function updateWindow(){
 const w=winInput(),g=windowHosts.get(w.host)
 $('winNote').textContent=(g.outer?'外窗':'室内通窗')+' · 从图'+(g.vertical?'下向上':'左向右')+'量，起点 '+(+g.lo.toFixed(2))+' mm，剩余 '+(+(g.hi-g.lo-w.offset-w.width).toFixed(2))+' mm。'
 drawShell()
}
function addWindow(host){
 const name=windowNames.find(n=>!panesByName.has(n))
 if(!name||!host){$('shellFeedback').textContent='需要可开窗墙段，最多新增 48 扇。';return}
 showShell('window',name,'调整位置和尺寸后应用。',host)
}
$('newWindow').onclick=()=>addWindow($('wallSelect').value)
$('winAdd').onclick=()=>{
 const current=$('winHost').value
 addWindow(windowBands.has(current)?[...windowHosts.keys()].find(n=>!windowBands.has(n)):current)
}
$('winHost').onchange=e=>fillWindow(defaultWindow(e.target.value))
$('windowTab').oninput=updateWindow
$('winSelect').onchange=e=>showShell('window',e.target.value)
$('pickWindow').onclick=()=>showShell('window')
$('windowTab').onsubmit=e=>{
 e.preventDefault()
 const next=structuredClone(shell),label=$('winSelect').value
 const w=winInput(),prior=panesByName.get(label),symbol=$('winSymbol').value
 if(!prior||w.host!==prior.host||['width','height','sill','offset'].some(k=>w[k]!==+prior[k].toFixed(4)))(next.windows??={})[label]=w
 if(symbol)(next.symbols??={})[label]=symbol
 else if(next.symbols)delete next.symbols[label]
 commitShell(next,'window',label)
}
$('winReset').onclick=()=>{
 const next=structuredClone(shell),label=$('winSelect').value
 if(next.windows)delete next.windows[label]
 if(next.symbols)delete next.symbols[label]
 commitShell(next,'window',windowBands.has(label)?label:'阳台')
}

;
/* src/structure/commit.js */
function drawShell(){
 const ctx=planBase($('shellMap'))
 for(const z of zones)if(zoneMode()||surfaces[z.key]){
  ctx.fillStyle=surfaceLook(z.key).color
  for(const p of z.parts){traceBox(ctx,p);ctx.fill()}
 }
 if($('areaSum').dataset.key!==zoneStamp){
  $('areaSum').dataset.key=zoneStamp
  $('areaSum').textContent=zones.length+' 个分区 · '+zones.reduce((n,z)=>n+z.area,0).toFixed(2)+' m²'
  $('areaList').replaceChildren(...zones.map(z=>{
   const row=document.createElement('button'),value=document.createElement('b')
   row.onclick=()=>inspect(z.key)
   row.title='编辑'+z.name+'地面'
   value.textContent=z.area.toFixed(2)+' m²';row.append(value,z.id+' '+z.name)
   return row
  }))
 }
 ctx.fillStyle='#e6e5d9'
 for(const b of M.B)if(/^(家具|柜体|厨卫)\//.test(b[0])&&b[3]<900&&visible(b)){traceBox(ctx,b);ctx.fill()}
 planWalls(ctx,wallBases)
 $('shellMeasure').textContent=''
 for(const g of frameGroups.values()){
  const f=shell.frames[g.label]||(!g.host&&frameDefault(g))
  if(!f||f.mode==='fill')continue
  traceBox(ctx,orientHost(['',...opening(g,f)],g));ctx.fillStyle='#41acaa';ctx.fill()
 }
 for(const w of panesByName.values()){
  const g=windowHosts.get(w.host)
  traceBox(ctx,orientHost(['',...winCut(g,w)],g));ctx.fillStyle='#4381bc';ctx.fill()
 }
 if(wallPicking){drawWallPicks(ctx);return}
 const g=frameMode==='window'?windowHosts.get($('winHost').value):currentGroup()
 const local=['',...(frameMode==='window'?winCut(g,winInput()):frameMode?opening(g,frameInput()):wallInput())]
 const name=$('wallSelect').value
 let selected=(frameMode||!shell.removed.includes(name))&&local.slice(1,7).every(Number.isFinite)&&
  (frameMode?orientHost(local,g):twist(local,local,wallTurn()))
 const moving=grab?.canvas===shellSheet&&grab.b&&grab.move?.next
 if(moving?.walls?.[grab.name]){
  const b=[grab.name,...moving.walls[grab.name]]
  selected=twist(b,b,moving.angles?.[grab.name])
 }
 const zoom=planView(shellSheet).k
 if(selected){traceBox(ctx,selected);ctx.strokeStyle='#d46824';ctx.lineWidth=42/zoom;ctx.stroke()}
 const batch=($('autoRun').open?selectedRun():$('cadPreview').getAttribute('aria-pressed')==='true'?cadRun:[]).filter(n=>!shell.removed.includes(n))
 if(!frameMode&&batch.length){
  ctx.strokeStyle='#c13828';ctx.lineWidth=60/zoom
  const segments=batch.map(name=>{const b=currentWalls.get(name);return twist(b,b,shell.angles?.[name])})
  const [a,b,,u,v]=bounds(segments),pad=pinRadius()+95
  ctx.strokeRect(a-pad,b-pad,u-a+2*pad,v-b+2*pad)
  for(const box of segments){traceBox(ctx,box);ctx.stroke()}
 }
 const ruler=selected&&!batch.length&&wallRulers(ctx,selected,g,moving?grab.name:name,moving?false:frameMode)
 const occupied=[]
 const m=ctx.getTransform(),pad=pinRadius()*m.a
 if(selected)occupied.push([m.a*selected[1]+m.e-pad,m.d*selected[5]+m.f-pad,m.a*selected[4]+m.e+pad,m.d*selected[2]+m.f+pad])
 ctx.save();ctx.scale(1,-1);ctx.font='bold '+265/zoom+'px system-ui';ctx.textAlign='center';ctx.fillStyle='#245044'
 for(const z of zones){
  if(z.area<.6)continue
  const label=z.id+' '+z.name,max=Math.min(2200,700*Math.sqrt(z.area))
  const r=Math.min(max,ctx.measureText(label).width)*m.a/2+3
  for(const [dx,dy] of [[0,0],[0,760],[0,-760],[1150,0],[-1150,0]]){
   const u=z.x+dx/zoom,v=z.y+dy/zoom
   if((dx||dy)&&zoneAt(u,v)!==z)continue
   const x=m.a*u+m.e,y=m.d*v+m.f,box=[x-r,y-300*m.a/zoom,x+r,y+345*m.a/zoom]
   if(ruler&&ruler.blocks(box)||occupied.some(b=>overlap(b,box)))continue
   occupied.push(box)
   ctx.fillText(label,u,-v-20/zoom,max)
   if(z.area>1.2)ctx.fillText(z.area.toFixed(2)+' m²',u,-v+285/zoom)
   break
  }
 }
 ctx.restore()
 for(const {p} of mountedObjects())if(p.mount.kind==='wall'){
  ctx.beginPath();ctx.arc(p.x,p.y,p.mount.lost?155:100,0,2*PI)
  ctx.fillStyle=p.mount.lost?'#b5411b':'#147258';ctx.fill()
  ctx.lineWidth=34;ctx.strokeStyle='white';ctx.stroke()
 }
 if(!moving)planEndpoints(ctx)
}
function showShell(frame,label,message='',host){
 if(wallPicking)setPicking(false)
 positionMode(false)
 frameMode=frame
 for(const [id,mode] of [['Wall',false],['Frame',true],['Window','window']]){
  $(id.toLowerCase()+'Tab').hidden=frame!==mode
  $('pick'+id).setAttribute('aria-pressed',String(frame===mode))
 }
 $('shellFeedback').removeAttribute('data-error')
 const lost=mountedObjects().filter(({p})=>p.mount.lost)
 $('shellFeedback').textContent=message||(!lost.length?'':'待重新吸附 · '+lost.map(a=>a.name).join('、'))
 $('shellFeedback').toggleAttribute('data-error',!!lost.length)
 $('shellUndo').disabled=!shellHistory.length
 if(frame==='window')loadWindow(label,host)
 else if(!frame)loadWall(label)
 else{
  const select=$('frameSelect')
  const choices=[...frameGroups.values()].filter(g=>!g.host||shell.frames[g.label]||label===g.label)
  label=choices.find(g=>g.label===label)?.label||choices.find(g=>g.label===select.value)?.label||'工作室'
  select.replaceChildren(...choices.map(g=>new Option(g.label,g.label)))
  select.value=label
  const g=currentGroup(),f=shell.frames[label]||frameDefault(g)
  $('frameW').value=f.width;$('frameH').value=f.height;$('frameShift').value=f.shift
  $('frameMode').options[2].disabled=!!g.host;$('frameMode').value=f.mode
  $('frameReset').textContent=g.host?'取消新增':'还原原门'
  updateFrame()
 }
 drawShell()
}
function updateFrame(){
 const g=currentGroup(),f=frameInput()
 if(f.mode==='fill'){
  const initial=frameDefault(g);f.width=initial.width
  $('frameW').value=initial.width;$('frameH').value=initial.height;$('frameShift').value=0
 }
 const min=Math.ceil(g.lo-g.start),max=Math.floor(g.hi-g.start-f.width+.0001)
 $('frameNote').textContent=f.mode==='fill'?'将恢复原洞口的整段墙面。':!Number.isFinite(f.width)?'请填写门框宽度。':(g.vertical?'正值向图上':'正值向图右')+' · 偏移 '+min+' 至 '+max+' mm。'+
  (f.mode==='frame'?'框内宽 '+Math.round(f.width-72)+' mm，净高 '+(f.height-40)+' mm。':'')
 for(const id of ['frameW','frameH','frameShift'])$(id).disabled=f.mode==='fill'
 drawShell()
}
function openShell(wall,frame,pane){
 release();$('opts').hidden=true
 if(properties.open)properties.close()
 showShell(pane?'window':!!frame,pane||frame||wall)
 $('shellDialog').showModal()
 drawShell()
}
function commitShell(next,frame,label,reverse=false){
 const issue=shellIssue(next)
 if(issue){$('shellFeedback').textContent=issue;return}
 const previous={shell,surfaces:{...surfaces},swings:{...swings},before:copyState()}
 if(!reverse){
  shellHistory.push(previous)
  if(shellHistory.length>50)shellHistory.shift()
  for(const n of partitionNames)if(shell.walls?.[n]&&!next.walls?.[n]){
   for(const side of sides)delete surfaces[wallKey([n],side)]
   delete swings['房门/新增·'+n.slice(3)]
  }
 }
 // A symbol-only change must not move attached objects or remap floor finishes.
 const geometry=s=>JSON.stringify([s.walls,s.angles,s.frames,s.windows,s.removed])
 if((shell.symbols||next.symbols)&&geometry(shell)===geometry(next)){
  shell=next;draw()
  showShell(frame,label,savePlan()?'已保存窗户开启标识。':'已应用，本地写入失败，请下载备份。')
  return
 }
 const old=zones,wasEdited=zoneMode()
 shell=next
 if(reverse&&reverse.after===previous.before)restoreObjects(reverse.before)
 palette(theme)
 if(dress.ceilings&&!(reverse&&reverse.after===previous.before)){
  transferCeilings(old,wasEdited)
  applyPieces();lighting()
 }
 const conflict=!validCeilings(dress.ceilings)?'合并后的灯位超出容量，请先减少灯具':followSurfaces()
 if(conflict){
  shell=previous.shell;surfaces=previous.surfaces;swings=previous.swings
  restoreObjects(previous.before);palette(theme)
  if(reverse)shellHistory.push(reverse)
  else shellHistory.pop()
  $('shellFeedback').setAttribute('data-error','')
  $('shellFeedback').textContent=conflict+'，未修改墙体。'
  return
 }
 previous.after=copyState()
 transferFloors(old,wasEdited,reverse&&reverse.surfaces)
 if(!zoneMode())palette(theme)
 if(active){
  build()
  if(!free(X,Y)&&!warp(X,Y))go(0)
 }else draw()
 const saved=savePlan()
 const links=mountedObjects(),lost=links.filter(({p})=>p.mount.lost)
 const status=lost.length?' · 待重新吸附 '+lost.map(a=>a.name).join('、'):links.length?' · 已复核 '+links.length+' 件关联物件':''
 showShell(frame,label,saved?'已应用到当前方案并保存。'+status:'已应用，本地写入失败，请下载备份。')
}
$('shellOpen').onclick=$('shellPlan').onclick=()=>openShell()
$('propShell').onclick=()=>openShell(surfaceCatalog.get(picked).b[0])
$('pickWall').onclick=()=>showShell(false)
$('pickFrame').onclick=()=>showShell(true)
$('wallSelect').onchange=e=>showShell(false,e.target.value)
$('frameSelect').onchange=e=>showShell(true,e.target.value)
$('newDoor').onclick=()=>showShell(true,'新增·'+$('wallSelect').value.slice(3))
$('wallToggle').onclick=()=>{
 const next=structuredClone(shell),name=$('wallSelect').value
 if(next.removed.includes(name))next.removed=next.removed.filter(n=>n!==name)
 else next.removed.push(name)
 commitShell(next,false,name)
}
$('frameTab').oninput=updateFrame
$('frameTab').onsubmit=e=>{
 e.preventDefault()
 const g=currentGroup(),next=structuredClone(shell)
 next.frames[g.label]=frameInput()
 commitShell(next,true,g.label)
}
$('frameReset').onclick=()=>{
 const g=currentGroup(),next=structuredClone(shell)
 delete next.frames[g.label]
 commitShell(next,!g.host,g.host?.[0]||g.label)
}
$('shellUndo').onclick=()=>{
 const prev=shellHistory.pop()
 if(!prev)return
 for(const n of partitionNames)if(!!prev.shell.walls?.[n]!==!!shell.walls?.[n]){
  for(const side of sides){
   const key=wallKey([n],side)
   if(prev.surfaces[key])surfaces[key]=prev.surfaces[key]
   else delete surfaces[key]
  }
  const door='房门/新增·'+n.slice(3)
  if(door in prev.swings)swings[door]=prev.swings[door]
  else delete swings[door]
 }
 commitShell(prev.shell,frameMode,undefined,prev)
}

;
/* src/structure/selection.js */
// Only rebuild the mesh and indirect lighting on release. Both views share one move proposal.
const shellSheet=$('shellMap'),ghost=$('dragGhost'),dragHint=$('dragHint')
// Keep the draft selection outside the scheme. Only applyRun commits geometry.
function setPicking(on){
 if(on)planView(shellSheet).exitPan?.()
 if(on&&frameMode)showShell(false)
 if(wallRect)suppressTap=true
 wallRect=null
 wallPicking=on?new Set():null
 $('shellDialog').classList.toggle('picking',on)
 UI.pressed($('multiWall'),on)
 $('multiWall').textContent=on?'退出多选':'多选 / 框选'
 for(const id of ['wallChecks','pickedTools','multiHelp','wallSelection'])$(id).hidden=!on
 if(on){
  positionMode(false)
  fillWallChecks($('wallCheckList'),[...currentWalls.keys()],false)
  $('wallCheckList').scrollTop=0
  refreshPicks()
 }
}
function refreshPicks(){
 const names=[...wallPicking],removed=names.filter(n=>shell.removed.includes(n)).length
 $('pickedCount').textContent='已选 '+names.length+' 段'+(removed?' · 已拆 '+removed:'')
 showWallNames(names)
 $('clearPicked').disabled=!names.length
 $('removePicked').disabled=names.length===removed
 $('restorePicked').disabled=!removed
 for(const box of $('wallCheckList').querySelectorAll('input'))box.checked=wallPicking.has(box.value)
 drawShell()
}
function wallShape(name){
 const b=currentWalls.get(name)
 return twist(b,b,shell.angles?.[name])
}
function drawWallPicks(ctx){
 ctx.save()
 ctx.lineWidth=55
 for(const name of wallRect?.preview||wallPicking){
  if(shell.removed.includes(name))continue
  traceBox(ctx,wallShape(name))
  ctx.fillStyle='#f17842';ctx.strokeStyle='#a23918'
  ctx.fill();ctx.stroke()
 }
 if(wallRect?.box){
  traceBox(ctx,wallRect.box)
  ctx.setLineDash([145,75]);ctx.strokeStyle='#08766d';ctx.fillStyle='#40af9f33'
  ctx.fill();ctx.stroke()
 }
 ctx.restore()
}
$('multiWall').onclick=()=>{setPicking(!wallPicking);if(!wallPicking)drawShell()}
$('shellDialog').addEventListener('cancel',e=>{
 if(wallPicking){e.preventDefault();$('multiWall').click();$('multiWall').focus()}
})
$('shellDialog').addEventListener('close',()=>{if(wallPicking)setPicking(false)})
$('wallCheckList').onchange=e=>{
 if(e.target.checked)wallPicking.add(e.target.value)
 else wallPicking.delete(e.target.value)
 refreshPicks()
}
$('clearPicked').onclick=()=>{wallPicking.clear();refreshPicks()}
for(const action of ['remove','restore'])$(action+'Picked').onclick=()=>{
 const names=[...wallPicking].filter(n=>shell.removed.includes(n)===(action==='restore'))
 applyRun(action,names)
}
shellSheet.onpointerdown=e=>{
 if(!wallPicking||wallRect||e.button!==0)return
 const [x,y]=mapPoint(shellSheet,e)
 // Match the visible floor footprint. Lintels and voids are not drag targets.
 const walls=wallBases.filter(b=>currentWalls.has(b[0]))
 wallRect={id:e.pointerId,x,y,walls}
 shellSheet.setPointerCapture(e.pointerId)
}
function updateRect(e){
 const {x,y}=wallRect,[u,v]=mapPoint(shellSheet,e)
 const scale=14400/shellSheet.getBoundingClientRect().width/planView(shellSheet).k
 wallRect.box=Math.hypot(u-x,v-y)<4*scale?null:
  ['',Math.min(x,u)-1,Math.min(y,v)-1,0,Math.max(x,u)+1,Math.max(y,v)+1,2800]
 wallRect.preview=new Set(wallPicking)
 if(wallRect.box)for(const b of wallRect.walls)if(planarOverlap(wallRect.box,b))wallRect.preview.add(b[0])
 const count='预选 '+wallRect.preview.size+' 段'
 if($('pickedCount').textContent!==count)$('pickedCount').textContent=count
 showWallNames([...wallRect.preview])
}
function showWallNames(names){
 const list=names.map(n=>n.slice(3)).join('、')
 if($('wallSelection').textContent!==list)$('wallSelection').textContent=list
}
shellSheet.onpointermove=e=>{
 if(wallRect?.id!==e.pointerId)return
 updateRect(e);drawShell()
}
shellSheet.onpointerup=e=>{
 if(wallRect?.id!==e.pointerId)return
 updateRect(e)
 const {x,y,box,walls,preview}=wallRect
 wallRect=null
 if(box)wallPicking=preview
 else{
  const hit=walls.find(b=>inBox(b,x,y))||walls.find(b=>inBox(b,x,y,70/planView(shellSheet).k))
  if(hit&&!wallPicking.delete(hit[0]))wallPicking.add(hit[0])
 }
 refreshPicks()
}
shellSheet.onpointercancel=shellSheet.onlostpointercapture=e=>{
 if(wallRect?.id===e.pointerId){wallRect=null;refreshPicks()}
}
let grab=null
window.addEventListener('keydown',e=>{
 if(e.code!=='Escape'||!(grab||poseDrag||gesture))return
 e.preventDefault();e.stopImmediatePropagation()
 if(grab){
  const t=grab
  grab=null;ghost.hidden=true;suppressTap=true
  if(!t.walk)drawShell()
  t.status.removeAttribute('data-error')
  t.status.textContent='已取消拖动'
 }else{
  if(gesture)board.onpointercancel({pointerId:gesture.id,type:'pointercancel'})
  else{selectDecor(poseDrag.entry.id);poseDrag=null}
 }
},true)
for(const id of ['snapPlan','snapWalk','snapBoard','snapDecor','batchSnap'])$(id).onclick=()=>{
 snapEnabled=!snapEnabled;syncSnap();savePlan()
}
syncSnap()
$('editDrag').onclick=()=>{
 release()
 const on=$('dragPanel').hidden
 cv.classList.toggle('dragEditing',on)
 $('dragPanel').hidden=!on
 UI.pressed($('editDrag'),on)
 $('opts').hidden=true
 pinWall=null;screenPins=[];$('wallPins').hidden=true
 if(on)choosePose('move')
 $('editDrag').textContent=on?'退出拖动':'拖动编辑'
 invalidate()
}

;
/* src/structure/drawing.js */
// Use the local wall axes for lengths, opening offsets and wall-to-wall
// distances. The nearest face on each normal is measured at the midpoint.
function wallRulers(ctx,box,g,name,mode=frameMode){
 const ring=outline(box),vertical=mode?g.vertical:verticalDoor(box)
 const [a,b,c]=vertical?[ring[0],ring[3],ring[2]]:ring
 const length=distance2(a,b),depth=distance2(b,c)
 if(!(length>0&&depth>0))return
 const m=ctx.getTransform(),d=shellSheet.width/(shellSheet.clientWidth||480)
 const project=([x,y])=>[x*m.a+m.e,y*m.d+m.f]
 ctx.save();ctx.resetTransform()
 const ruler=dimensionLayer(ctx,shellSheet.width,shellSheet.height,d,[],false)
 const values=[]
 function mark(label,p,q,offset){
  const n=distance2(p,q)
  values.push(label+' '+gapMM(n))
  if(n<.05)return
  const caption=()=>{}
  caption.gap=gapMM(n)+' mm'
  caption.fill=label.endsWith('净距')?'#255878':'#116459'
  for(const k of [offset,-offset,offset*2,-offset*2])
   if(ruler.span(project(p),project(q),n,d*k,false,caption))break
 }
 mark(mode?'洞宽':'墙长',a,b,vertical?-28:28)
 if(mode){
  const u=vertical?2:1,local=box.local||box
  const point=t=>[a[0]+(b[0]-a[0])*t/length,a[1]+(b[1]-a[1])*t/length]
  mark('起点至洞口',point(g.lo-local[u]),a,vertical?-28:28)
  mark('洞口至终点',b,point(g.hi-local[u]),vertical?-28:28)
 }else{
  mark('厚',b,c,vertical?-22:22)
  const mid=[(a[0]+c[0])/2,(a[1]+c[1])/2],angle=Math.atan2(c[1]-b[1],c[0]-b[0])
  const points=[Infinity,Infinity]
  for(const wall of wallBases){
   if(wall[0]===name)continue
   const q=outline(wall).map(([x,y])=>rotated(x-mid[0],y-mid[1],0,0,-angle*180/PI))
   const span=spanAt(orientedBox(wall,q),0,0)
   if(!span)continue
   if(span[0]>=depth/2-.001)points[1]=Math.min(points[1],span[0])
   if(span[1]<=-depth/2+.001)points[0]=Math.min(points[0],-span[1])
  }
  points.forEach((n,i)=>{
   if(!Number.isFinite(n))return
   const ux=(i?1:-1)*Math.cos(angle),uy=(i?1:-1)*Math.sin(angle)
   const at=t=>[mid[0]+ux*t,mid[1]+uy*t]
   const label=Math.abs(ux)>Math.abs(uy)?ux>0?'东':'西':uy>0?'北':'南'
   mark(label+'侧净距',at(depth/2),at(n),Math.min(22,length*m.a/(2*d)+10))
  })
 }
 ctx.restore()
 $('shellMeasure').textContent=values.join(' · ')+' mm'
 return ruler
}

let wallLine=null
function linePoint(e){
 const p=mapPoint(shellSheet,e)
 if(snapEnabled&&!e.altKey){
  const hit=closestJoint(p,new Set(),Math.min(170,pinRadius()))
  if(hit)return hit.point
 }
 return p.map(mm)
}
shellSheet.addEventListener('pointerdown',e=>{
 if(e.button||wallPicking||frameMode||wallLine||shellSheet.classList.contains('planHand')||
   $('locateWall').getAttribute('aria-pressed')!=='true'||currentWalls.has($('wallSelect').value))return
 wallLine={id:e.pointerId,x:e.clientX,y:e.clientY,start:linePoint(e),
  fields:['X','Y','Length','Degrees','Axis'].map(k=>[$('wall'+k),$('wall'+k).value])}
 shellSheet.setPointerCapture(e.pointerId)
})
function updateLine(e){
 const t=wallLine
 if(!t||e.pointerId!==t.id)return
 if(!t.drag&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<4)return
 t.drag=true
 const [x,y]=t.start
 let [u,v]=linePoint(e)
 const limit=e.shiftKey?Infinity:snapEnabled&&!e.altKey?pinRadius()*.5:0
 if(Math.min(Math.abs(u-x),Math.abs(v-y))<limit){
  if(Math.abs(u-x)>Math.abs(v-y))v=y
  else u=x
 }
 const len=Math.hypot(u-x,v-y)
 t.valid=len>=Math.max(100,+$('wallDepth').value)
 if(!t.valid){$('shellFeedback').textContent='请拉长墙段，墙长需至少 100 mm 且不小于墙厚。';return}
 const angle=Math.atan2(v-y,u-x)*180/PI
 $('wallAxis').value=Math.abs(v-y)>Math.abs(u-x)?'y':'x'
 for(const [k,n] of Object.entries({X:(x+u)/2,Y:(y+v)/2,Length:len,Degrees:angle}))
  $('wall'+k).value=+n.toFixed(k==='Degrees'?4:2)
 $('shellFeedback').textContent='起点 '+[x,y].map(mm).join(', ')+' → 终点 '+[u,v].map(mm).join(', ')+' mm · '+mm(angle)+'°'
 drawShell()
}
function finishLine(e){
 if(!wallLine||e.pointerId!==wallLine.id)return
 const released=e.type==='pointerup'
 if(released)updateLine(e)
 const t=wallLine
 wallLine=null
 if(released&&!t.drag)return
 suppressTap=true
 if(!released||!t.valid){
  for(const [el,value] of t.fields)el.value=value
  if(!released)$('shellFeedback').textContent='已取消拖画，重新拖动可继续。'
 }else{
  positionMode(false)
  $('shellFeedback').textContent+=' · 核对后点「确认新增」'
 }
 drawShell()
}
shellSheet.addEventListener('pointermove',updateLine)
for(const event of ['pointerup','pointercancel','lostpointercapture'])shellSheet.addEventListener(event,finishLine)
window.addEventListener('keydown',e=>{
 if(!wallLine||e.key!=='Escape')return
 e.preventDefault();e.stopImmediatePropagation()
 finishLine({pointerId:wallLine.id})
},true)

;
/* src/structure/drag.js */
function* dragTargets(){
 for(const [name,w] of panesByName){
  const g=windowHosts.get(w.host)
  yield {mode:'window',name,w,g,box:orientHost(['',...winCut(g,w)],g)}
 }
 for(const [name,g] of frameGroups){
  const frame=shell.frames[name]||(!g.host&&frameDefault(g))
  if(frame&&frame.mode!=='fill')yield {mode:true,name,frame,g,box:orientHost(['',...opening(g,frame)],g)}
 }
 for(const [name,b] of [...currentWalls].reverse())if(!shell.removed.includes(name))yield {mode:false,name,b,box:twist(b,b,shell.angles?.[name])}
 for(const o of items.slice().reverse().sort(topFirst))if(!rug(o)||!pref.hideRug&&!muted('客厅地毯',o))yield {o,name:o.type,box:footprint(o)}
}
function shellSheetTarget(x,y){
 const matches=[...dragTargets()].filter(t=>inBox(t.box,x,y,t.o?0:55/planView(shellSheet).k))
 return matches.find(t=>!t.b||!t.b[3])||matches[0]
}
function walkTarget(hit){
 if(typeof hit==='string'&&hit.startsWith('装饰/')){
  const dec=accessories.get(hit.slice(3))
  if(dec)return {dec,name:dec.label,box:decorBox(decorPose(dec),dec)}
 }
 const name=surfaceCatalog.get(hit)?.b[0]
 return [...dragTargets()].find(t=>t.o?t.o===hit:t.g?(t.w?isPane(hit):isFrame(hit))&&t.name===hit.slice(3):name===t.name)
}
function anchors(t){
 const axes=[[],[]]
 for(const q of dragTargets()){
  if(t.o?q.o===t.o:q.name===t.name||q.g?.host===t.b)continue
  for(let i=0;i<2;i++){
   const a=q.box[i+1],b=q.box[i+4]
   axes[i].push(a,b,(a+b)/2)
  }
 }
 return axes
}
function alignMove(box,delta,axes,guides=[]){
 return delta.map((d,i)=>{
  const a=box[i+1],b=box[i+4],mid=(a+b)/2
  let gap=46,offset=Math.round((mid+d)/50)*50-mid
  for(const v of axes[i])for(const x of [a,b,mid]){
   const shift=v-x-d
   if(Math.abs(shift)<gap){gap=Math.abs(shift);offset=v-x;guides[i]=v}
  }
  return offset
 })
}
function dragSeat(o,box,delta,snap,t,guides=[]){
 const [dx,dy]=snap?alignMove(box,delta,t.axes,guides):delta
 const fit=furnitureSeat(o,mm(o.x+dx),mm(o.y+dy),snap,t.obs)
 // A short pull away from a wall must be able to break the old snap.
 const [x,y]=delta
 if(snap&&!o.lift&&!wallAppliance(o.type)&&
    (fit.issue||x*(fit.candidate.x-o.x)+y*(fit.candidate.y-o.y)<.25*(x*x+y*y))){
  const free=furnitureSeat(o,mm(o.x+x),mm(o.y+y),false,t.obs)
  if(!free.issue){guides.length=0;return free}
 }
 return fit
}
function proposal(t,dx,dy,snap){
 const {b,o,name,box,g,w,frame}=t
 const guides=[]
 let next,issue='',text
 if(g){
  const dim=g.vertical?1:0,angle=((g.angle||0)+90*dim)*PI/180
  const start=w?w.offset:g.start+frame.shift-g.lo,max=g.hi-g.lo-(w||frame).width
  let offset=start+dx*Math.cos(angle)+dy*Math.sin(angle)
  if(snap)offset=Math.abs(offset-max/2)<65?max/2:Math.round(offset/50)*50
  offset=clamp(Math.round(offset),0,max)
  dx=(offset-start)*Math.cos(angle);dy=(offset-start)*Math.sin(angle)
  next=structuredClone(shell)
  if(w)(next.windows??={})[name]={...w,offset:Math.round(offset)}
  else next.frames[name]={...frame,shift:g.lo+offset-g.start}
  text='距墙端 '+gapMM(offset)+' mm'
 }else{
  if(o){
   const fit=dragSeat(o,box,[dx,dy],snap,t,guides)
   dx=fit.candidate.x-o.x;dy=fit.candidate.y-o.y
   const lift=elevation(fit.candidate)
   return {dx,dy,guides,issue:fit.issue,candidate:fit.candidate,lift,
    text:name+' · '+(fit.issue||fit.label+'　'+Math.round(o.x+dx)+' × '+Math.round(o.y+dy)+' mm')}
  }else{
   if(snap)[dx,dy]=alignMove(box,[dx,dy],t.axes,guides)
   dx=mm(dx);dy=mm(dy)
   next=structuredClone(shell)
   ;(next.walls??={})[name]=[b[1]+dx,b[2]+dy,b[3],b[4]+dx,b[5]+dy,b[6]]
  }
  text='ΔX '+Math.round(dx)+'　ΔY '+Math.round(dy)+' mm'
 }
 if(next){
  issue=shellIssue(next)
  if(!issue&&b)issue=wallConflict(next,name)
 }
 return {next,issue,dx,dy,guides,text:name+' · '+(issue||text)}
}
function wallConflict(next,name){
 const names=typeof name==='string'?new Set([name]):name
 const proposed=shellBoxes(next,wallLayout(next)).filter(b=>names.has(b[0]))
 function follows(p){
  for(let i=0;i<items.length&&p?.mount?.kind==='table';i++)p=items[p.mount.host]
  return p?.mount?.kind==='wall'&&(p.mount.lost||names.has('墙体/'+p.mount.name))
 }
 const collision=placed.find(({boxes,o})=>!follows(o)&&boxes.some(b=>proposed.some(w=>collides(b,w))))
 if(collision)return '墙段碰到'+collision.o.type+'，请先移开家具或调整墙体。'
 const item=M.B.find(b=>b.customDecor&&!follows(accessories.get(b.accessory)?.value)&&proposed.some(w=>collides(b,w)))
 return item?'墙段碰到'+item[0].slice(3)+'，请先移开。':''
}
function previewMove(t){
 const {issue,dx,dy,text,outlines}=t.move,q=outline(outlines?.[0]||t.box).map(([x,y])=>[x+dx,y+dy])
 const color=issue?'#dc452a':'#00a390'
 t.status.toggleAttribute('data-error',!!issue)
 t.status.textContent=text
 if(!t.walk){
  drawShell()
  const ctx=shellSheet.getContext('2d')
  ctx.save();ctx.setLineDash([80,50]);ctx.lineWidth=26;ctx.strokeStyle='#ad611a'
  t.move.guides.forEach((v,i)=>{
   ctx.beginPath();ctx.moveTo(i?0:v,i?v:0);ctx.lineTo(i?14046:v,i?v:10420);ctx.stroke()
  })
  ctx.restore()
  for(const box of outlines?.length?outlines:[{quad:q}]){
   traceBox(ctx,box);ctx.strokeStyle=color;ctx.lineWidth=48;ctx.stroke();ctx.fillStyle=color+'55';ctx.fill()
  }
  if(t.move.point)pin(ctx,...t.move.point,pinRadius())
  return
 }
 ghost.hidden=false;ghost.width=cv.clientWidth;ghost.height=cv.clientHeight
 const ctx=ghost.getContext('2d'),sa=Math.sin(yaw),ca=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
 const project=([x,y],z)=>{
  x-=X;y-=Y;z+= (t.move.lift||0)-Z
  const f=x*sa+y*ca,k=t.f/Math.max(24,f*cp+z*sp)
  return [ghost.width/2+k*(x*ca-y*sa),ghost.height/2-k*(z*cp-f*sp)]
 }
 ctx.strokeStyle=color;ctx.lineWidth=3;ctx.fillStyle=color+'44'
 for(const box of outlines?.length?outlines:[Object.assign(t.box.slice(),{quad:q})])for(let i=0;i<4;i++){
  const ring=outline(box),a=ring[i],b=ring[(i+1)%4]
  ctx.beginPath();ctx.moveTo(...project(a,box[3]));ctx.lineTo(...project(b,box[3]))
  ctx.lineTo(...project(b,box[6]));ctx.lineTo(...project(a,box[6]));ctx.closePath();ctx.fill();ctx.stroke()
 }
}
for(const canvas of [shellSheet,cv]){
 const walk=canvas===cv
 canvas.addEventListener('pointerdown',e=>{
  if(!walk)suppressTap=false
  if(!walk&&(wallPicking||shellSheet.classList.contains("planHand")))return
  if(grab||e.button!==0||(walk?$('dragPanel').hidden:$('locateWall').getAttribute('aria-pressed')==='true'))return
  const hit=walk&&pickWalk(e,true)
  let t=walk?walkTarget(hit.target):planEndTarget(...mapPoint(canvas,e))||shellSheetTarget(...mapPoint(canvas,e))
  if(walk&&poseTool==='end'){
   t=walkEndTarget(e,hit,t)
   if(t){pinWall=t.name;showPins();dragHint.textContent=t.name.slice(3)+' · 拖动 A / B 或靠近端点的墙面'}
  }
  const transform=walk&&(poseTool==='rotate'||poseTool==='scale')
  if(walk&&(!t||transform&&!t.o&&!t.dec||poseTool==='end'&&t.end==null)){
   dragHint.textContent=transform?'请按住家具、饰品或灯具左右拖动':poseTool==='end'?'点墙显示端点，再拖 A 或 B':'未选中可移动物件 · 拖空白处环视'
   if(transform)e.stopImmediatePropagation()
   return
  }
  if(!t)return
  if(walk){
   if(studio&&!studio.canLeave())return
   if(properties.open)properties.close()
   dragHint.removeAttribute('data-error')
   dragHint.textContent=t.name+' · '+(transform?'左右拖动':'按住并拖动')+' · Esc 取消'
  }
  const id=t.o?'f'+items.indexOf(t.o):t.dec?'d'+t.dec.id:null
  if(id&&e.shiftKey){e.stopImmediatePropagation();openBatch(id);return}
  const grouped=t.o?.group||t.dec?.value?.group
  if(id&&(grouped||transform&&t.o)){
   t.team=grouped?groupIds(id):new Set([id])
   t.tool=transform?poseTool:'move'
   t.rows=batchRows().filter(r=>t.team.has(r.id))
   if(t.tool==='rotate'&&t.o&&!grouped&&!t.o.lift)t.contact=faceSeat(t.box,0,t.box[6],false,.1)
  }
  e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
  grab={...t,walk,canvas,status:walk?dragHint:$('shellFeedback'),id:e.pointerId,x:e.clientX,y:e.clientY,axes:anchors(t),
   obs:t.o&&obstacleList(t.o),f:hit?.f,scale:walk?(t.depth||hit.depth)/hit.f:14400/shellSheet.getBoundingClientRect().width/planView(shellSheet).k}
 },true)
 function update(e){
  const t=grab
  if(!t||t.canvas!==canvas||t.id!==e.pointerId)return
  const u=e.clientX-t.x,v=t.y-e.clientY
  if(!t.move&&Math.hypot(u,v)<4)return
  const [dx,dy]=rotated(u*t.scale,v*t.scale,0,0,walk?-yaw*180/PI:0)
  if(t.team){
   const snap=snapEnabled&&!e.altKey,delta=snap?Math.round(u/5)*5:u
   const angle=t.tool==='rotate'?delta:0,scale=t.tool==='scale'?clamp(1+delta/100,.25,3):1
   let [x,y]=t.tool!=='move'?[0,0]:snap?snapBatch(t.rows,mm(dx),mm(dy)):[mm(dx),mm(dy)]
   if(snap&&angle&&t.contact)[x,y]=turnOffset(t.o,angle,t.contact)
   const value=t.tool==='rotate'?angle+'°':t.tool==='scale'?Math.round(scale*100)+'%':mm(x)+' / '+mm(y)+' mm'
   t.move={dx:0,dy:0,guides:[],outlines:transformedBoxes(t.rows,x,y,angle,scale),x,y,angle,scale,snap,
    text:t.rows.length+' 件 · '+value+(angle&&(x||y)?' · 贴墙':'')+' · 松手检查'}
  }else if(t.end!=null)t.move=endpointProposal(t,dx,dy,snapEnabled&&!e.altKey)
  else if(t.dec){
   t.move=poseProposal(t.dec,u,dx,dy,snapEnabled&&!e.altKey)
   t.box=decorBox(t.move.next,t.dec)
  }else{
   const snap=snapEnabled&&!e.altKey
   t.move=proposal(t,dx,dy,snap)
   if(t.o&&!t.move.issue)t.valid=t.move
  }
  previewMove(t)
 }
 canvas.addEventListener('pointermove',update)
 function finish(e){
  const t=grab
  if(!t||t.canvas!==canvas||e.pointerId!==t.id)return
  const end=e.type==='pointerup'
  if(end)update(e)
  grab=null;ghost.hidden=true
  if(!walk)drawShell()
  if(!end){t.status.textContent='已取消移动';return}
  if(t.team){
   if(!walk)suppressTap=true
   if(!t.move&&walk&&t.team.size===1)return pickWalk(e)
   if(!t.move)return openBatch([...t.team][0])
   const {x,y,angle,scale,snap}=t.move
   if(!x&&!y&&!angle&&scale===1)return choosePose(poseTool)
   const result=batchTransform(t.team,x,y,angle,false,snap,{scale})
   t.status.toggleAttribute('data-error',!!result.error)
   t.status.textContent=t.team.size===1&&result.error?result.error.replace('整组保持原位','请先移开再试'):result.error||result.text
   if(!walk)drawShell()
   return
  }
  if(!t.move){if(t.end!=null){if(!walk){suppressTap=true;showShell(false,t.name)}return}if(t.dec)openDecor(t.dec.id);else if(walk)pickWalk(e);return}
  if(!walk)suppressTap=true
  if(t.o&&t.move.issue&&t.valid)t.move={...t.valid,text:t.move.issue+' · 停在上个有效位置'}
  const {issue,dx,dy,next}=t.move
  if(t.dec){
   if(!issue)t.status.textContent=saveDecor('replace',t.dec,next)?t.move.text+' · 已保存':'保存失败，请备份'
   return
  }
  if(t.end!=null){
   if(!issue){commitShell(next,false,t.name);t.status.textContent=t.move.text+' · '+$('shellFeedback').textContent}
   return
  }
  if(issue||(!dx&&!dy))return
  if(t.o){
   const before=copyState()
   moveFurniture(t.o,t.move.candidate)
   const error=confirmMove(before)
   if(error){t.status.textContent=error;return}
   palette(theme)
   if(active)build()
   if(!active)draw()
   if(!walk)drawShell()
   t.status.textContent=savePlan()?[t.move.text,'已保存',fitWarning(t.o)].filter(Boolean).join(' · '):'本地写入失败，请下载备份。'
  }else{
   commitShell(next,t.mode,t.name)
   if(walk)t.status.textContent=$('shellFeedback').textContent
  }
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finish)
}
let suppressTap=false
shellSheet.onclick=e=>{
 if(wallPicking||suppressTap)return
 const [x,y]=mapPoint(shellSheet,e)
 if(!frameMode&&$('locateWall').getAttribute('aria-pressed')==='true'){
  $('wallX').value=gapMM(x);$('wallY').value=gapMM(y)
  positionMode(false);drawShell();return
 }
 const t=shellSheetTarget(x,y)
 if(t?.o)inspect(t.o,e)
 else if(t)showShell(t.mode,t.name)
}

;
/* src/ui/direct.js */
function turnOffset(o,angle,contact){
 const turned=footprint({...o,r:o.r+angle/90})
 const seat=faceSeat(turned,0,turned[6],false,160,contact.host)
 return seat?.side===contact.side?[seat.dx-contact.dx,seat.dy-contact.dy]:[0,0]
}

// Keep the interactive targets in CSS pixels. The drawing pass already knows
// which labels survived layout, including the ones extended beyond a tick.
directEdit=(()=>{
 const tools=$('directTools'),handle=tools.querySelector('.turnGrip'),ghost=$('turnPreview')
 const form=$('directSize'),input=$('measureValue'),error=$('directError'),status=$('directStatus')
 const buttons=[],grips=[]
 let gripCount=0
 let count=0,previous=0,target,turn,edit,timer
 function message(text){
  clearTimeout(timer);status.textContent=text
  timer=setTimeout(()=>status.textContent='',3200)
 }
 function clear(){
  if(turn)return
  target=null;count=gripCount=0;end()
 }
 function end(){
  if(turn)return
  if(handle.hidden!==!target)handle.hidden=!target
  for(let i=count;i<previous;i++)buttons[i].hidden=true
  for(let i=gripCount;i<grips.length;i++)grips[i].hidden=true
  previous=count
 }
 function begin(canvas){
  if(turn)return
  count=gripCount=0;target=null
  if(tools.parentNode!==canvas.parentNode)canvas.after(tools)
 }
 function field(label,action){
  return (x,y,w,h,angle)=>{
   if(turn)return
   let button=buttons[count++]
   if(!button){
    button=document.createElement('button')
    button.type='button';tools.append(button);buttons.push(button)
   }
   if(button.hidden)button.hidden=false
   if(button.title!==label){button.title=label;button.setAttribute('aria-label',label)}
   button.style.width=w+'px';button.style.height=h+'px'
   button.style.transform='translate('+(x-w/2)+'px,'+(y-h/2)+'px) rotate('+angle+'rad)'
   button.onclick=()=>{if(!studio||studio.canLeave())action(button)}
  }
 }
 function openValue(button,o,label,i,gap){
  if(turn||studio&&!studio.canLeave())return
  release()
  if(properties.matches(':modal'))properties.append(form)
  else if(form.parentNode===properties)document.body.append(form)
  edit={o,i,gap}
  form.querySelector('label').textContent=label
  input.min=gap?0:1
  input.max=i===2?2800:14045
  input.value=+(gap?gap.gap:dimensions(o)[i]).toFixed(4)
  error.textContent='';form.hidden=false
  const r=button.getBoundingClientRect()
  form.style.left=clamp((r.left+r.right-form.offsetWidth)/2,6,innerWidth-form.offsetWidth-6)+'px'
  form.style.top=Math.max(6,r.bottom+160>innerHeight?r.top-152:r.bottom+6)+'px'
  input.focus();input.select()
 }
 const gapTitle=g=>g.label+'侧 · '+(g.kind==='wall'?'距墙 ':'距 ')+g.name
 let gapOwner=null
 properties.addEventListener('close',()=>{
  gapOwner=null
  if(form.parentNode===properties){dismiss();document.body.append(form)}
 })
 function listGaps(o){
  if(gapOwner!==o)gapOwner=null
  const list=$('propGaps')
  list.replaceChildren()
  for(const [kind,label] of [['wall','距墙'],['piece','家具净距']]){
   const gaps=pieceGaps(o).filter(g=>g.kind===kind)
   if(!gaps.length)continue
   const title=document.createElement('small')
   title.textContent=label+' · mm'
   if(!list.childElementCount){
    const toggle=document.createElement('button')
    toggle.type='button';toggle.id='gapLines'
    const sync=()=>{
     toggle.textContent=gapOwner===o?'隐藏净距线':'显示净距线'
     toggle.setAttribute('aria-pressed',String(gapOwner===o))
    }
    toggle.onclick=()=>{gapOwner=gapOwner===o?null:o;sync();redraw()}
    sync()
    title.append(toggle)
   }
   list.append(title)
   for(const g of gaps){
    const b=document.createElement('button')
    b.type='button';b.dataset.gap=g.id;b.title=gapTitle(g)
    b.textContent=g.label+' '+gapMM(g.gap)+' · '+g.name
    b.setAttribute('aria-label',b.title+' '+gapMM(g.gap)+' mm')
    b.onclick=()=>openValue(b,o,b.title,null,g)
    list.append(b)
   }
  }
 }
 function drawGaps(o,project,ruler,d,kind){
  if(gapOwner!==o)return
  const base=elevation(o)
  for(const g of pieceGaps(o).slice().sort((a,b)=>a.gap-b.gap)){
   if(g.kind!==kind||g.gap<.5)continue
   const lo=Math.max(base,g.box.owner?elevation(g.box.owner):g.box[3])
   const hi=Math.min(base+dimensions(o)[2],g.box[6]+(g.box.owner?elevation(g.box.owner):0))
   const z=lo+Math.min(80,(hi-lo)/2)
   const a=project(...g.from,z),b=project(...g.to,z)
   const title=gapTitle(g)
   const record=field(title+' '+gapMM(g.gap)+' mm',el=>openValue(el,o,title,null,g))
   record.gap=(g.kind==='wall'?'墙 ':'净 ')+gapMM(g.gap)+' mm'
   ;[14,-14,38,-38,62,-62,84,-84].some(k=>ruler.span(a,b,g.gap,k*d,false,record))
  }
 }
 function sizeGrip(t){
  if(turn)return
  let el=grips[gripCount++]
  if(!el){
   el=document.createElement('button')
   el.type='button';el.className='sizeGrip'
   el.onpointerdown=e=>beginDrag(e,el,el.resizeData)
   el.onpointermove=dragMove
   el.onpointerup=endDrag
   el.onpointercancel=el.onlostpointercapture=cancelDrag
   el.onclick=e=>{
    if(!e.detail){
     const {o,axis}=el.resizeData
     openValue(el,o,o.type+' · '+'宽深高'[axis],axis)
    }
   }
   tools.append(el);grips.push(el)
  }
  el.hidden=false;el.resizeData=t
  el.dataset.axis=t.axis
  const angle=Math.round(Math.atan2(t.vy,t.vx)*4/Math.PI)
  el.style.cursor=['ew','nwse','ns','nesw'][(angle+4)%4]+'-resize'
  el.title='拖动调整'+t.o.type+'的'+'宽深高'[t.axis]+' · Alt 暂停吸附'
  el.setAttribute('aria-label',el.title)
  el.style.transform='translate('+(t.x-11)+'px,'+(t.y-11)+'px)'
 }
 function fields(box,o,view){
  if(o)return i=>{
   const label=o.type+' · '+'宽深高'[i]
   const record=field(label+' '+dimensions(o)[i]+' mm',button=>openValue(button,o,label,i))
   if(view)record.resize=data=>sizeGrip({...view,...data,o})
   return record
  }
  const name=box[0],wall=currentWalls.has(name),frame=isFrame(name),pane=isPane(name)
  if(!wall&&!frame&&!pane)return
  const b=box.local||box,long=b[4]-b[1]>=b[5]-b[2]?0:1
  return i=>{
   const id=wall?i===2?'wallHeight':i===long?'wallLength':'wallDepth':
    i!==long&&i!==2?null:frame?i===2?'frameH':'frameW':i===2?'winHeight':'winWidth'
   if(id)return field(name+' · 编辑'+(wall?'墙体':frame?'门框':'窗洞')+(i===2?'高度':i===long?'长度':'厚度'),()=>{
    openShell(wall?name:null,frame?name.slice(3):null,pane?name.slice(3):null)
    $(id).focus();$(id).select()
   })
  }
 }
 function dismiss(){
  form.hidden=true;error.textContent='';edit=null
 }
 form.querySelector('[type=button]').onclick=dismiss
 form.onsubmit=e=>{
  e.preventDefault()
  if(!edit||studio&&!studio.canLeave())return
  const {i,o,gap}=edit,value=input.valueAsNumber
  if(!input.checkValidity()){
   error.textContent='请输入 '+input.min+'–'+input.max+' mm';input.focus();return
  }
  const size=[...dimensions(o)]
  if(value===+(gap?gap.gap:size[i]).toFixed(4))return dismiss()
  if(gap){
   if(!items.includes(o)||o!==picked)return dismiss()
   const index=items.indexOf(o)
   const result=adjustGap(o,gap,value)
   picked=items[index]
   loadProperty();redraw()
   if(result.error){
    edit.o=picked;edit.gap=pieceGaps(picked).find(g=>g.id===gap.id)
    error.textContent=result.error;return
   }
   dismiss();message(result.text);return
  }
  size[i]=value
  const problem=commitSize(o,i,size)
  if(problem)error.textContent=problem
  else dismiss()
 }
 function commitSize(o,i,size,anchor){
  // Old CAD services become furniture in the same undo step as the edit.
  const before=copyState(),legacy=!items.includes(o),selected=items.indexOf(picked)
  let piece=o
  if(legacy){
   if(dress.services||!kit.get(o.type)?.service)return dismiss()
   if(!stageServices())return
   piece=items.find(p=>p.type===o.type)
  }
  const result=placeCandidate(piece,null,size,anchor)
  if(result.error){
   if(legacy){
    const focus=items.indexOf(focusPiece)
    restoreObjects(before)
    if(selected>=0)picked=items[selected]
    if(focus>=0)focusPiece=items[focus]
    redraw()
   }
   return result.error
  }
  const index=items.indexOf(piece)
  Object.assign(piece,result.candidate);moveFurniture(piece,result.candidate)
  const issue=confirmMove(before)
  if(issue){if(edit&&!legacy)edit.o=items[index];if(properties.open)loadProperty();redraw();return issue}
  palette(theme)
  const saved=savePlan()
  if(active){build();if(!free(X,Y)&&!warp(X,Y))go(0)}
  if(properties.open)loadProperty()
  redraw()
  message(saved?piece.type+' · '+'宽深高'[i]+' '+mm(size[i])+' mm':'本地保存失败，请备份')
 }
 function redraw(){if(active)invalidate();else draw()}
 function grip(o,[x,y],[u,v],project,d){
  if(turn)return
  target={o,x:x/d,y:y/d,project,d}
  handle.style.transform='translate('+(u-18)+'px,'+(v-18)+'px)'
  handle.dataset.pivot=[target.x,target.y].join(',')
 }
 function start(){
  if(!target||!items.includes(target.o)||studio&&!studio.canLeave())return
  release()
  const {o}=target,id='f'+items.indexOf(o)
  const rows=batchRows().filter(r=>o.group?r.p.group===o.group:r.id===id)
  const contact=!o.group&&!o.lift&&faceSeat(rows[0].box,0,rows[0].box[6],false,10)
  const rect=tools.getBoundingClientRect()
  return {...target,rows,contact,cx:rect.left+target.x,cy:rect.top+target.y,rect,angle:0}
 }
 function finish(t){
  if(!t.angle||!items.includes(t.o)||!properties.open||t.o!==picked)return
  const index=items.indexOf(picked)
  const [x,y]=t.snap&&t.contact?turnOffset(t.o,t.angle,t.contact):[0,0]
  const result=batchTransform(new Set(t.rows.map(r=>r.id)),x,y,t.angle,false,t.snap)
  if(properties.open&&index>=0){picked=items[index];loadProperty()}
  message(result.error||result.text)
  redraw()
 }
 handle.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  const t=start()
  if(t)finish({...t,angle:(e.key==='ArrowLeft'?1:-1)*(e.altKey?1:5),snap:snapEnabled&&!e.altKey})
 }
 const radians=(t,e)=>Math.atan2(t.cy-e.clientY,e.clientX-t.cx)
 function beginDrag(e,control,resize){
  if(turn||e.button!==0||!e.isPrimary)return
  let t
  if(resize){
   const {o}=resize
   if(o!==picked||!items.includes(o)||!studio.canLeave())return
   release()
   t={...resize,rect:tools.getBoundingClientRect(),size:dimensions(o),obs:obstacleList(o),
    references:[...wallBases,...nearbyPieces(o)],startX:e.clientX,startY:e.clientY}
  }else t=start()
  if(!t)return
  e.preventDefault()
  turn={...t,control,id:e.pointerId,initial:resize?0:radians(t,e),origin:control.style.transform}
  control.setPointerCapture(e.pointerId)
  ghost.width=t.rect.width*t.d;ghost.height=t.rect.height*t.d
  ghost.style.width=t.rect.width+'px';ghost.style.height=t.rect.height+'px'
 }
 function dragMove(e){
  const t=turn
  if(!t||e.pointerId!==t.id)return
  t.snap=snapEnabled&&!e.altKey
  let boxes,text
  if(t.axis!=null){
   const {vx,vy,near,far,axis}=t
   const dx=e.clientX-t.startX,dy=e.clientY-t.startY
   if(!t.next&&Math.hypot(dx,dy)<3)return
   const delta=(dx*vx+dy*vy)/(vx*vx+vy*vy)
   // Invert the projected line parameter, including perspective depth.
   const fraction=1+delta
   const length=t.size[axis]*fraction*near/Math.max(.001,near-delta*(far-near))
   t.next=resizeProposal(t,length,t.snap)
   const {box,value,label,blocked}=t.next
   boxes=[box]
   text='宽深高'[axis]+' '+mm(value)+' mm · '+(blocked?'位置受阻，松手取消':label||'松手应用')
  }else{
   if(Math.hypot(t.cx-e.clientX,t.cy-e.clientY)<6)return
   const step=t.snap?5:.1,delta=(radians(t,e)-t.initial)*180/PI
   t.angle=mm(Math.round((wrapAngle(delta+180)-180)/step)*step)
   const [x,y]=t.angle&&t.snap&&t.contact?turnOffset(t.o,t.angle,t.contact):[0,0]
   boxes=transformedBoxes(t.rows,x,y,t.angle)
   text=(t.rows.length>1?t.rows.length+' 件 · ':'')+mm(wrapAngle(t.o.r*90+t.angle))+'° · 松手应用'
  }
  const pen=ghost.getContext('2d')
  ghost.hidden=false;pen.clearRect(0,0,ghost.width,ghost.height)
  pen.beginPath()
  for(const box of boxes){
   const ring=outline(box)
   const points=[box[3],box[6]].flatMap(z=>ring.map(q=>t.project(...q,z)))
   for(let i=0;i<8;i++){
    const a=points[i]
    for(const j of [i%4===3?i-3:i+1,i+4]){
     const b=points[j]
     if(!b||active&&Math.min(a[2],b[2])<24)continue
     pen.moveTo(a[0],a[1]);pen.lineTo(b[0],b[1])
    }
   }
  }
  pen.lineWidth=t.d*4;pen.strokeStyle='#0b282c';pen.stroke()
  pen.lineWidth=t.d*2;pen.strokeStyle=t.next?.blocked?'#ff9876':'#84ffdb';pen.stroke()
  const radius=t.next?11:18
  t.control.style.transform='translate('+(e.clientX-t.rect.left-radius)+'px,'+(e.clientY-t.rect.top-radius)+'px)'
  clearTimeout(timer)
  status.textContent=text
 }
 function stop(commit){
  const t=turn
  if(!t)return
  turn=null;ghost.hidden=true;status.textContent=''
  t.control.style.transform=t.origin
  if(t.control.hasPointerCapture(t.id))t.control.releasePointerCapture(t.id)
  if(commit&&t.axis==null)finish(t)
  if(commit&&t.next&&t.o===picked&&properties.open&&items.includes(t.o)&&Math.abs(t.next.value-t.size[t.axis])>.001){
   const issue=t.next.blocked?'尺寸受阻，保持原值':commitSize(t.o,t.axis,t.next.size,t.next.anchor)
   if(issue)message(issue)
  }
  redraw()
 }
 function endDrag(e){if(turn?.id===e.pointerId)stop(true)}
 function cancelDrag(e){if(turn?.id===e.pointerId)stop(false)}
 handle.onpointerdown=e=>beginDrag(e,handle)
 handle.onpointermove=dragMove
 handle.onpointerup=endDrag
 handle.onlostpointercapture=handle.onpointercancel=cancelDrag
 window.addEventListener('blur',()=>stop(false))
 window.addEventListener('resize',()=>stop(false))
 window.addEventListener('wheel',e=>{if(turn)e.preventDefault()},{passive:false,capture:true})
 window.addEventListener('pointerdown',e=>{
  if(edit&&!form.contains(e.target))dismiss()
  if(turn&&turn.id!==e.pointerId)stop(false)
 },true)
 window.addEventListener('keydown',e=>{
  if(!turn&&!edit)return
  if(e.key==='Escape'){e.preventDefault();dismiss();stop(false)}
  else if(turn)e.preventDefault()
  if(turn||form.contains(e.target)||e.defaultPrevented)e.stopImmediatePropagation()
 },true)
 return {fields,grip,begin,end,clear,drawGaps,listGaps}
})()

;
/* src/ui/ceiling.js */
function ceilingPanel(){
 const form=$('ceilingPlan'),fields=form.elements,room=fields.room
 const canvas=form.querySelector('canvas'),pen=canvas.getContext('2d'),status=form.querySelector('small')
 const view=planZoom(canvas,preview)
 const inputs=Array.from(fields).filter(el=>el.name&&el!==room)
 const select=$('lightIndex'),preset=$('lightScene'),level=$('lightLevel')
 let regions,lights,index=0,coords,drag
 function read(){
  const region=regions[+room.value]
  const v=Object.fromEntries(inputs.map(el=>[el.name,['style','kind'].includes(el.name)?el.value:+el.value]))
  v.room=region.source
  if(region.id)v.zone=region.id
  if(lights)v.lights=lights
  return v
 }
 function controls(){
  $('pointLights').hidden=$('arrayLights').hidden=!lights
  $('manualLights').hidden=!!lights
  if(!lights)return
  select.replaceChildren(...lights.map((l,i)=>new Option((i+1)+' · '+l.kind,i)))
  index=Math.max(0,Math.min(index,lights.length-1))
  select.value=String(index)
  const l=lights[index]
  for(const el of $('pointLights').querySelectorAll('input,select,#minusLight'))el.disabled=!l
  if(!l)return
  const [,x,y]=ceilingBounds(read())
  $('lightType').value=l.kind
  $('lightX').value=Math.round(l.x-x);$('lightY').value=Math.round(l.y-y)
  level.value=l.levels[preset.selectedIndex]
  $('lightValue').value=level.value+'%'
 }
 function preview(){
  const v=read()
  for(const el of inputs){
   const hide=el===fields.drop?v.style==='原顶':[fields.strip,fields.edge].includes(el)?v.style!=='回形吊顶':
    lights?[fields.rows,fields.cols,fields.kind,fields.power].includes(el):
    [fields.rows,fields.cols,fields.kelvin,fields.power].includes(el)&&v.kind==='无灯'&&!(el===fields.kelvin&&v.style==='回形吊顶')
   el.closest('label').hidden=hide
   if(hide&&!el.validity.valid)el.value=el.defaultValue
  }
  pen.clearRect(0,0,500,232)
  if(!validCeilings([v])){status.textContent='请核对下吊、边宽和灯具行列数';return}
  const [,x,y,,u,w]=ceilingBounds(v),s=Math.min(464/(u-x),198/(w-y))*view.k
  const {boxes,sources}=ceilingDesign(v,preset.selectedIndex)
  coords={s,cx:(x+u)/2-(250*(view.k-1)+500*view.x)/s,cy:(y+w)/2+(116*(view.k-1)+232*view.y)/s}
  pen.save();pen.translate(250,116);pen.scale(s,-s);pen.translate(-coords.cx,-coords.cy)
  pen.fillStyle='#2c3844'
  const region=ceilingZone(v)
  if(region)for(const p of region.parts){traceBox(pen,p);pen.fill()}
  else pen.fillRect(x,y,u-x,w-y)
  for(const b of boxes){
   pen.fillStyle=b[0].startsWith('吊顶')?'#526574':b[7]===16?({3000:'#ffd397',4000:'#fff3de',6000:'#c8ecff'})[v.kelvin]:'#14191e'
   traceBox(pen,b);pen.fill()
  }
  pen.restore()
  lights?.forEach(l=>{
   const a=250+(l.x-coords.cx)*s,b=116-(l.y-coords.cy)*s
   const glow=pen.createRadialGradient(a,b,0,a,b,47)
   glow.addColorStop(0,'rgba(255,224,154,'+l.levels[preset.selectedIndex]/100+')')
   glow.addColorStop(1,'rgba(255,224,154,0)')
   pen.fillStyle=glow;pen.fillRect(a-47,b-47,94,94)
  })
  lights?.forEach((l,i)=>{
   const a=250+(l.x-coords.cx)*s,b=116-(l.y-coords.cy)*s
   pen.fillStyle=i===index?'#79ebd0':'#e9ecf1'
   pen.beginPath();pen.arc(a,b,i===index?13:10,0,Math.PI*2);pen.fill()
   pen.fillStyle='#111b22';pen.font='bold 15px system-ui';pen.textAlign='center';pen.fillText(i+1,a,b+5)
  })
  status.textContent='最低净高 '+(2800-(v.style==='原顶'?0:v.drop))+' mm · '+sources.length+' 个发光单元 · '+(lights?'点空白加灯，拖动定位':'随墙体调整')
 }
 function refresh(){controls();preview()}
 function load(){
  const selected=room.selectedIndex
  regions=ceilingAreas(zoneMode())
  room.replaceChildren(...regions.map((r,i)=>new Option(r.name,i)))
  form.reset()
  room.selectedIndex=selected>=0&&selected<regions.length?selected:Math.max(0,roomOf({x:8440,y:3320}))
  const region=regions[room.selectedIndex]
  const saved=dress.ceilings?.find(v=>v.zone?v.zone===region.id:v.room===region.source)
  if(saved)for(const el of inputs)el.value=saved[el.name]
  $('resetCeiling').disabled=!saved
  index=0;lights=structuredClone(saved?.lights);preset.selectedIndex=+$('scene').value
  refresh()
 }
 function commit(remove){
  const v=read()
  if(!remove&&!validCeilings([v]))return
  const next=(dress.ceilings||[]).filter(o=>o.zone?o.zone!==v.zone:o.room!==v.room)
  if(!remove)next.push(structuredClone(v))
  if(next.length)dress.ceilings=next
  else delete dress.ceilings
  palette(theme);savePlan()
  if(active)build()
  else draw()
  load()
  status.textContent=(remove?'已恢复 · ':'已应用 · ')+status.textContent
 }
 function place(point,add=false){
  const v=read(),l=fitLamp(v,add?{...point,kind:$('lightType').value,levels:Array(3).fill(v.power)}:{...lights[index],...point})
  if(!l||add&&lights.length>=256){status.textContent='此处空间不足或灯数已达上限';return}
  if(lights.some((p,i)=>(add||index!==i)&&Math.abs(p.y-l.y)<(p.kind===l.kind&&l.kind==='筒灯'?102:72)&&Math.abs(p.x-l.x)<(p.kind==='筒灯'?51:425)+(l.kind==='筒灯'?51:425))){
   controls();status.textContent='灯位重叠，请移到空白位置';return
  }
  if(add)index=lights.length
  lights[index]=l
  refresh()
 }
 $('manualLights').onclick=()=>{lights=ceilingGrid(read());index=0;refresh()}
 $('arrayLights').onclick=()=>{lights=undefined;refresh()}
 $('plusLight').onclick=()=>{
  const [,x,y,,u,w]=ceilingBounds(read())
  for(const a of [.5,.25,.75,.125,.875])for(const b of [.5,.25,.75,.125,.875]){
   const n=lights.length
   place({x:x+(u-x)*a,y:y+(w-y)*b},true)
   if(lights.length>n)return
  }
 }
 $('minusLight').onclick=()=>{lights.splice(index,1);refresh()}
 select.onchange=()=>{index=+select.value;refresh()}
 preset.onchange=refresh
 level.oninput=()=>{lights[index].levels[preset.selectedIndex]=+level.value;$('lightValue').value=level.value+'%'}
 $('lightType').onchange=()=>place({kind:$('lightType').value})
 $('lightX').onchange=$('lightY').onchange=()=>{
  const [,x,y]=ceilingBounds(read())
  place({x:x+ +$('lightX').value,y:y+ +$('lightY').value})
 }
 function point(e){
  const r=canvas.getBoundingClientRect()
  return {x:coords.cx+((e.clientX-r.left)*500/r.width-250)/coords.s,y:coords.cy-((e.clientY-r.top)*232/r.height-116)/coords.s}
 }
 canvas.onpointerdown=e=>{
  if(!coords||e.button!==0)return
  lights??=ceilingGrid(read())
  const p=point(e)
  const found=lights.findIndex(l=>Math.hypot(l.x-p.x,l.y-p.y)*coords.s<18)
  if(found<0){const n=lights.length;place(p,true);if(lights.length===n)return}
  else{index=found;refresh()}
  if(lights[index]){drag=e.pointerId;canvas.setPointerCapture(drag)}
 }
 canvas.onpointermove=e=>{if(e.pointerId===drag)place(point(e))}
 canvas.onlostpointercapture=()=>{drag=null}
 form.oninput=e=>{if(e.target!==room)preview()}
 room.onchange=()=>{view.reset();load()}
 $('scene').addEventListener('change',()=>{if(regions){preset.selectedIndex=+$('scene').value;refresh()}})
 form.onsubmit=e=>{e.preventDefault();commit(false)}
 $('resetCeiling').onclick=()=>commit(true)
 return load
}

;
/* src/ui/workspace.js */
function createWorkspace(){
 const body=document.body,compact=matchMedia('(max-width:940px)')
 body.classList.add('studio')
 body.append($('workspaceTemplate').content)
 const panel=$('workPanel'),rail=$('rail'),main=c.parentElement
 main.append($('cue'),$('dock'))
 // Reuse original inputs, validation and listeners, including the dimension checklist.
 const moveLabels=(to,...ids)=>ids.forEach(id=>$(to).append($(id).closest('label')))
 moveLabels('customColors','wc','fc','cc')
 moveLabels('sceneTools','power','fixtures')
 moveLabels('peopleTools','persons')
 moveLabels('doorTools','door')
 moveLabels('furTools','fur')
 $('finishStyle').append($('stylepick'),$('desc'))
 $('sceneTools').prepend($('scene'))
 $('sceneNote').textContent='光照仅为示意。漫游设置可调整时刻、画质和视角。'
 $('peopleTools').append(...['p0','p1','p2','home'].map($))
 $('dimPane').append(document.querySelector('[data-view="Plan"]'))
 $('matPane').append($('finishes'))
 $('opts').append($('matWalk'),$('arrangeTour'),document.querySelector('#tour .top button[onclick]'))
 $('peopleTools').append($('reset'))
 const {icon,pressed,entry}=UI
 const loadCeiling=ceilingPanel()
 UI.icons(document)
 const names={space:'空间',wall:'结构',furniture:'家具',mat:'选材',pipe:'水电',sun:'灯光'}
 const headings={space:'全屋概览',wall:'墙体与门窗',furniture:'家具与软装',mat:'材料与纹理',pipe:'水电与燃气',sun:'灯光与吊顶',dim:'尺寸标注',export:'导出与备份'}
 const panes=[...panel.children].filter(el=>el.id.endsWith('Pane'))
 let tool='space',zone=null,dirty=false,lastScene,returnFocus
 const labels=[]
 function hitLabel(e){
  const tag=labels.find(t=>Math.abs(t.x-e.offsetX)<t.w&&Math.abs(t.y-e.offsetY)<t.h)
  if(tag)openTool('room',tag.zone)
  return !!tag
 }
 const title=z=>z.name.replace('客厅＋玄关＋餐厅','客餐厅').replace('次卧东＋东次卧窗前区','东次卧')
 function listPieces(target,filter){
  target.replaceChildren()
  for(const o of items)if(filter(o))entry(target,o.type,dimensions(o).map(Math.round).join(' × '),'furniture',()=>inspect(o))
  if(!target.childElementCount){
   const note=document.createElement('small')
   note.textContent=target.id==='roomPieces'?'本区暂无独立家具':'没有匹配的家具，请更换关键词或添加家具。'
   target.append(note)
   if(target.id==='roomPieces')entry(target,'添加与布置家具','','plus',openLayout)
  }
 }
 function furnitureList(){
  const query=$('findFurniture').value.trim().toLowerCase()
  listPieces($('workPieces'),o=>!query||pieceName(o).toLowerCase().includes(query))
 }
 $('findFurniture').oninput=furnitureList
 function spaces(){
  const stats=[[zones.reduce((n,z)=>n+z.area,0).toFixed(2),'识别净面积'],[items.length,'家具'],[zones.length,'连通空间']]
  $('stats').innerHTML=stats.map(([value,key],i)=>'<div><b>'+value+'</b>'+(i?'':'<em> m²</em>')+'<small>'+key+'</small></div>').join('')
  const list=$('roomList')
  list.replaceChildren()
  for(const z of [...zones].sort((a,b)=>b.area-a.area)){
   const glyph=/卫/.test(z.name)?'bath':/卧|儿童/.test(z.name)?'bed':/工作/.test(z.name)?'desk':/阳台/.test(z.name)?'plant':'furniture'
   entry(list,title(z),z.area.toFixed(2)+' m²',glyph,()=>openTool('room',z))
  }
  if(!zones.length)entry(list,'检查墙体与开口','','wall',()=>openShell())
  const samples=$('samples')
  samples.replaceChildren()
  for(const [id,label,pattern] of [[25,'通铺',0],[9,'柜门',1],[0,'墙漆',2]]){
   const el=document.createElement('button')
   el.innerHTML='<i></i>'+label
   const swatch=el.firstChild.style
   swatch.backgroundColor=M.P[id]
   if(id!==25||!plainTile()){
    swatch.backgroundImage='url("assets/materials/'+patterns[pattern][1+(pref['pattern'+pattern]||0)][0]+'.webp")'
    swatch.backgroundBlendMode='soft-light'
   }
   el.onclick=()=>{openTool('mat');$('pick'+id).focus()}
   samples.append(el)
  }
 }
 function pipes(){
  const list=$('workChecks'),lines=dress.utilities||[]
  const checks=[...routeChecks(lines),...installChecks(lines)]
  list.replaceChildren()
  const heading=text=>{const h=document.createElement('h3');h.textContent=text;list.append(h)}
  const edit=i=>()=>{openNetwork(false);loadNet(i)}
  heading(checks.length+' 项待复核')
  for(const {text,i} of checks)entry(list,text,'','pipe',i==null?null:edit(i))
  heading(lines.length+' 条管线与点位')
  lines.forEach((u,i)=>entry(list,'#'+(i+1)+' '+u.type+' · '+(routeRooms(u)||'未识别空间'),'','pipe',edit(i)))
  if(!lines.length)entry(list,'绘制第一条管线','','plus',edit(0))
 }
 const heightButton=$('wallPane').querySelector('[data-command=full]')
 $('returnCut').onclick=heightView
 function syncView(){
  const current=active||entering?'enter':mode===1?'plan':'iso'
  $('qualityNote').hidden=mode===1||active
  const full=!active&&mode===2
  const label=full?(originView?.walk?'返回漫游':originView?.mode===1?'返回平面图':'返回剖切视图'):'查看完整墙高'
  heightButton.textContent=$('returnCut').textContent=label
  $('returnCut').hidden=!full
  pressed(heightButton,full)
  body.classList.toggle('walking',active)
  body.classList.toggle('blueprint',!active&&mode===1)
  for(const b of $('viewTabs').children)pressed(b,b.dataset.viewTo===current)
  $('workView').textContent=['剖切轴测 / 3D','平面布局 / 2D','完整墙高 / 3D'][mode]
  $('workFocus').textContent=properties.open?$('propTitle').textContent:zone?title(zone):'全屋视图'
  $('fitView').textContent=Math.round(zoom*100)+'%'
  $('fitView').setAttribute('aria-label',$('fitView').textContent+'，适配窗口')
  pressed($('workTags'),$('tag').checked)
  pressed($('workDims'),measureKeys.some(k=>measurements[k]))
  pressed($('focusView'),body.classList.contains('wide'))
  pressed($('workSnap'),snapEnabled)
  $('workSnap').textContent=snapEnabled?'自动吸附 · 开':'自动吸附 · 关'
  if(lastScene!==scene){
   lastScene=scene
   const name=['日光','傍晚','夜晚'][scene]
   $('cycleScene').innerHTML=icon(scene?'moon':'sun')+'<span>'+name+'</span>'
   $('cycleScene').setAttribute('aria-label',name+'，切换光线场景')
  }
 }
 function refreshPanel(){
  if(zone&&!zones.includes(zone)){
   zone=zones.find(z=>z.name===zone.name)||null
   if(!zone)tool='space'
   draw()
  }
  $('activeName').textContent=library?.plans[library.active].name||'初始方案'
  $('workScope').textContent=zone?zone.area.toFixed(2)+' m²  /  识别净面积':'户型摘要  /  '+(names[tool]||'全屋')
  $('workTitle').textContent=zone?title(zone):headings[tool]
  for(const el of panes)el.hidden=el.id!==tool+'Pane'
  for(const b of rail.children)pressed(b,b.dataset.tool===(zone?'space':tool))
  if(tool==='sun')loadCeiling()
  if(tool==='space')spaces()
  if(tool==='room')listPieces($('roomPieces'),o=>zoneAt(o.x,o.y)===zone)
  if(tool==='furniture')furnitureList()
  if(tool==='pipe')pipes()
  if(tool==='mat'&&(!active||body.classList.contains('overlay'))&&$('finishes').hidden&&!document.querySelector('dialog:modal')){
   $('finishes').hidden=false;finishRows()
  }
  syncView()
 }
 function canLeave(){
  if(!dirty||!properties.open)return true
  $('propError').textContent='有未应用的修改。请先应用，或点关闭放弃修改。'
  $('propApply').focus()
  return false
 }
 function openTool(name,z=null){
  if(!canLeave())return
  if(active)release()
  if(properties.open)properties.close()
  if(selected>=0&&name!=='space')select(-1)
  if(body.classList.contains('wide'))toggleFocus()
  body.classList.remove('panelOff')
  body.classList.toggle('overlay',active)
  $('opts').hidden=true
  if(name!=='mat')$('finishes').hidden=true
  const hadZone=!!zone
  tool=name;zone=z;panel.scrollTop=0
  refreshPanel();if(zone||hadZone)draw()
 }
 for(const [name,label] of Object.entries(names)){
  const button=document.createElement('button')
  button.dataset.tool=name;button.innerHTML=icon(name)+label
  button.onclick=()=>openTool(name)
  rail.append(button)
 }
 function collapse(){
  if(properties.open){properties.close();return}
  openTool('space')
  body.classList.remove('overlay')
  if(compact.matches||active)body.classList.add('panelOff')
 }
 $('collapsePanel').onclick=$('matDone').onclick=$('matClose').onclick=collapse
 $('allRooms').onclick=()=>openTool('space')
 $('roomFloor').onclick=()=>inspect(zone.key)
 $('startWhole').onclick=$('exportHouse').onclick=()=>{openNetwork(false);$('houseOpen').click()}
 $('batchWalls').onclick=()=>{if(canLeave()){openShell();setPicking(true)}}
 $('workSnap').onclick=()=>$('snapPlan').click()
 $('workTags').onclick=()=>$('tag').click()
 $('workDims').onclick=()=>openTool('dim')
 $('workExport').onclick=()=>openTool('export')
 $('fitView').onclick=()=>view(mode)
 $('cycleScene').onclick=()=>{$('scene').selectedIndex=(scene+1)%3;$('scene').dispatchEvent(new window.Event('change'))}
 $('project').onclick=$('saveState').onclick=()=>{if(canLeave()){if(properties.open)properties.close();$('draftPlan').click()}}
 $('matWalk').onclick=()=>openTool('mat')
 const lighting=document.createElement('button')
 lighting.textContent=headings.sun
 lighting.onclick=()=>openTool('sun')
 $('matWalk').after(lighting)
 for(const id of ['more','editDrag','kidBtn'])$(id).addEventListener('click',e=>{
  if(!canLeave()){e.stopImmediatePropagation();return}
  body.classList.remove('overlay')
  if(properties.open)properties.close()
 },true)
 $('stylepick').addEventListener('change',()=>{if(active){$('ws').selectedIndex=theme;build();if(!free(X,Y)&&!warp(X,Y))go(0)}})
 for(const id of ['wc','fc','cc'])$(id).addEventListener('change',()=>{if(active)build()})
 function toggleFocus(){
  body.classList.toggle('wide');syncView();draw()
 }
 $('focusView').onclick=()=>{
  if(!canLeave())return
  if(properties.open)properties.close()
  toggleFocus()
 }
 UI.actions(document,'data-command',id=>{
  if(id==='cadSheet')$('cadSheet').showModal()
  else $(id).click()
 })
 function switchView(id){
  if(entering&&id!=='enter'){
   entering=null;screen.hidden=true
   viewLoad.overview(id==='plan'?1:0)
  }
  if(id==='enter'){
   if(!active){body.classList.remove('wide','overlay');$(id).click()}
  }else{
   if(active)leave()
   if(mode===2&&id==='iso'){
    originView=null
    heightView()
   }else if(mode===2&&originView?.mode===1&&!originView.walk)heightView()
   else $(id).click()
  }
  syncView()
 }
 UI.actions($('viewTabs'),'data-view-to',switchView)
 for(const id of ['propArrange','netFromPiece','propShell','deleteService'])$(id).addEventListener('click',e=>{
  if(!canLeave())e.stopImmediatePropagation()
 },true)
 $('propReset').addEventListener('click',()=>{dirty=true})
 properties.addEventListener('input',e=>{if(!e.target.closest('#propStrip,#poseLibrary,#directSize')&&e.target.id!=='faceSide')dirty=true})
 properties.addEventListener('close',()=>{
  if(properties.open)return
  if(active)invalidate()
  dirty=false
  if(returnFocus?.isConnected&&!document.querySelector('dialog:modal'))returnFocus.focus({preventScroll:true})
  returnFocus=null
  if(compact.matches&&!zone&&tool==='space')body.classList.add('panelOff')
  draw()
 })
 function showProperty(){
  if(body.classList.contains('wide'))toggleFocus()
  body.classList.remove('overlay')
  if(!properties.open){
   returnFocus=document.activeElement
   properties.show()
  }
  properties.scrollTop=0
  syncView();if(active)invalidate();else draw()
 }
 // Save only the active scheme in the session history, never the library.
 const past=[],future=[]
 let current,replaying=false
 function historyButtons(){
  const blocked=$('saveState').classList.contains('warn')
  $('workUndo').disabled=blocked||!past.length;$('workRedo').disabled=blocked||!future.length
 }
 function record(data){
  if(replaying)return
  const text=library?JSON.stringify(data):savedText
  if(text===current)return
  past.push(current)
  if(past.length>30)past.shift()
  current=text;future.length=0;historyButtons()
 }
 function resetHistory(){
  if(properties.open)properties.close()
  past.length=future.length=0;current=JSON.stringify(snapshot());historyButtons()
 }
 function replay(from,to){
  if(!canLeave()||grab||gesture||poseDrag||document.querySelector('dialog:modal'))return
  flushSave()
  if(!from.length||$('saveState').classList.contains('warn'))return
  if(properties.open)properties.close()
  to.push(current);current=from.pop()
  replaying=true
  try{
   applyPlan(JSON.parse(current));savePlan()
   if(tool==='mat')finishRows()
   historyButtons();refreshPanel()
  }finally{replaying=false}
 }
 $('workUndo').onclick=()=>replay(past,future)
 $('workRedo').onclick=()=>replay(future,past)
 function status(message,warning){
  const el=$('saveState')
  el.textContent=warning?'保存异常':message.startsWith('已保存')?'已保存 · '+new Date().toTimeString().slice(0,5):message.startsWith('已恢复')?'已恢复':'本地方案'
  el.classList.toggle('warn',warning);el.title=message;historyButtons()
  $('activeName').textContent=library?.plans[library.active].name||'初始方案'
  syncView()
 }
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||(e.key!=='Escape'&&e.key.toLowerCase()!=='z')||document.querySelector('dialog:modal'))return
  if(e.key==='Escape'){
   if(active&&body.classList.contains('overlay')){
    e.stopImmediatePropagation();collapse();return
   }
   if(active&&!properties.open)return
   if(properties.open)properties.close()
   else if(body.classList.contains('wide'))toggleFocus()
   else collapse()
   return
  }
  if(e.target.matches('input,select,textarea,[contenteditable]'))return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
   e.preventDefault();replay(...(e.shiftKey?[future,past]:[past,future]))
  }
 },true)
 document.addEventListener('close',e=>{
  if(e.target.tagName==='DIALOG'&&!document.querySelector('dialog[open]'))refreshPanel()
 },true)
 compact.onchange=()=>body.classList.toggle('panelOff',compact.matches)
 compact.onchange()
 new window.ResizeObserver(draw).observe(c)
 new window.MutationObserver(()=>{
  $('personState').textContent=selected>=0?$('read').textContent:''
 }).observe($('read'),{childList:true})
 if(savedText===null)$('tag').checked=true
 current=JSON.stringify(snapshot())
 if(!modelChoice)fineSofa=fineSet=fineRoom=true
 refreshPanel()
 const saved=document.querySelector('[data-storage]')
 status(saved.textContent,saved.classList.contains('warning'))
 return {get entering(){return entering},axon,drawMotorGap,record,status,title,labels,hitLabel,showProperty,canLeave,clearDirty(){dirty=false},syncView,
  resetting(){if(!replaying)resetHistory()},
  left(){body.classList.remove('overlay');body.classList.toggle('panelOff',compact.matches);refreshPanel()},
  selection(){return zone},
  wall(){return properties.open&&surfaceCatalog.get(picked)?.b?.[0]},
  piece(){return properties.open&&items.includes(picked)?picked:null},
  blank(){if(!canLeave())return;if(properties.open)properties.close();else if(zone)collapse()}}
}

;
/* src/start.js */
studio=createWorkspace();view(0)
if(studio)installPlanViews()
if(location.hash==='#planning'){
 openNetwork(false)
 $('houseOpen').click()
}
// Decode only the current finishes, after the first interactive view.
if(window.requestIdleCallback&&window.THREE)$('viewLoad').addEventListener('transitionend',function idle(e){
 if(e.propertyName!=='opacity')return
 $('viewLoad').removeEventListener('transitionend',idle)
 window.requestIdleCallback(()=>{
  if(!active&&!entering&&plate&&document.visibilityState==='visible')
   for(const id of finishIDs(pref))loadMap(id,true)
 })
})

})();

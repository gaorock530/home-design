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

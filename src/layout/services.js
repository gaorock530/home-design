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

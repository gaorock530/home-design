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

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

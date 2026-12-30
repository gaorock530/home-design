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

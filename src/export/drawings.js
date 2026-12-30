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

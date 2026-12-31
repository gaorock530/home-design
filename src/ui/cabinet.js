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
  row.innerHTML='<label>净宽 mm<input class="span" type="number" min="1" max="14045" placeholder="自动"></label><label>层板高度 mm<input class="levels" placeholder="如 400,850,1300"></label><label>开合<button class="openBay" type="button">关闭</button></label><button type="button" class="shutDrawer" hidden>收回抽屉</button>'
  row.prepend(label)
  row.querySelector('.span').value=cfg.spans?.[i]||''
  row.querySelector('.levels').value=cfg.levels?.[i]?.join(',')||''
  const button=row.querySelector('button')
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
function drawCabinet(){
 const size=Array.from('XYZ',k=>+$('size'+k).value)
 for(const row of $('bayFields').children){
  const name=row.querySelector('select').value
  const levels=row.querySelector('.levels'),button=row.querySelector('button')
  levels.parentElement.hidden=levels.disabled=!['柜门','层板'].includes(name)
  const count=drawerCount({type:picked.type,size},name)
  button.parentElement.hidden=!count
  if(+button.value>count)button.value=0
  row.querySelector('.shutDrawer').hidden=name!=='抽屉'||!+button.value
  button.textContent=name==='抽屉'?(+button.value?'第 '+button.value+' 屉 · 下一屉':'拉开抽屉'):(+button.value?'关门':'开门')
 }
 const o={...picked,...builtInDraft(picked),size,tint:customTint}
 const canvas=$('caseDrawing'),pen=canvas.getContext('2d')
 pen.clearRect(0,0,canvas.width,canvas.height)
 const {widths,issue:fit}=cabinetLayout(o)
 const issue=fit||(!validSize(size)||!validCabinet(o)?'请检查净宽、层板（最多 10 块，整数毫米）和单价':'')
 $('caseTotals').textContent=issue||caseBudget(o).text
 $('exportCuts').disabled=!!issue
 $('caseSupply').textContent=o.cabinet.bays.some(n=>inserts[n])?'应用时自动对接水电燃气。默认源点为示例，开孔与管线须复核。':''
 $('caseIssue').textContent=issue||'各格净宽 · '+widths.map(x=>Math.round(x)).join(' / ')+' mm'
 canvas.hidden=!!issue
 if(issue)return
 const [w,,h]=size,[sx,,sz]=scaleFactors(o)
 const extra=Math.max(...o.cabinet.bays.map(n=>n.startsWith('水槽')?385:n==='燃气灶'?37:0))
 const s=Math.min(532/w,226/(h+extra))
 pen.lineWidth=1.6;pen.strokeStyle='#524739'
 for(const b of cabinetParts(o).sort((a,b)=>b[2]-a[2])){
  const [,x,,z,u,,t,m]=b
  const rect=[280+x*s*sx,241-t*s*sz,(u-x)*s*sx,(t-z)*s*sz]
  pen.fillStyle=m===10?baseColor(o):basePalette[m]
  pen.fillRect(...rect);pen.strokeRect(...rect)
  if(b.unit){
   pen.fillStyle='#fff';pen.textAlign='center';pen.font='bold 17px system-ui'
   if(rect[3]>24)pen.fillText(b.unit.type.split(' ').at(-1),rect[0]+rect[2]/2,rect[1]+rect[3]/2+6,rect[2]-4)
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

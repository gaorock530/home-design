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
  editBays(bays)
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
 if(cabinetTypes[o.type])return {cabinet:{bays:Array.from($('bayFields').querySelectorAll('select'),s=>s.value),shelves:+$('shelfCount').value}}
}
function editBays(bays){
 const options=cabinetOptions(picked.type)
 $('bayFields').replaceChildren(...Array.from({length:+$('bayCount').value},(_,i)=>{
  const label=document.createElement('label'),field=document.createElement('select')
  field.replaceChildren(...options.map(n=>new Option(n,n)))
  field.value=bays[i]||'层板'
  label.append('第 '+(i+1)+' 格',field)
  return label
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
$('bayCount').onchange=()=>editBays(builtInDraft(picked).cabinet.bays)
$('shelfCount').onchange=$('bayFields').onchange=drawCabinet
function drawCabinet(){
 const size=Array.from('XYZ',k=>+$('size'+k).value)
 const o={...picked,...builtInDraft(picked),size,tint:customTint}
 const canvas=$('caseDrawing'),pen=canvas.getContext('2d')
 pen.clearRect(0,0,canvas.width,canvas.height)
 const {issue,widths}=cabinetLayout(o)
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

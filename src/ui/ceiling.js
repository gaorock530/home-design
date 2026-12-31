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

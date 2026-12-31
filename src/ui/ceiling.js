function ceilingPanel(){
 const form=$('ceilingPlan'),fields=form.elements,room=fields.room
 const canvas=form.querySelector('canvas'),pen=canvas.getContext('2d'),status=form.querySelector('small')
 const inputs=Array.from(fields).filter(el=>el.name)
 rooms.forEach(([name],i)=>room.add(new Option(name.slice(3),i)))
 room.value=String(Math.max(0,getRoom(8440,3320)))
 function read(){
  return Object.fromEntries(inputs.map(el=>[el.name,['style','kind'].includes(el.name)?el.value:+el.value]))
 }
 function preview(){
  const v=read()
  for(const el of inputs){
   const hide=el===fields.drop?v.style==='原顶':[fields.strip,fields.edge].includes(el)?v.style!=='回形吊顶':
    [fields.rows,fields.cols,fields.kelvin,fields.power].includes(el)&&v.kind==='无灯'&&!(el===fields.kelvin&&v.style==='回形吊顶')
   el.closest('label').hidden=hide
   if(hide&&!el.validity.valid)el.value=el.defaultValue
  }
  pen.clearRect(0,0,500,232)
  if(!validCeilings([v])){status.textContent='请核对下吊、边宽和灯具行列数';return}
  const [,x,y,,u,w]=rooms[v.room],s=Math.min(464/(u-x),198/(w-y))
  const {boxes,sources}=ceilingDesign(v)
  pen.save();pen.translate(250,116);pen.scale(s,-s);pen.translate(-(x+u)/2,-(y+w)/2)
  pen.fillStyle='#2c3844';pen.fillRect(x,y,u-x,w-y)
  for(const [name,a,b,,c,d,,m] of boxes){
   pen.fillStyle=name.startsWith('吊顶')?'#526574':m===16?({3000:'#ffd397',4000:'#fff3de',6000:'#c8ecff'})[v.kelvin]:'#14191e'
   pen.fillRect(a,b,c-a,d-b)
  }
  pen.restore()
  status.textContent='最低净高 '+(2800-(v.style==='原顶'?0:v.drop))+' mm · '+sources.length+' 个发光单元 · 按原户型区域布置'
 }
 function load(){
  const selected=room.value
  form.reset();room.value=selected
  const saved=dress.ceilings?.find(v=>v.room===+selected)
  if(saved)for(const el of inputs)el.value=saved[el.name]
  $('resetCeiling').disabled=!saved
  preview()
 }
 function commit(remove){
  const v=read()
  if(!remove&&!validCeilings([v]))return
  const next=(dress.ceilings||[]).filter(o=>o.room!==v.room)
  if(!remove)next.push(v)
  if(next.length)dress.ceilings=next
  else delete dress.ceilings
  palette(theme);savePlan()
  if(active)build()
  else draw()
  load()
  status.textContent=(remove?'已恢复 · ':'已应用 · ')+status.textContent
 }
 form.oninput=preview
 room.onchange=load
 form.onsubmit=e=>{e.preventDefault();commit(false)}
 $('resetCeiling').onclick=()=>commit(true)
 return load
}

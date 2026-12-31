function turnOffset(o,angle,contact){
 const turned=footprint({...o,r:o.r+angle/90})
 const seat=faceSeat(turned,0,turned[6],false,160,contact.host)
 return seat?.side===contact.side?[seat.dx-contact.dx,seat.dy-contact.dy]:[0,0]
}

// Keep the interactive targets in CSS pixels. The drawing pass already knows
// which labels survived layout, including the ones extended beyond a tick.
directEdit=(()=>{
 const tools=$('directTools'),handle=tools.querySelector('.turnGrip'),ghost=$('turnPreview')
 const form=$('directSize'),input=$('measureValue'),error=$('directError'),status=$('directStatus')
 const buttons=[],grips=[]
 let gripCount=0
 let count=0,previous=0,target,turn,edit,timer
 function message(text){
  clearTimeout(timer);status.textContent=text
  timer=setTimeout(()=>status.textContent='',3200)
 }
 function clear(){
  if(turn)return
  target=null;count=gripCount=0;end()
 }
 function end(){
  if(turn)return
  if(handle.hidden!==!target)handle.hidden=!target
  for(let i=count;i<previous;i++)buttons[i].hidden=true
  for(let i=gripCount;i<grips.length;i++)grips[i].hidden=true
  previous=count
 }
 function begin(canvas){
  if(turn)return
  count=gripCount=0;target=null
  if(tools.parentNode!==canvas.parentNode)canvas.after(tools)
 }
 function field(label,action){
  return (x,y,w,h,angle)=>{
   if(turn)return
   let button=buttons[count++]
   if(!button){
    button=document.createElement('button')
    button.type='button';tools.append(button);buttons.push(button)
   }
   if(button.hidden)button.hidden=false
   if(button.title!==label){button.title=label;button.setAttribute('aria-label',label)}
   button.style.width=w+'px';button.style.height=h+'px'
   button.style.transform='translate('+(x-w/2)+'px,'+(y-h/2)+'px) rotate('+angle+'rad)'
   button.onclick=()=>{if(!studio||studio.canLeave())action(button)}
  }
 }
 function openValue(button,o,label,i,gap){
  if(turn||studio&&!studio.canLeave())return
  release()
  if(properties.matches(':modal'))properties.append(form)
  else if(form.parentNode===properties)document.body.append(form)
  edit={o,i,gap}
  form.querySelector('label').textContent=label
  input.min=gap?0:1
  input.max=i===2?2800:14045
  input.value=+(gap?gap.gap:dimensions(o)[i]).toFixed(4)
  error.textContent='';form.hidden=false
  const r=button.getBoundingClientRect()
  form.style.left=clamp((r.left+r.right-form.offsetWidth)/2,6,innerWidth-form.offsetWidth-6)+'px'
  form.style.top=Math.max(6,r.bottom+160>innerHeight?r.top-152:r.bottom+6)+'px'
  input.focus();input.select()
 }
 const gapTitle=g=>g.label+'侧 · '+(g.kind==='wall'?'距墙 ':'距 ')+g.name
 let gapOwner=null
 properties.addEventListener('close',()=>{
  gapOwner=null
  if(form.parentNode===properties){dismiss();document.body.append(form)}
 })
 function listGaps(o){
  if(gapOwner!==o)gapOwner=null
  const list=$('propGaps')
  list.replaceChildren()
  for(const [kind,label] of [['wall','距墙'],['piece','家具净距']]){
   const gaps=pieceGaps(o).filter(g=>g.kind===kind)
   if(!gaps.length)continue
   const title=document.createElement('small')
   title.textContent=label+' · mm'
   if(!list.childElementCount){
    const toggle=document.createElement('button')
    toggle.type='button';toggle.id='gapLines'
    const sync=()=>{
     toggle.textContent=gapOwner===o?'隐藏净距线':'显示净距线'
     toggle.setAttribute('aria-pressed',String(gapOwner===o))
    }
    toggle.onclick=()=>{gapOwner=gapOwner===o?null:o;sync();redraw()}
    sync()
    title.append(toggle)
   }
   list.append(title)
   for(const g of gaps){
    const b=document.createElement('button')
    b.type='button';b.dataset.gap=g.id;b.title=gapTitle(g)
    b.textContent=g.label+' '+gapMM(g.gap)+' · '+g.name
    b.setAttribute('aria-label',b.title+' '+gapMM(g.gap)+' mm')
    b.onclick=()=>openValue(b,o,b.title,null,g)
    list.append(b)
   }
  }
 }
 function drawGaps(o,project,ruler,d,kind){
  if(gapOwner!==o)return
  const base=elevation(o)
  for(const g of pieceGaps(o).slice().sort((a,b)=>a.gap-b.gap)){
   if(g.kind!==kind||g.gap<.5)continue
   const lo=Math.max(base,g.box.owner?elevation(g.box.owner):g.box[3])
   const hi=Math.min(base+dimensions(o)[2],g.box[6]+(g.box.owner?elevation(g.box.owner):0))
   const z=lo+Math.min(80,(hi-lo)/2)
   const a=project(...g.from,z),b=project(...g.to,z)
   const title=gapTitle(g)
   const record=field(title+' '+gapMM(g.gap)+' mm',el=>openValue(el,o,title,null,g))
   record.gap=(g.kind==='wall'?'墙 ':'净 ')+gapMM(g.gap)+' mm'
   ;[14,-14,38,-38,62,-62,84,-84].some(k=>ruler.span(a,b,g.gap,k*d,false,record))
  }
 }
 function sizeGrip(t){
  if(turn)return
  let el=grips[gripCount++]
  if(!el){
   el=document.createElement('button')
   el.type='button';el.className='sizeGrip'
   el.onpointerdown=e=>beginDrag(e,el,el.resizeData)
   el.onpointermove=dragMove
   el.onpointerup=endDrag
   el.onpointercancel=el.onlostpointercapture=cancelDrag
   el.onclick=e=>{
    if(!e.detail){
     const {o,axis}=el.resizeData
     openValue(el,o,o.type+' · '+'宽深高'[axis],axis)
    }
   }
   tools.append(el);grips.push(el)
  }
  el.hidden=false;el.resizeData=t
  el.dataset.axis=t.axis
  const angle=Math.round(Math.atan2(t.vy,t.vx)*4/Math.PI)
  el.style.cursor=['ew','nwse','ns','nesw'][(angle+4)%4]+'-resize'
  el.title='拖动调整'+t.o.type+'的'+'宽深高'[t.axis]+' · Alt 暂停吸附'
  el.setAttribute('aria-label',el.title)
  el.style.transform='translate('+(t.x-11)+'px,'+(t.y-11)+'px)'
 }
 function fields(box,o,view){
  if(o)return i=>{
   const label=o.type+' · '+'宽深高'[i]
   const record=field(label+' '+dimensions(o)[i]+' mm',button=>openValue(button,o,label,i))
   if(view)record.resize=data=>sizeGrip({...view,...data,o})
   return record
  }
  const name=box[0],wall=currentWalls.has(name),frame=isFrame(name),pane=isPane(name)
  if(!wall&&!frame&&!pane)return
  const b=box.local||box,long=b[4]-b[1]>=b[5]-b[2]?0:1
  return i=>{
   const id=wall?i===2?'wallHeight':i===long?'wallLength':'wallDepth':
    i!==long&&i!==2?null:frame?i===2?'frameH':'frameW':i===2?'winHeight':'winWidth'
   if(id)return field(name+' · 编辑'+(wall?'墙体':frame?'门框':'窗洞')+(i===2?'高度':i===long?'长度':'厚度'),()=>{
    openShell(wall?name:null,frame?name.slice(3):null,pane?name.slice(3):null)
    $(id).focus();$(id).select()
   })
  }
 }
 function dismiss(){
  form.hidden=true;error.textContent='';edit=null
 }
 form.querySelector('[type=button]').onclick=dismiss
 form.onsubmit=e=>{
  e.preventDefault()
  if(!edit||studio&&!studio.canLeave())return
  const {i,o,gap}=edit,value=input.valueAsNumber
  if(!input.checkValidity()){
   error.textContent='请输入 '+input.min+'–'+input.max+' mm';input.focus();return
  }
  const size=[...dimensions(o)]
  if(value===+(gap?gap.gap:size[i]).toFixed(4))return dismiss()
  if(gap){
   if(!items.includes(o)||o!==picked)return dismiss()
   const index=items.indexOf(o)
   const result=adjustGap(o,gap,value)
   picked=items[index]
   loadProperty();redraw()
   if(result.error){
    edit.o=picked;edit.gap=pieceGaps(picked).find(g=>g.id===gap.id)
    error.textContent=result.error;return
   }
   dismiss();message(result.text);return
  }
  size[i]=value
  const problem=commitSize(o,i,size)
  if(problem)error.textContent=problem
  else dismiss()
 }
 function commitSize(o,i,size,anchor){
  // Old CAD services become furniture in the same undo step as the edit.
  const before=copyState(),legacy=!items.includes(o),selected=items.indexOf(picked)
  let piece=o
  if(legacy){
   if(dress.services||!kit.get(o.type)?.service)return dismiss()
   if(!stageServices())return
   piece=items.find(p=>p.type===o.type)
  }
  const result=placeCandidate(piece,null,size,anchor)
  if(result.error){
   if(legacy){
    const focus=items.indexOf(focusPiece)
    restoreObjects(before)
    if(selected>=0)picked=items[selected]
    if(focus>=0)focusPiece=items[focus]
    redraw()
   }
   return result.error
  }
  const index=items.indexOf(piece)
  Object.assign(piece,result.candidate);moveFurniture(piece,result.candidate)
  const issue=confirmMove(before)
  if(issue){if(edit&&!legacy)edit.o=items[index];if(properties.open)loadProperty();redraw();return issue}
  palette(theme)
  const saved=savePlan()
  if(active){build();if(!free(X,Y)&&!warp(X,Y))go(0)}
  if(properties.open)loadProperty()
  redraw()
  message(saved?piece.type+' · '+'宽深高'[i]+' '+mm(size[i])+' mm':'本地保存失败，请备份')
 }
 function redraw(){if(active)invalidate();else draw()}
 function grip(o,[x,y],[u,v],project,d){
  if(turn)return
  target={o,x:x/d,y:y/d,project,d}
  handle.style.transform='translate('+(u-18)+'px,'+(v-18)+'px)'
  handle.dataset.pivot=[target.x,target.y].join(',')
 }
 function start(){
  if(!target||!items.includes(target.o)||studio&&!studio.canLeave())return
  release()
  const {o}=target,id='f'+items.indexOf(o)
  const rows=batchRows().filter(r=>o.group?r.p.group===o.group:r.id===id)
  const contact=!o.group&&!o.lift&&faceSeat(rows[0].box,0,rows[0].box[6],false,10)
  const rect=tools.getBoundingClientRect()
  return {...target,rows,contact,cx:rect.left+target.x,cy:rect.top+target.y,rect,angle:0}
 }
 function finish(t){
  if(!t.angle||!items.includes(t.o)||!properties.open||t.o!==picked)return
  const index=items.indexOf(picked)
  const [x,y]=t.snap&&t.contact?turnOffset(t.o,t.angle,t.contact):[0,0]
  const result=batchTransform(new Set(t.rows.map(r=>r.id)),x,y,t.angle,false,t.snap)
  if(properties.open&&index>=0){picked=items[index];loadProperty()}
  message(result.error||result.text)
  redraw()
 }
 handle.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  const t=start()
  if(t)finish({...t,angle:(e.key==='ArrowLeft'?1:-1)*(e.altKey?1:5),snap:snapEnabled&&!e.altKey})
 }
 const radians=(t,e)=>Math.atan2(t.cy-e.clientY,e.clientX-t.cx)
 function beginDrag(e,control,resize){
  if(turn||e.button!==0||!e.isPrimary)return
  let t
  if(resize){
   const {o}=resize
   if(o!==picked||!items.includes(o)||!studio.canLeave())return
   release()
   t={...resize,rect:tools.getBoundingClientRect(),size:dimensions(o),obs:obstacleList(o),
    references:[...wallBases,...nearbyPieces(o)],startX:e.clientX,startY:e.clientY}
  }else t=start()
  if(!t)return
  e.preventDefault()
  turn={...t,control,id:e.pointerId,initial:resize?0:radians(t,e),origin:control.style.transform}
  control.setPointerCapture(e.pointerId)
  ghost.width=t.rect.width*t.d;ghost.height=t.rect.height*t.d
  ghost.style.width=t.rect.width+'px';ghost.style.height=t.rect.height+'px'
 }
 function dragMove(e){
  const t=turn
  if(!t||e.pointerId!==t.id)return
  t.snap=snapEnabled&&!e.altKey
  let boxes,text
  if(t.axis!=null){
   const {vx,vy,near,far,axis}=t
   const dx=e.clientX-t.startX,dy=e.clientY-t.startY
   if(!t.next&&Math.hypot(dx,dy)<3)return
   const delta=(dx*vx+dy*vy)/(vx*vx+vy*vy)
   // Invert the projected line parameter, including perspective depth.
   const fraction=1+delta
   const length=t.size[axis]*fraction*near/Math.max(.001,near-delta*(far-near))
   t.next=resizeProposal(t,length,t.snap)
   const {box,value,label,blocked}=t.next
   boxes=[box]
   text='宽深高'[axis]+' '+mm(value)+' mm · '+(blocked?'位置受阻，松手取消':label||'松手应用')
  }else{
   if(Math.hypot(t.cx-e.clientX,t.cy-e.clientY)<6)return
   const step=t.snap?5:.1,delta=(radians(t,e)-t.initial)*180/PI
   t.angle=mm(Math.round((wrapAngle(delta+180)-180)/step)*step)
   const [x,y]=t.angle&&t.snap&&t.contact?turnOffset(t.o,t.angle,t.contact):[0,0]
   boxes=transformedBoxes(t.rows,x,y,t.angle)
   text=(t.rows.length>1?t.rows.length+' 件 · ':'')+mm(wrapAngle(t.o.r*90+t.angle))+'° · 松手应用'
  }
  const pen=ghost.getContext('2d')
  ghost.hidden=false;pen.clearRect(0,0,ghost.width,ghost.height)
  pen.beginPath()
  for(const box of boxes){
   const ring=outline(box)
   const points=[box[3],box[6]].flatMap(z=>ring.map(q=>t.project(...q,z)))
   for(let i=0;i<8;i++){
    const a=points[i]
    for(const j of [i%4===3?i-3:i+1,i+4]){
     const b=points[j]
     if(!b||active&&Math.min(a[2],b[2])<24)continue
     pen.moveTo(a[0],a[1]);pen.lineTo(b[0],b[1])
    }
   }
  }
  pen.lineWidth=t.d*4;pen.strokeStyle='#0b282c';pen.stroke()
  pen.lineWidth=t.d*2;pen.strokeStyle=t.next?.blocked?'#ff9876':'#84ffdb';pen.stroke()
  const radius=t.next?11:18
  t.control.style.transform='translate('+(e.clientX-t.rect.left-radius)+'px,'+(e.clientY-t.rect.top-radius)+'px)'
  clearTimeout(timer)
  status.textContent=text
 }
 function stop(commit){
  const t=turn
  if(!t)return
  turn=null;ghost.hidden=true;status.textContent=''
  t.control.style.transform=t.origin
  if(t.control.hasPointerCapture(t.id))t.control.releasePointerCapture(t.id)
  if(commit&&t.axis==null)finish(t)
  if(commit&&t.next&&t.o===picked&&properties.open&&items.includes(t.o)&&Math.abs(t.next.value-t.size[t.axis])>.001){
   const issue=t.next.blocked?'尺寸受阻，保持原值':commitSize(t.o,t.axis,t.next.size,t.next.anchor)
   if(issue)message(issue)
  }
  redraw()
 }
 function endDrag(e){if(turn?.id===e.pointerId)stop(true)}
 function cancelDrag(e){if(turn?.id===e.pointerId)stop(false)}
 handle.onpointerdown=e=>beginDrag(e,handle)
 handle.onpointermove=dragMove
 handle.onpointerup=endDrag
 handle.onlostpointercapture=handle.onpointercancel=cancelDrag
 window.addEventListener('blur',()=>stop(false))
 window.addEventListener('resize',()=>stop(false))
 window.addEventListener('wheel',e=>{if(turn)e.preventDefault()},{passive:false,capture:true})
 window.addEventListener('pointerdown',e=>{
  if(edit&&!form.contains(e.target))dismiss()
  if(turn&&turn.id!==e.pointerId)stop(false)
 },true)
 window.addEventListener('keydown',e=>{
  if(!turn&&!edit)return
  if(e.key==='Escape'){e.preventDefault();dismiss();stop(false)}
  else if(turn)e.preventDefault()
  if(turn||form.contains(e.target)||e.defaultPrevented)e.stopImmediatePropagation()
 },true)
 return {fields,grip,begin,end,clear,drawGaps,listGaps}
})()

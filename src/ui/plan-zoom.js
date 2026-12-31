// Offsets are fractions of the actual viewport, independent of CSS size and DPR.
const planViews=new WeakMap()
function planView(el){return planViews.get(el)||{k:1,x:0,y:0}}
function planZoom(el,paint,enabled=()=>true){
 const state={k:1,x:0,y:0}
 planViews.set(el,state)
 const bar=document.createElement('div'),stage=el===board||el.id==='pair'?el.parentNode:document.createElement('div')
 if(stage!==el.parentNode){stage.className='planStage';el.before(stage);stage.append(el)}
 bar.className='planZoom';stage.append(bar)
 el.tabIndex=0
 el.title='滚轮缩放 · 中键或右键拖动平移 · 0 复位'
 let hand=false,pan,skip=false
 function button(title,text,action){
  const b=document.createElement('button')
  b.type='button';b.title=title;b.setAttribute('aria-label',title)
  b.textContent=text;b.onclick=action;bar.append(b)
  return b
 }
 const grip=button('平移图纸','✥',()=>{
  hand=!hand;UI.pressed(grip,hand);el.classList.toggle('planHand',hand)
 })
 UI.pressed(grip,false)
 button('缩小图纸','−',()=>scaleAt(1/1.4))
 const home=button('还原图纸','100%',()=>scaleAt(0))
 button('放大图纸','＋',()=>scaleAt(1.4))
 function update(k,x,y){
  const bound=n=>clamp(n,1-k,0)
  Object.assign(state,{k,x:bound(x),y:bound(y)})
  home.textContent=Math.round(k*100)+'%'
  paint()
 }
 function scaleAt(f,x=.5,y=.5){
  if(!enabled()||pan)return
  const k=clamp(f*state.k,1,16),ratio=k/state.k
  update(k,x+(state.x-x)*ratio,y+(state.y-y)*ratio)
 }
 el.addEventListener('wheel',e=>{
  if(!enabled()||e.buttons||pan||grab||gesture||poseDrag||netDrag||batchDrag||wallRect||wallLine)return
  const r=el.getBoundingClientRect()
  e.preventDefault()
  scaleAt(Math.exp(-e.deltaY*(e.deltaMode ? .04 : .002)),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
 },{passive:false})
 el.addEventListener('keydown',e=>{
  if(!enabled()||!['+','=','-','0'].includes(e.key))return
  e.preventDefault();e.stopPropagation();scaleAt(e.key==='0'?0:e.key==='-'?1/1.4:1.4)
 })
 el.addEventListener('contextmenu',e=>{if(enabled())e.preventDefault()})
 el.addEventListener('pointerdown',e=>{
  skip=false
  if(!enabled()||e.button===0&&!hand)return
  e.preventDefault();e.stopImmediatePropagation();skip=true
  el.setPointerCapture(e.pointerId)
  pan={id:e.pointerId,...state,clientX:e.clientX,clientY:e.clientY}
 },true)
 el.addEventListener('pointermove',e=>{
  if(pan?.id!==e.pointerId)return
  e.stopImmediatePropagation()
  const r=el.getBoundingClientRect()
  update(pan.k,pan.x+(e.clientX-pan.clientX)/r.width,pan.y+(e.clientY-pan.clientY)/r.height)
 },true)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
  if(pan?.id!==e.pointerId)return
  pan=null;e.stopImmediatePropagation()
 },true)
 el.addEventListener('click',e=>{if(skip)e.stopImmediatePropagation()},true)
 state.exitPan=()=>{if(hand)grip.click()}
 state.reset=()=>{state.exitPan();Object.assign(state,{k:1,x:0,y:0});home.textContent='100%'}
 el.closest('dialog')?.addEventListener('close',()=>{
  if(el===shellSheet&&properties.open&&!$('returnShell').hidden)return
  state.reset()
  if(paint===paintStatic)paintStatic()
 })
 function paintStatic(){
  const {x,y,k}=state
  for(const child of el.children)if(child.matches('svg,canvas')){
   if(child.id==='imageB')child.style.clipPath='inset(0 0 0 calc((var(--split) - '+x*100+'%) / '+k+'))'
   child.style.transformOrigin='0 0'
   child.style.transform='translate('+100*x+'%,'+100*y+'%) scale('+k+')'
  }
 }
 if(!paint)paint=paintStatic
 state.refresh=paint
 return state
}
function installPlanViews(){
 planZoom(shellSheet,drawShell)
 planZoom(board,paintBoard)
 planZoom(decorMap,drawDecor)
 planZoom(batchMap,drawBatch)
 planZoom(heatMap,showHeat)
 planZoom(netMap,()=>{if(netDisplay)renderNet(...netDisplay)},()=>!inScene)
 for(const el of document.querySelectorAll('#cadSheet svg,#kidLayout svg,#siteMap,#mini')){
  const clip=document.createElement('div')
  clip.className='planClip';el.before(clip);clip.append(el)
  planZoom(clip)
 }
 planZoom($('pair'))
 const house=$('houseMap')
 house.classList.add('planClip')
 planZoom(house)
}

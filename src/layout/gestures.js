function pointer(e){
 let b=board.getBoundingClientRect(),p=projection
 return [(e.clientX-b.left-p.x)/p.scale,(p.y-e.clientY+b.top)/p.scale]
}
board.onpointerdown=e=>{
 if(gesture||!projection||e.button>0)return
 let [x,y]=pointer(e)
 if(!dress.services&&fixed.some(b=>b.service&&inBox(b,x,y))&&!enableServices())return
 if($('roomChecks').open&&getRoom(x,y)>=0&&!items.some(q=>!rug(q)&&overlap(foot(q),[x,y,x,y]))){
  probe=[x,y];savePlan();paintBoard();return
 }
 let o=items.filter(q=>inBox(footprint(q),x,y)).reverse().sort(topFirst)[0]
 if(!o)return
 if(e.shiftKey){openBatch('f'+items.indexOf(o));return}
 if(o.group){
  board.setPointerCapture(e.pointerId)
  focusPiece=o
  gesture={id:e.pointerId,x,y,team:groupIds('f'+items.indexOf(o))}
  refresh();return
 }
 board.setPointerCapture(e.pointerId)
 focusPiece=o;gesture={axes:anchors({o}),id:e.pointerId,x:x-o.x,y:y-o.y,state:copyState(),obs:obstacleList(o)}
 refresh()
}
board.onpointermove=e=>{
 if(!gesture||gesture.id!==e.pointerId)return
 let [x,y]=pointer(e)
 if(gesture.team){
  const t=gesture,rows=batchRows().filter(r=>t.team.has(r.id))
  const snap=snapEnabled&&!e.altKey
  const [dx,dy]=snap?snapBatch(rows,mm(x-t.x),mm(y-t.y)):[mm(x-t.x),mm(y-t.y)]
  if(Math.hypot(x-t.x,y-t.y)<40)return
  t.move={dx,dy,snap}
  paintBoard()
  pen.save()
  pen.setTransform(board.width/board.clientWidth,0,0,board.height/board.clientHeight,0,0)
  pen.strokeStyle='#006044';pen.lineWidth=2;pen.setLineDash([6,4])
  for(const box of transformedBoxes(rows,dx,dy,0)){
   pen.beginPath()
   for(const [a,b] of outline(box))pen.lineTo(projection.x+a*projection.scale,projection.y-b*projection.scale)
   pen.closePath();pen.stroke()
  }
  pen.restore()
  $('editStatus').textContent=rows.length+' 件 · '+mm(dx)+' / '+mm(dy)+' mm'
  return
 }
 const o=focusPiece,delta=[x-gesture.x-o.x,y-gesture.y-o.y]
 const [dx,dy]=snapEnabled&&!e.altKey?alignMove(footprint(o),delta,gesture.axes):delta
 const fit=furnitureSeat(o,mm(o.x+dx),mm(o.y+dy),snapEnabled&&!e.altKey,gesture.obs)
 if(fit.issue){
  hoverMsg=fit.issue+' · 保留上次有效位置'
 }else{
  moveFurniture(o,fit.candidate);hoverMsg=fit.label
 }
 queueBoard()
}
board.onpointerup=board.onpointercancel=board.onlostpointercapture=e=>{
 if(!gesture||gesture.id!==e.pointerId)return
 if(gesture.team){
  const t=gesture
  gesture=null
  if(e.type!=='pointerup')return refresh('已取消')
  if(!t.move)return openBatch('f'+items.indexOf(focusPiece))
  return moveTeam(t.move.dx,t.move.dy,0,t.move.snap)
 }
 if(e.type!=='pointerup'){
  const index=items.indexOf(focusPiece)
  restoreObjects(gesture.state);focusPiece=items[index];hoverMsg='已取消'
 }else if(copyState()!==gesture.state){
  const error=confirmMove(gesture.state)
  if(error)hoverMsg=error
  else savePlan()
 }
 cancelAnimationFrame(boardFrame);boardFrame=0;gesture=null;refresh(hoverMsg)
}
$('zone').onchange=e=>pickZone(+e.target.value)
$('pieceList').onchange=e=>{
 focusPiece=items[+e.target.value]
 followRoom(focusPiece)
 refresh()
}
$('addPiece').onclick=()=>addPiece($('pieceType').value)
function moveTeam(dx,dy,angle,snap=snapEnabled){
 const ids=groupIds('f'+items.indexOf(focusPiece))
 const result=batchTransform(ids,dx,dy,angle,false,snap)
 if(!result.error)followRoom(focusPiece)
 refresh(result.error||result.text)
}
$('copyPiece').onclick=()=>focusPiece.group?openBatch('f'+items.indexOf(focusPiece)):addPiece(focusPiece.type,focusPiece)
$('deletePiece').onclick=()=>edit(o=>{removeHost(o);focusPiece=items.find(q=>roomOf(q)===roomOf(o))||null})
$('undoPiece').onclick=()=>restore(undo,redo)
$('redoPiece').onclick=()=>restore(redo,undo)
$('resetPieces').onclick=()=>{
 const before=copyState(),index=items.indexOf(focusPiece)
 for(const p of planObjects([],dress))if(p?.mount?.kind==='table'){p.mount={kind:'floor'};p.z=0}
 delete dress.services
 items=defaults()
 for(const u of dress.utilities||[])delete u.link
 const issue=confirmMove(before)
 if(issue){focusPiece=items[index];refresh(issue);return}
 chairOut=false;pickZone(editRoom);savePlan()
}
$('placePiece').onclick=()=>focusPiece?.group?
 $('moveDegrees').reportValidity()&&(roomOf(focusPiece)===+$('moveRoom').value?
 moveTeam(0,0,+$('moveDegrees').value-focusPiece.r*90):openBatch('f'+items.indexOf(focusPiece))):edit(o=>{
 if(!$('moveDegrees').reportValidity())return
 const {candidate,error}=placeCandidate(o,'move',o.size)
 if(error){$('editStatus').textContent=error;return}
 moveFurniture(o,candidate);o.r=candidate.r;followRoom(o)
 hoverMsg='已放置到'+destinations()[roomOf(o)][0]+' · '+ +(o.r*90).toFixed(4)+'°'
})
$('spinPiece').onclick=()=>focusPiece?.group?moveTeam(0,0,90):edit(o=>{
 let prev=o.r;o.r=(prev+1)%4
 if(o.mount&&o.mount.kind!=='floor'){
  o.mount.turn=wrapAngle(o.mount.turn+90)
  return
 }
 if(!allowed(o,obstacleList(o))){o.r=prev;refresh('旋转后会碰撞，请先移到空地')}
})
$('finishPiece').onchange=e=>edit(o=>o.mat=e.target.selectedIndex)
$('tintPiece').oninput=e=>edit(o=>o.tint=e.target.value)
$('clearPiece').onclick=()=>edit(o=>{o.mat=0;o.tint=null})
const tones=['#ede5d4','#c69e70','#804b33','#617d6a','#526a82','#c78266','#424544','#202328']
$('swatches').innerHTML=tones.map(c=>'<button style="background:'+c+'" title="'+c+'" aria-label="'+c+'"></button>').join('')
$('swatches').onclick=e=>{if(tones.includes(e.target.title))edit(o=>o.tint=e.target.title)}
for(let [key,dx,dy] of [['Left',-1,0],['Right',1,0],['Up',0,1],['Down',0,-1]]){
 $('move'+key).onclick=()=>focusPiece?.group?
  $('stepPiece').reportValidity()&&moveTeam(dx*+$('stepPiece').value,dy*+$('stepPiece').value,0):edit(o=>{
  let input=$('stepPiece')
  if(!input.reportValidity())return
  let step=+input.value,x=o.x,y=o.y
  moveTo(o,x+dx*step,y+dy*step,obstacleList(o))
  if(o.mount&&(x!==o.x||y!==o.y)){
   if(o.mount.kind==='table')o.mount=tableLink(o,tableSeat(footprint(o),o,.01))
   if(o.mount?.kind==='wall'){
    const wall=faceSeat(footprint(o),0,dimensions(o)[2],false,.1)
    o.mount=wall?wallLink(o,wall):{kind:'floor'}
   }
  }
  if(hoverMsg){
   hoverMsg='遇阻，实际向'+({Left:'西',Right:'东',Up:'北',Down:'南'})[key]+'移动 '+Number(Math.hypot(o.x-x,o.y-y).toFixed(2))+' mm'
  }
 },true)
}
editor.onkeydown=e=>{
 if(['SELECT','INPUT'].includes(e.target.tagName)||properties.open)return
 if(e.key.startsWith('Arrow')){e.preventDefault();$('move'+e.key.slice(5)).click()}
 if(e.key==='Delete')$('deletePiece').click()
 if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();$('undoPiece').click()}
}
window.addEventListener('resize',paintBoard)
function sceneDress(){
 const copy={...dress}
 delete copy.utilities;delete copy.install
 return copy
}
const finishCuts=()=>JSON.stringify(dress.utilities?.filter(u=>u.track).map(u=>[channels(u),u.groove])||[])
let beforeCuts
function layoutState(){return JSON.stringify([items,sceneDress(),pref.hideRug])}
function openLayout(){
 $('clearWidth').value=clearance
 release();$('opts').hidden=$('finishes').hidden=true
 roomOptions($('zone'))
 $('pieceType').replaceChildren(...[...products.keys(),...[...kit.keys()].filter(t=>!products.has(t))].filter(t=>!cabinetTypes[t]&&t!==wallTV&&t!==wallHood).map(t=>new Option(t,t)))
 $('pieceType').onchange=()=>{
  const type=$('pieceType').value
  seriesOptions(type,$('seriesSize'))
  $('deskPair').hidden=type!==studyDesk
  const tones=Object.entries(products.get(type)?.tones||{})
  $('fridgeTone').replaceChildren(...tones.map(([label,color])=>new Option(label,color)))
  $('fridgeTone').hidden=!tones.length
  previewChoice()
  showProductSpec('catalogSpec',type)
 }
 $('pieceType').value='餐椅1'
 $('pieceType').onchange()
 beforeCuts=finishCuts();beforeEdit=layoutState();editing=true
 if(studio&&directNet){
  focusPiece=items.find(o=>!rug(o)&&(!active||roomOf(o)===roomOf({x:X,y:Y})))
  return
 }
 syncChecks();editor.showModal();pickZone(active?roomOf({x:X,y:Y}):-1)
 requestAnimationFrame(paintBoard)
}
$('arrangePlan').onclick=$('arrangeTour').onclick=openLayout
$('finishEdit').onclick=()=>editor.close()
editor.onclose=()=>{
 editing=false;gesture=null
 cancelAnimationFrame(boardFrame);boardFrame=0
 if(beforeEdit===layoutState()){
  if(active&&beforeCuts!==finishCuts())build()
  return
 }
 $('fur').checked=$('wf').checked=true;savePlan()
 palette(theme)
 if(active){build();if(!free(X,Y)&&!warp(X,Y))go(0)}
 else draw()
}

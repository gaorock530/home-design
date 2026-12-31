// Only rebuild the mesh and indirect lighting on release. Both views share one move proposal.
const shellSheet=$('shellMap'),ghost=$('dragGhost'),dragHint=$('dragHint')
// Keep the draft selection outside the scheme. Only applyRun commits geometry.
function setPicking(on){
 if(on)planView(shellSheet).exitPan?.()
 if(on&&frameMode)showShell(false)
 if(wallRect)suppressTap=true
 wallRect=null
 wallPicking=on?new Set():null
 $('shellDialog').classList.toggle('picking',on)
 UI.pressed($('multiWall'),on)
 $('multiWall').textContent=on?'退出多选':'多选 / 框选'
 for(const id of ['wallChecks','pickedTools','multiHelp','wallSelection'])$(id).hidden=!on
 if(on){
  positionMode(false)
  fillWallChecks($('wallCheckList'),[...currentWalls.keys()],false)
  $('wallCheckList').scrollTop=0
  refreshPicks()
 }
}
function refreshPicks(){
 const names=[...wallPicking],removed=names.filter(n=>shell.removed.includes(n)).length
 $('pickedCount').textContent='已选 '+names.length+' 段'+(removed?' · 已拆 '+removed:'')
 showWallNames(names)
 $('clearPicked').disabled=!names.length
 $('removePicked').disabled=names.length===removed
 $('restorePicked').disabled=!removed
 for(const box of $('wallCheckList').querySelectorAll('input'))box.checked=wallPicking.has(box.value)
 drawShell()
}
function wallShape(name){
 const b=currentWalls.get(name)
 return twist(b,b,shell.angles?.[name])
}
function drawWallPicks(ctx){
 ctx.save()
 ctx.lineWidth=55
 for(const name of wallRect?.preview||wallPicking){
  if(shell.removed.includes(name))continue
  traceBox(ctx,wallShape(name))
  ctx.fillStyle='#f17842';ctx.strokeStyle='#a23918'
  ctx.fill();ctx.stroke()
 }
 if(wallRect?.box){
  traceBox(ctx,wallRect.box)
  ctx.setLineDash([145,75]);ctx.strokeStyle='#08766d';ctx.fillStyle='#40af9f33'
  ctx.fill();ctx.stroke()
 }
 ctx.restore()
}
$('multiWall').onclick=()=>{setPicking(!wallPicking);if(!wallPicking)drawShell()}
$('shellDialog').addEventListener('cancel',e=>{
 if(wallPicking){e.preventDefault();$('multiWall').click();$('multiWall').focus()}
})
$('shellDialog').addEventListener('close',()=>{if(wallPicking)setPicking(false)})
$('wallCheckList').onchange=e=>{
 if(e.target.checked)wallPicking.add(e.target.value)
 else wallPicking.delete(e.target.value)
 refreshPicks()
}
$('clearPicked').onclick=()=>{wallPicking.clear();refreshPicks()}
for(const action of ['remove','restore'])$(action+'Picked').onclick=()=>{
 const names=[...wallPicking].filter(n=>shell.removed.includes(n)===(action==='restore'))
 applyRun(action,names)
}
shellSheet.onpointerdown=e=>{
 if(!wallPicking||wallRect||e.button!==0)return
 const [x,y]=mapPoint(shellSheet,e)
 // Match the visible floor footprint. Lintels and voids are not drag targets.
 const walls=wallBases.filter(b=>currentWalls.has(b[0]))
 wallRect={id:e.pointerId,x,y,walls}
 shellSheet.setPointerCapture(e.pointerId)
}
function updateRect(e){
 const {x,y}=wallRect,[u,v]=mapPoint(shellSheet,e)
 const scale=14400/shellSheet.getBoundingClientRect().width/planView(shellSheet).k
 wallRect.box=Math.hypot(u-x,v-y)<4*scale?null:
  ['',Math.min(x,u)-1,Math.min(y,v)-1,0,Math.max(x,u)+1,Math.max(y,v)+1,2800]
 wallRect.preview=new Set(wallPicking)
 if(wallRect.box)for(const b of wallRect.walls)if(planarOverlap(wallRect.box,b))wallRect.preview.add(b[0])
 const count='预选 '+wallRect.preview.size+' 段'
 if($('pickedCount').textContent!==count)$('pickedCount').textContent=count
 showWallNames([...wallRect.preview])
}
function showWallNames(names){
 const list=names.map(n=>n.slice(3)).join('、')
 if($('wallSelection').textContent!==list)$('wallSelection').textContent=list
}
shellSheet.onpointermove=e=>{
 if(wallRect?.id!==e.pointerId)return
 updateRect(e);drawShell()
}
shellSheet.onpointerup=e=>{
 if(wallRect?.id!==e.pointerId)return
 updateRect(e)
 const {x,y,box,walls,preview}=wallRect
 wallRect=null
 if(box)wallPicking=preview
 else{
  const hit=walls.find(b=>inBox(b,x,y))||walls.find(b=>inBox(b,x,y,70/planView(shellSheet).k))
  if(hit&&!wallPicking.delete(hit[0]))wallPicking.add(hit[0])
 }
 refreshPicks()
}
shellSheet.onpointercancel=shellSheet.onlostpointercapture=e=>{
 if(wallRect?.id===e.pointerId){wallRect=null;refreshPicks()}
}
let grab=null
window.addEventListener('keydown',e=>{
 if(e.code!=='Escape'||!(grab||poseDrag||gesture))return
 e.preventDefault();e.stopImmediatePropagation()
 if(grab){
  const t=grab
  grab=null;ghost.hidden=true;suppressTap=true
  if(!t.walk)drawShell()
  t.status.removeAttribute('data-error')
  t.status.textContent='已取消拖动'
 }else{
  if(gesture)board.onpointercancel({pointerId:gesture.id,type:'pointercancel'})
  else{selectDecor(poseDrag.entry.id);poseDrag=null}
 }
},true)
for(const id of ['snapPlan','snapWalk','snapBoard','snapDecor','batchSnap'])$(id).onclick=()=>{
 snapEnabled=!snapEnabled;syncSnap();savePlan()
}
syncSnap()
$('editDrag').onclick=()=>{
 release()
 const on=$('dragPanel').hidden
 cv.classList.toggle('dragEditing',on)
 $('dragPanel').hidden=!on
 UI.pressed($('editDrag'),on)
 $('opts').hidden=true
 pinWall=null;screenPins=[];$('wallPins').hidden=true
 if(on)choosePose('move')
 $('editDrag').textContent=on?'退出拖动':'拖动编辑'
 invalidate()
}

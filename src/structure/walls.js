function wallInput(){
 const name=$('wallSelect').value,z=currentWalls.get(name)?.[3]||0
 const [x,y,l,d,h]=wallFields.map(k=>$('wall'+k).valueAsNumber)
 const [a,b]=$('wallAxis').value==='x'?[l/2,d/2]:[d/2,l/2]
 return [x-a,y-b,z,x+a,y+b,z+h]
}
const cadRun=Array.from({length:12},(_,i)=>'墙体/CAD'+(50+i))
function changeRun(remove){
 const next=structuredClone(shell)
 next.removed=remove?[...new Set([...next.removed,...cadRun])]:next.removed.filter(n=>!cadRun.includes(n))
 commitShell(next,false,cadRun[0])
}
$('cadRemove').onclick=()=>changeRun(true)
$('cadRestore').onclick=()=>changeRun(false)
$('cadPreview').onclick=()=>{
 $('autoRun').open=false
 const b=$('cadPreview')
 b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'))
 drawShell()
}
// Short CAD slices can run across their longer dimension. Test both axes
// for these and grow a connected interval in the selected wall's frame.
function continuousWalls(name,map=currentWalls,angles=shell.angles||{}){
 const seed=map.get(name)
 if(!seed)return []
 const width=seed[4]-seed[1],depth=seed[5]-seed[2]
 function collect(angle){
  const parts=[]
  for(const [key,b] of map){
   if(Math.abs(Math.sin((angle-(angles[key]||0))*PI/90))>.001||b[3]!==seed[3])continue
   const points=outline(twist(b,b,angles[key])).map(([x,y])=>rotated(x,y,0,0,-angle))
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
   parts.push({key,a:Math.min(...xs),b:Math.max(...xs),lo:Math.min(...ys),hi:Math.max(...ys)})
  }
  const ref=parts.find(p=>p.key===name)
  const thickness=ref.hi-ref.lo
  const row=parts.filter(p=>{
   const diff=Math.abs(p.hi-p.lo-thickness)
   const offset=Math.min(Math.abs(p.lo-ref.lo),Math.abs(p.hi-ref.hi),Math.abs(p.hi+p.lo-ref.hi-ref.lo)/2)
   return diff<=Math.max(12,thickness*.25)&&offset<=2
  }).sort((p,q)=>p.a-q.a)
  let run=[],end=-Infinity
  for(const p of row){
   if(p.a>end+2){
    if(run.includes(name))break
    run=[];end=-Infinity
   }
   run.push(p.key);end=Math.max(end,p.b)
  }
  return run
 }
 const angle=(angles[name]||0)+(depth>width?90:0),main=collect(angle)
 if(Math.max(width,depth)>250)return main
 const other=collect(angle+90)
 return other.length>main.length?other:main
}
const selectedRun=()=>Array.from($('runList').querySelectorAll(':checked'),el=>el.value)
function updateRun(){
 const n=selectedRun().length
 $('runCount').textContent='已选 '+n+' 段'
 for(const el of [$('runRemove'),$('runRestore'),$('runForm').querySelector('button')])el.disabled=!n
}
function populateRun(){
 if(!$('autoRun').open)return
 $('runForm').reset()
 fillWallChecks($('runList'),continuousWalls($('wallSelect').value),true)
 updateRun()
}
function fillWallChecks(list,names,checked){
 UI.choices(list,names.map(n=>[n,n.slice(3)+(shell.removed.includes(n)?' 已拆':'')]),checked)
}
$('autoRun').ontoggle=()=>{populateRun();drawShell()}
$('runList').onchange=()=>{updateRun();drawShell()}
function applyRun(action,names=selectedRun()){
 const next=structuredClone(shell)
 if(!names.length)return
 if(action==='edit'){
  const x=+$('runX').value,y=+$('runY').value,h=+$('runH').value
  next.walls??={}
  for(const n of names){
   const [,a,b,z,u,v,t]=currentWalls.get(n)
   next.walls[n]=[a+x,b+y,z,u+x,v+y,h?z+h:t]
  }
 }else next.removed=action==='remove'?[...new Set([...next.removed,...names])]:next.removed.filter(n=>!names.includes(n))
 const issue=shellIssue(next)||(action!=='remove'&&wallConflict(next,new Set(names)))
 if(issue){$('shellFeedback').textContent=issue;return}
 commitShell(next,false,names[0])
}
$('runRemove').onclick=()=>applyRun('remove')
$('runRestore').onclick=()=>applyRun('restore')
$('runForm').onsubmit=e=>{e.preventDefault();applyRun('edit')}

function loadWall(label){
 const count=cadRun.filter(n=>shell.removed.includes(n)).length
 $('cadPreview').textContent='CAD50–61 · 已拆 '+count+'/12'
 $('cadRemove').disabled=count===12
 $('cadRestore').disabled=!count
 const select=$('wallSelect')
 const draft=label&&!currentWalls.has(label)&&partitionNames.includes(label)
 const names=[...currentWalls.keys()]
 if(draft)names.push(label)
 if(!names.includes(label))label=currentWalls.has(select.value)?select.value:'墙体/CAD34'
 select.replaceChildren(...names.map(n=>new Option(n.slice(3)+(shell.removed.includes(n)?' · 已拆':''),n)))
 select.value=label
 populateRun()
 const [,x,y,z,u,v,t]=currentWalls.get(label)||[label,7440,4950,0,8940,5070,2800]
 const removed=shell.removed.includes(label)
 $('wallAxis').value=v-y>u-x?'y':'x'
 $('wallDegrees').value=+wrapAngle((v-y>u-x?90:0)+(shell.angles?.[label]||0)).toFixed(5)
 const values=[(u+x)/2,(v+y)/2,Math.max(u-x,v-y),Math.min(u-x,v-y),t-z]
 wallFields.forEach((k,i)=>$('wall'+k).value=+values[i].toFixed(7))
 $('wallDesc').textContent=(draft?'新墙预览，应用后可开门窗':'长 × 高 × 厚　'+sizeText([values[2],t-z,values[3]],gapMM)+' · 底高 '+gapMM(z))
 $('wallForm').hidden=removed
 $('wallToggle').hidden=!!draft
 $('wallToggle').textContent=removed?'恢复墙体':'拆除墙体'
 $('wallApply').textContent=draft?'确认新增':'应用墙体'
 $('wallReset').hidden=!draft&&!shell.walls?.[label]
 $('wallReset').textContent=draft?'取消':wallByName.has(label)?'还原':'删除新墙'
 $('newDoor').hidden=removed||!frameGroups.has('新增·'+label.slice(3))
 $('newWindow').hidden=!windowHosts.has(label)
}
function positionMode(on){
 if(on)planView(shellSheet).exitPan?.()
 $('locateWall').setAttribute('aria-pressed',String(on))
 $('locateWall').textContent=on?'拖画或点选':'图上定位'
 $('shellMap').classList.toggle('drawingWall',on)
}
$('locateWall').onclick=()=>positionMode($('locateWall').getAttribute('aria-pressed')!=='true')
function wallTurn(){
 const delta=$('wallDegrees').valueAsNumber-($('wallAxis').value==='y'?90:0)
 return ((delta+540)%360)-180
}
$('wallAxis').onchange=()=>{
 $('wallDegrees').value=$('wallAxis').value==='y'?90:0
 drawShell()
}
$('wallForm').oninput=drawShell
$('addWall').onclick=()=>{
 const id=partitionNames.find(n=>!currentWalls.has(n))
 if(!id){$('shellFeedback').textContent='已达到 48 段新墙上限。';return}
 showShell(false,id,'按住拖画新墙 · Shift 正交 · Alt 取消吸附 · 单击定位中心')
 positionMode(true)
}
$('wallForm').onsubmit=e=>{
 e.preventDefault()
 const next=structuredClone(shell),name=$('wallSelect').value
 if(+$('wallLength').value<+$('wallDepth').value){$('shellFeedback').textContent='墙长不能小于墙厚';return}
 ;(next.walls??={})[name]=wallInput()
 if(wallTurn())(next.angles??={})[name]=wallTurn()
 else if(next.angles)delete next.angles[name]
 const issue=shellIssue(next)
 if(issue){$('shellFeedback').textContent=issue;return}
 const conflict=wallConflict(next,name)
 if(conflict){$('shellFeedback').textContent=conflict;return}
 commitShell(next,false,name)
}

$('wallReset').onclick=()=>{
 const name=$('wallSelect').value,next=structuredClone(shell)
 if(!next.walls?.[name])return showShell(false,'墙体/CAD34')
 delete next.walls[name]
 if(next.angles)delete next.angles[name]
 if(!wallByName.has(name)&&next.frames['新增·'+name.slice(3)]){
  $('shellFeedback').textContent='请先取消该墙上的门洞。';return
 }
 commitShell(next,false,wallByName.has(name)?name:'墙体/CAD34')
}

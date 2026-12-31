function drawShell(){
 const ctx=planBase($('shellMap'))
 for(const z of zones)if(zoneMode()||surfaces[z.key]){
  ctx.fillStyle=surfaceLook(z.key).color
  for(const p of z.parts){traceBox(ctx,p);ctx.fill()}
 }
 if($('areaSum').dataset.key!==zoneStamp){
  $('areaSum').dataset.key=zoneStamp
  $('areaSum').textContent=zones.length+' 个分区 · '+zones.reduce((n,z)=>n+z.area,0).toFixed(2)+' m²'
  $('areaList').replaceChildren(...zones.map(z=>{
   const row=document.createElement('button'),value=document.createElement('b')
   row.onclick=()=>inspect(z.key)
   row.title='编辑'+z.name+'地面'
   value.textContent=z.area.toFixed(2)+' m²';row.append(value,z.id+' '+z.name)
   return row
  }))
 }
 ctx.fillStyle='#e6e5d9'
 for(const b of M.B)if(/^(家具|柜体|厨卫)\//.test(b[0])&&b[3]<900&&visible(b)){traceBox(ctx,b);ctx.fill()}
 planWalls(ctx,wallBases)
 $('shellMeasure').textContent=''
 for(const g of frameGroups.values()){
  const f=shell.frames[g.label]||(!g.host&&frameDefault(g))
  if(!f||f.mode==='fill')continue
  traceBox(ctx,orientHost(['',...opening(g,f)],g));ctx.fillStyle='#41acaa';ctx.fill()
 }
 for(const w of panesByName.values()){
  const g=windowHosts.get(w.host)
  traceBox(ctx,orientHost(['',...winCut(g,w)],g));ctx.fillStyle='#4381bc';ctx.fill()
 }
 if(wallPicking){drawWallPicks(ctx);return}
 const g=frameMode==='window'?windowHosts.get($('winHost').value):currentGroup()
 const local=['',...(frameMode==='window'?winCut(g,winInput()):frameMode?opening(g,frameInput()):wallInput())]
 const name=$('wallSelect').value
 let selected=(frameMode||!shell.removed.includes(name))&&local.slice(1,7).every(Number.isFinite)&&
  (frameMode?orientHost(local,g):twist(local,local,wallTurn()))
 const moving=grab?.canvas===shellSheet&&grab.b&&grab.move?.next
 if(moving?.walls?.[grab.name]){
  const b=[grab.name,...moving.walls[grab.name]]
  selected=twist(b,b,moving.angles?.[grab.name])
 }
 const zoom=planView(shellSheet).k
 if(selected){traceBox(ctx,selected);ctx.strokeStyle='#d46824';ctx.lineWidth=42/zoom;ctx.stroke()}
 const batch=($('autoRun').open?selectedRun():$('cadPreview').getAttribute('aria-pressed')==='true'?cadRun:[]).filter(n=>!shell.removed.includes(n))
 if(!frameMode&&batch.length){
  ctx.strokeStyle='#c13828';ctx.lineWidth=60/zoom
  const segments=batch.map(name=>{const b=currentWalls.get(name);return twist(b,b,shell.angles?.[name])})
  const [a,b,,u,v]=bounds(segments),pad=pinRadius()+95
  ctx.strokeRect(a-pad,b-pad,u-a+2*pad,v-b+2*pad)
  for(const box of segments){traceBox(ctx,box);ctx.stroke()}
 }
 const ruler=selected&&!batch.length&&wallRulers(ctx,selected,g,moving?grab.name:name,moving?false:frameMode)
 const occupied=[]
 const m=ctx.getTransform(),pad=pinRadius()*m.a
 if(selected)occupied.push([m.a*selected[1]+m.e-pad,m.d*selected[5]+m.f-pad,m.a*selected[4]+m.e+pad,m.d*selected[2]+m.f+pad])
 ctx.save();ctx.scale(1,-1);ctx.font='bold '+265/zoom+'px system-ui';ctx.textAlign='center';ctx.fillStyle='#245044'
 for(const z of zones){
  if(z.area<.6)continue
  const label=z.id+' '+z.name,max=Math.min(2200,700*Math.sqrt(z.area))
  const r=Math.min(max,ctx.measureText(label).width)*m.a/2+3
  for(const [dx,dy] of [[0,0],[0,760],[0,-760],[1150,0],[-1150,0]]){
   const u=z.x+dx/zoom,v=z.y+dy/zoom
   if((dx||dy)&&zoneAt(u,v)!==z)continue
   const x=m.a*u+m.e,y=m.d*v+m.f,box=[x-r,y-300*m.a/zoom,x+r,y+345*m.a/zoom]
   if(ruler&&ruler.blocks(box)||occupied.some(b=>overlap(b,box)))continue
   occupied.push(box)
   ctx.fillText(label,u,-v-20/zoom,max)
   if(z.area>1.2)ctx.fillText(z.area.toFixed(2)+' m²',u,-v+285/zoom)
   break
  }
 }
 ctx.restore()
 for(const {p} of mountedObjects())if(p.mount.kind==='wall'){
  ctx.beginPath();ctx.arc(p.x,p.y,p.mount.lost?155:100,0,2*PI)
  ctx.fillStyle=p.mount.lost?'#b5411b':'#147258';ctx.fill()
  ctx.lineWidth=34;ctx.strokeStyle='white';ctx.stroke()
 }
 if(!moving)planEndpoints(ctx)
}
function showShell(frame,label,message='',host){
 if(wallPicking)setPicking(false)
 positionMode(false)
 frameMode=frame
 for(const [id,mode] of [['Wall',false],['Frame',true],['Window','window']]){
  $(id.toLowerCase()+'Tab').hidden=frame!==mode
  $('pick'+id).setAttribute('aria-pressed',String(frame===mode))
 }
 $('shellFeedback').removeAttribute('data-error')
 const lost=mountedObjects().filter(({p})=>p.mount.lost)
 $('shellFeedback').textContent=message||(!lost.length?'':'待重新吸附 · '+lost.map(a=>a.name).join('、'))
 $('shellFeedback').toggleAttribute('data-error',!!lost.length)
 $('shellUndo').disabled=!shellHistory.length
 if(frame==='window')loadWindow(label,host)
 else if(!frame)loadWall(label)
 else{
  const select=$('frameSelect')
  const choices=[...frameGroups.values()].filter(g=>!g.host||shell.frames[g.label]||label===g.label)
  label=choices.find(g=>g.label===label)?.label||choices.find(g=>g.label===select.value)?.label||'工作室'
  select.replaceChildren(...choices.map(g=>new Option(g.label,g.label)))
  select.value=label
  const g=currentGroup(),f=shell.frames[label]||frameDefault(g)
  $('frameW').value=f.width;$('frameH').value=f.height;$('frameShift').value=f.shift
  $('frameMode').options[2].disabled=!!g.host;$('frameMode').value=f.mode
  $('frameReset').textContent=g.host?'取消新增':'还原原门'
  updateFrame()
 }
 drawShell()
}
function updateFrame(){
 const g=currentGroup(),f=frameInput()
 if(f.mode==='fill'){
  const initial=frameDefault(g);f.width=initial.width
  $('frameW').value=initial.width;$('frameH').value=initial.height;$('frameShift').value=0
 }
 const min=Math.ceil(g.lo-g.start),max=Math.floor(g.hi-g.start-f.width+.0001)
 $('frameNote').textContent=f.mode==='fill'?'将恢复原洞口的整段墙面。':!Number.isFinite(f.width)?'请填写门框宽度。':(g.vertical?'正值向图上':'正值向图右')+' · 偏移 '+min+' 至 '+max+' mm。'+
  (f.mode==='frame'?'框内宽 '+Math.round(f.width-72)+' mm，净高 '+(f.height-40)+' mm。':'')
 for(const id of ['frameW','frameH','frameShift'])$(id).disabled=f.mode==='fill'
 drawShell()
}
function openShell(wall,frame,pane){
 release();$('opts').hidden=true
 if(properties.open)properties.close()
 showShell(pane?'window':!!frame,pane||frame||wall)
 $('shellDialog').showModal()
 drawShell()
}
function commitShell(next,frame,label,reverse=false){
 const issue=shellIssue(next)
 if(issue){$('shellFeedback').textContent=issue;return}
 const previous={shell,surfaces:{...surfaces},swings:{...swings},before:copyState()}
 if(!reverse){
  shellHistory.push(previous)
  if(shellHistory.length>50)shellHistory.shift()
  for(const n of partitionNames)if(shell.walls?.[n]&&!next.walls?.[n]){
   for(const side of sides)delete surfaces[wallKey([n],side)]
   delete swings['房门/新增·'+n.slice(3)]
  }
 }
 // A symbol-only change must not move attached objects or remap floor finishes.
 const geometry=s=>JSON.stringify([s.walls,s.angles,s.frames,s.windows,s.removed])
 if((shell.symbols||next.symbols)&&geometry(shell)===geometry(next)){
  shell=next;draw()
  showShell(frame,label,savePlan()?'已保存窗户开启标识。':'已应用，本地写入失败，请下载备份。')
  return
 }
 const old=zones,wasEdited=zoneMode()
 shell=next
 if(reverse&&reverse.after===previous.before)restoreObjects(reverse.before)
 palette(theme)
 if(dress.ceilings&&!(reverse&&reverse.after===previous.before)){
  transferCeilings(old,wasEdited)
  applyPieces();lighting()
 }
 const conflict=!validCeilings(dress.ceilings)?'合并后的灯位超出容量，请先减少灯具':followSurfaces()
 if(conflict){
  shell=previous.shell;surfaces=previous.surfaces;swings=previous.swings
  restoreObjects(previous.before);palette(theme)
  if(reverse)shellHistory.push(reverse)
  else shellHistory.pop()
  $('shellFeedback').setAttribute('data-error','')
  $('shellFeedback').textContent=conflict+'，未修改墙体。'
  return
 }
 previous.after=copyState()
 transferFloors(old,wasEdited,reverse&&reverse.surfaces)
 if(!zoneMode())palette(theme)
 if(active){
  build()
  if(!free(X,Y)&&!warp(X,Y))go(0)
 }else draw()
 const saved=savePlan()
 const links=mountedObjects(),lost=links.filter(({p})=>p.mount.lost)
 const status=lost.length?' · 待重新吸附 '+lost.map(a=>a.name).join('、'):links.length?' · 已复核 '+links.length+' 件关联物件':''
 showShell(frame,label,saved?'已应用到当前方案并保存。'+status:'已应用，本地写入失败，请下载备份。')
}
$('shellOpen').onclick=$('shellPlan').onclick=()=>openShell()
$('propShell').onclick=()=>openShell(surfaceCatalog.get(picked).b[0])
$('pickWall').onclick=()=>showShell(false)
$('pickFrame').onclick=()=>showShell(true)
$('wallSelect').onchange=e=>showShell(false,e.target.value)
$('frameSelect').onchange=e=>showShell(true,e.target.value)
$('newDoor').onclick=()=>showShell(true,'新增·'+$('wallSelect').value.slice(3))
$('wallToggle').onclick=()=>{
 const next=structuredClone(shell),name=$('wallSelect').value
 if(next.removed.includes(name))next.removed=next.removed.filter(n=>n!==name)
 else next.removed.push(name)
 commitShell(next,false,name)
}
$('frameTab').oninput=updateFrame
$('frameTab').onsubmit=e=>{
 e.preventDefault()
 const g=currentGroup(),next=structuredClone(shell)
 next.frames[g.label]=frameInput()
 commitShell(next,true,g.label)
}
$('frameReset').onclick=()=>{
 const g=currentGroup(),next=structuredClone(shell)
 delete next.frames[g.label]
 commitShell(next,!g.host,g.host?.[0]||g.label)
}
$('shellUndo').onclick=()=>{
 const prev=shellHistory.pop()
 if(!prev)return
 for(const n of partitionNames)if(!!prev.shell.walls?.[n]!==!!shell.walls?.[n]){
  for(const side of sides){
   const key=wallKey([n],side)
   if(prev.surfaces[key])surfaces[key]=prev.surfaces[key]
   else delete surfaces[key]
  }
  const door='房门/新增·'+n.slice(3)
  if(door in prev.swings)swings[door]=prev.swings[door]
  else delete swings[door]
 }
 commitShell(prev.shell,frameMode,undefined,prev)
}

function netMode(){
 const pipe=pipeKind({type:netType.value})
 $('netPipe').hidden=!pipe;$('netPlate').hidden=pipe
 for(const id of ['netPipe','netPlate'])for(const input of $(id).querySelectorAll('input'))input.disabled=$(id).hidden
 netEnd.disabled=!pipe;netEnd.options[0].textContent=pipe?'起点':'中心'
 if(!pipe)netEnd.value=''
 $('netNext').disabled=!pipe
 $('netPort').disabled=!pipe
 $('netJoin').disabled=!netLink
 $('netHelp').textContent=(inScene?'透视标注 · 在设定 Z 高度上绘制，可切换俯视。':'')+
 (pipe?'拖动画线，松手保存。拖圆点改端点，拖线身平移。Shift 调高，Alt 取消吸附。':'拖动面板中心，或点图定位后保存。')
 previewNet()
}
function loadNet(i,message=''){
 netDirty=false
 const list=dress.utilities||[],u=list[i]
 netList.replaceChildren(new Option('＋ 新建管线或面板',list.length),...list.map((v,j)=>
  new Option(v.type+' #'+(j+1)+(v.circuit?' '+v.circuit:'')+(v.parent!=null?' 支线':v.auto?' 自动':'')+' · '+(v.link?.name||[v.x,v.y,v.z].join(' / ')),j)))
 netList.value=String(i)
 const x=Math.round(focusPiece?.x??6000),y=Math.round(focusPiece?.y??8000)
 const values={x,y,z:350,x2:x,y2:y,z2:350,dia:25,w:86,d:20,h:86,angle:0,...u}
 for(const group of ['netStart','netPlate','netPipe'])for(const k of Object.keys(netFields[group]))netInput(k).value=values[k]
 netType.value=u?.type||'上水';netEnd.value=''
 loadRouting(u)
 netLink=u?.link
 fillNetHosts()
 $('netHost').value=netLink?.host??''
 $('netPort').value=netLink?.end??+pipeKind({type:netType.value})
 continuing=false
 $('netDelete').hidden=!u;$('netApply').textContent=u?'保存修改':'确认新增'
 $('netSaved').textContent=message
 netMode()
}
$('openUtilities').onclick=()=>{
 for(const k of Object.keys(installDefaults))netInput(k).value=(dress.install||installDefaults)[k]
 loadNet(0)
 $('utilities').showModal();$('utilities').scrollTop=0
 $('netForm').scrollTop=0;netMap.parentElement.scrollTop=0
}
let branchParent
$('netJump').onclick=()=>{
 const form=$('netForm'),view=form.getBoundingClientRect().top-$('utilities').getBoundingClientRect().top<100
 if(view)$('utilities').scrollTop=0
 else form.scrollIntoView({block:'start'})
}
$('utilities').onscroll=()=>{
 $('netJump').textContent=$('netForm').getBoundingClientRect().top-$('utilities').getBoundingClientRect().top<100?'画布':'参数'
}
function syncTools(){
 const pipe=pipeKind({type:netType.value}),saved=dress.utilities?.[+netList.value]
 const draft={type:netType.value}
 $('fallField').hidden=$('netSlope').disabled=!drainage(draft)
 $('circuitFields').hidden=$('netWatts').disabled=!electrical(draft)
 $('coreField').hidden=$('netCores').disabled=draft.type!=='电线'
 const groove=pipe&&$('groove').value
 for(const end of [0,1]){
  const fixed=pipe&&$('netAuto').checked&&(netLink?.end===end||!end&&branchParent!=null)
  const derived=drainage(draft)&&$('netSlope').valueAsNumber>0&&(!groove||groove==='wall')&&end===(netLink?.end===1?0:1)
  for(const k of ['x','y','z'])netInput(k+(end?'2':'')).readOnly=fixed||k==='z'&&derived
 }
 $('routing').hidden=!pipe
 $('cutSize').hidden=!groove
 $('netBranch').disabled=!pipe||!saved||netDirty
 $('netDetach').hidden=branchParent==null
 const feed=branchParent==null?nearestFeed(netDraft()):undefined
 $('netConnect').hidden=feed==null
 if(feed!=null)$('netConnect').textContent='就近接入 '+dress.utilities[feed].type+' #'+(feed+1)
 $('netPort').disabled=!pipe||branchParent!=null
 $('netJoin').hidden=!!(pipe&&$('netAuto').checked)
 $('netNext').disabled=!pipe||!saved||netDirty
 $('netAuto').disabled=!!groove||branchParent!=null||drainage(draft)&&!!$('netSlope').value
 $('pathMode').hidden=!$('netAuto').checked
 $('pathMode').options[2].hidden=!!$('pathMode').value
 $('netAutoNow').hidden=$('netAuto').checked&&!!$('pathMode').value
 $('netAutoNow').textContent=saved?'一键重排':'规划并保存'
 $('netUndo').disabled=!undo.length||netDirty
 $('netClose').textContent=netDirty?'保存并完成':'完成'
 $('netDiscard').hidden=!netDirty
 for(const el of $('cutSize').querySelectorAll('input'))el.disabled=!groove
}
function loadRouting(u){
 $('pathMode').value=u?.mode??(u?.auto?'':'open')
 $('netSlope').value=u?.slope??''
 $('netCores').value=u?.cores??1
 $('netCircuit').value=u?.circuit||''
 $('netWatts').value=u?.watts??''
 const names=new Set((dress.utilities||[]).map(v=>v.circuit).filter(Boolean))
 $('circuitList').replaceChildren(...Array.from(names,name=>new Option(name,name)))
 branchParent=u?.parent
 $('netAuto').checked=!!u?.auto
 $('groove').value=u?.groove?.kind||''
 $('grooveWidth').value=u?.groove?.w??45
 $('grooveDepth').value=u?.groove?.d??35
}
function captureRoute(u){
 if(electrical(u)&&$('netWatts').value!=='')u.watts=$('netWatts').valueAsNumber
 if(electrical(u)&&$('netCircuit').value.trim())u.circuit=$('netCircuit').value.trim()
 if(u.type==='电线'&&$('netCores').valueAsNumber!==1)u.cores=$('netCores').valueAsNumber
 if(!pipeKind(u)||!$('netAuto').checked)return
 u.auto=true
 if($('pathMode').value)u.mode=$('pathMode').value
 if(drainage(u)&&$('netSlope').value!=='')u.slope=$('netSlope').valueAsNumber
 if(branchParent!=null)u.parent=branchParent
 const kind=$('groove').value
 if(kind)u.groove={kind,w:$('grooveWidth').valueAsNumber,d:$('grooveDepth').valueAsNumber}
}
$('netBranch').onclick=()=>{
 const parent=+netList.value,u=dress.utilities[parent]
 nextLine(true)
 branchParent=parent
 loadRouting({...u,parent,auto:true,watts:undefined})
 netLink=undefined
 $('netPort').value='1'
 $('netSaved').textContent='点图选择支线终点，或关联设备后保存。接入点自动匹配。'
 netMode()
}
$('netDetach').onclick=()=>{
 branchParent=undefined;continuing=false
 $('netForm').oninput()
}
$('netDiscard').onclick=()=>loadNet(+netList.value)
$('netUndo').onclick=()=>{
 restore(undo,redo)
 if(inScene){build();captureNet()}
 for(const k of Object.keys(installDefaults))netInput(k).value=(dress.install||installDefaults)[k]
 loadNet(Math.min(+netList.value,dress.utilities?.length||0),'已撤销上一次布置操作')
}
$('netClose').onclick=()=>{
 if(!netDirty||saveNet('apply'))$('utilities').close()
}
$('netAutoNow').onclick=()=>{
 $('netAuto').checked=true
 if(!$('pathMode').value)$('pathMode').value='open'
 netDirty=true
 saveNet('apply')
}
function drawGroove(ctx,u,chosen){
 const {points}=u.track
 const path=points.map(projectNet)
 ctx.save();ctx.lineCap='butt';ctx.lineJoin='bevel'
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i]
  if(!a||!b)continue
  const start=points[i-1],end=points[i],n=u.track.normal||[0,0,-1]
  const [x,y,z]=end.map((v,k)=>(v-start[k])/(distance3(start,end)||1))
  const side=[y*n[2]-z*n[1],z*n[0]-x*n[2],x*n[1]-y*n[0]]
  function edge(sign,depth){
   return [start,end].map(p=>projectNet(p.map((v,k)=>v+(side[k]*sign*u.groove.w+n[k]*depth*u.groove.d)/2)))
  }
  function face([a,b],[c,d],fill){
   if(!a||!b||!c||!d)return
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...d);ctx.lineTo(...c)
   ctx.closePath();ctx.fillStyle=fill;ctx.fill()
  }
  const left=edge(-1,1),right=edge(1,1)
  face(left,right,chosen?'#f0b671':'#dec29e')
  face(left,edge(-1,-1),'#996338')
  face(right,edge(1,-1),'#be8451')
  // At plan scale the channel is often narrower than the route marker.
  const scale=inScene?cameraScale()/netDepth(points[i]):.1
  if(u.groove.w*scale>17)continue
  const width=17
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b)
  ctx.lineWidth=width+5;ctx.strokeStyle='#70462e';ctx.stroke()
  ctx.lineWidth=width;ctx.strokeStyle=chosen?'#ffcc81':'#e5be8c';ctx.stroke()
 }
 ctx.restore()
}
function previewSection(u){
 const c=$('grooveSection')
 c.hidden=!u?.groove||!$('groove').value
 if(c.hidden)return
 const {w,d,kind}=u.groove,scale=Math.min(204/w,96/d,92/u.dia)
 const ctx=c.getContext('2d'),x=148-w*scale/2
 ctx.clearRect(0,0,c.width,c.height)
 ctx.fillStyle='#d4b894';ctx.fillRect(14,14,268,112)
 ctx.clearRect(x,14,w*scale,d*scale)
 ctx.beginPath();ctx.arc(148,14+d*scale/2,u.dia*scale/2,0,2*PI)
 ctx.fillStyle=u.dia>Math.min(w,d)?'#af3623':netColors[utilityKinds.indexOf(u.type)]
 ctx.fill()
 ctx.fillStyle='#173f36';ctx.font='24px system-ui'
 ctx.fillText((kind==='wall'?'墙槽':kind==='mixed'?'墙地槽':'地槽')+' · Ø'+u.dia,304,53)
 ctx.fillText(w+' × '+d+' mm',304,94)
}

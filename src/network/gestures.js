function netPixel(e){
 const r=netMap.getBoundingClientRect()
 return [(e.clientX-r.left)*netMap.width/r.width,(e.clientY-r.top)*netMap.height/r.height]
}
const netDist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
function pickNet(p){
 let hit,limit=13*netMap.width/netMap.clientWidth
 for(const {i,a,b} of netHits)for(const [end,q] of [a,b].entries()){
  if(q&&netDist(p,q)<=limit){limit=netDist(p,q);hit={i,end}}
 }
 if(hit)return hit
 for(const {i,a,b,part} of netLegs){
  const dx=b[0]-a[0],dy=b[1]-a[1]
  const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1)
  const gap=netDist(p,[a[0]+t*dx,a[1]+t*dy])
  if(gap<=limit){limit=gap;hit={i,end:-1,part}}
 }
 return hit
}
netMap.onpointerdown=e=>{
 if(netDrag||e.button!==0)return
 const p=netPixel(e),hit=!looking&&!continuing&&pickNet(p)
 if(hit&&hit.i!==+netList.value)loadNet(hit.i)
 if(hit&&hit.end>=0&&netInput(hit.end?'x2':'x').readOnly){
  $('netSaved').textContent='此端点自动跟随，请移动关联设备或脱离干线'
  return
 }
 if(hit&&hit.end<0&&inScene){
  const u=hit.part,a=projectNet(terminal(u,0)),b=projectNet(terminal(u,1))
  const f=clamp(netDist(p,a)/(netDist(a,b)||1),0,1)
  const d=netDepth(terminal(u,0)),e=netDepth(terminal(u,1))
  hit.height=u.z+(u.z2-u.z)*f*d/(e*(1-f)+f*d)
 }
 netMap.setPointerCapture(e.pointerId)
 netDrag={id:e.pointerId,p,hit,index:+netList.value,u:netDraft(),dirty:netDirty,yaw,pitch,moved:false}
}
function updateNet(e,finish){
 const t=netDrag
 if(!t||e.pointerId!==t.id)return
 const p=netPixel(e),{hit,u}=t
 if(netDist(p,t.p)>4*netMap.width/netMap.clientWidth)t.moved=true
 if(!finish&&!t.moved)return
 if(looking){
  yaw=t.yaw+(t.p[0]-p[0])*.002;pitch=clamp(t.pitch+(p[1]-t.p[1])*.002,-1.42,1.42)
  captureNet();previewNet(!finish);return
 }
 if(hit&&!t.moved){
  if(hit.end>=0)netEnd.value=hit.end?'2':''
  return
 }
 function locate(pixel,z){
  let q=worldNet(pixel,z),limit=11*netMap.width/netMap.clientWidth
  if(!e.altKey)for(const h of netHits){
   if(h.i===+netList.value||!compatibleFeed(u,h.u))continue
   for(const [k,r] of [h.a,h.b].entries())if(r&&netDist(pixel,r)<limit){
    limit=netDist(pixel,r);q=terminal(h.u,k)
   }
  }
  return q
 }
 const bad=()=>{
  if(finish)netMap.onpointercancel()
  $('netSaved').textContent='落点超出视野，请俯视或调整 Z 高度'
 }
 if(e.shiftKey&&hit&&hit.end>=0){
  const pt=terminal(u,hit.end)
  pt[2]=clamp(pt[2]+(t.p[1]-p[1])*3,-2000,5000)
  writePoint(hit.end,pt)
 }else if(hit?.end===-1){
  const z=hit.height??(u.z+u.z2)/2,a=worldNet(t.p,z),b=worldNet(p,z)
  if(!a||!b)return bad()
  for(const k of [0,1])writePoint(k,terminal(u,k).map((v,i)=>v+b[i]-a[i]))
 }else if(!hit&&t.moved&&!continuing&&pipeKind(u)){
  if(!t.newLine){
   if(dress.utilities?.[+netList.value]){
    nextLine(false);netInput('z2').value=u.z2
    loadRouting({...u,parent:undefined,watts:undefined})
   }
   t.newLine=true
  }
  const a=locate(t.p,u.z),b=locate(p,netInput('z2').valueAsNumber)
  if(!a||!b)return bad()
  writePoint(0,a);writePoint(1,b)
 }else{
  const end=hit?hit.end:+!!netEnd.value
  const q=locate(p,end?u.z2:u.z)
  if(!q)return bad()
  writePoint(end,q)
  if(finish&&!netEnd.disabled)netEnd.value=end?'':'2'
 }
 netDirty=true
 if(finish&&(t.moved||continuing))saveNet('apply')
 else{
  $('netSaved').textContent='预览中，尚未保存'
  previewNet(!finish)
 }
}
netMap.onpointermove=e=>updateNet(e,false)
netMap.onpointerup=e=>{
 if(e.pointerId!==netDrag?.id)return
 updateNet(e,true);netDrag=null
}
netMap.onpointercancel=()=>{
 if(!netDrag)return
 if(netDrag.newLine&&netDrag.index!==+netList.value)loadNet(netDrag.index)
 const {u,dirty}=netDrag
 writePoint(0,terminal(u,0))
 if(pipeKind(u))writePoint(1,terminal(u,1))
 netDirty=dirty;netDrag=null;previewNet()
}

function saveNet(action){
 const cuts=finishCuts()
 const before=copyState(),list=structuredClone(dress.utilities||[]),i=+netList.value
 if(action==='space'){
  for(const k of Object.keys(installDefaults))if(!netInput(k).reportValidity())return
  dress.install=netValues('netSpace')
 }else{
  if(action==='delete')list.splice(i,1)
  else list[i]=netDraft()
  for(const u of list)if(u.parent!=null){
   if(u.parent===i&&(action==='delete'||!compatibleFeed(u,list[i])))delete u.parent
   else if(action==='delete'&&u.parent>i)u.parent--
  }
  if(!validUtilities({utilities:list})){previewNet();$('netSaved').textContent='检查尺寸、坐标或回路名（用中文、字母、数字），最多 200 项';return}
  if(list.length)dress.utilities=list
  else delete dress.utilities
 }
 if(before!==copyState())checkpoint(before)
 const success=savePlan()
 if(inScene&&cuts!==finishCuts()){build();captureNet()}
 const message=success?'已保存到本地':'写入失败，请下载备份。'
 refresh()
 if(action==='space'){$('netSaved').textContent='安装余量 · '+message+(netDirty?'管线仍在预览中。':'');previewNet()}
 else loadNet(i,message)
 return success
}
$('netForm').onsubmit=e=>{e.preventDefault();saveNet('apply')}
$('netDelete').onclick=()=>saveNet('delete')
$('netSet').onclick=()=>saveNet('space')

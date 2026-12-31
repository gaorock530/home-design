function frame(){
 let r=destinations()[editRoom]?.[1]
 let box=r?[r[1]-320,r[2]-320,r[4]+320,r[5]+320]:[-80,-80,14130,10500]
 let w=board.clientWidth,h=board.clientHeight
 let scale=Math.min((w-18)/(box[2]-box[0]),(h-42)/(box[3]-box[1]))
 const {k,x,y}=planView(board)
 return {scale:scale*k,x:(w/2-(box[0]+box[2])/2*scale)*k+x*w,y:(h/2-10+(box[1]+box[3])/2*scale)*k+y*h}
}
function paintBoard(){
 if(!editing||!board.clientWidth||!board.clientHeight)return
 let d=Math.min(devicePixelRatio,2),w=Math.round(board.clientWidth*d),h=Math.round(board.clientHeight*d)
 if(board.width!==w||board.height!==h){board.width=w;board.height=h}
 let {scale:s,x,y}=projection=frame()
 pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,w,h)
 function rect(a,b,u,v,color,line,lw=1){
  let left=x+a*s,top=y-v*s,W=(u-a)*s,H=(v-b)*s
  if(color){pen.fillStyle=color;pen.fillRect(left,top,W,H)}
  if(line){pen.strokeStyle=line;pen.lineWidth=lw;pen.strokeRect(left,top,W,H)}
 }
 for(let [n,a,b,z,u,v,,m] of fixed){
  if(z<0&&!zoneKey(n))rect(a,b,u,v,surfaces[n]?surfaceLook(n).color:M.P[m])
 }
 function paintFoot(box,color,line,width=1){
  pen.save();pen.translate(x,y);pen.scale(s,-s);traceBox(pen,box)
  if(color){pen.fillStyle=color;pen.fill()}
  if(line){pen.strokeStyle=line;pen.lineWidth=width/s;pen.stroke()}
  pen.restore()
 }
 for(const box of fixed)if(box.patch)paintFoot(box,surfaceLook(box[0]).color)
 for(const box of fixed)if(box[7]===26)paintFoot(box,surfaceLook(box[0]).color)
 for(const box of M.B){
  if(box.owner||box.patch)continue
  const [n,a,b,z,u,v]=box
  if(z<0||z>=2000||n.startsWith('灯具/')||n.startsWith('房门/'))continue
  if(box.quad){paintFoot(box,n.startsWith('墙体/')?'#405650':'#81b6bf');continue}
  if(n.startsWith('墙体/'))rect(a,b,u,v,'#405650')
  else if(n.startsWith('玻璃/'))rect(a,b,u,v,'#81b6bf','#81b6bf')
  else if(!n.includes('移门'))rect(a,b,u,v,'#a1ada5','#87968e')
 }
 for(let {o,boxes} of [...placed].sort((a,b)=>+rug(b.o)-+rug(a.o))){
  if(!boxes.length)continue
  let [a,b,u,v]=foot(o)
  paintFoot(footprint(o),baseColor(o),'#827663')
  for(const box of boxes)paintFoot(box,M.P[box[7]],'#36251128',.6)
  if(o===focusPiece)paintFoot(footprint(o),'#1cb39930','#007b68',2.5)
  let label=o.type.replace('家具/',''),len=Math.min(12,(u-a)*s/label.length)
  if(!measurements.objectDims&&len>=8&&(v-b)*s>14){
   pen.font='600 '+len+'px system-ui';pen.textAlign='center';pen.textBaseline='middle'
   pen.fillStyle=o===focusPiece?'#075f50':'#ffffffda'
   let px=x+o.x*s,py=y-o.y*s
   pen.fillRect(px-len*label.length/2-2,py-8,len*label.length+4,16)
   pen.fillStyle=o===focusPiece?'white':'#283c36';pen.fillText(label,px,py)
  }
 }
 if(focusPiece){
  paintFoot(footprint(focusPiece),null,'#057665',2.5)
  for(const {p,id} of mountedObjects()){
   if(!id||!dependsOn(p,focusPiece))continue
   const m=p.mount,host=items[m.host],[a,b]=dimensions(host)
   const [u,v]=rotated(m.u*a,m.v*b,0,0,host.r*90)
   paintFoot(decorBox({...p,x:host.x+u,y:host.y+v},accessories.get(id)),'#e6ffefbd','#007b68',1.5)
  }
 }
 if(dress.utilities?.length){
  pen.save();pen.translate(x,y);pen.scale(s,-s)
  for(const line of dress.utilities)markUtility(pen,line,false)
  pen.restore()
 }
 const occupied=[]
 sizeLabels(pen,(a,b)=>[x+a*s,y-b*s],w/d,h/d,1,-1,occupied,focusPiece)
 if($('roomChecks').open){
  drawChecks()
  if(focusPiece&&!probe){
   pen.save()
   const ruler=dimensionLayer(pen,w/d,h/d,1,occupied,false)
   for(const gap of wallDistances(focusPiece)){
    if(!gap.from||gap.gap<.01)continue
    const project=([a,b])=>[x+a*s,y-b*s],label=()=>{}
    label.gap=gap.label+' '+gapMM(gap.gap)+' mm'
    ;[12,-12,34,-34].some(k=>ruler.span(project(gap.from),project(gap.to),gap.gap,k,false,label))
   }
   pen.restore()
  }
 }
 pen.fillStyle='#36544e';pen.font='12px system-ui';pen.textAlign='left';pen.fillText('↑ 北',12,17)
}
$('hideTones').innerHTML=hides.map((c,i)=>'<button style="flex:1;padding:5px 0;background:'+c+';color:'+(i===0||i===4?'white':'#282522')+'" data-hide="'+i+'">'+(i+1)+'号色</button>').join('')
$('hideTones').onclick=e=>{let i=e.target.dataset.hide;if(i!=null)edit(o=>{o.tint=hides[i];o.mat=3})}
function info(){
 let o=focusPiece
 if(o){
  const h=dimensions(o)[2]
  $('pieceSize').textContent=dimensions(o).map(mm).join(' × ')+' mm　'+ +(o.r*90).toFixed(4)+'°'+
   (o.type===studyDesk&&h>=1490&&h<=1700?' · 桌高 '+mm(h-850)+' mm':o.type===studyChair&&h>=790&&h<=990?' · 座高 '+mm(h-440)+' mm':'')+
   (o.type===gaming&&h>=1190&&h<=1270?' · 座高 '+mm(h-750)+' mm':'')
 }
 $('wallGaps').textContent=o?gapSummary(o):''
 $('fitNotice').textContent=fitWarning(o)||(dress.utilities?.length?'未发现安装干涉':'未录入管线，点击上方设置')
 $('editStatus').textContent=hoverMsg||(o?'中心坐标 '+Math.round(o.x)+' / '+Math.round(o.y)+' mm · '+(o.lift?'台面 '+mm(o.lift)+' mm':wallAppliance(o.type)?'底高 '+mm(elevation(o))+' mm':elevation(o)?'地毯上':'落地'):'从下方目录添加家具')
}
function refresh(msg='',moved=false){
 if(studio&&directNet){applyPieces();return}
 hoverMsg=msg
 applyPieces()
 let o=focusPiece
 syncItemMount(o)
 $('resizePiece').textContent=cabinetTypes[o?.type]?'设计分格与尺寸':wallAppliance(o?.type)?'调整墙面与高度':'编辑尺寸与材质'
 stripControls($('boardStrip'),o)
 $('undoPiece').disabled=!undo.length;$('redoPiece').disabled=!redo.length
 if(moved){
  let option=$('pieceList').selectedOptions[0],label=pieceName(o)
  if(option.textContent!==label)option.textContent=label
  syncPlace('move',o);info();queueBoard();return
 }
 serviceOptions()
 $('deletePiece').textContent=o?deleteLabel(o):'删除'
 $('pieceList').innerHTML=items.map((q,i)=>'<option value="'+i+'">'+pieceName(q)+'</option>').join('')
 $('pieceList').value=String(items.indexOf(o))
 for(let id of ['moveDegrees','moveAngle','moveRoom','placePiece','resizePiece','spinPiece','copyPiece','deletePiece','clearPiece','finishPiece','tintPiece','moveLeft','moveRight','moveUp','moveDown'])$(id).disabled=!o
 $('pieceSize').textContent=o?'':'在图上点击家具，或从列表选择'
 $('hideCard').hidden=o?.type!=='沙发'
 showProductSpec('productSpec',o?.type)
 if(o){syncPlace('move',o);$('tintPiece').value=baseColor(o);$('finishPiece').selectedIndex=o.mat}
 info();paintBoard()
}
function syncItemMount(o){
 $('itemLine').hidden=!o
 if(!o)return
 const n=mountedObjects().filter(({p})=>dependsOn(p,o)).length
 $('itemMount').textContent=(o.group?'组 '+o.group+' · ':'')+mountLabel(o.mount)+(n?' · 承托 '+n+' 件':'')
 $('itemLine').toggleAttribute('data-lost',!!o.mount?.lost)
 $('attachItem').textContent=o.mount&&!o.mount.lost?'解除关联':'吸附关联'
}
$('attachItem').onclick=()=>edit(o=>{
 if(o.mount&&!o.mount.lost){
  delete o.mount;hoverMsg='已解除关联，保留当前位置';return
 }
 const fit=furnitureSeat(o,o.x,o.y,true,obstacleList(o))
 if(fit.issue){refresh(fit.issue);return}
 moveFurniture(o,fit.candidate);hoverMsg=mountLabel(o.mount)
})
function restore(from,to){
 if(!from.length||gesture)return
 const index=items.indexOf(focusPiece),before=copyState()
 restoreObjects(from.at(-1))
 const issue=followSurfaces()
 if(issue){
  restoreObjects(before);focusPiece=items[index]
  if(batch.open)batchPanel(issue,true)
  else refresh(issue+'，无法恢复')
  return
 }
 to.push(before);from.pop()
 if(items[index]&&items[index].type===focusPiece?.type)focusPiece=items[index]
 else focusPiece=items.find(o=>roomOf(o)===editRoom&&!rug(o))||items[0]
 if(editor.open){
  if(focusPiece)followRoom(focusPiece)
  refresh()
 }
 const saved=savePlan()
 if(batch.open){
  if(libraryPanel.open)refreshDecor('')
  if(active)build();else draw()
  editPath=[];selection.clear();batchPanel(saved?'已恢复并保存':'已恢复，保存失败，请备份')
 }
}
function edit(fn,moved=false){
 if(!focusPiece||gesture)return
 let before=copyState();hoverMsg="";fn(focusPiece)
 if(before!==copyState()){
  const error=confirmMove(before)
  if(!error)savePlan()
  refresh(error||hoverMsg,moved&&!error)
 }
 else if(moved)info()
}
// Leave unedited v1 plans and all their original item indices intact.

updateMaterials=(colorOnly=false)=>{
 if(colorOnly&&(fineSet&&bundles.set.asset||fineRoom&&bundles.room.asset))colorOnly=false
 if(colorOnly){
  setFinishes(basePalette);applyPieces();draw()
 }else palette(theme)
 savePlan();finishRows()
 if(active){if(colorOnly)recolor();else build()}
}
$('matWalk').onclick=$('matPlan').onclick=()=>{
 release();$('opts').hidden=true
 $('finishes').hidden=!$('finishes').hidden
 if(!$('finishes').hidden)finishRows()
}
$('matClose').onclick=$('matDone').onclick=()=>{$('finishes').hidden=true}
$('matReset').onclick=()=>{
 if(finishes.some(([,id])=>pref['spec'+id]||pref['checked'+id])&&!confirm('恢复默认材料将清除已填写的型号和核样记录。继续吗？'))return
 pref={};updateMaterials();requestMaps()
}
$('showRug').onchange=e=>{const state=copyState(),old=pref.hideRug
 pref.hideRug=!e.target.checked
 const error=followSurfaces()
 if(error){
  pref.hideRug=old;restoreObjects(state);e.target.checked=!old
  storageStatus(error+'，地毯状态未更改。',true);return
 }
 savePlan();applyPieces();if(active)build();else draw()}
for(let key of ['wetW','wetH','wetP'])$(key).onchange=e=>{
 let el=e.target
 if(el.value!=='')pref[key]=clamp(Math.round(+el.value),+el.min,+el.max)
 updateMaterials()
}
$('matCSV').onclick=()=>{
 let rows=[['楼层','区域或部位','材料','规格 mm','颜色参考','备注','品牌 / 型号 / 色号','实物核样']]
 for(let [name,id,opts] of finishes){
  let [label,,size]=opts[choice(id)]||['跟随'+styleNames[theme]]
  rows.push(['2楼',name,label+(pref['color'+id]?'（自定义色）':''),size?tileSize(id)+' × '+tileSize(id,'Y'):'',M.P[id],
   id===25?'两处淋浴区除外，含厨卫干区和阳台':id===26?'暂估主卫 '+(pref.wetW??1000)+' × '+(pref.wetH??850)+' mm，公卫 1476 × '+(pref.wetP??900)+' mm':'',
   pref['spec'+id]||'',pref['checked'+id]?'已核样':'待核样'])
 }
 for(let [key,value] of Object.entries(surfaces)){
  if(!surfaceCatalog.has(key)||zoneMode()&&surfaceCatalog.get(key).id===25&&!zoneKey(key))continue
  const {label,id}=surfaceCatalog.get(key),look=surfaceLook(key)
  rows.push(['2楼',label,surfaceOptions(id)[value.index]?.[0]||'自定义色',look.pitch?look.pitch+' × '+look.pitchY:'',look.color,'局部覆盖','','待核样'])
 }
 for(const [i,[label]] of patterns.entries()){
  const p=patternAt(i)
  if(i===0&&plainTile()){rows.push(['2楼','地砖纹理','素面柔光','','','保留铺砖分缝','','']);continue}
  rows.push(['2楼',label+'纹理',p.name,p.width+' × '+p.height,'','纹理覆盖范围','',''])
 }
 function csvCell(value){
  let s=String(value)
  if(/^\s*[=+@-]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
 }
 let link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 link.download='天穹-2楼装修材料清单.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function kidChanged(){
 let kids=['儿童床','儿童移门柜','学习桌','床尾书格','儿童书椅']
 return kids.some(type=>{
  let a=items.filter(q=>q.type===type),k=kit.get(type)
  return a.length!==1||a[0].size||a[0].x!==k.x||a[0].r!==0||a[0].y!==k.y-(type==='儿童书椅'&&chairOut?420:0)
 })||items.some(o=>getRoom(o.x,o.y)===2&&!kids.includes(o.type))
}
function showChair(){
 let chair=items.find(o=>o.type==='儿童书椅')
 chairOut=!!chair&&chair.y===kit.get('儿童书椅').y-420
 if(kidChanged()){
  $('kidState').textContent='此图为初始方案。当前摆放已更改，请在家具布置中查看和调整。'
  $('kidToggle').textContent='查看当前布置'
  return
 }
 $('kidSeat').style.transform=chairOut?'translateY(420px)':'none'
 $('kidToggle').textContent=chairOut?'收回书椅':'拉出书椅'
 $('kidState').textContent=chairOut?'书椅拉出 420 mm，床和椅子之间剩约 615 mm，衣柜前仍可站立取衣。':'书椅收进桌下，床侧和衣柜之间约 1015 mm，桌前留出活动空间。'
}
$('kidPlan').onclick=$('kidBtn').onclick=()=>{release();showChair();$('kidLayout').showModal()}
$('kidClose').onclick=()=>$('kidLayout').close()
$('kidToggle').onclick=()=>{
 if(kidChanged()){$('kidLayout').close();openLayout();pickZone(2);return}
 let seat=items.find(q=>q.type==='儿童书椅'),before=copyState(),target=seat.y+(chairOut?420:-420)
 let obs=obstacleList(seat),previous=seat.y
 slide(seat,'y',target-seat.y,obs)
 if(Math.abs(seat.y-target)>.01){seat.y=previous;$('kidState').textContent='书椅移动受阻，请先清空椅子前后。';return}
 if(seat.mount)seat.mount={kind:'floor'}
 const error=confirmMove(before)
 if(error){$('kidState').textContent=error;return}
 savePlan();applyPieces();showChair()
 if(active){build();if(!free(X,Y))go(4)}else draw()
}
$('kidGo').onclick=()=>{
 $('kidLayout').close()
 if(!$('fur').checked){$('fur').checked=$('wf').checked=true;savePlan();if(active)build()}
 if(!active)$('enter').onclick()
 go(4)
}
// Floor-constrained editor. Sweep each solid along each axis before accepting a move.

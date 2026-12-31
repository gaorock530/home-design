function openBranch(name){
 $('branches').open=true
 $('branchName').value=name
 changeBranch({target:$('branchName')})
 if(!$('branchEdit').querySelector('input:invalid'))$('branchName').focus()
}
function refreshStudy(){
 const board=boardReport(study.circuits,study.rules)
 $('boardStatus').textContent=[board.text,...board.alerts].join(' · ')
 projectBudget()
 $('circuitSummary').replaceChildren(...study.circuits.map(g=>{
  const box=document.createElement('article'),title=document.createElement(g.name==='未分回路'?'b':'button'),alert=document.createElement('small')
  if(title.tagName==='BUTTON'){
   title.type='button'
   title.title='编辑此回路保护与线径'
   title.onclick=()=>openBranch(g.name)
  }
  title.textContent=g.name+' · '+(g.missing?'已填 ':'')+g.watts+' W · '+g.current.toFixed(2)+' A'
  if(title.tagName==='BUTTON')title.textContent+=' · 设置'
  alert.textContent=g.alerts.join(' · ')
  box.append(title,document.createElement('br'),wireSummary(g),document.createElement('br'),protection(g.spec).join(' + ')||'保护器待核',alert)
  return box
 }))
 $('houseIssueCount').textContent=study.warnings.length+' 项待复核'
 $('houseWarnings').replaceChildren(...study.warnings.map(w=>{
  const i=study.lines[w.i]?.auto?w.i:w.other
  const branch=w.branch&&w.branch!=='未分回路'
  const row=document.createElement(study.lines[i]?.auto||branch||w.panel?'button':'div')
  if(row.tagName==='BUTTON'){
   row.type='button'
   row.onclick=()=>{
    $('houseIssues').open=false
    if(branch)openBranch(w.branch)
    else if(w.panel){$('panelSettings').open=true;$('boardWays').focus()}
    else{selectRoute(i);$('repairRun').focus()}
   }
  }
  row.textContent=w.text
  return row
 }))
}
function studyMap(){
 const layer=$('houseLayer').value
 if(!study)return
 const index=$('repairIndex').value
 $('houseMap').replaceChildren(sheetDrawing(study,layer,index===''?null:+index))
 planView($('houseMap')).refresh?.()
 const u=study.lines[index]
 $('lineInfo').textContent=u?'#'+(+index+1)+' · '+u.type+' Ø'+u.dia+' · Z '+Math.round(u.z)+' → '+Math.round(u.z2)+' mm · '+(pieces(u).reduce((n,v)=>n+distance3(terminal(v,0),terminal(v,1)),0)/1000).toFixed(2)+' m':'尺寸为水平投影 mm · 点图中编号局部重排'
 $('houseLegend').replaceChildren(...utilityKinds.filter(t=>!layer||trade(t)===layer).map(type=>{
  const key=document.createElement('span')
  key.style.borderColor=netColors[utilityKinds.indexOf(type)];key.textContent=type
  return key
 }))
}
function studyPreview(generate){
 studyInvalid=true
 $('houseMessage').textContent=''
 const invalid=whole.querySelector('input:invalid')
 if(invalid){invalid.closest('details').open=true;invalid.reportValidity();return}
 const rules=readRules()
 if(!validUtilities({engineering:rules})){
  $('houseMessage').textContent='请检查输入范围，坡度下限不能大于上限。'
  return
 }
 try{
  const next=designDraft(rules,generate)
  if(study){
   next.dress.prices=study.dress.prices
   // Manual records retain their order. Generated records may move after
   // the fixed prefix, so match them by fixture or lamp, not array index.
   function key(u,i){
    if(!u.house)return 'm'+i
    return u.link?'d'+u.link.host:'p'+terminal(u,1)
   }
   const edits=new Map()
   study.lines.forEach((u,i)=>{if(electrical(u))edits.set(key(u,i),u.watts)})
   next.lines.forEach((u,i)=>{
    if(!electrical(u)||!edits.has(key(u,i)))return
    const watts=edits.get(key(u,i))
    if(watts==null)delete u.watts
    else u.watts=watts
   })
   Object.assign(next,reviewPower(next))
  }
  study=next;studyInvalid=false
  beforeRepair=null;$('repairBack').hidden=true;$('repairStatus').textContent=''
  chooseCircuit();repairMenu()
 }catch(e){$('houseMessage').textContent=e.message;return}
 $('houseCount').textContent=generate?'试排 '+(study.lines.length-study.fixed)+' 条 · 保留 '+study.fixed+' 项':'当前方案 · '+study.lines.length+' 项'
 $('houseHelp').textContent=generate?'预览未保存。点待复核项定位管线或回路，示例接口需复尺。':'点待复核项定位管线或回路。试排全屋会更新自动线，保留手绘线。'
 $('loadRows').replaceChildren()
 for(const [i,u] of study.lines.entries())if(electrical(u)&&!(u.house&&u.parent!=null&&!pipeKind(study.lines[u.parent]))){
  const f=inputNumber('#'+(i+1)+' '+(u.link?.name||u.type)+' · '+(u.circuit||'未分回路'),'watts_'+i,u.watts,0,1e6)
  $('loadRows').append(f)
  const field=f.lastChild
  field.oninput=()=>{
   if(!field.validity.valid)return
   if(field.value==='')delete u.watts
   else u.watts=field.valueAsNumber
   Object.assign(study,reviewPower(study));refreshStudy()
  }
 }
 $('loads').hidden=!$('loadRows').childElementCount
 studyMap();refreshStudy()
}
function reviewPower(s){
 const circuits=circuitLoads(s.lines,s.rules)
 return {circuits,warnings:[...s.warnings.filter(w=>!w.power),...powerWarnings(circuits,s.rules)]}
}
function powerWarnings(circuits,rules){
 const panel=boardReport(circuits,rules)
 const alerts=circuits.filter(g=>g.alerts.length).map(g=>({power:true,branch:g.name,text:g.name+' · '+g.alerts.join('、')}))
 if(panel.alerts.length)alerts.push({power:true,panel:true,text:panel.text+' · '+panel.alerts.join('、')})
 return alerts
}
$('houseOpen').onclick=()=>{
 if(netDirty){$('netSaved').textContent='请先保存或取消当前修改';$('netSaved').scrollIntoView({block:'center'});return}
 study=null
 $('repairIndex').replaceChildren()
 fillRules(dress.engineering||engineeringDefaults)
 $('houseLayer').value=''
 for(const box of whole.querySelectorAll('details'))box.open=false
 for(const col of whole.querySelectorAll('section,.wholePlan'))col.scrollTop=0
 whole.showModal()
 studyPreview(!dress.utilities?.length)
 whole.scrollTop=0
}
$('houseMap').onclick=e=>{
 if(e.target.hasAttribute('data-route'))selectRoute(e.target.dataset.route)
}
$('houseLayer').onchange=()=>{
 $('repairIndex').value=''
 selectRoute('')
}
$('wholeForm').onchange=e=>{
 if(e.target.closest('#branches')){changeBranch(e);return}
 if(e.target.closest('#loadRows,#projectPrices,#repairTools')||e.target.id==='houseLayer')return
 if(!e.target.validity.valid||whole.querySelector('input:invalid'))return
 if(e.target.closest('#powerRules,#capacities,#boardInputs,#lossInput')){
  recalculate()
  if(e.target.closest('#powerRules,#capacities'))branchControls(study.rules)
  return
 }
 const reroute=e.target.closest('#ports')||['wholeMode','wholeSlot'].includes(e.target.id)
 studyPreview(!study||study.generate||!!reroute)
}
$('houseClose').onclick=()=>whole.close()
whole.onclose=()=>{study=null}
$('houseGenerate').onclick=()=>studyPreview(true)
function readyStudy(){
 if(busyRepair)return false
 const bad=$('wholeForm').querySelector('input:invalid')
 if(bad){bad.closest('details').open=true;bad.reportValidity();return false}
 if(studyInvalid||!study||JSON.stringify(study.rules)!==JSON.stringify(readRules())){
  $('houseMessage').textContent='参数已变化或无效，请检查后重新试排。'
  return false
 }
 return true
}
$('wholeForm').noValidate=true
$('wholeForm').onsubmit=e=>{
 e.preventDefault()
 if(!readyStudy())return
 const before=copyState(),oldItems=items,oldDress=dress
 items=study.items;dress=study.dress
 applyPieces()
 if(!validPlan(snapshot())||!savePlan()){
  items=oldItems;dress=oldDress;applyPieces();routeKey=''
  $('houseMessage').textContent='无法写入本地，请检查方案、存储空间及其他标签页。'
  return
 }
 if(before!==copyState())checkpoint(before)
 whole.close()
 if(inScene){build();captureNet()}
 refresh();fillNetHosts();loadNet(0,'全屋设置已保存，可撤销')
}

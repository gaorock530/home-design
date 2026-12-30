let study,studyInvalid
function inputNumber(label,id,value,min,max,required=false){
 const control=document.createElement('input'),field=document.createElement('label')
 Object.assign(control,{type:'number',step:'any',min,max,required,id,value:value??'',placeholder:'待填'})
 field.textContent=label;field.append(control)
 return field
}
function readRules(){
 const v=structuredClone(engineeringDefaults)
 const number=id=>$(id).value===''?null:$(id).valueAsNumber
 v.mode=$('wholeMode').value;v.slot=$('wholeSlot').value
 for(const k of ['minFall','maxFall','wallLimit','floorLimit','voltage','pf','drop','breaker'])v[k]=number('rule_'+k)
 v.sources=v.sources.map((p,i)=>p.map((_,j)=>number('port_'+i+'_'+j)))
 v.amps=sections.map((_,i)=>number('amp_'+i))
 v.board={name:$('boardTitle').value.trim(),ways:number('boardWays'),main:number('boardMain'),margin:number('boardMargin')}
 v.branches=customBranches
 return v
}
function fillRules(v){
 customBranches=structuredClone(v.branches||[])
 const b=v.board||boxDefaults
 const label=document.createElement('label'),name=document.createElement('input')
 label.textContent='配电箱编号';label.append(name)
 Object.assign(name,{id:'boardTitle',pattern:'.*\\S.*',maxLength:24,required:true,value:b.name})
 $('boardInputs').replaceChildren(label,inputNumber('出线容量 · 路','boardWays',b.ways,1,500),inputNumber('总开关 A','boardMain',b.main,.01,1000))
 $('boardWays').step=1
 $('lossInput').replaceChildren(inputNumber('管材与导线损耗 %','boardMargin',b.margin,0,100,true))
 $('wholeMode').value=v.mode;$('wholeSlot').value=v.slot
 $('ports').replaceChildren(...v.sources.map((p,i)=>{
  const row=document.createElement('div')
  row.textContent=['入水','下水','排污','燃气','配电箱'][i]
  for(const [j,n] of p.entries()){
   const field=inputNumber('XYZ'[j],'port_'+i+'_'+j,n,-2000,[16000,13000,5000][j],true)
   field.lastChild.setAttribute('aria-label',row.firstChild.textContent+' '+'XYZ'[j])
   row.append(field)
  }
  return row
 }))
 for(const [id,fields] of [
  ['limits',[['minFall','坡度下限 ‰'],['maxFall','坡度上限 ‰'],['wallLimit','允许墙槽深 mm'],['floorLimit','允许地槽深 mm']]],
  ['powerRules',[['voltage','相电压 V',1,500],['pf','功率因数',.01,1],['drop','允许压降 %',.01,100],['breaker','保护额定值 A',.01,1000]]]
 ])$(id).replaceChildren(...fields.map(([k,name,min=0,max=1000])=>inputNumber(name,'rule_'+k,v[k],min,max,id==='powerRules'&&k!=='breaker')))
 $('capacities').replaceChildren(...sections.map((s,i)=>inputNumber(s+' mm²','amp_'+i,v.amps[i],0,1000)))
}
function wireSummary(g){
 const size=g.area||g.minimum
 return !size?'截面待核':(g.area?'候选 ':'仅压降 ')+size+' mm² · 等效实心直径 '+g.diameter.toFixed(2)+' mm · 压降 '+g.loss.toFixed(2)+'%'
}
function projectBudget(){
 const entries=materials(takeoff(study.lines),study.circuits,study.rules)
 const prices=study.dress.prices??={}
 const total=()=>$('projectCost').textContent=quoteLines(entries,prices).total
 $('projectPrices').replaceChildren(...entries.map(({name,quantity,unit},i)=>{
  const label=materialLabel(name)+' · '+(unit==='m'?quantity.toFixed(3):quantity)+' '+unit
  const field=inputNumber(label,'unit_'+i,prices[name],0,1e7)
  const input=field.lastChild
  input.step='.01'
  input.placeholder='待报价'
  input.oninput=()=>{
   if(!input.validity.valid)return
   if(input.value==='')delete prices[name]
   else prices[name]=input.valueAsNumber
   total()
  }
  return field
 }))
 total()
}
let customBranches=[],beforeRepair,busyRepair=false
function branchControls(rules){
 const selector=$('branchName'),name=selector.value,host=$('branchEdit')
 if(!name){host.replaceChildren();return}
 host.dataset.name=name
 const b=branchSpec(rules,name)
 function choice(key,label,values){
  const el=document.createElement('select'),field=document.createElement('label')
  el.id='branch_'+key
  el.replaceChildren(...values.map(v=>new Option(v,v)))
  el.value=b[key];field.textContent=label;field.append(el)
  return field
 }
 const number=(key,label,min,max,required=false)=>inputNumber(label,'branch_'+key,b[key],min,max,required)
 host.replaceChildren(
  choice('device','保护器',protectionTypes),number('breaker','额定电流 A',.01,1000),
  choice('curve','脱扣曲线',['待核','B','C','D']),number('leak','漏电动作 mA',.01,1000),
  choice('type','漏电类型',rcdTypes),number('rccb','独立漏保额定 A',.01,1000),
  number('voltage','相电压 V',1,500,true),
  number('pf','功率因数',.01,1,true),number('drop','允许压降 %',.01,100,true),
  ...sections.map((n,i)=>inputNumber(n+' mm² · A','limit_'+i,b.amps[i],0,1000)))
 toggleLeak()
 $('inheritBranch').disabled=!customBranches.some(c=>c.name===name)
}
function toggleLeak(){
 $('branch_rccb').disabled=$('branch_device').value!=='MCB+RCCB'
 const disabled=!hasLeak({device:$('branch_device').value})
 for(const id of ['branch_type','branch_leak'])$(id).disabled=disabled
}
function chooseCircuit(){
 const el=$('branchName'),last=el.value
 const names=study.circuits.map(g=>g.name).filter(s=>s!=='未分回路')
 $('branches').hidden=!names.length
 el.replaceChildren(...names.map(s=>new Option(s,s)))
 if(names.includes(last))el.value=last
 branchControls(study.rules)
}
function recalculate(){
 const rules=readRules()
 if(!study||studyInvalid||!validUtilities({engineering:rules}))return
 study.dress.engineering=study.rules=rules
 Object.assign(study,reviewPower(study));refreshStudy()
}
function changeBranch(e){
 const name=$('branchName').value
 if(e.target.id==='branchName'){
  const bad=$('branchEdit').querySelector('input:invalid')
  if(bad){$('branchName').value=$('branchEdit').dataset.name;bad.reportValidity();return}
  branchControls(study.rules);return
 }
 if(e.target.id==='branch_device')toggleLeak()
 if(e.target.id!=='inheritBranch'&&$('branchEdit').querySelector('input:invalid'))return
 const spec={name}
 const val=input=>input.value===''?null:input.valueAsNumber
 for(const el of $('branchEdit').querySelectorAll('[id^="branch_"]'))
  spec[el.id.slice(7)]=el.tagName==='SELECT'?el.value:val(el)
 spec.amps=sections.map((_,i)=>val($('limit_'+i)))
 customBranches=customBranches.filter(b=>b.name!==name)
 if(e.target.id!=='inheritBranch')customBranches.push(spec)
 recalculate()
 if(e.target.id==='inheritBranch')branchControls(study.rules)
 else $('inheritBranch').disabled=false
}
$('inheritBranch').onclick=changeBranch
function selectRoute(i){
 const select=$('repairIndex')
 select.value=String(i)
 if(select.value!=='')$('houseLayer').value=trade(study.lines[i].type)
 $('repairRun').textContent=select.value===''?'修复冲突':'局部重排'
 studyMap()
}
function repairMenu(){
 const select=$('repairIndex'),last=select.value
 select.replaceChildren(new Option('全部自动线路',''))
 for(const [i,u] of study.lines.entries())if(u.auto)
  select.append(new Option('#'+(i+1)+' '+u.type+' · '+(u.link?.name||u.circuit||'管段'),i))
 if(last)select.value=last
 $('repairRun').disabled=select.options.length<2
 $('repairRun').textContent=select.value===''?'修复冲突':'局部重排'
}
function swapRoutes(lines){
 // Retain the objects bound to wattage fields, even on undo.
 for(const [i,v] of lines.entries()){
  const u=study.lines[i]
  if(v===u)continue
  for(const key of ['local','track','moreTracks','via'])delete u[key]
  const watts=u.watts
  Object.assign(u,v)
  if(watts==null)delete u.watts
  else u.watts=watts
 }
 Object.assign(study,inDraft(study,()=>designReview(study.lines,study.rules)))
 refreshStudy();studyMap()
}
$('repairIndex').onchange=e=>selectRoute(e.target.value)
$('repairBack').onclick=()=>{
 swapRoutes(beforeRepair)
 beforeRepair=null
 $('repairBack').hidden=true
 $('repairStatus').textContent='已撤回本次修复'
}
$('repairRun').onclick=async()=>{
 if(!readyStudy())return
 const draft=study,all=$('repairIndex').value==='',output=$('repairStatus')
 const busy=on=>{
  busyRepair=on
  for(const el of whole.querySelectorAll('.wholeBody,footer'))el.inert=on
 }
 busy(true)
 try{
  let lines=study.lines,issues=inDraft(draft,()=>pathIssues(lines,draft.rules))
  const original=draft.warnings.length,changed=[]
  const candidates=all?lines.map((u,i)=>i).filter(i=>lines[i].auto&&issues.some(w=>w.i===i||w.other===i)):[+$('repairIndex').value]
  for(const [k,i] of candidates.entries()){
   if(all&&!issues.some(w=>w.i===i||w.other===i))continue
   output.textContent='检查 #'+(i+1)+' · '+(k+1)+' / '+candidates.length
   await new Promise(resolve=>setTimeout(resolve,0))
   if(!whole.open||study!==draft)return
   const next=inDraft(draft,()=>repairTarget(lines,i,issues,draft.rules,all))
   if(next){lines=next.lines;issues=next.issues;changed.push(i+1)}
  }
  if(!changed.length){output.textContent='未找到可改善的替代路径，已保留原线。';return}
  beforeRepair=structuredClone(draft.lines)
  swapRoutes(lines)
  $('repairBack').hidden=false
  output.textContent='已试改 #'+changed.join('、')+' · 待复核 '+original+' → '+draft.warnings.length+'，应用后保存'
 }catch(e){output.textContent='重排失败 · '+e.message}
 finally{busy(false)}
}

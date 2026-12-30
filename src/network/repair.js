function routeEnvironment(){
 const walls=routeWalls(),blocks=walls.slice()
 for(const o of routeUnits()){
  const box=footprint(o)
  box[3]=elevation(o);box[6]+=box[3]
  blocks.push([box,o,...dimensions(o).slice(0,2)])
 }
 return {walls,blocks}
}
// Replay the ordinary plan first so a saved local bypass cannot influence
// unrelated paths. A moved terminal invalidates its former bypass.
function restoreBypasses(lines,saved,env){
 const changed=new Set()
 for(const [i,u] of lines.entries()){
  if(!u.auto)continue
  const prev=saved.get(i)
  if(changed.has(u.parent))setTerminal(u,0,branchPoint(lines[u.parent],terminal(u,1)))
  if(prev&&prev.parent===u.parent&&[0,1].every(k=>distance3(terminal(prev,k),terminal(u,k))<.01)){
   lines[i]=prev
   changed.add(i)
  }else if(changed.has(u.parent)){
   const prior=lines.slice(0,i).filter(pipeKind)
   const path=u.mode?acrossRooms(u,env,prior):autoPath(u,env,prior)
   u.via=gradeRoute(u,path).slice(1,-1)
   changed.add(i)
  }
 }
}
function inDraft(data,fn){
 const original={items,dress}
 try{items=data.items;dress=data.dress;return fn()}
 finally{items=original.items;dress=original.dress}
}
function pathIssues(lines,rules,scope){
 const issues=routeChecks(lines,rules,scope)
 for(const check of installChecks(lines,undefined,scope)){
  for(const detail of check.conflicts)issues.push({i:detail.index,text:check.o.type+' · '+detail.text,host:check.host})
 }
 return issues
}
function repairTarget(lines,index,issues,rules,strict){
 const u=lines[index]
 if(!u?.auto||!pipeKind(u))return
 const moving=new Set([index])
 for(const [i,v] of lines.entries())if(moving.has(v.parent))moving.add(i)
 const obstacles=lines.filter((v,i)=>pipeKind(v)&&!moving.has(i))
 const env=routeEnvironment()
 const levels=[null]
 // Preserve sloped beds and groove geometry. Only free runs may change level.
 if(!drainage(u)&&!u.groove){
  const shift=Math.ceil(u.dia+Math.max(50,...obstacles.map(v=>v.dia)))
  for(const h of [u.z+shift,u.z-shift,u.z2])if(h>u.dia/2&&h<2800-u.dia/2&&!levels.includes(h))levels.push(h)
 }
 const code=w=>[w.host,w.i,w.text].join('|')
 const existing=new Set(issues.map(code))
 const unchanged=issues.filter(w=>!w.connection&&!moving.has(w.i)&&!moving.has(w.other))
 let best
 for(const h of levels){
  const trial=lines.slice(),prior=obstacles.slice()
  for(const i of moving){
   const v=trial[i]=structuredClone(lines[i])
   if(i!==index)setTerminal(v,0,branchPoint(trial[v.parent],terminal(v,1)))
   const path=acrossRooms(v,env,prior,i===index?h:null)
   v.via=gradeRoute(v,path).slice(1,-1)
   v.local=true
   prior.push(v)
  }
  if([...moving].some(i=>[0,1].some(k=>(k||i===index)&&distance3(terminal(lines[i],k),terminal(trial[i],k))>.01)))continue
  if(!validUtilities({utilities:trial})||JSON.stringify(pipePoints(u))===JSON.stringify(pipePoints(trial[index])))continue
  const checks=unchanged.concat(pathIssues(trial,rules,moving))
  if(checks.length>issues.length||strict&&checks.length===issues.length||checks.some(w=>!existing.has(code(w))))continue
  const length=pieces(trial[index]).reduce((n,v)=>n+distance3(terminal(v,0),terminal(v,1)),0)
  if(!best||checks.length<best.issues.length||checks.length===best.issues.length&&length<best.length)
   best={lines:trial,issues:checks,length}
  if(!checks.some(w=>w.i===index||w.other===index))break
 }
 return best
}



function planNetwork(lines,first=0){
 if(!lines.some(u=>u.auto))return
 const {walls,blocks}=routeEnvironment()
 const saved=new Map()
 const prior=lines.filter(u=>pipeKind(u)&&!u.auto)
 for(const [i,u] of lines.entries())if(u.auto){
  if(i<first){prior.push(u);continue}
  if(u.local){saved.set(i,structuredClone(u));delete u.local}
  if(u.link){
   const target=joint(u).target.map((v,i)=>clamp(Math.round(v),-2000,[16000,13000,5000][i]))
   setTerminal(u,u.link.end,target)
  }
  // Tie the next fixture into a closer upstream run when possible.
  // Gravity drains retain their independent outlet and fall.
  if(u.house&&dress.engineering&&!drainage(u)&&(u.parent==null||pipeKind(lines[u.parent]))){
   const port=dress.engineering.sources[supplyTypes.indexOf(u.type)],target=terminal(u,1)
   let best=distance3(port,target)
   delete u.parent
   setTerminal(u,0,port)
   for(let j=0;j<i;j++){
    const v=lines[j]
    if(!v.house||!compatibleFeed(u,v)||v.link?.end===0||v.parent!=null&&!pipeKind(lines[v.parent]))continue
    const gap=distance3(branchPoint(v,target),target)
    if(gap>=1&&gap<best){best=gap;u.parent=j}
   }
  }
  if(u.parent!=null)setTerminal(u,0,branchPoint(lines[u.parent],terminal(u,1)))
  const path=u.mode?acrossRooms(u,{walls,blocks},prior):autoPath(u,{walls,blocks},prior)
  u.via=gradeRoute(u,path).slice(1,-1)
  prior.push(u)
 }
 if(saved.size)restoreBypasses(lines,saved,{walls,blocks})
}

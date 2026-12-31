const batch=$('batch'),batchMap=$('batchMap')
let selection=new Set(),batchDrag=null
function batchRows(){
 const rows=items.map((p,i)=>{
  const box=footprint(p),z=elevation(p)
  box[3]+=z;box[6]+=z
  return {id:'f'+i,p,i,label:p.type,kind:'家具',box}
 })
 for(const e of accessories.values()){
  if(e.value===false)continue
  const p=decorPose(e),light=p.type==='原件'?e.light:decorTypes[p.type][3]
  rows.push({id:'d'+e.id,e,p,label:p.type==='原件'?e.label:p.type,kind:light?'灯具':'饰品',box:decorBox(p,e)})
 }
 return rows
}
// Existing plans have only the outer group. A path gives every subgroup
// one parent without a second list of mutable object indices.
let editPath=[]
function assignPath(p,path){
 if(path.length)p.group=path[0]
 else delete p.group
 if(path.length>1)p.inside=path.slice(1)
 else delete p.inside
}
function inScope(row){
 const path=chain(row.p)
 return editPath.every((n,i)=>path[i]===n)
}
function layer(r){return chain(r.p)[editPath.length]}
function cohort(rows,row){
 const n=layer(row)
 return n?rows.filter(r=>layer(r)===n):[row]
}
function batchPivot(rows){
 const [x,y,,u,v]=bounds(rows.map(r=>r.box))
 return [(x+u)/2,(y+v)/2]
}
function groupAllocator(){
 const used=new Set(planObjects(items,dress).flatMap(chain))
 let n=0
 return ()=>{do{n++}while(used.has(n));return n}
}
function pruneGroups(){
 const all=planObjects(items,dress).filter(p=>p?.group),children=new Map()
 for(const p of all){
  const path=chain(p)
  path.forEach((n,i)=>{
   if(!children.has(n))children.set(n,new Set())
   children.get(n).add(path[i+1]||p)
  })
 }
 for(const p of all)assignPath(p,chain(p).filter(n=>children.get(n).size>1))
}
function writeProp(e,p){
 if(e.index!=null)dress.added[e.index]=p
 else (e.owner?(e.owner.decor??={}):dress.overrides)[e.key]=p
}
function setMembership(row,path){
 const e=row.e
 if(!e)return assignPath(row.p,path)
 const p={...row.p}
 if(e.owner&&!p.mount){
  p.anchor=[e.owner.x,e.owner.y,e.owner.r]
  p.anchorSize=[...dimensions(e.owner),elevation(e.owner)]
 }
 assignPath(p,path)
 writeProp(e,p)
}
function changeLayer(join){
 const before=copyState(),rows=selectedRows(),n=join?groupAllocator()():0
 for(const r of rows){
  const path=chain(r.p)
  if(join)path.splice(editPath.length,0,n)
  else path.splice(editPath.length,1)
  setMembership(r,path)
 }
 const error=validLinks({items,dress})?'':'最多嵌套 16 层'
 const msg=batchResult(before,error,items.indexOf(focusPiece))
 batchPanel(error?msg:(join?'已创建组 '+n:'已解除本层组合，保留内层与支撑关联')+' · '+msg,!!error)
}
function payload(rows,all){
 const chosen=new Set(rows),hosts=rows.filter(r=>!r.e).map(r=>r.p)
 const follows=p=>hosts.some(o=>p===o||dependsOn(p,o))
 return all.filter(r=>!follows(r.e?.owner)&&(chosen.has(r)||follows(r.p)))
}
// Templates are independent of plan indices. Built-ins travel with their
// furniture, or become portable replicas when saved on their own.
function portable(rows,all){
 const work=payload(rows,all),furniture=work.filter(r=>!r.e)
 const slot=new Map(furniture.map((r,i)=>[r.i,i]))
 const data={items:[],dress:blankDress(),center:batchPivot(rows)}
 const single=layer(rows[0])&&rows.every(r=>layer(r)===layer(rows[0]))
 function localize(p){
  if(!p)return
  const path=chain(p).slice(editPath.length)
  assignPath(p,single?(path[0]===layer(rows[0])?path:[layer(rows[0])]):[1000001,...path])
  if(p.mount?.kind==='table'){
   if(slot.has(p.mount.host))p.mount.host=slot.get(p.mount.host)
   else {p.mount={kind:'floor'};delete p.lift}
  }
 }
 for(const row of work){
  const p=structuredClone(row.p),e=row.e
  if(!e){
   data.items.push(p)
   for(const d of Object.values(p.decor||{}))localize(d)
  }else{
   delete p.anchor;delete p.anchorSize
   if(p.type==='原件'){
    p.type=e.light?(/吊|纸/.test(e.label)?'吊灯':e.z>2000?'吸顶灯':'台灯'):
     /画/.test(e.label)?'装饰画':/帘/.test(e.label)?'窗帘':/绿植/.test(e.label)?'绿植':
     /枕/.test(e.label)?'靠枕':/花/.test(e.label)?'陶瓷花器':/盘/.test(e.label)?'餐盘':/书/.test(e.label)?'书籍':'艺术摆件'
    p.replica=[...e.size];p.template=e.key
   }
   data.dress.added.push(p)
  }
  localize(p)
 }
 // Use dense local IDs, including any selected children of a larger group.
 const ids=new Map()
 for(const p of planObjects(data.items,data.dress))if(p){
  assignPath(p,chain(p).map(n=>{
   if(!ids.has(n))ids.set(n,ids.size+1)
   return ids.get(n)
  }))
 }
 return data
}
function insertModel(data,dx,dy,angle,snap,scale=1){
 const base=items.length,start=dress.added.length
 if(base+data.items.length>200||start+data.dress.added.length>200)return {error:'复制后超过方案容量'}
 const before=copyState(),next=groupAllocator(),numbers=new Map()
 const copy=structuredClone(data)
 for(const p of planObjects(copy.items,copy.dress))if(p){
  if(p.mount?.kind==='table')p.mount.host+=base
  const path=chain(p).map(k=>{
   if(!numbers.has(k))numbers.set(k,next())
   return numbers.get(k)
  })
  if(path.length+editPath.length>16)return {error:'最多嵌套 16 层'}
  assignPath(p,[...editPath,...path])
 }
 const ids=new Set()
 for(const p of copy.items){ids.add('f'+items.length);items.push(p)}
 for(const p of copy.items){
  const error=updateCaseLines(p)
  if(error){restoreObjects(before);return {error}}
 }
 for(const p of copy.dress.added){ids.add('d+'+dress.added.length);dress.added.push(p)}
 applyPieces()
 const result=batchTransform(ids,dx,dy,angle,false,snap,{before,pivot:data.center,scale})
 if(result.ids){
  for(const r of batchRows())if(r.e?.owner&&ids.has('f'+items.indexOf(r.e.owner))&&r.p.group)result.ids.add(r.id)
  if(copy.dress.added.some(p=>p.replica))result.text='原件副本在原模型不可用时显示同尺寸简化外形 · '+result.text
 }
 return result
}

function batchResult(before,issue,focus){
 if(issue){
  restoreObjects(before)
  focusPiece=items[focus]
  return issue+'，整组保持原位'
 }
 pruneGroups()
 applyPieces()
 if(before!==copyState())checkpoint(before)
 const saved=savePlan()
 if(active){build();if(!free(X,Y)&&!warp(X,Y))go(0)}
 else draw()
 if(editor.open)refresh()
 if(libraryPanel.open)refreshDecor($('decorList').value)
 return saved?['已保存到本地方案',fitWarning(items[focus])].filter(Boolean).join(' · '):'已应用，本地存储失败，请备份'
}
// Stage every subassembly before checking any collision. One transaction,
// including the table followers, covers align, distribute, copy and resize.

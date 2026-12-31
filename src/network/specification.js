const utilityKinds=['上水','下水','排污','燃气','电线','插座','开关']
const pipeKind=u=>utilityKinds.indexOf(u.type)<5
const installDefaults={front:500,side:0,back:0,top:0}
const electrical=u=>['电线','插座','开关'].includes(u.type)
const drainage=u=>['排污','下水'].includes(u.type)
function compatibleFeed(u,v){
 return (!electrical(u)||u.circuit===v.circuit)&&(u.type===v.type||u.type==='电线'&&['插座','开关'].includes(v.type))
}
// Per-plan design inputs. Unmeasured pipe ports are examples, never inferred
// as-built locations. Null limits are deliberately different from zero.
const supplyTypes=utilityKinds.slice(0,5)
const sections=[1.5,2.5,4,6,10,16,25,35]
const engineeringDefaults={
 sources:[[3870,9080,600],[3960,9080,0],[2080,5930,0],[4140,9070,1100],[6220,9320,1550]],
 mode:'open',slot:'',minFall:null,maxFall:null,wallLimit:null,floorLimit:null,
 voltage:220,pf:1,drop:3,breaker:null,amps:sections.map(()=>null)
}
// An absent override inherits the legacy whole-plan values. Only user-entered
// equipment is included in the panel schedule.
const protectionTypes=['待核','MCB','RCBO','MCB+RCCB']
const rcdTypes=['待核','AC','A','F','B']
const boxDefaults={name:'DB-1',ways:null,main:null,margin:0}
function validPanel(v,within){
 const box=v.board
 const rating=n=>n===null||within(n,.01,1000)
 const ok=b=>typeof b?.name==='string'&&b.name.trim().length>0&&b.name.length<=24
 if(box!==undefined&&(!ok(box)||!rating(box.main)||!within(box.margin,0,100)||
    !(box.ways===null||integer(box.ways,1,500))))return false
 const list=v.branches
 if(list===undefined)return true
 return Array.isArray(list)&&list.length<=200&&list.every(b=>ok(b)&&protectionTypes.includes(b.device)&&
  rcdTypes.includes(b.type)&&rating(b.breaker)&&rating(b.leak)&&rating(b.rccb??null)&&['待核','B','C','D'].includes(b.curve)&&
  within(b.pf,.01,1)&&within(b.voltage,1,500)&&within(b.drop,.01,100)&&Array.isArray(b.amps)&&
  b.amps.length===sections.length&&b.amps.every(n=>n===null||within(n,0,1000)))&&new Set(list.map(b=>b.name)).size===list.length
}
function branchSpec(r,name){
 const {voltage,pf,drop,breaker,amps}=r
 return r.branches?.find(b=>b.name===name)||{name,voltage,pf,drop,breaker,amps,device:'待核',curve:'待核',type:'待核',leak:null}
}
const hasLeak=b=>b.device==='RCBO'||b.device==='MCB+RCCB'
function protection(b){
 const parts=[]
 if(b.device==='待核')return parts
 const rating=(b.curve==='待核'?'':b.curve)+(b.breaker??'?')+' A'
 const rcd=b.type+' 型 '+(b.leak??'?')+' mA'
 parts.push(b.device==='RCBO'?'RCBO '+rating+' '+rcd:'MCB '+rating)
 if(b.device==='MCB+RCCB')parts.push('RCCB '+rcd+' · '+(b.rccb?b.rccb+' A':'额定电流待核'))
 return parts
}
function boardReport(circuits,rules){
 const box=rules.board||boxDefaults
 const current=circuits.reduce((n,g)=>n+g.current,0)
 const alerts=[]
 if(circuits.length){
  if(!box.ways||!box.main)alerts.push('出线回路数或总开关待填')
  if(box.ways&&circuits.length>box.ways)alerts.push('出线回路超出箱体容量')
  if(box.main&&current>box.main)alerts.push('已计电流超过总开关额定值')
  if(circuits.some(g=>g.missing))alerts.push('部分负载未知')
 }
 return {text:box.name+' · '+circuits.length+' / '+(box.ways??'?')+' 路 · 已计 '+current.toFixed(2)+' A · 总开关 '+(box.main??'?')+' A',alerts}
}

function validEngineering(v,within,point){
 if(!v||!validPanel(v,within))return false
 if(!v||!['open','cross'].includes(v.mode)||!['','floor','mixed'].includes(v.slot))return false
 const optional=(n,max,min=0)=>n===null||within(n,min,max)
 return Array.isArray(v.sources)&&v.sources.length===supplyTypes.length&&
  v.sources.every(p=>Array.isArray(p)&&p.length===3&&point(...p))&&
  optional(v.minFall,1000)&&optional(v.maxFall,1000)&&
  (v.minFall==null||v.maxFall==null||v.minFall<=v.maxFall)&&
  optional(v.wallLimit,1000)&&optional(v.floorLimit,1000)&&
  within(v.voltage,1,500)&&within(v.pf,.01,1)&&within(v.drop,.01,100)&&optional(v.breaker,1000,.01)&&
  Array.isArray(v.amps)&&v.amps.length===sections.length&&v.amps.every(n=>optional(n,1000))
}
function validUtilities(d){
 const within=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max
 const point=(x,y,z)=>within(x,-2000,16000)&&within(y,-2000,13000)&&within(z,-2000,5000)
 const path=ps=>Array.isArray(ps)&&ps.length<=110&&ps.every(p=>Array.isArray(p)&&p.length===3&&point(...p))
 if(d.engineering!==undefined&&!validEngineering(d.engineering,within,point))return false
 function validRoute(u,i,list){
  if(u.local!==undefined&&(!u.auto||u.local!==true||!path(u.via)))return false
  if(u.house!==undefined&&(!u.auto||u.house!==true))return false
  if(u.watts!==undefined&&(!electrical(u)||!within(u.watts,0,1e6)))return false
  if(u.circuit!==undefined&&(!electrical(u)||typeof u.circuit!=='string'||!/^[\w一-龥][\w一-龥 -]{0,23}$/.test(u.circuit)))return false
  if(u.cores!==undefined&&(u.type!=='电线'||!integer(u.cores,1,20)))return false
  if(u.mode!==undefined&&(!u.auto||!['open','cross'].includes(u.mode)))return false
  if(u.slope!==undefined&&(!u.mode||!drainage(u)||!within(u.slope,0,1000)))return false
  if(u.auto===undefined)return ['via','parent','groove','track','moreTracks'].every(k=>u[k]===undefined)
  if(u.auto!==true||!pipeKind(u)||u.via!==undefined&&!path(u.via))return false
  if(u.parent!==undefined&&(!integer(u.parent,0,i-1)||!compatibleFeed(u,list[u.parent])||u.link?.end===0))return false
  const g=u.groove,t=u.track
  if(g===undefined)return t===undefined&&u.moreTracks===undefined
  const track=v=>path(v?.points)&&(v.partial===undefined||v.partial===true)&&v.points.length>=2&&(v.wall===undefined&&v.normal===undefined||
    typeof v.wall==='string'&&Array.isArray(v.normal)&&v.normal.length===3&&v.normal.every(n=>within(n,-1.001,1.001)))
  return (['wall','floor'].includes(g?.kind)||g?.kind==='mixed'&&!!u.mode)&&within(g.w,1,1000)&&within(g.d,1,1000)&&
   (t===undefined||track(t))&&(u.moreTracks===undefined||!!t&&Array.isArray(u.moreTracks)&&u.moreTracks.length<=32&&u.moreTracks.every(track))
 }
 if(d.prices!==undefined&&(!d.prices||typeof d.prices!=='object'||Array.isArray(d.prices)||!Object.values(d.prices).every(v=>within(v,0,1e7))))return false
 return (d.install===undefined||Object.keys(installDefaults).every(k=>within(d.install?.[k],0,3000)))&&
  (d.utilities===undefined||Array.isArray(d.utilities)&&d.utilities.length<=200&&d.utilities.every((u,i)=>
   utilityKinds.includes(u?.type)&&validRoute(u,i,d.utilities)&&(u.link===undefined||(
    integer(u.link?.host,0,199)&&typeof u.link.name==='string'&&integer(u.link.end,0,pipeKind(u)?1:0)&&
    (u.link.bay===undefined||u.link.name==='定制橱柜'&&integer(u.link.bay,0,7))&&within(u.link.a,-.5,.5)&&within(u.link.b,-.5,.5)&&within(u.link.c,0,1)))&&point(u.x,u.y,u.z)&&(pipeKind(u)?
    point(u.x2,u.y2,u.z2)&&within(u.dia,1,1000):
    [u.w,u.d,u.h].every(v=>within(v,1,2000))&&within(u.angle,-360,360))))
}
function validDress(d){
 return d&&validCeilings(d.ceilings)&&validUtilities(d)&&(d.services===undefined||typeof d.services==='boolean')&&validOverrides(d.overrides)&&Array.isArray(d.added)&&d.added.length<=200&&d.added.every(v=>validDecor(v))
}

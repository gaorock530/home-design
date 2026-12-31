function destinations(){
 return zoneMode()?zones.map(z=>[z.name,z.bounds]):rooms.map(b=>[b[0].slice(3),b])
}
function roomOptions(el){
 if(el.dataset.shell===zoneStamp)return
 el.dataset.shell=zoneStamp
 el.replaceChildren(...destinations().map(([name],i)=>new Option(name,i)))
 if(el.id==='zone')el.prepend(new Option('全屋','-1'))
}
function syncPlace(prefix,o){
 roomOptions($(prefix+'Room'))
 $(prefix+'Degrees').value=+(o.r*90).toFixed(6)
 $(prefix+'Angle').value=Number.isInteger(o.r)?String(o.r):'custom'
 $(prefix+'Room').value=String(roomOf(o))
}
function followRoom(o){
 if(editRoom>=0){editRoom=roomOf(o);$('zone').value=String(editRoom)}
}
// Search target room inside-out. Keep the original item untouched until validation succeeds.
function placeCandidate(o,prefix,size,anchor,rests,recline,setup){
 const target=prefix?+$(prefix+'Room').value:roomOf(o),r=prefix?wrapAngle(+$(prefix+'Degrees').value)/90:o.r
 const candidate={...o,...anchor,size,r}
 if(setup?.cabinet)candidate.cabinet=setup.cabinet
 if(setup?.hang!=null)candidate.hang=setup.hang
 if(cabinetTypes[o.type]){
  const {issue}=cabinetLayout(candidate)
  if(issue)return {error:issue}
  if(!validCabinet(candidate))return {error:'请检查净宽、层板高度和板材单价'}
 }
 if(wallAppliance(o.type)&&!validCabinet(candidate))return {error:'请核对设备底高和层高'}
 if(rests!=null){
  candidate.rests=rests
  if(recline)candidate.recline=recline.slice()
  else delete candidate.recline
  const shift=sofaShift(o,candidate)
  const [dx,dy]=turnVec(0,shift,r)
  candidate.x+=dx;candidate.y+=dy
 }
 const obs=obstacleList(o)
 if(setup?.face){
  candidate.r=0
  if(!placeOnWall(candidate,target,obs,setup.face))return {error:'该墙面放不下设备，请换墙或调整尺寸。'}
  return {candidate}
 }
 if(target!==roomOf(o)){
  candidate.lift=0;delete candidate.mount
  if(products.get(o.type)?.wall)return placeOnWall(candidate,target,obs)?{candidate}:{error:'该朝向没有合适墙面，请换方向或腾出空间。'}
  const [,x,y,,u,v]=destinations()[target][1],cx=(x+u)/2,cy=(y+v)/2
  const [l,m,u0,v0]=foot(candidate),a=(u0-l)/2,b=(v0-m)/2
  const pts=[]
  for(let i=x+a;i<=u-a;i+=50)for(let j=y+b;j<=v-b;j+=50)pts.push([i,j,(i-cx)**2+(j-cy)**2])
  pts.sort((a,b)=>a[2]-b[2])
  const passages=doors.map(d=>verticalDoor(d)?[d[1]-160,d[2],d[4]+160,d[5]]:[d[1],d[2]-160,d[4],d[5]+160])
  for(const [x,y] of pts){
   if(zoneMode()&&zoneAt(x,y)!==zones[target])continue
   candidate.x=x;candidate.y=y
   if(passages.some(b=>overlap(foot(candidate),b)))continue
   if(allowed(candidate,obs)&&solids(candidate).every(b=>b[6]<=2800.001))return {candidate}
  }
  return {error:'该朝向找不到足够空位，请换方向、缩小尺寸或腾出空间。'}
 }
 if(anchor){
  const box=footprint(candidate)
  if(o.mount?.kind==='table'){
   const seat=tableSeat(box,o,.001,items[o.mount.host])
   if(!seat)return {error:'尺寸超出支撑面'}
   candidate.mount=tableLink(candidate,seat)
  }else{
   const seat=faceSeat(box,elevation(o),size[2],false,.001)
   candidate.mount=seat&&anchor.snap?wallLink(candidate,seat):{kind:'floor'}
  }
  delete candidate.snap
 }else if(candidate.mount){
  candidate.mount={...candidate.mount,turn:wrapAngle((candidate.mount.turn||0)+(candidate.r-o.r)*90)}
  const error=alignAttached(candidate)
  if(error)return {error}
 }
 if(candidate.lift&&Math.abs((tableSeat(footprint(candidate),o,.01)?.z||0)-candidate.lift)>.01)return {error:'尺寸超出支撑面，请先移至地面。'}
 const blocked=solids(candidate).find(a=>a[6]>2800.001||obs.some(b=>collides(a,b)))
 if(!supported(candidate)||blocked){
  const obstacle=blocked&&obs.find(b=>collides(blocked,b))
  const cause=obstacle?'碰到'+(obstacle.owner?.type||obstacle[0].split('/').pop()):blocked?'超过层高':'超出地面'
  return {error:cause+'，未应用。请缩小尺寸或先移动家具。'}
 }
 return {candidate}
}
function roomOf(o){
 if(!zoneMode()||!zones.length)return getRoom(o.x,o.y)
 const z=zoneAt(o.x,o.y)
 if(z)return z.id-1
 return zones.reduce((a,b)=>Math.hypot(o.x-a.x,o.y-a.y)<Math.hypot(o.x-b.x,o.y-b.y)?a:b).id-1
}
function pieceName(o){return o.type+' · '+(destinations()[roomOf(o)]?.[0]||'室内')+' #'+(items.indexOf(o)+1)}
// Project the whole footprint onto the local axes of the support. A centre
// inside a tabletop isn't enough: the other corners must fit, too.

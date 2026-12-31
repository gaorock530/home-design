// The light field depends on lamp positions, not on finishes or geometry colours.
// Solar coordinates from the NOAA/Meeus equations. East longitude and UTC offsets are positive.
let solar=null
const rad=Math.PI/180
const wrapAngle=a=>((a%360)+360)%360
function validSolar(s){
 if(!s||typeof s!=='object'||typeof s.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(s.date))return false
 const day=Date.parse(s.date+'T00:00Z')
 return Number.isFinite(day)&&new Date(day).toISOString().slice(0,10)===s.date&&
  integer(Number(s.date.slice(0,4)),1900,2100)&&integer(s.minute,0,1439)&&
  Number.isFinite(s.latitude)&&Math.abs(s.latitude)<=90&&Number.isFinite(s.longitude)&&Math.abs(s.longitude)<=180&&
  Number.isFinite(s.bearing)&&s.bearing>=0&&s.bearing<360&&Number.isFinite(s.utc)&&integer(s.utc*4,-48,56)
}
function solarPosition(site,minute=site.minute){
 const utc=minute-60*site.utc
 const T=(Date.parse(site.date+'T00:00Z')/86400000+utc/1440-10957.5)/36525
 const L=wrapAngle(280.46646+T*(36000.76983+.0003032*T))*rad
 const M=(357.52911+T*(35999.05029-.0001537*T))*rad
 const e=.016708634-T*(.000042037+.0000001267*T)
 const center=Math.sin(M)*(1.914602-T*(.004817+.000014*T))+Math.sin(2*M)*(.019993-.000101*T)+.000289*Math.sin(3*M)
 const omega=(125.04-1934.136*T)*rad
 const lambda=L+(center-.00569-.00478*Math.sin(omega))*rad
 const obliquity=(23+(26+(21.448-T*(46.815+T*(.00059-.001813*T)))/60)/60+.00256*Math.cos(omega))*rad
 const decl=Math.asin(Math.sin(obliquity)*Math.sin(lambda))
 const y=Math.tan(obliquity/2)**2
 const equation=4/rad*(y*Math.sin(2*L)-2*e*Math.sin(M)+4*e*y*Math.sin(M)*Math.cos(2*L)
  -.5*y*y*Math.sin(4*L)-1.25*e*e*Math.sin(2*M))
 const hour=((utc+equation)/4+site.longitude-180)*rad,lat=site.latitude*rad
 const east=-Math.cos(decl)*Math.sin(hour)
 const north=Math.sin(decl)*Math.cos(lat)-Math.cos(decl)*Math.cos(hour)*Math.sin(lat)
 const up=Math.sin(decl)*Math.sin(lat)+Math.cos(decl)*Math.cos(hour)*Math.cos(lat)
 const elevation=Math.atan2(up,Math.hypot(east,north))/rad
 const azimuth=wrapAngle(Math.atan2(east,north)/rad)
 const t=Math.tan(elevation*rad)
 const seconds=elevation>85?0:elevation>5?58.1/t-.07/t**3+.000086/t**5:
  elevation>-.575?1735+elevation*(-518.2+elevation*(103.4+elevation*(-12.79+elevation*.711))):-.774/t
 return {azimuth,elevation,apparent:elevation+seconds/3600}
}
function clockLabel(minute){
 const two=n=>String(n).padStart(2,'0')
 return two(Math.floor(minute/60))+':'+two(minute%60)
}
// Solve crossings on the local civil date, including days with no sunrise or no sunset.
function daylightHours(site){
 const events=[],above=m=>solarPosition(site,m).elevation>=-.833
 let visible=above(0),start=0,total=0
 for(let minute=5;minute<=1440;minute+=5){
  if(above(minute)===visible)continue
  let a=minute-5,b=minute
  for(let j=0;j<10;j++){
   const mid=(a+b)/2
   if(above(mid)===visible)a=mid
   else b=mid
  }
  if(visible)total+=b-start
  start=b;visible=!visible
  events.push((visible?'日出 ':'日落 ')+clockLabel(Math.round(b)))
 }
 if(visible)total+=1440-start
 return events.length?events.join('　')+'　昼长 '+clockLabel(Math.round(total)):visible?'极昼 · 全天日照':'极夜 · 无日出'
}
function siteSun(site){
 const pos=solarPosition(site)
 // The balcony faces model -Y. Rotate true north to the model frame.
 const angle=(pos.azimuth-site.bearing+180)*rad,alt=pos.apparent*rad
 const z=Math.max(0,Math.sin(alt)),sky=Math.sqrt(z)
 const twilight=Math.min(1,Math.max(0,(pos.elevation+6)/6))
 return {...pos,x:Math.sin(angle)*Math.cos(alt),y:Math.cos(angle)*Math.cos(alt),z,
  level:.27+.25*twilight+.5*sky,warm:(1-z)**2,day:.16*twilight+.84*sky}
}
let dayKey
function syncSun(hour){
 $('sunPanel').hidden=scene!==0
 $('approxSun').hidden=!!solar
 $('siteSun').hidden=!solar
 $('sunHour').value=hour;showHour(hour)
 $('solarOpen').textContent=solar?'修改位置与朝向':'设置位置与朝向'
 $('northLabel').textContent=solar?'图上方 '+wrapAngle(solar.bearing+180).toFixed(1)+'°':'点图定位 ↑北'
 if(!solar||scene!==0)return
 $('localDate').value=solar.date
 $('localTime').value=clockLabel(solar.minute)
 $('minuteBar').value=solar.minute
 $('minuteBar').setAttribute('aria-valuetext',clockLabel(solar.minute))
 $('solarReadout').textContent='高度 '+sun.apparent.toFixed(1)+'°　方位 '+sun.azimuth.toFixed(1)+'°'
 $('solarSide').textContent=sun.z<=0?'太阳在地平线下':Math.abs(sun.y)<.001?'光线平行窗面':sun.y<0?'客厅阳台侧向阳':'餐厅阳台侧向阳'
 const key=[solar.latitude,solar.longitude,solar.utc,solar.date].join('/')
 if(dayKey!==key){
  $('dayHours').textContent=daylightHours(solar)
  dayKey=key
 }
 for(const b of $('seasons').children)b.setAttribute('aria-pressed',String(solar.date.endsWith(b.dataset.md)))
 $('siteTitle').textContent='阳台 '+solar.bearing+'° · UTC'+(solar.utc>=0?'+':'')+solar.utc
}
// South glazing is at low Y. The hour controls an illustrative path, not a dated ephemeris.
function sunPath(hour){
 const t=(hour-12.5)/5.5,edge=t*t
 const x=-1.82*t,z=.83-.52*edge,length=Math.hypot(x,1,z)
 return {x:x/length,y:-1/length,z:scene===2?0:z/length,warm:edge,level:1-.39*edge,day:[1-.39*edge,.33,0][scene]}
}
function showHour(hour){
 const label=String(hour).padStart(2,'0')+':00'
 $('sunTime').value=label+' · '+(hour<10?'晨光':hour<14?'午间':hour<17?'午后':'落日')
 $('sunHour').setAttribute('aria-valuetext',label)
}
let lightKey,lightBasis,sun

// Fill room spans in reverse order so shared edges keep getRoom's first match.
const roomGrid=new Int16Array(300*230).fill(-1)
for(let i=rooms.length-1;i>=0;i--){
 const [,x,y,,u,v]=rooms[i]
 const left=Math.max(0,Math.ceil((x+500)/50)),right=Math.min(300,Math.floor((u+500)/50)+1)
 for(let j=Math.max(0,Math.ceil((y+500)/50));j<230&&j*50-500<=v;j++)
  roomGrid.fill(i,j*300+left,j*300+right)
}
// Each 100 mm cell records the fraction of the vertical span open to diffuse light.
// This cache deliberately has no CAD room boundaries. A removed wall joins the two sides.
let permeability,topologyKey
function updateTopology(){
 const key=JSON.stringify([shell,!!hasDress(),!!dress.ceilings])
 if(key===topologyKey)return
 topologyKey=key
 permeability=null
 if(!hasChanges(shell)&&!hasDress()&&!dress.ceilings)return
 permeability=new Float32Array(150*115).fill(1)
 for(const wall of M.B){
  const [name,x,y,z,u,v,t]=wall
  if(!name.startsWith('墙体/'))continue
  const a=Math.round((x+500)/100),b=Math.round((y+500)/100)
  const right=Math.max(a+1,Math.round((u+500)/100)),top=Math.max(b+1,Math.round((v+500)/100))
  for(let j=b;j<top;j++)for(let i=a;i<right;i++){
   if(wall.quad&&!inBox(wall,i*100-500,j*100-500,25))continue
   const k=j*150+i
   permeability[k]=Math.max(0,permeability[k]-(t-z)/2800)
  }
 }
}
function lightPath(x,y,u,v){
 const steps=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))/90)
 let through=1
 for(let i=1;i<steps;i++){
  const a=Math.round((x+(u-x)*i/steps+500)/100),b=Math.round((y+(v-y)*i/steps+500)/100)
  through=Math.min(through,permeability[b*150+a])
  if(through<.01)return 0
 }
 return through
}

function lighting(){
 lightRevision++
 if(scene!==+$('scene').value&&dress.ceilings?.some(v=>v.lights))applyPieces()
 scene=+$('scene').value
 const hour=pref.sunHour??13
 sun=scene===0&&solar?siteSun(solar):sunPath(scene===0?hour:18)
 sun.key=JSON.stringify([sun.x,sun.y,sun.z,outside])
 sun.beam=(1-outside.cloud/100)**1.35
 sun.front=skyAccess(outside,true);sun.back=skyAccess(outside,false)
 $('heatOpen').textContent=solar?'全年日照':'全年日照 · 先定位'
 syncSun(hour)
 let power=+$('power').value/100
 grid??=new Float32Array(300*230*3)
 updateTopology()
 let key=JSON.stringify([lamps,topologyKey])
 if(key!==lightKey){lightKey=key;lightBasis=[]}
 if(!lightBasis[scene]){
  let field=lightBasis[scene]=new Float32Array(grid.length)
  // Separable radial falloff. Keep the circular cutoff and wall tests in 2D.
  const kernel=new Float64Array(300),squares=new Float64Array(300)
  for(let [x,y,,r,p,k,room] of lamps){
   let reach=Math.sqrt(5)*r,weight=p*(k===3?(scene===0?.42:.97):scene===0?.14:scene===1?.72:k===2?1.12:.48)
   let left=Math.max(0,Math.ceil((x-reach+500)/50)),right=Math.min(299,(x+reach+500)/50)
   let bottom=Math.max(0,Math.ceil((y-reach+500)/50)),top=Math.min(229,(y+reach+500)/50)
   const radius2=r*r,falloff=-1.35/radius2
   for(let i=left;i<=right;i++){
    squares[i]=(i*50-500-x)**2
    kernel[i]=Math.exp(squares[i]*falloff)
   }
   for(let j=bottom;j<=top;j++){
    const dy2=(j*50-500-y)**2,row=weight*Math.exp(dy2*falloff)
    for(let i=left;i<=right;i++){
     if(squares[i]+dy2>5*radius2)continue
     const cell=j*300+i,at=cell*3,f=kernel[i]*row*(permeability ? .06+.94*lightPath(x,y,i*50-500,j*50-500):roomGrid[cell]===room?1:.07)
     field[at]+=f;field[at+1]+=f*(k===4?1:k===1?.95:.804);field[at+2]+=f*(k===4?1.07:k===1?.88:.56)
    }
   }
  }
 }
 let amb=[.96*sun.level,.52,.29][scene]
 for(let row=0;row<230;row++){
  const mix=Math.max(0,Math.min(1,(row-75)/78))
  const diffuse=sun.front*(1-mix)+sun.back*mix
  const level=scene===0?amb*(.52+.59*diffuse)*(1-.15*outside.cloud/100):amb
  for(let k=row*900;k<(row+1)*900;k++)grid[k]=level*(k%3===2&&scene!==0?1.11:1)+lightBasis[scene][k]*power
 }
$('powerText').textContent=Math.round(power*100)+'%';draw()
}

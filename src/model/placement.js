function serviceType([name,x,y,z]){
 if(!name.startsWith('厨卫/'))return
 const type=name.slice(3)
 if(type==='南橱柜'&&z>=885)return '厨房灶具'
 if(type==='主卫坐便器'&&y>6000)return '主卫花洒'
 if(type==='公卫坐便器'&&y>8200)return '公卫花洒'
 return type
}
const serviceHosts={[fittingNames.Bowl]:'北橱柜',厨房水槽:'北橱柜',副槽:'北橱柜',厨房灶具:'西橱柜',主卫盆:'主卫洗手台',公卫盆:'公卫洗手台'}
function serviceKits(){return [...kit.values()].filter(k=>k.service)}
function initPieces(){
 kit=new Map();fixed=[];basePalette=M.P.slice();snapLamps=lamps.slice()
 const parts=new Map()
 for(let b of M.B){
  const service=serviceType(b)
  if(service){
   b.service=service;b[0]='厨卫/'+service
   fixed.push(b)
  }
  const type=service||groupOf(b)
  if(!type){fixed.push(b);continue}
  if(!parts.has(type))parts.set(type,[])
  parts.get(type).push(b)
 }
 // Units without visible feet get a recessed base.
 for(let type of ['主卧大床','东卧双人床']){
  let [,x,y,z,u,v]=parts.get(type)[0]
  parts.get(type).push(['家具/床底支撑',x+100,y+100,0,u-100,v-100,z,6])
 }
 for(const [type,product] of products)parts.set(type,product.boxes.map(b=>['家具/'+type,...b]))
 for(let [type,list] of parts){
  let [x,y,z,u,v,t]=bounds(list.filter(body))
  if(type===vanity)z=0
  kit.set(type,{type,list,service:!!list[0].service,x:(x+u)/2,y:(y+v)/2,z,w:u-x,h:v-y,top:t})
 }
 items??=defaults()
 applyPieces()
}
function defaults(){return [...kit.values()].filter(k=>!k.service&&!products.has(k.type)).map(k=>({type:k.type,x:k.x+({'茶几':210,'单椅':320}[k.type]||0),y:k.y,r:0,mat:0,tint:null}))}
function turnVec(x,y,r){return !Number.isInteger(r)?rotated(x,y,0,0,r*90):r===1?[-y,x]:r===2?[-x,-y]:r===3?[y,-x]:[x,y]}
function position(o,x,y){
 let k=kit.get(o.type),[a,b]=turnVec((x-k.x)*(o.size?o.size[0]/k.w:1),(y-k.y)*(o.size?o.size[1]/k.h:1),o.r)
 return [a+o.x,b+o.y]
}
function footprint(o){
 const [w,d,h]=dimensions(o)
 const b=['',o.x-w/2,o.y-d/2,0,o.x+w/2,o.y+d/2,h]
 return twist(b,b,o.r*90)
}
function foot(o){
 const [w,d]=dimensions(o)
 if(Number.isInteger(o.r)){
  const a=(o.r%2?d:w)/2,b=(o.r%2?w:d)/2
  return [o.x-a,o.y-b,o.x+a,o.y+b]
 }
 const [,x,y,,u,v]=footprint(o)
 return [x,y,u,v]
}
function overlap(a,b){return a[0]<b[2]-.01&&a[2]>b[0]+.01&&a[1]<b[3]-.01&&a[3]>b[1]+.01}
function topFirst(a,b){return (b.lift||0)-(a.lift||0)||+rug(a)-+rug(b)}
function rug(o){return o.type==='客厅地毯'}
function elevation(o){
 if(o.hang!=null)return o.hang
 if(o.lift)return o.lift
 const bottom=products.get(o.type)?.bottom
 if(bottom)return bottom
 if(rug(o)||pref.hideRug)return 0
 let mat=items.find(r=>rug(r)&&!muted('客厅地毯',r)&&(Number.isInteger(r.r)&&Number.isInteger(o.r)?
  overlap(foot(r),foot(o)):planarOverlap(footprint(r),footprint(o))))
 return mat?dimensions(mat)[2]:0
}
function partBox(o,b,dz=0){
 const box=staticPart(o,b,dz)
 if(!b.leaf)return box
 const m=b.leaf,[x,y]=turnVec(m.x,m.y,o.r)
 const rig={...m,x:o.x+x,y:o.y+y,owner:o,closed:box,delta:turnVec(0,-m.reach,o.r),base:leafAmount(o,m)}
 return leafBox(rig,rig.base)
}
function staticPart(o,b,dz){
 let [n,x,y,z,u,v,t,m]=b,[a,c]=position(o,x,y),[d,e]=position(o,u,v)
 if(!Number.isInteger(o.r)){
  const part=[n,x,y,scaledZ(o,z,dz),u,v,scaledZ(o,t,dz),m]
  return orientedBox(part,rectPoints(b).map(([l,k])=>position(o,l,k)))
 }
 return [n,Math.min(a,d),Math.min(c,e),scaledZ(o,z,dz),Math.max(a,d),Math.max(c,e),scaledZ(o,t,dz),m]
}
function painted(b){
 const [n,,,z,,,,m]=b
 if(products.has(n.slice(3)))return m===10
 if(/沙发脚|沙发格枕/.test(n)||!body(b)||/屏幕|显示|主机|键盘|键帽|鼠标|桌垫|打印|出纸|画册|文具|拉手|绘本|图册|分缝|支架|脚轮|升降|理线|床底支撑/.test(n))return false
 if(/主卧大床|东卧双人床/.test(n)&&z===480)return false
 if(/茶几/.test(n)&&z>=410)return false
 return true
}
function baseColor(o){let k=kit.get(o.type);return o.tint||products.get(o.type)?.color||(o.type==="沙发"?hides[0]:null)||basePalette[(k.list.find(painted)||k.list[0])[7]]}
function applyPieces(){
 accessories=new Map()
 M.P=basePalette.slice();M.B=fixed.filter(b=>(!b.service||!dress.services)&&keepDecoration(b));placed=[]
 lamps=snapLamps.filter(l=>l[2]!==675&&l[2]!==1070&&!muted(l.slot))
 for(let o of items){
  let k=kit.get(o.type),dz=elevation(o)-k.z
  let custom=products.has(o.type)||o.type==="沙发"||o.mat||o.tint,mid=M.P.length
  if(custom)M.P.push(baseColor(o))
  let boxes=pieceParts(o,k).map(b=>{
   let a=partBox(o,b,dz)
   if(custom&&painted(b))a[7]=mid
   a.source=b;a.owner=o;a.dz=dz
   if(!keepDecoration(a,b,o))return null
   M.B.push(a)
   if(b[0].startsWith('灯具/')&&b[7]===16){
    let x=(a[1]+a[4])/2,y=(a[2]+a[5])/2
    lamps.push(Object.assign([x,y,a[3],920,.76,2,getRoom(x,y)],{slot:a.accessory}))
   }
   return a
  })
  if(hasStrip(o)&&stripLevel(o)){
   const desk=o.type===studyDesk,lift=products.get(o.type)?.rise
   // Two samples share the strip's total power. Both follow the instance.
   for(const side of [-1,1]){
    const [x,y]=position(o,side*(lift?k.w*.28:desk?252:308),lift?69-k.h/2:desk?-74:56)
    const z=scaledZ(o,lift?710:desk?1515:1625,dz)
    lamps.push([x,y,z,desk?515:430,stripLevel(o)/200,3,getRoom(x,y)])
   }
  }
  placed.push({o,boxes:boxes.filter(Boolean)})
 }
 collectDecor()
 if(dress.ceilings)applyCeilings()
}
function setFinishes(colors){
 for(let [,id,opts] of finishes)colors[id]=pref['color'+id]||opts[choice(id)]?.[1]||themePalette[id]
 for(let [id,k] of [['wc',0],['fc',25],['cc',9]])$(id).value=colors[k]
}
function palette(i){
theme=i;M.P=(''+['f4efe6 e1dace d8b892 e4dace 494840 a7cacf 976845 fff9ed 929583 c4a17b 232427 dcd4c3 a85e39 d2c0aa b5b3aa d7e1df','fff2df e5d7c8 e1c19e f2dfce b79967 b9ced6 aa7a53 fffaf1 c99886 ecd6bd 5a3b35 f1e2cd af7566 ebd1c3 b8a090 e9d7cd','c5c9ce 9fa9b3 84654e a6a5a3 242b33 94b3ca 483938 e6eaed 4e677a 695145 161e29 b4bec9 b2724f 939ca6 787f83 c3c9cd'][i]+' ffe2a9 f1ba92 302728 2985ad c35157 e6a329 283953 f7f3e8 b08c53').split(' ').map(x=>'#'+x)
M.P.push('#efe2cc','#b9bab6','#f3ede3','#b4aa9b')
themePalette=M.P.slice()
setFinishes(M.P)
for(let [id,k] of [['wc',0],['fc',25],['cc',9]]){
 $(id).oninput=()=>{clearSample(k);queueSave();pref['color'+k]=basePalette[k]=M.P[k]=$(id).value;draw()}
 $(id).onchange=()=>{savePlan();finishRows()}
}
M.B=rebuildShell().flatMap(floorParts);lamps=[]
// Keep the structural slabs under door thresholds. Finish faces share the
// analytical boundaries and world-space UVs. Shower insets take precedence.
if(zoneMode()||Object.keys(surfaces).some(zoneKey)){
 for(const b of M.B)if(b[7]===26)b[6]=1
 for(const z of zones)if(zoneMode()||surfaces[z.key])for(const p of z.parts){
  const face=orientedBox([z.key,0,0,-120,0,0,.5,25],p.quad)
  face.patch=true;M.B.push(face)
 }
}
function add(n,x,y,z,u,v,t,m){if(/电视背景|悬浮木架|黑钢搁板|电视洗墙灯/.test(n)){x+=130;u+=130}M.B.push([n,x,y,z,u,v,t,m])}
function panel(y,v,z,t,m,x=10605){add('饰面/电视背景',x,y,z,10690,v,t,m)}
if(i===0){for(let y=1720;y<4240;y+=95)if(y<2060||y>=3690)panel(y,y+50,390,2520,9);for(let j=0;j<3;j++)add('饰面/悬浮木架',10380,3870,880+j*440,10600,4470,920+j*440,6)}
if(i===1){for(let [y,v] of [[1700,1960],[2000,3770],[3810,4330]]){for(let j of [y,v-30])panel(j,j+30,500,2400,7);for(let j of [500,2370])panel(y,v,j,j+30,7)}
}
if(i===2){panel(1692,4270,390,2670,4,10691-70);for(let b of M.B)if(b[0]==='家具/电视柜'&&b[3]===680){b[1]-=75;b[4]-=75}
for(let y of [1770,4100])panel(y,y+25,390,2600,16,10590)
for(let j=0;j<3;j++)add('饰面/黑钢搁板',10350,4290,700+j*480,10690,4760,730+j*480,10)}
for(let x of [6840,9185])add('饰面/地毯织边',x,1880,15,x+24,4910,18,[6,12,7][i])
for(let y of [1880,4886])add('饰面/地毯织边',6840,y,15,9209,y+24,18,[6,12,7][i])
function lamp(n,x,y,z,r,w,d,p=1,k=0){
const slot=['学习台灯','床头灯','餐桌纸灯'].includes(n)?n:n+'@'+x+','+y
let name='灯具/'+n;lamps.push(Object.assign([x,y,z,r,p,k,getRoom(x,y)],{slot}))
const first=M.B.length
add(name,x-w/2,y-d/2,z,x+w/2,y+d/2,z+32,16)
add(name,x-w/2,y-d/2,z+32,x+w/2,y+d/2,z+67,i===1?24:4)
if(z<2400&&z>1700)add(name,x-9,y-9,z+67,x+9,y+9,2800,10)
for(let j=first;j<M.B.length;j++)M.B[j].slot=slot
}
if(i===0){for(let y of [2330,4200])lamp('客厅木框灯',8440,y,2680,1750,460,460,.88);lamp('餐桌纸灯',8550,7520,1810,1350,490,490);for(let j=0;j<5;j++){let w=250+45*(4-Math.abs(2-j));add('灯具/餐桌纸灯',8550-w/2,7520-w/2,1880+j*52,8550+w/2,7520+w/2,1931+j*52,16)}}
if(i===1){for(let x of [7860,8690,9520])lamp('客厅黄铜吊灯',x,3320,2220,1530,270,270,.81);add('灯具/客厅黄铜吊灯',7840,3290,2360,9540,3350,2400,24);for(let y of [7180,7520,7860])lamp('餐桌三联吊灯',8550,y,1780,920,200,200,.7)}
if(i===2){for(let x of [7550,9670]){add('灯具/磁吸轨道',x-30,2010,2750,x+30,4550,2800,10);for(let y of [2310,3290,4270])lamp('轨道射灯',x,y,2670,1110,104,140,.83,1)}lamp('餐桌线性吊灯',8550,7520,1810,1490,85,1350,1.1)}
for(let [x,y] of [[1800,2400],[5150,3100],[12300,3120],[2100,8150],[1380,5930],[4420,7460],[6400,7550],[3110,5750],[6110,5650],[9360,5650],[11760,5810],[5450,810],[9030,810],[8720,9770]]){let j=getRoom(x,y);lamp(rooms[j][0].slice(3)+'顶灯',x,y,2710,j===8||j===12?1430:1990,i===2?135:320,230,1,j===5||j===2?1:0)}
for(let [x,y] of [[431,3430],[431,1140],[11273,3910],[11273,1910]])lamp('床头灯',x,y,675,920,176,176,.8,2)
{
 lamp('工作室桌面灯',4030,3080,1632,1120,36,1270,.7,1)
 add('灯具/学习台灯',2190,9500,725,2330,9630,750,4)
 add('灯具/学习台灯',2250,9560,750,2270,9580,1100,4)
 lamp('学习台灯',2320,9560,1070,730,176,110,.63,1)
}
lamp('厨房操作灯',6050,8500,1590,1050,1120,58,.91,1);lamp('电视洗墙灯',10400,2820,2450,990,50,1600,.62,2)
if(shell.walls?.['墙体/CAD38']||Object.values(shell.windows||{}).some(w=>w.host==='墙体/CAD38')||shell.removed.includes('墙体/CAD38')||shell.frames['新增·CAD38']){
 M.B=M.B.filter(b=>!(/电视背景|悬浮木架|黑钢搁板|电视洗墙灯/.test(b[0])||b[0]==='家具/电视柜'&&b[3]>500))
 lamps.pop()
}
initPieces()
$('desc').textContent=['白橡木格栅 · 纸灯与木框灯','奶油色线框 · 黄铜与三联吊灯','深色岩板 · 磁吸轨道与线性吊灯'][i]+'　'+lamps.length+' 个光源'
lighting()
}

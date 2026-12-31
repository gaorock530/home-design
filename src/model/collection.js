// Catalog entries only. The CAD proxies share the bounds of the Blender packs.
const activeNames={ChillDesk:'X-WIN I Chill 智控升降桌',XD:'骁骑 XD1 电竞升降桌',Wing:'26款掌控者 电竞升降桌',Row:'OES 双桨划船机'}
const fittingNames={Bowl:'九牧 枪灰单槽水槽',Washer:'美的 X6P Ultra 洗碗机',Oven:'美的 嵌入式烤箱',Heater:'海尔 JSLQ27-16E5SDU1 燃气热水器',Rain:'方形顶喷花洒套装'}
const g513='林氏 G513-A/C 电动沙发'
const reclineNames={ThreeClosed:g513,FourClosed:'G513 四座',ThreeOpen:'G513 三座展开',FourOpen:'G513 四座展开'}
products.set(g513,{main:'Nappa',color:'#302a29',tones:{黑茶色:'#302a29',栗木棕:'#a46440'},
 spec:'座高 460，座深 560，扶手高 660 mm。面向沙发分左右。收起深 1030，脚托全开深 1560 mm。靠背最多再后倾 25°，预留 185 mm（模拟）。',
 sizes:[3150,2700,3400,3720].flatMap(w=>[1030,1560].map(d=>[w,d,970])),
 boxes:sofaBoxes(3150,1030,970,460,370)})
function liftDesk(width,depth,span,leg){
 return [[-width/2,-depth/2,725,width/2,depth/2,750,10],[-span/2,-80,665,span/2,80,725,4],
 [-width*.245,153,665,width*.245,273,725,4],
 [width/2-262,-depth/2,693,width/2-138,70-depth/2,725,4],
 ...[-span/2,span/2].flatMap(x=>[
  [x-52,-300,684,x+52,300,725,4],[x-29,-145,647,x+29,-41,705,4],
  [x-leg/2,-310,0,x+leg/2,310,45,4],[x-leg/2,-50,45,x+leg/2,50,725,4]])]
}
products.set(activeNames.ChillDesk,{main:'Oak',color:'#cf9663',tones:{'红橡木色 · 白腿':'#cf9663','黑胡桃色 · 黑腿':'#654333'},
 spec:'双电机，桌高 730–1220 mm。600 mm 主板与 150 mm 后板，圆形双节立柱。可在属性中改高度。',
 sizes:[1400,1200,1600].map(w=>[w,750,750]),boxes:liftDesk(1400,750,1040,80),rise:[730,1220]})
products.set(activeNames.XD,{main:'Slate',color:'#25252b',spec:'25 mm 桌板。1400 标准/升级款为单电机，桌高 720–1170 mm。旗舰款双电机，桌高 710–1170 mm。',
 sizes:[1800,1400,1600,2000].map(w=>[w,w===1400?700:800,750]),boxes:liftDesk(1800,800,1600,80),rise:[710,1170]})
products.set(activeNames.Wing,{main:'Slate',color:'#28272a',spec:'暗夜黑，25 mm 桌板、三节钢柱、双电机。桌高 640–1290 mm。机甲侧脚带紫色灯条，未含电脑设备。',
 sizes:[1800,1670,2000].map(w=>[w,833,750]),boxes:liftDesk(1800,833,1560,150),rise:[640,1290]})
products.set(activeNames.Row,{main:'Steel',color:'#a4a9ae',spec:'底座宽 310，长 1320，脚踏高 320 mm。含双桨的静态外宽 620、总高 780 mm 为估算，未含运动净空。',
 boxes:[[-155,-660,0,155,-402,320,4],[-40,-460,120,40,660,320,10],[-155,580,0,155,660,150,10],
 [-145,250,310,145,525,435,4],...[-225,225].map(x=>[x-85,-212,88,x+85,24,780,10])]})
products.set(fittingNames.Bowl,{main:'Slate',color:'#434144',spec:'304 不锈钢 · 06591-9AZ-1 宽 780，06590-9AZ-1 宽 700 mm。含沥水篮与龙头，台面以上高约 385 mm。未标盆深，仅模拟台面可见部分，不切割橱柜。',
 sizes:[[780,480,385],[700,480,385]],boxes:[[-390,-240,0,390,240,20,10],[-36,0,20,36,226,385,4],[-348,-210,20,-120,155,30,4]]})
products.set(fittingNames.Washer,{main:'Slate',color:'#37383d',spec:'X6P Ultra · 598 × 585 × 775 mm，20 套，额定功率 1828 W，工作周期用水 10.4 L。',
 boxes:[[-299,-292.5,80,299,292.5,775,10],[-270,-220,0,270,270,80,4]]})
products.set(fittingNames.Oven,{main:'Slate',color:'#454449',spec:'黑钢玻璃 · 595 × 568 × 454 mm。图中未标型号，不含高柜。按底高 900 mm 示意。',
 bottom:900,wall:true,boxes:[[-297.5,-250,0,297.5,284,454,10],[-246,-284,312,246,-250,336,8]]})
products.set(fittingNames.Heater,{main:'Enamel',color:'#9ab6c9',spec:'天然气 12T · 机身 340 × 175 × 540 mm。按机身外框占位，烟口与底部接口简化，底高暂按 1250 mm。',
 bottom:1250,wall:true,boxes:[[-170,-87.5,0,170,87.5,540,10]]})
products.set(fittingNames.Rain,{main:'Trim',color:'#55565a',tones:{枪灰色:'#55565a',冰河银:'#c2c7cb',奶油白:'#f6eee0'},
 spec:'置物台 350 × 145，顶喷 295 × 210，手持 110 mm。升降杆 950–1250，示意取 1100。含软管总高约 1660，进深约 600，置物台离地约 1050 mm。',
 bottom:500,wall:true,boxes:[[-175,155,520,175,300,564,10],[-155,175,0,155,210,520,4],[-14,-200,1500,14,278,1660,10],
 [-15,228,564,15,270,1500,10],[-147.5,-300,1495,147.5,-90,1520,10]]})

// Facing the sofa, bit 0 is left, bit 1 right. Old plans have only total depth.
const footrests=o=>o.rests??(dimensions(o)[1]>=1295?3:0)
const deskRange=(type,width)=>type===activeNames.XD&&width===1400?[720,1170]:products.get(type)?.rise
// Channels in percent, ordered as L/R footrests, then L/R backrests.
function sofaPose(o){
 const mask=footrests(o)
 return o.recline||[mask&1?100:0,mask&2?100:0,0,0]
}
const restMask=p=>(p[0]>0?1:0)+(p[1]>0?2:0)
function validRecline(o){
 const a=o.recline
 return a===undefined||o.type===g513&&Array.isArray(a)&&a.length===4&&
  a.every(n=>Number.isFinite(n)&&n>=0&&n<=100)&&o.rests===restMask(a)
}
// 185 mm covers the swept rear contour measured from the two GLB widths.
const backTravel=percent=>1.85*percent
function sofaSpan(p){
 const front=5.3*Math.max(p[0],p[1]),rear=backTravel(Math.max(p[2],p[3]))
 return {depth:1030+front+rear,offset:(front-rear)/2}
}
function sofaShift(o,candidate){
 const from=sofaSpan(sofaPose(o)),to=sofaSpan(sofaPose(candidate))
 return from.offset*dimensions(o)[1]/from.depth-to.offset*dimensions(candidate)[1]/to.depth
}
function pieceParts(o,k){
 if(cabinetTypes[o.type])return cabinetParts(o)
 if(o.type!==g513)return k.list
 const p=sofaPose(o)
 if(!p.some(Boolean))return k.list
 const {depth,offset}=sofaSpan(p),y=v=>(v+offset)*k.h/depth
 const parts=k.list.map(b=>b.slice())
 for(const b of parts){b[2]=y(b[2]);b[5]=y(b[5])}
 const seats=dimensions(o)[0]>=3300?4:3,base=seats===4?3400:3150
 const edge=(base/2-370)*k.w/base,span=2*edge/seats
 for(let i=0;i<2;i++){
  const x=i?edge-span:-edge
  if(p[i])parts.push(['家具/'+g513,x,y(-515-5.3*p[i]),40,x+span,y(-515),470,10])
  if(p[i+2])parts.push(['家具/'+g513,x,y(515),350,x+span,y(515+backTravel(p[i+2])),970,10])
 }
 return parts
}

function validPresetValue(o,v){
 const range=products.get(o.type)?.rise
 return range?integer(v,...range):o.type===g513&&Array.isArray(v)&&v.length===4&&v.every(x=>integer(x,0,100))
}
function validTiming(p){
 return p.timing===undefined||p.linked&&p.timing&&integer(p.timing.step,1,200)&&
  integer(p.timing.delay,0,60000)&&integer(p.timing.speed,25,300)
}
function validPresets(o){
 if(o.presets===undefined)return true
 const names=new Set()
 return Array.isArray(o.presets)&&o.presets.length<=32&&o.presets.every(p=>{
  if(!p||typeof p.name!=='string'||!p.name||p.name.length>32||p.name.trim()!==p.name||
    typeof p.linked!=='boolean'||!validTiming(p)||!validPresetValue(o,p.value))return false
  const key=p.linked+':'+p.name
  if(names.has(key))return false
  names.add(key)
  return true
 })
}
// Two optional slots on each instance. Store only the actuator coordinates.
function validMemories(o){
 const slots=o.memories
 if(slots===undefined)return true
 const range=products.get(o.type)?.rise
 return (o.type===g513||!!range)&&Array.isArray(slots)&&slots.length===2&&slots.every(v=>
  v===null||validPresetValue(o,v))
}

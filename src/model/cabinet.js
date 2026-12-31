// The case dimensions stay editable. Appliance and board dimensions are in mm.
const cabinetTypes={
 定制衣柜:{size:[1600,600,2300],bays:['挂衣','柜门','层板'],shelves:4},
 定制橱柜:{size:[1800,620,900],bays:['柜门','抽屉','柜门'],shelves:1},
 定制书柜:{size:[1200,320,2100],bays:['层板','层板','层板'],shelves:5}
}
const inserts={
 洗碗机:[fittingNames.Washer,598,585,775],
 烤箱:[fittingNames.Oven,595,568,454],
 '水槽 700':[fittingNames.Bowl,700,480,385],
 '水槽 780':[fittingNames.Bowl,780,480,385],
 燃气灶:['厨房灶具',915,470,37]
}
const cabinetOptions=type=>['层板','柜门','抽屉',...(type==='定制橱柜'?Object.keys(inserts):['挂衣'])]
for(const [type,{size:[w,d,h]}] of Object.entries(cabinetTypes)){
 products.set(type,{color:'#c59e76',tones:{原木:'#c59e76',暖白:'#eee8dc',深胡桃:'#644935'},
  spec:'添加后编辑分格、层板和尺寸。板厚 18 mm。'+(type==='定制橱柜'?'可按格嵌入电器，台面高为柜高。开孔、散热和接管需按实物复核。':''),
  boxes:[[-w/2,-d/2,0,w/2,d/2,h,10]]})
}
const wallTV='壁挂电视',wallHood='壁挂油烟机'
products.set(wallTV,{wall:true,bottom:900,color:'#171d24',spec:'薄边屏和背挂架。示意尺寸，可调整离地高度。',
 sizes:[[1450,75,835],[1230,75,710],[1670,75,960]],
 boxes:[[-725,-32,0,725,5,835,4],[-716,-37.5,14,716,-32,826,10],[-245,5,240,245,37.5,595,8],[-19,-36,4,19,-32,9,7]]})
products.set(wallHood,{wall:true,bottom:1500,color:'#34373c',spec:'顶吸式 · 集烟罩、滤网与烟道外壳。尺寸与高度为示意。',
 boxes:[[-450,-250,4,450,250,76,10],[-446,-249,76,446,248,88,8],[-220,-20,88,220,250,700,10],
 [-375,-208,88,375,220,138,4],[-118,-252,20,118,-250,58,4],
 ...[-54,-18,18,54].map(x=>[x-7,-254,34,x+7,-252,42,7]),
 ...Array.from({length:21},(_,i)=>[i*34-350,-180,0,i*34-330,190,4,8])]})
const wallAppliance=type=>[wallTV,wallHood,fittingNames.Heater].includes(type)
function cabinetSpec(o){
 const def=cabinetTypes[o.type]
 return o.cabinet||{bays:def.bays,shelves:def.shelves}
}
function cabinetLayout(o){
 const [w,d,h]=dimensions(o),{bays,shelves}=cabinetSpec(o)
 const kitchen=o.type==='定制橱柜'
 let depth=kitchen?300:200,height=Math.max(kitchen?450:360,120+shelves*45)
 const widths=bays.map(name=>{
  const unit=inserts[name]
  if(!unit){
   if(name==='挂衣'){depth=Math.max(depth,480);height=Math.max(height,950)}
   return 200
  }
  const top=name==='燃气灶'||name.startsWith('水槽')
  depth=Math.max(depth,unit[2]+(top?70:12))
  height=Math.max(height,top?550:unit[3]+(name==='洗碗机'?30:125))
  return unit[1]+(top?40:6)
 })
 const min=widths.reduce((sum,n)=>sum+n,18*(bays.length+1))
 const issue=w<min||h<height||d<depth?'当前分格至少需要 '+min+' × '+depth+' × '+height+' mm（宽 × 深 × 高）':
  h+Math.max(0,...bays.map(name=>name.startsWith('水槽')||name==='燃气灶'?inserts[name][3]:0))>2800?'台面设备超过层高':''
 const {spans=[],levels=[]}=cabinetSpec(o)
 const free=widths.filter((_,i)=>!spans[i]).length
 const remain=w-min-widths.reduce((sum,n,i)=>sum+(spans[i]?spans[i]-n:0),0)
 const invalid=widths.findIndex((n,i)=>spans[i]&&spans[i]<n)
 const badLevel=levels.findIndex(row=>row.some((z,i)=>z<(row[i-1]??80)+36||z>h-(kitchen?60:48)))
 const warning=issue||(invalid>=0?'第 '+(invalid+1)+' 格净宽至少 '+widths[invalid]+' mm':
  remain<-.001?'固定净宽超出可用宽度，请缩小或留空一格':!free&&remain>.001?'剩余 '+Math.round(remain)+' mm，请留一格自动分配':
  badLevel>=0?'第 '+(badLevel+1)+' 格层板须自下而上，相隔至少 36 mm，并在柜体内':'')
 return {widths:widths.map((n,i)=>spans[i]||n+remain/free),issue:warning}
}
function validCabinet(o){
 if(o.hang!==undefined&&(!wallAppliance(o.type)||!Number.isFinite(o.hang)||o.hang<0||o.hang+dimensions(o)[2]>2800))return false
 if(!Object.hasOwn(cabinetTypes,o.type))return o.cabinet===undefined
 if(o.cabinet!==undefined&&(!o.cabinet||typeof o.cabinet!=='object'))return false
 const cfg=cabinetSpec(o)
 const aligned=(key,check)=>cfg[key]===undefined||Array.isArray(cfg[key])&&cfg[key].length===cfg.bays.length&&cfg[key].every(check)
 return Array.isArray(cfg.bays)&&integer(cfg.bays.length,1,8)&&integer(cfg.shelves,0,10)&&
  aligned('spans',v=>integer(v,0,14045))&&aligned('levels',v=>Array.isArray(v)&&v.length<=10&&v.every(z=>integer(z,1,2800)))&&
  aligned('travel',v=>integer(v,1,100))&&aligned('left',v=>typeof v==='boolean')&&
  aligned('opened',(v,i)=>integer(v,0,drawerCount(o,cfg.bays[i])))&&
  (cfg.rate===undefined||Number.isFinite(cfg.rate)&&cfg.rate>=0&&cfg.rate<=10000)&&
  cfg.bays.every(name=>cabinetOptions(o.type).includes(name))&&!cabinetLayout(o).issue
}
function drawerCount(o,name){
 if(name==='抽屉')return Math.max(2,Math.round((dimensions(o)[2]-(o.type==='定制橱柜'?92:80))/230))
 return name==='柜门'||name==='燃气灶'||typeof name==='string'&&name.startsWith('水槽')?1:0
}
function cabinetParts(o,cutList){
 const [w,d,h]=dimensions(o),{bays,shelves}=cabinetSpec(o),{widths,issue}=cabinetLayout(o)
 if(issue)return kit.get(o.type).list
 const [sx,sy,sz]=scaleFactors(o),parts=[],{levels,left}=cabinetSpec(o)
 const kitchen=o.type==='定制橱柜',top=h-(kitchen?30:18),front=-d/2,back=d/2
 if(cutList&&kitchen)cutList.push({label:'整块台面',long:w,short:d,thick:30,bay:'整柜'})
 let bay=0,leaf
 function board(x,y,z,u,v,t,material=10,label='柜体板'){
  if(u<=x||v<=y||t<=z)return
  if(cutList&&(material===10||material===11)){
   const [thick,short,long]=[u-x,v-y,t-z].sort((a,b)=>a-b)
   cutList.push({label:material===11?'背板':label,long,short,thick,bay})
  }
  const b=['家具/'+o.type,x/sx,y/sy,z/sz,u/sx,v/sy,t/sz,material]
  if(leaf)b.leaf=leaf
  parts.push(b)
  return b
 }
 function door(l,r,z,t,drawer=0){
  if(t-z<12)return
  const n=!drawer&&r-l>650?2:1
  for(let i=0;i<n;i++){
   const width=(r-l)/n,x=l+width*i
   const edge=front,reverse=n===2?!i:left?.[bay-1]
   leaf={bay:bay-1,drawer,reach:Math.min(d-80,420),x:reverse?x+2:x+width-2,y:front+6,sign:reverse?-1:1}
   if(drawer){
    const rear=edge+d-35
    board(x+15,edge+24,z+20,x+width-15,rear,z+38,10,'抽底')
    for(const a of [x+15,x+width-33])board(a,edge+24,z+38,a+18,rear,t-26,10,'抽侧')
    board(x+33,rear-18,z+38,x+width-33,rear,t-26,10,'抽后板')
   }
   board(x+2,edge+6,z+2,x+width-2,edge+24,t-2,10,drawer?'抽面':'门板')
   if(t-z<70){leaf=null;continue}
   const y=Math.min(t-44,z+1040)
   if(!drawer&&t-z>400){
    const a=x+(reverse?width-36:36)
    board(a-5,front,y-118,a+5,front+6,y,4)
   }else board(x+width/2-52,edge,y-4,x+width/2+52,edge+6,y+4,4)
   leaf=null
  }
 }
 let l=-w/2+18
 board(-w/2,front+24,0,l,back,top)
 bays.forEach((name,i)=>{
  bay=i+1
  const r=l+widths[i],x=(l+r)/2,unit=inserts[name]
  const cut=name.startsWith('水槽')||name==='燃气灶'
  board(r,front+24,0,r+18,back,top)
  board(l,back-8,65,r,back,top,11)
  if(name!=='洗碗机'){
   board(l,front+24,62,r,back-8,80)
   board(l,front+65,0,r,front+83,62,4)
  }
  const a=i?l-9:l-18,b=i===bays.length-1?r+18:r+9
  if(cut){
   const dx=unit[1]/2-14,dy=unit[2]/2-14
   board(a,front,top,x-dx,back,h,27);board(x+dx,front,top,b,back,h,27)
   board(x-dx,front,top,x+dx,-dy,h,27);board(x-dx,dy,top,x+dx,back,h,27)
   door(l,r,62,top)
  }else board(a,front,top,b,back,h,kitchen?27:10)
  if(unit){
   const [type,width,depth,height]=unit
   const z=cut?h:name==='洗碗机'?0:Math.min(900,top-height-5)
   const y=cut?0:front+depth/2
   const proxy=board(x-width/2,y-depth/2,z,x+width/2,y+depth/2,z+height,4)
   proxy.unit={type,x,y,width,depth,height}
   if(cutList)cutList.push({label:name+(cut?' 台面开孔':' 安装净空'),long:cut?width-28:width,short:cut?depth-28:height,thick:0,bay,center:x+w/2,base:cut?d/2:z})
   if(!cut){
    for(const [start,end] of [[l,x-width/2-2],[x+width/2+2,r]])board(start,front+6,80,end,front+24,top)
    if(z>80){board(l,front+24,z-18,r,back-8,z);door(l,r,62,z)}
    door(l,r,z+height,top)
   }
  }else if(name==='挂衣'){
   board(l,front+25,top-238,r,back-8,top-220)
   board(l,-12,top-330,r,12,top-306,8)
  }else if(name==='抽屉'){
   const n=drawerCount(o,name),step=(top-62)/n
   for(let j=0;j<n;j++)door(l,r,62+j*step,62+(j+1)*step,j+1)
  }else{
   const heights=levels?.[i]?.length?levels[i]:Array.from({length:shelves},(_,j)=>80+(top-80)*(j+1)/(shelves+1))
   for(const z of heights)board(l,front+25,z-9,r,back-8,z+9,10,'层板')
   if(name==='柜门')door(l,r,62,top)
  }
  l=r+18
 })
 return parts
}

// Use the same hinge or rail for layout, swept collision and both GPU passes.
function leafAmount(o,m){
 const c=o.cabinet
 return c?.opened?.[m.bay]===(m.drawer||1)?(c.travel?.[m.bay]??100)/100:0
}
function leafTransform(m,t){
 const angle=m.drawer?0:m.sign*t*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle)
 const dx=m.drawer?t*m.delta[0]:m.x-c*m.x+s*m.y
 const dy=m.drawer?t*m.delta[1]:m.y-s*m.x-c*m.y
 return (x,y,normal=false)=>[c*x-s*y+(normal?0:dx),s*x+c*y+(normal?0:dy)]
}
function leafBox(m,t){
 const transform=leafTransform(m,t)
 const b=orientedBox(m.closed,outline(m.closed).map(([x,y])=>transform(x,y)))
 b.rig=m
 return b
}

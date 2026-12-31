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
 const extra=(w-min)/bays.length
 return {widths:widths.map(n=>n+extra),issue}
}
function validCabinet(o){
 if(o.hang!==undefined&&(!wallAppliance(o.type)||!Number.isFinite(o.hang)||o.hang<0||o.hang+dimensions(o)[2]>2800))return false
 if(!Object.hasOwn(cabinetTypes,o.type))return o.cabinet===undefined
 if(o.cabinet!==undefined&&(!o.cabinet||typeof o.cabinet!=='object'))return false
 const cfg=cabinetSpec(o)
 return Array.isArray(cfg.bays)&&integer(cfg.bays.length,1,8)&&integer(cfg.shelves,0,10)&&
  cfg.bays.every(name=>cabinetOptions(o.type).includes(name))&&!cabinetLayout(o).issue
}
function cabinetParts(o){
 const [w,d,h]=dimensions(o),{bays,shelves}=cabinetSpec(o),{widths,issue}=cabinetLayout(o)
 if(issue)return kit.get(o.type).list
 const [sx,sy,sz]=scaleFactors(o),parts=[]
 const kitchen=o.type==='定制橱柜',top=h-(kitchen?30:18),front=-d/2,back=d/2
 function board(x,y,z,u,v,t,material=10){
  if(u<=x||v<=y||t<=z)return
  const b=['家具/'+o.type,x/sx,y/sy,z/sz,u/sx,v/sy,t/sz,material]
  parts.push(b)
  return b
 }
 function door(l,r,z,t,drawer=false){
  if(t-z<12)return
  const n=!drawer&&r-l>650?2:1
  for(let i=0;i<n;i++){
   const width=(r-l)/n,x=l+width*i
   board(x+2,front+6,z+2,x+width-2,front+24,t-2)
   if(t-z<70)continue
   const y=Math.min(t-44,z+1040)
   if(!drawer&&t-z>400){
    const a=x+(n===2&&!i?width-36:36)
    board(a-5,front,y-118,a+5,front+6,y,4)
   }else board(x+width/2-52,front,y-4,x+width/2+52,front+6,y+4,4)
  }
 }
 let l=-w/2+18
 board(-w/2,front+24,0,l,back,top)
 bays.forEach((name,i)=>{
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
   if(!cut){
    for(const [start,end] of [[l,x-width/2-2],[x+width/2+2,r]])board(start,front+6,80,end,front+24,top)
    if(z>80){board(l,front+24,z-18,r,back-8,z);door(l,r,62,z)}
    door(l,r,z+height,top)
   }
  }else if(name==='挂衣'){
   board(l,front+25,top-238,r,back-8,top-220)
   board(l,-12,top-330,r,12,top-306,8)
  }else if(name==='抽屉'){
   const n=Math.max(2,Math.round((top-62)/230)),step=(top-62)/n
   for(let j=0;j<n;j++)door(l,r,62+j*step,62+(j+1)*step,true)
  }else{
   for(let j=1;j<=shelves;j++){
    const z=80+(top-80)*j/(shelves+1)
    board(l,front+25,z-9,r,back-8,z+9)
   }
   if(name==='柜门')door(l,r,62,top)
  }
  l=r+18
 })
 return parts
}

let chairOut=false
// Furniture instances store a centre, quarter-turns and independent finish.
let themePalette,kit=new Map(),fixed=[],items,placed=[],basePalette=[],snapLamps=[]
function groupOf([name,x,y,z,u,v,t,m]){
 const n=name.split('/')[1]
 if(n.startsWith('沙发'))return '沙发'
 if(/主卧大床|东卧双人床/.test(n)&&u-x<=420&&(z===0||z===480))
  return n[0]+'卧床头柜'+(y>3000?'北':'南')
 if(n==='床头灯')return (x<3000?'主':'东')+'卧床头柜'+(y>3000?'北':'南')
 if(n==='地毯织边')return '客厅地毯'
 if(n==='电视柜'&&z>500)return null
 if(/工作室悬架|资料夹|工作室桌面灯/.test(n))return null
 if(/儿童椅/.test(n))return '儿童书椅'
 if(/儿童床/.test(n))return '儿童床'
 if(/儿童学习桌|学习桌|抽屉|桌垫|画册|文具|学习台灯/.test(n)&&x<3700)return '学习桌'
 if(/床尾书格|书格|绘本|图册/.test(n))return '床尾书格'
 if(/儿童房移门柜|换季储物|衣柜踢脚|移门饰板|移门拉手/.test(n))return '儿童移门柜'
 if(name.startsWith('家具/')&&/电脑椅|脚轮|扶手/.test(n))return '电脑椅'
 if(/工作室收纳柜|收纳柜分缝|打印机|出纸槽/.test(n))return '工作室收纳柜'
 if(/工作室电脑桌|升降桌架|桌下理线槽|工作室桌垫|屏幕|显示器|显示面板|键盘|键帽|鼠标|电脑主机|主机/.test(n))return '电脑桌'
 if(/^(家具|柜体)\//.test(name))return n
 return null
}
function body(b){return !/灯具|饰面/.test(b[0])}
function bounds(parts){
 let a=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
 for(let b of parts)for(let j=0;j<3;j++){a[j]=Math.min(a[j],b[j+1]);a[j+3]=Math.max(a[j+3],b[j+4])}
 return a
}
// Catalog-only pieces. Their proxy boxes also drive CAD, collision and fallback rendering.
const piano='钢琴 KAWAI CA901EP',gaming='电竞椅 傲风 C3 Pro'
const products=new Map([
 [piano,{color:'#231e20',spec:'KAWAI CA901EP · 1445 × 470 × 1010 mm\n黑色亮面琴体、88 键、三踏板。按参考图建模，不含琴凳。',
  boxes:[[-722.5,45,0,722.5,235,1010,10],[-722.5,-235,616,722.5,45,758,10],
   [-631,-226,758,631,23,771,7],[-722.5,-235,0,-684,45,616,10],[684,-235,0,722.5,45,616,10],[-116,-75,20,116,45,71,24]]}],
 [gaming,{color:'#2d2c30',spec:'AutoFull 傲风 C3 Pro · 黑金\n五爪底座 700，按 700 × 700 mm 估算占地。总高 1190–1270，座高 440–520，默认 1230 / 480 mm。座宽 525，座长 580，座深 340–430，坐垫厚 115，靠背宽 550、高 800，扶手面 90 × 275，离地 590–740 mm。\n全钢框架、高弹定型棉、工学腰托 Pro、呼吸循环坐垫、亲肤软包扶手、四级气压杆、尼龙五爪和软 PVC 静音轮。图片标注为手工测量值。',
  boxes:[[-350,-350,0,350,350,145,10],[-48,-48,145,48,48,365,4],
   [-262.5,-298,365,262.5,282,480,10],[-275,124,480,275,324,1230,10],
   [-350,-162,361,-260,113,670,10],[260,-162,361,350,113,670,10]]}]
])
const sofa513='PS513 组合沙发',solo8001='8001 单人沙发',walnutTV='胡桃木电视柜',sideTea='双层茶几',smartmi='智米智能马桶 3S'
const salonNames={Four:sofa513,Three:'PS513 三座',Recliner:solo8001,Low:walnutTV,Long:'四抽柜',Wide:'五抽柜',Tea:sideTea,Smartmi:smartmi}
const sofaBoxes=(w,d,h,s,a)=>[[-w/2,-d/2,0,w/2,d/2,s,10],[-w/2,d/2-350,s,w/2,d/2,h,10],
 [-w/2,-d/2,s,-w/2+a,d/2,610,10],[w/2-a,-d/2,s,w/2,d/2,610,10]]
products.set(sofa513,{color:'#363537',main:'Nappa',spec:'PS513 · 深 1090，高 920 mm。座深 600，扶手高 610。按座高 430 建模，C/E 款实物座高 450。总长含软包。',
 sizes:[3570,3970,3190,2830,2570].map(w=>[w,1090,920]),boxes:sofaBoxes(3570,1090,920,430,355)})
products.set(solo8001,{color:'#bc6639',main:'Nappa',spec:'8001 · 880 × 910 × 1000 mm。座宽 450，座深 540，座高 460，扶手高 600。收起姿态。',
 boxes:sofaBoxes(880,910,1000,460,215)})
products.set(walnutTV,{color:'#905d42',main:'Oak',spec:'深 300，高 360 mm。1600–2000 三抽，2200 四抽，2400 五抽。手工测量误差约 20–30 mm。',
 sizes:[2000,1600,1800,2200,2400].map(w=>[w,300,360]),boxes:[[-1000,-150,0,1000,150,360,10]]})
products.set(sideTea,{color:'#845238',main:'Oak',spec:'主台高 360，侧台高 380 mm。总长按包含侧台估算，基准款侧台 400 × 300 mm。手工测量误差约 20–30 mm。',
 sizes:[1200,1000,1300,1400].flatMap(w=>[600,500].map(d=>[w,d,380])),
 boxes:[[-380,-300,0,600,300,360,10],[-600,-284,0,-380,284,16,4],[-535,-130,16,-515,130,366,4],[-600,-150,366,-200,150,380,4]]})
products.set(smartmi,{color:'#f3f6fa',main:'Ceramic',spec:'智米 3S · ZNMTY11ZM-300 / -400。宽 410 × 深 693 × 高 465 mm，220 V，780 W。安装坑距需现场确认。',
 boxes:[[-205,-346.5,0,205,346.5,465,10]]})
const fridge='海尔 617L 十字对开冰箱',vanity='多瑞 R30 洗漱台与镜柜'
const studyDesk='浪森昼光 Ultra 3.0 学习桌',studyChair='浪森舒背学习椅'
const familyNames={Chill:fridge,Daily:vanity,Study:studyDesk,Seat:studyChair}
const bowls=new Map([[910,570],[610,440],[710,480],[810,510],[1010,620],[1110,630],[1210,670]])
products.set(fridge,{tones:{丝缎灰:'#62666d',冰雪白:'#f4f5f3'},color:'#62666d',main:'Enamel',spec:'海尔 BCD-617WGHTDB9VBU1 · 617 L · 钣金面板，冰雪白 / 丝缎灰。含把手与电源线，905 × 594 × 1925 mm。',
 boxes:[[-452.5,-297,0,452.5,297,1925,10]]})
products.set(vanity,{color:'#e4dcd4',main:'Putty',spec:'多瑞 R30 陶瓷盆 · 盆深约 150，镜柜高 750、深 150 mm。示例台面高 850、镜柜底高 1250 mm，总高可改。',
 sizes:[...bowls.keys()].map(w=>[w,500,2000]),boxes:[[-455,-250,299,455,250,850,10],[-455,100,1250,455,250,2000,7],[-25,30,850,25,220,1010,8]]})
products.set(studyDesk,{color:'#e1c59b',main:'Birch',spec:'北美花旗松桌面和书架，碳钢桌腿、背板和抽屉。桌高 640–850 mm，书架高 850。可连椅成组添加。',
 sizes:[[1050,650,1590],[1200,650,1590]],boxes:[[-525,-325,620,525,325,740,10],[-500,0,740,500,325,1590,10],
 ...[-435,435].map(x=>[x-45,-325,0,x+45,325,620,7])]})
products.set(studyChair,{color:'#e8e5dd',main:'Putty',spec:'座面 440 × 420 mm。座高 350–550，整椅高 790–990 mm。',
 boxes:[[-300,-340,0,300,340,140,10],[-230,-245,140,230,235,450,7],[-195,128,450,195,270,890,10],
 ...[-238,238].map(x=>[x-40,-165,390,x+40,86,600,10])]})
const hasStrip=o=>o?.type===studyDesk||o?.type===vanity||!!products.get(o?.type)?.rise
const stripLevel=o=>o.strip??(o.type===activeNames.ChillDesk?0:75)
function showProductSpec(id,type){
 const product=products.get(type)
 $(id).hidden=!product
 $(id).textContent=product?'原型规格 · '+product.spec:''
}
// Store an override only when a built-in is changed. Attached pieces use furniture-local identity.
const decorTypes={
 '吸顶灯':[420,420,85,1],'线性灯':[950,105,65,1],'筒灯':[145,145,80,1],
 '吊灯':[340,340,290,1],'落地灯':[330,330,1580,1],'台灯':[210,210,425,1],
 '陶瓷花器':[200,200,310],'绿植':[330,330,720],'装饰画':[650,42,470],
 '艺术摆件':[270,170,315],'书籍':[270,185,75],'餐盘':[220,220,24],
 '靠枕':[410,165,385],'窗帘':[420,84,2590],'地毯':[1800,1400,15],'层板':[920,280,42]
}
const blankDress=()=>({overrides:{},added:[]})
let dress=blankDress(),accessories=new Map()
const hasDress=()=>dress.added.length||Object.keys(dress.overrides).length||items?.some(o=>o.decor&&Object.keys(o.decor).length)
function validDecor(v,original=false){
 return v&&(v.replica===undefined||validSize(v.replica)&&typeof v.template==='string'&&v.template.length<=100)&&validMount(v.mount)&&(original&&v.type==='原件'||Object.hasOwn(decorTypes,v.type))&&
  (v.scale===undefined||Number.isFinite(v.scale)&&v.scale>=.25&&v.scale<=3)&&[v.x,v.y,v.z,v.angle,v.power].every(Number.isFinite)&&
  (v.anchorSize===undefined||Array.isArray(v.anchorSize)&&v.anchorSize.length===4&&validSize(v.anchorSize.slice(0,3))&&Number.isFinite(v.anchorSize[3]))&&
  (v.anchor===undefined||Array.isArray(v.anchor)&&v.anchor.length===3&&v.anchor.every(Number.isFinite)&&getRoom(v.anchor[0],v.anchor[1])>=0&&v.anchor[2]>=0&&v.anchor[2]<4)&&
  v.angle>=-360&&v.angle<=360&&v.power>=0&&v.power<=200&&v.z>=0&&v.z+(decorTypes[v.type]?.[2]||0)*(v.scale??1)<=2800.001&&getRoom(v.x,v.y)>=0
}
function validOverrides(v){
 return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=500&&
 Object.entries(v).every(([k,d])=>k.length<=100&&k!=='__proto__'&&(d===false||validDecor(d,true)))
}

function register(key,label,x,y,z,light=false,owner=null){
 const changes=owner?owner.decor:dress.overrides
 let value=changes?.[key]
 if(owner&&value?.anchor&&!value.mount){
  const [a,b,r]=value.anchor,turn=(owner.r-r)*90
  const [w,d,h]=dimensions(owner),[ow,od,oh,base]=value.anchorSize||[w,d,h,elevation(owner)]
  const [l,m]=rotated(value.x-a,value.y-b,0,0,-90*r)
  const [dx,dy]=rotated(l*w/ow,m*d/od,0,0,90*owner.r)
  const bottom=elevation(owner)+(value.z-base)*h/oh
  value={...value,x:owner.x+dx,y:owner.y+dy,z:bottom,angle:value.type==='原件'?value.angle:wrapAngle(value.angle+turn)}
 }
 const id=owner?'@'+items.indexOf(owner)+':'+key:key
 if(!accessories.has(id))accessories.set(id,{id,key,label,owner,x,y,z,light,value})
 return id
}
function muted(key,o){const p=(o?o.decor:dress.overrides)?.[key];return p!==undefined&&p?.type!=='原件'}
function originalDecoration(b){
 const [n,x,y,z,u,,,m]=b,name=n.slice(3)
 if(b.slot)return b.slot
 if(name==='客厅地毯'||name==='地毯织边')return '客厅地毯'
 if(n.startsWith('灯具/'))return name==='磁吸轨道'?name+'·'+x:name
 if(/鼠标|键盘|键帽|显示器|显示面板|屏幕|打印机|出纸槽|电脑主机/.test(name))return /键/.test(name)?'键盘':/屏幕|显示/.test(name)?'显示器':/打印|出纸/.test(name)?'打印机':name
 if(name==='茶几'&&z>=410)return '茶几书册'
 if(/沙发格枕|沙发抱枕|儿童床枕|儿童床被|儿童床尾毯|主机指示灯/.test(name))return name
 if(/^(主卧大床|东卧双人床)$/.test(name)&&z>=540)return name+(z>600?'床尾毯':u-x<500?'枕头'+y:'被子')
 if(/^(资料夹|绘本|图册|画册|文具|桌垫|工作室桌垫|工作室悬架|悬浮木架|黑钢搁板)$/.test(name))return name+'·'+x+','+y+','+z
 if(name==='电视背景')return m===16?'背景灯带'+y:name
 if(name==='电视柜'&&z>500)return '壁挂电视'
 if(/^(主卧大床|东卧双人床)$/.test(name)&&z===480)return '床头灯'
 return null
}
function keepDecoration(b,src=b,o=null){
 const key=originalDecoration(src)
 if(!key)return true
 const label=key.split('@')[0],light=b[0].startsWith('灯具/')||b[7]===16||key==='床头灯'
 const id=register(key,label,(b[1]+b[4])/2,(b[2]+b[5])/2,b[3],light,o)
 b.accessory=id
 return !muted(key,o)
}
function collectDecor(){
 for(const [key,x,y,w=1120,h=560,z=1350] of [['儿童房画',1005,7480,1190,620,1160],['沙发挂画',6784,2730,1580,790,1200],['主卧画',206,1710],['东卧画',11058,2350]]){
  if(dress.overrides[key]||wallBases.some(b=>Math.abs(b[4]-x)<1&&b[2]<=y&&b[5]>y))accessories.get(register(key,key,x+25,y+w/2,z)).size=[50,w,h]
 }
 for(const name of ['工作室移门','客厅移门']){
  const g=frameGroups.get(name),f=shell.frames[name]||{shift:0,width:g.width,mode:'frame'}
  if(f.mode==='frame')for(let j=0;j<2;j++){
   const key=name+(j?'右帘':'左帘')
   register(key,key,g.start+f.shift+(j?f.width-185:185),1740,32)
  }
 }
 register('阳台绿植','阳台绿植',9720,1170,0)
 if(theme===0&&!shell.removed.includes('墙体/CAD38')){
  for(let i=0;i<6;i++)register('搁板藏书'+i,'搁板藏书 '+(i+1),10630,3930+i*43,920)
  register('搁板花器','搁板花器',10625,4115,1360)
 }
 for(const {o} of placed){
  const add=(key,x,y,z)=>register(key,key,...position(o,x,y),scaledZ(o,z,elevation(o)-kit.get(o.type).z),false,o)
  if(o.type==='茶几')add('茶几花瓶',8320,3130,410)
  if(o.type==='餐桌'){
   add('餐桌花瓶',8550,7520,770)
   for(const y of [7115,7890])for(const x of [8300,8800])add('餐盘'+x+'·'+y,x,y,770)
  }
 }
 dress.added.forEach((value,i)=>accessories.set('+'+i,{id:'+'+i,index:i,value,label:value.type}))
 layoutDecor()
}
function decorDimensions(p,entry){
 const [w,d,h,light]=p.replica?[...p.replica,decorTypes[p.type]?.[3]]:p.type==='原件'?[...entry.size,entry.light]:decorTypes[p.type],s=p.scale??1
 return [w*s,d*s,h*s,light]
}
function decorPose(e){
 return e.value||{type:'原件',x:e.x,y:e.y,z:e.z,power:100,scale:1,angle:0}
}
function decorBox(p,entry){
 const [w,d,h]=decorDimensions(p,entry)
 const b=['',p.x-w/2,p.y-d/2,p.z,p.x+w/2,p.y+d/2,p.z+h]
 return twist(b,b,p.angle)
}
function transformPoint(e,x,y,z){
 const p=e.value,s=p.scale??1,[a,b]=rotated(x-e.x,y-e.y,0,0,p.angle)
 return [p.x+s*a,p.y+s*b,p.z+s*(z-e.z)]
}
function layoutDecor(){
 const groups=new Map()
 for(const b of M.B)if(b.accessory){
  if(!groups.has(b.accessory))groups.set(b.accessory,[])
  groups.get(b.accessory).push(b)
 }
 for(const e of accessories.values()){
  const parts=groups.get(e.id),p=e.value
  if(parts){
   const [x,y,z,u,v,t]=bounds(parts)
   e.x=(x+u)/2;e.y=(y+v)/2;e.z=z;e.size=[u-x,v-y,t-z]
  }else e.size??=/帘$/.test(e.key)?[360,72,2708]:
   /餐盘/.test(e.key)?[270,270,22]:/藏书/.test(e.key)?[145,40,280]:
   e.key==='阳台绿植'?[480,480,1130]:[200,200,370]
  if(!p)continue
  if(p.type!=='原件'){emitDecor(e);continue}
  for(const b of parts||[]){
   const src=Object.assign(b.slice(),{quad:b.quad,local:b.local})
   const ring=outline(b).map(([x,y])=>transformPoint(e,x,y,0).slice(0,2))
   const next=orientedBox(src,ring)
   next[3]=transformPoint(e,0,0,b[3])[2];next[6]=transformPoint(e,0,0,b[6])[2]
   // World geometry drives collision, shadows and export. The walk mesh is
   // transformed once after its original detail and owner transform are built.
   const i=M.B.indexOf(b)
   M.B[i]=Object.assign(next,{original:src,accessory:e.id,owner:b.owner,source:b.source,dz:b.dz})
   if(b.owner){
    const boxes=placed.find(a=>a.o===b.owner).boxes
    boxes[boxes.indexOf(b)]=M.B[i]
   }
  }
 }
 lamps=lamps.map(l=>{
  const e=accessories.get(l.slot)
  if(e?.value?.type!=='原件')return l
  const [x,y,z]=transformPoint(e,...l)
  return [x,y,z,l[3],l[4]*e.value.power/100,l[5],getRoom(x,y)]
 })
}

function emitDecor(entry){
 const {type,x,y,z,power,angle,scale=1}=entry.value,[w,d,h,light]=decorTypes[type]
 const box=(a,b,width,depth,mat,offset=0)=>{
  a*=scale;b*=scale;width*=scale;depth*=scale;offset*=scale
  const local=[(light?'灯具/':'饰品/')+type,x-width/2,y-depth/2+offset,z+a,x+width/2,y+depth/2+offset,z+b,mat]
  const part=twist(local,['',x,y,0,x,y],angle)
  part.accessory=entry.id;part.customDecor=true;M.B.push(part)
 }
 if(entry.value.replica){
  const [a,b,c]=entry.value.replica
  box(0,c,a,b,light&&power?16:7)
  if(light&&power)lamps.push([x,y,z,1550,power/100,0,getRoom(x,y)])
  return
 }
 if(light){
  const hanging=type==='吊灯',stand=type==='台灯'||type==='落地灯'
  const level=stand?h*.76:0
  if(stand){
   box(0,18,w*.7,d*.7,4);box(18,level,22,22,24)
  }else if(hanging&&z+h*scale<2800)box(h,(2800-z)/scale,12,12,4)
  box(level,h-8,w,d,power?16:7);box(h-8,h,w*.76,d*.76,24)
  if(power)lamps.push([x,y,z+level*scale,stand?1080:1750,power/100,stand?2:0,getRoom(x,y)])
 }else if(type==='绿植'){
  box(0,230,240,240,7)
  for(let i=0;i<7;i++)box(210,h-(i%3)*60,90+i*22,76,4,(i-3)*45)
 }else if(type==='装饰画'){
  box(0,h,w,25,6);box(24,h-24,w-48,30,7);box(70,h*.62,w*.64,34,13)
 }else if(type==='书籍'){
  for(let i=0;i<3;i++)box(i*25,i*25+24,w-i*7,d,[6,7,12][i])
 }else if(type==='窗帘'){
  for(let i=0;i<9;i++)box(0,h,w,16,7,(i-4)*8)
 }else if(type==='陶瓷花器'){
  box(0,220,w,d,7);box(220,h,90,90,7)
 }else box(0,h,w,d,({'层板':6,'靠枕':8,'餐盘':7,'地毯':13})[type]??24)
}

// The source CAD labels the west cooktop as part of the south cabinet,
// and the shower columns as part of the toilets. Split by component extents.

const hides=['#816c61','#b29a83','#e3d7c4','#bebbb9','#302f32']
// Three window heads share their CAD names with door lintels. Disambiguate the
// derived geometry while keeping the original name and coordinates in finish keys.
const original=M.B.map(b=>b[3]===2245&&/^墙体\/(主卫|公卫|儿童房)上方$/.test(b[0])
 ?[b[0].replace('上方','外窗上方'),...b.slice(1)]:b),rooms=original.filter(b=>b[3]<0),people=[['男',1880,9520,2500],['女',1650,7300,5600],['儿童',900,9850,4190]],start=people.map(q=>q.slice())
let theme=0,scene=1,lamps=[],grid,selected=-1,marks=[],ground,move=null,styleNames=['日式原木','法式奶油','现代深色'],getRoom=(x,y)=>rooms.findIndex(b=>x>=b[1]&&x<=b[4]&&y>=b[2]&&y<=b[5])
// Material choices are independent of room IDs and furniture style.
let updateMaterials
const finishes=[
 ['全屋通铺 · 含双阳台及卫生间干区',25,[['奶油色柔光砖','#efe2cc',800],['象牙白柔光砖','#f1ede2',800],['暖灰柔光砖','#c8c3b9',800],['浅米洞石砖','#deceb4',600],['烟灰哑光砖','#959592',600]]],
 ['主卫与公卫 · 淋浴湿区',26,[['浅灰防滑砖','#b9bab6',300],['浅米防滑砖','#d8cbb5',300],['深灰防滑砖','#747878',300],['暖灰防滑砖','#aba398',400]]],
 ['墙面',0,[['暖白乳胶漆','#f5f0e6'],['奶咖乳胶漆','#dbccb9'],['雾灰乳胶漆','#d2d3d0'],['鼠尾草绿乳胶漆','#b2baaa']]],
 ['柜门与木饰面',9,[['白橡木','#c9ac88'],['胡桃木','#79543d'],['浅枫木','#e2caa6'],['烟熏橡木','#55453e']]],
 ['厨房及浴室台面',27,[['象牙白石英石','#f3ede3'],['暖灰石英石','#bdb7ac'],['炭黑岩板','#494947']]],
 ['木作 · 书桌、餐桌、床架及电视柜',6,[['自然橡木','#a47c56'],['黑胡桃','#654537'],['浅原木','#dbc39e']]]
]
// Surface keys refer to the original CAD segment and face, independent of mesh order.
const sides=['南','北','西','东']
const partitionNames=Array.from({length:48},(_,i)=>'墙体/隔墙'+(i+1))
const surfaceCatalog=new Map()
const wallKey=(b,side)=>partitionNames.includes(b[0])?b[0]+'·'+side:b[0].replace('外窗上方','上方')+'@'+(wallByName.get(b[0])||b).slice(1,4).join(',')+'·'+side
const walls=original.filter(b=>b[0].startsWith('墙体/'))
const wallByName=new Map(walls.map(b=>[b[0],b]))
for(let b of [...walls,...partitionNames.map(n=>[n])])for(let side of sides){
 surfaceCatalog.set(wallKey(b,side),{id:0,b,side,label:b[0].slice(3)+' · 朝'+side})
}
for(let b of rooms){
 surfaceCatalog.set(b[0],{id:25,b,label:b[0].slice(3)+'地面'})
 if(['地面/主卫','地面/公卫'].includes(b[0]))surfaceCatalog.set(b[0]+'淋浴湿区',{id:26,b,label:b[0].slice(3)+'淋浴湿区'})
}
// Keep the original CAD immutable. All coordinates and cuts below are in mm.

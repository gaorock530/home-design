// Keep the original CAD floor IDs across edits that split or merge zones.
function validCeilings(list){
 return list===undefined||Array.isArray(list)&&list.length<=rooms.length&&
  list.every((v,i)=>v&&integer(v.room,0,rooms.length-1)&&list.findIndex(e=>e.room===v.room)===i&&
   ['平顶','回形吊顶','原顶'].includes(v.style)&&['筒灯','线性灯','无灯'].includes(v.kind)&&
   integer(v.drop,60,450)&&integer(v.edge,120,600)&&integer(v.rows,1,4)&&integer(v.cols,1,5)&&
   integer(v.power,0,100)&&integer(v.strip,0,100)&&[3000,4000,6000].includes(v.kelvin))
}
function ceilingDesign(v){
 const [,x,y,,u,w]=rooms[v.room],width=u-x,depth=w-y
 const z=2800-(v.style==='原顶'?0:v.drop),edge=Math.min(v.edge,width/3,depth/3)
 const boxes=[],sources=[]
 const solid=(l,b,r,t)=>boxes.push(['吊顶/'+v.style,l,b,z,r,t,2800,7])
 const k=v.kelvin===3000?0:v.kelvin===4000?1:4
 function lamp(l,b,r,t,h,p,radius){
  boxes.push(['灯具/定制照明',l-5,b-5,h-10,r+5,t+5,h,4],['灯具/定制照明',l,b,h-13,r,t,h-10,p?16:7])
  if(p)sources.push([(l+r)/2,(b+t)/2,h-13,radius,p/100,k,v.room])
 }
 if(v.style==='平顶')solid(x,y,u,w)
 if(v.style==='回形吊顶'){
  solid(x,y,u,y+edge);solid(x,w-edge,u,w)
  solid(x,y+edge,x+edge,w-edge);solid(u-edge,y+edge,u,w-edge)
  for(const a of [x+edge-30,u-edge+14])lamp(a,y+edge,a+16,w-edge,z,v.strip,1700)
  for(const a of [y+edge-30,w-edge+14])lamp(x+edge,a,u-edge,a+16,z,v.strip,1700)
 }
 if(v.kind!=='无灯')for(let j=0;j<v.rows;j++)for(let i=0;i<v.cols;i++){
  const a=x+(i+.5)*width/v.cols,b=y+(j+.5)*depth/v.rows
  const rim=v.style==='回形吊顶'&&Math.min(a-x,u-a,b-y,w-b)>edge
  const half=Math.min(v.kind==='筒灯'?46:420,width/v.cols*.34,rim?Math.min(a-x,u-a)-edge:Infinity)
  const size=v.kind==='筒灯'?46:16
  lamp(a-half,b-size,a+half,b+size,rim?2800:z,v.power,v.kind==='筒灯'?1150:1600)
 }
 return {boxes,sources}
}
function applyCeilings(){
 // Replace only the original flush lights, preserving pendants and task lights.
 const replaced=new Set()
 for(const lamp of lamps)if(lamp.slot&&lamp[2]>=2600&&dress.ceilings.some(v=>v.room===lamp[6]))replaced.add(lamp.slot)
 lamps=lamps.filter(l=>!replaced.has(l.slot))
 M.B=M.B.filter(b=>!replaced.has(b.slot))
 for(const v of dress.ceilings){
  const {boxes,sources}=ceilingDesign(v)
  M.B.push(...boxes.filter(b=>b[0].startsWith('灯具')))
  lamps.push(...sources)
 }
}

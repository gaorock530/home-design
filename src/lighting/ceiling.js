// The CAD room survives older backups. Edited plans additionally identify
// the connected floor zone, transferred by overlap whenever the shell changes.
function validCeilings(list){
 return list===undefined||Array.isArray(list)&&list.length<=256&&
  list.every((v,i)=>v&&integer(v.room,0,rooms.length-1)&&
   (v.zone===undefined||integer(v.zone,1,256))&&
   list.findIndex(e=>v.zone?e.zone===v.zone:!e.zone&&e.room===v.room)===i&&
   ['平顶','回形吊顶','原顶'].includes(v.style)&&['筒灯','线性灯','无灯'].includes(v.kind)&&
   integer(v.drop,60,450)&&integer(v.edge,120,600)&&integer(v.rows,1,4)&&integer(v.cols,1,5)&&
   integer(v.power,0,100)&&integer(v.strip,0,100)&&[3000,4000,6000].includes(v.kelvin)&&
   (v.lights===undefined||Array.isArray(v.lights)&&v.lights.length<=256&&v.lights.every(l=>l&&
    Number.isFinite(l.x)&&Number.isFinite(l.y)&&Math.abs(l.x)<20000&&Math.abs(l.y)<20000&&['筒灯','线性灯'].includes(l.kind)&&
    Array.isArray(l.levels)&&l.levels.length===3&&l.levels.every(p=>integer(p,0,100)))))
}
const ceilingZone=v=>zoneMode()&&(v.zone?zones[v.zone-1]:zones.find(z=>z.source===v.room))
const ceilingBounds=v=>ceilingZone(v)?.bounds||rooms[v.room]
function ceilingAreas(edited){
 return edited?zones:rooms.map((bounds,source)=>{
  const [,x,y,,u,top]=bounds
  return {source,bounds,name:bounds[0].slice(3),parts:[{y,top,left:()=>x,right:()=>u}]}
 })
}
function transferCeilings(old,edited){
 if(!dress.ceilings)return
 const previous=dress.ceilings.map(v=>({v,region:v.zone&&edited?old[v.zone-1]:ceilingAreas(false)[v.room]}))
 const next=[]
 for(const region of ceilingAreas(zoneMode())){
  let best=0,source
  for(const {v,region:r} of previous){
   let area=0
   for(const a of region.parts)for(const b of r.parts)area+=sharedArea(a,b)
   if(area>best){source=v;best=area}
  }
  if(!source)continue
  const v={...source,room:region.source}
  if(region.id)v.zone=region.id
  else delete v.zone
  if(v.lights)v.lights=[]
  next.push(v)
 }
 // Route individual lights once, including ones covered by a new partition.
 for(const {v} of previous)for(const l of v.lights||[]){
  let best=Infinity,target,point
  for(const e of next){
   const p=fitLamp(e,l)
   if(!p)continue
   const d=Math.hypot(p.x-l.x,p.y-l.y)
   if(d<best){best=d;point=p;target=e}
  }
  if(target){
   target.lights??=ceilingGrid(target)
   target.lights.push(point)
  }
 }
 if(next.length)dress.ceilings=next
 else delete dress.ceilings
}
// Intersect horizontal spans through the complete height of a fixture.
// Checking both ends of each trapezoid also handles diagonal partitions.
function ceilingSpans(v,lo,hi){
 const [,x,y,,u,w]=ceilingBounds(v)
 if(lo<y||hi>w)return []
 let spans=[[x,u]]
 const region=ceilingZone(v)
 if(!region)return spans
 for(const band of zoneBands){
  if(band.top<=lo||band.y>=hi)continue
  const a=Math.max(lo,band.y),b=Math.min(hi,band.top),next=[]
  for(const p of band.parts)if(p.zone===region)for(const [l,r] of spans){
   const left=Math.max(l,p.left(a),p.left(b)),right=Math.min(r,p.right(a),p.right(b))
   if(right>left)next.push([left,right])
  }
  spans=next
 }
 return spans
}
function fitLamp(v,l){
 const [,x,y,,u,w]=ceilingBounds(v),zone=ceilingZone(v)
 const h=l.kind==='筒灯'?51:21,a=l.kind==='筒灯'?51:Math.min(425,(u-x)*.34)
 let best=Infinity,result
 function tryAt(b){
  b=Math.max(y+h,Math.min(w-h,b))
  for(const [left,right] of ceilingSpans(v,b-h,b+h)){
   if(right-left<2*a)continue
   const k=Math.max(left+a,Math.min(right-a,l.x)),d=Math.hypot(k-l.x,b-l.y)
   if(d<best){best=d;result={...l,x:k,y:b}}
  }
 }
 tryAt(l.y)
 if(best&&zone)for(const p of zone.parts)for(const b of [p.y+h,p.top-h,(p.y+p.top)/2])tryAt(b)
 return result
}
function ceilingGrid(v){
 const [,x,y,,u,w]=ceilingBounds(v),grid=[]
 if(v.kind==='无灯')return grid
 for(let j=0;j<v.rows;j++)for(let i=0;i<v.cols;i++){
  const l=fitLamp(v,{x:x+(i+.5)*(u-x)/v.cols,y:y+(j+.5)*(w-y)/v.rows,kind:v.kind,levels:Array(3).fill(v.power)})
  if(l&&!grid.some(p=>Math.hypot(p.x-l.x,p.y-l.y)<105))grid.push(l)
 }
 return grid
}
function ceilingDesign(v,sceneId=+$('scene').value){
 const [,x,y,,u,w]=ceilingBounds(v),width=u-x,depth=w-y,region=ceilingZone(v)
 const z=2800-(v.style==='原顶'?0:v.drop),edge=Math.min(v.edge,width/3,depth/3)
 const boxes=[],sources=[]
 const solid=(l,b,r,t)=>boxes.push(['吊顶/'+v.style,l,b,z,r,t,2800,7])
 const k=v.kelvin===3000?0:v.kelvin===4000?1:4
 function lamp(l,b,r,t,h,p,radius,round=false){
  boxes.push(['灯具/定制照明',l-5,b-5,h-10,r+5,t+5,h,4],['灯具/定制照明',l,b,h-13,r,t,h-10,p?16:7])
  if(round)boxes.at(-2).roundLamp=boxes.at(-1).roundLamp=true
  if(p)boxes.at(-1).emission=({3000:[255,212,151],4000:[255,241,220],6000:[213,232,255]})[v.kelvin].map(n=>n*Math.sqrt(p/100))
  if(p)sources.push([(l+r)/2,(b+t)/2,h-13,radius,p/100,k,v.room])
 }
 if(v.style==='平顶'){
  if(region)for(const p of region.parts)boxes.push(orientedBox(['吊顶/平顶',0,0,z,0,0,2800,7],p.quad))
  else solid(x,y,u,w)
 }
 if(v.style==='回形吊顶'&&!region){
  solid(x,y,u,y+edge);solid(x,w-edge,u,w)
  solid(x,y+edge,x+edge,w-edge);solid(u-edge,y+edge,u,w-edge)
  for(const a of [x+edge-30,u-edge+14])lamp(a,y+edge,a+16,w-edge,z,v.strip,1700)
  for(const a of [y+edge-30,w-edge+14])lamp(x+edge,a,u-edge,a+16,z,v.strip,1700)
 }
 if(v.style==='回形吊顶'&&region){
  // Erode wall-clear spans. Keep the outer band and illuminate its inside edge.
  const cuts=new Set()
  for(const p of region.parts){
   for(const b of [p.y,p.top])for(const d of [-edge,0,edge])if(b+d>=y&&b+d<=w)cuts.add(b+d)
   if(p.left(p.y)!==p.left(p.top)||p.right(p.y)!==p.right(p.top))
    for(let b=p.y+60;b<p.top;b+=60)cuts.add(b)
  }
  const ys=[...cuts].sort((a,b)=>a-b),bands=[]
  for(let j=1;j<ys.length;j++){
   const b=ys[j-1],t=ys[j]
   if(t-b<.01)continue
   const inside=ceilingSpans(v,b-edge,t+edge)
   for(const [l,r] of ceilingSpans(v,b,t)){
    let start=l
    for(const [a,c] of inside)if(c-a>2*edge&&a>=l&&c<=r){
     bands.push([start,b,a+edge,t,1])
     start=c-edge
    }
    bands.push([start,b,r,t,start===l?0:-1])
   }
  }
  const merged=[]
  for(const [a,b,c,d,side] of bands){
   const last=merged.find(r=>r[3]===b&&r[0]===a&&r[2]===c&&r[4]===side)
   if(last)last[3]=d
   else merged.push([a,b,c,d,side])
  }
  for(const [a,b,c,d,side] of merged){
   solid(a,b,c,d)
   if(side&&d-b>12){
    const f=side===1?c-22:a+22
    lamp(f-8,b+5,f+8,d-5,z,v.strip*Math.min(1,(d-b)/1300),1700)
   }else if(!side&&c-a>2*edge&&d-b>30){
    const f=(b+d)/2
    lamp(a+edge,f-8,c-edge,f+8,z,v.strip,1700)
   }
  }
 }
 const lights=v.lights??ceilingGrid(v)
 for(const l of lights){
  const a=l.x,b=l.y,round=l.kind==='筒灯',size=round?46:16
  const half=round?46:Math.min(420,width*.34-5,v.lights?Infinity:width/v.cols*.34)
  const lowered=boxes.some(e=>e[0].startsWith('吊顶')&&e[1]<=a&&e[4]>=a&&e[2]<=b&&e[5]>=b)
  lamp(a-half,b-size,a+half,b+size,lowered?z:2800,l.levels[sceneId],round?1150:1600,round)
 }
 return {boxes,sources,lights}
}
function applyCeilings(){
 // Replace only the original flush lights, preserving pendants and task lights.
 const replaced=new Set()
 for(const lamp of lamps)if(lamp.slot&&lamp[2]>=2600&&dress.ceilings.some(v=>v.zone?zoneAt(lamp[0],lamp[1])?.id===v.zone:v.room===lamp[6]))replaced.add(lamp.slot)
 lamps=lamps.filter(l=>!replaced.has(l.slot))
 M.B=M.B.filter(b=>!replaced.has(b.slot))
 for(const v of dress.ceilings){
  const {boxes,sources}=ceilingDesign(v)
  M.B.push(...boxes.filter(b=>b[0].startsWith('灯具')))
  lamps.push(...sources)
 }
}

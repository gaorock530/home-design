const mm=n=>+n.toFixed(1)

function directionalGaps(o,barriers){
 const bounds=foot(o),base=footprint(o)
 return ['西','南','东','北'].map((label,i)=>{
  const axis=i%2,j=1-axis,sign=i<2?-1:1
  let best=null
  for(const b of barriers){
   const lo=Math.max(b[1+j],bounds[j]),hi=Math.min(b[4+j],bounds[j+2])
   if(lo>=hi)continue
   const cuts=[(lo+hi)/2,lo,hi,...outline(base).map(p=>p[j]),...outline(b).map(p=>p[j])]
   for(const mid of cuts){
    if(mid<lo||mid>hi)continue
    const wall=spanAt(b,axis,mid)?.[sign<0?1:0],start=spanAt(base,axis,mid)?.[sign<0?0:1]
    const gap=(wall-start)*sign
    if(!Number.isFinite(gap)||gap<-.01||best&&gap>=best.gap)continue
    best={box:b,axis,sign,gap:Math.max(0,gap),from:axis?[mid,start]:[start,mid],to:axis?[mid,wall]:[wall,mid]}
   }
  }
  return {label,...best}
 })
}
function wallDistances(o,boxes=M.B){
 const z=elevation(o),top=z+dimensions(o)[2]
 return directionalGaps(o,boxes.filter(b=>b[0].startsWith('墙体/')&&b[3]<top-.001&&b[6]>z+.001))
}
function gapSummary(o){
 return '距墙 mm　'+wallDistances(o).map(g=>g.label+' '+(g.from?gapMM(g.gap):'—')).join(' / ')
}
function measurementLine(from,to,label,color){
 const {x,y,scale:s}=projection
 const a=x+from[0]*s,b=y-from[1]*s,c=x+to[0]*s,d=y-to[1]*s
 if(Math.min(a,c)<0||Math.min(b,d)<0||Math.max(a,c)>board.clientWidth||Math.max(b,d)>board.clientHeight)return
 pen.save();pen.lineWidth=1.3;pen.strokeStyle=color;pen.fillStyle=color
 pen.beginPath();pen.moveTo(a,b);pen.lineTo(c,d);pen.stroke()
 for(let [u,v] of [[a,b],[c,d]]){
  pen.beginPath();pen.arc(u,v,2.5,0,2*PI);pen.fill()
 }
 pen.textAlign='center';pen.textBaseline='middle';pen.font='600 11px system-ui'
 let w=pen.measureText(label).width+10
 let u=clamp((a+c)/2,w/2+1,board.clientWidth-w/2-1)
 let v=clamp((b+d)/2+($('roomChecks').open?(a===c?-13:13):0),10,board.clientHeight-11)
 pen.beginPath();pen.roundRect(u-w/2,v-9,w,18,4);pen.fill()
 pen.fillStyle='#fff';pen.fillText(label,u,v);pen.restore()
}
// Transform into hinge coordinates, clip the obstacle to the swept quadrant,
// then measure the closest point on its remaining sides.
function sweepDistance(poly){
 for(const axis of [0,1]){
  const clipped=[]
  if(poly.every(p=>p[axis]<=.001))return Infinity
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length]
   if(a[axis]>=0)clipped.push(a)
   if((a[axis]<0)!==(b[axis]<0)){
    const k=a[axis]/(a[axis]-b[axis])
    clipped.push(a.map((x,j)=>x+k*(b[j]-x)))
   }
  }
  poly=clipped
 }
 let min=Infinity
 for(let i=0;i<poly.length;i++){
  const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length],a=u-x,b=v-y
  const t=clamp(-(x*a+y*b)/(a*a+b*b||1),0,1)
  min=Math.min(min,Math.hypot(x+a*t,y+b*t))
 }
 return min
}
function checkDoors(){
 const obstacles=M.B.filter(b=>b[3]<2700&&b[6]>12&&!b[0].startsWith('房门/')&&!(b.owner&&rug(b.owner)&&pref.hideRug))
 return doors.map(door=>{
  const {x,y,dx,dy,r,angle,a,b}=hinge(door)
  const hits=new Set()
  let nearest=Infinity
  for(const box of obstacles){
   if(box[3]>=door[6])continue
   const distance=sweepDistance(outline(box).map(([u,v])=>{
    const q=rotated(u-x,v-y,0,0,-angle)
    return [q[a-1]*dx,q[b-1]*dy]
   }))
   nearest=Math.min(nearest,distance)
   if(distance<r-.001)hits.add(box.owner?box.owner.type+' #'+(items.indexOf(box.owner)+1):box[0].split('/')[1])
  }
  return {door,x,y,dx,dy,r,angle,hits:[...hits],nearest}
 })
}

function passageAt(point){
 const [x,y]=point,spans=[[-Infinity,Infinity],[-Infinity,Infinity]]
 for(let b of M.B){
  if(b[3]>=2000||b[6]<=20)continue
  if(b[0].startsWith('房门/')&&b[3]!==0)continue
  if(b.owner?rug(b.owner)&&pref.hideRug:b[0].includes('移门')&&!walkVisible(b))continue
  if(inBox(b,x,y))return {blocked:b.owner?.type||b[0].split('/')[1]}
  for(let axis=0;axis<2;axis++){
   const span=spanAt(b,axis,point[1-axis])
   if(!span)continue
   let range=spans[axis]
   if(span[1]<point[axis])range[0]=Math.max(range[0],span[1])
   if(span[0]>point[axis])range[1]=Math.min(range[1],span[0])
  }
 }
 return {spans}
}
function drawChecks(){
 const {scale:s,x,y}=projection
 const report=$('passageReport')
 let message='尚未选择通道测点。',warning=false
 if(probe){
  const [px,py]=probe,{blocked,spans}=passageAt(probe)
  if(blocked){message='测点被'+blocked+'占用，请重选空地。';warning=true}
  else message=spans.map(([lo,hi],axis)=>{
   const width=hi-lo,label=axis?'南北':'东西'
   if(!Number.isFinite(width))return label+'缺少边界'
   const short=width<clearance
   if(short)warning=true
   measurementLine(axis?[px,lo]:[lo,py],axis?[px,hi]:[hi,py],label+' '+mm(width),short?'#a63d1c':'#155d75')
   return label+' '+mm(width)+' mm'+(short?' · 不足':' · 满足目标')
  }).join('　')
  message=(zoneAt(px,py)?.name||'墙边')+' · '+message
  pen.fillStyle=warning?'#a63d1c':'#155d75';pen.beginPath();pen.arc(x+px*s,y-py*s,4,0,2*PI);pen.fill()
 }
 if(report.textContent!==message)report.textContent=message
 report.classList.toggle('warn',warning)
 $('clearProbe').disabled=!probe
 checkDoors().forEach(({door,x:a,y:b,dx,dy,r,angle,hits,nearest},i)=>{
  let button=$('doorResults').children[i],selected=$('hingeDoor').selectedIndex===i
  let outside=door[0]==='房门/入户'&&dy>0
  let warn=hits.length>0||r<clearance||outside
  let status=door[0].slice(3)+' · '+mm(r)+' mm'+(r<clearance?' · 偏窄':'')+' · '+(hits.length?'受阻于 '+hits.join('、'):outside?'室外待复核':'未见干涉')
  if(hits.length)status+='（距门轴 '+mm(nearest)+' mm）'
  if(button.textContent!==status)button.textContent=status
  button.classList.toggle('warn',warn);button.classList.toggle('current',selected)
  button.setAttribute('aria-pressed',String(selected))
  pen.save();pen.translate(x+a*s,y-b*s);pen.rotate(-angle*PI/180);if(verticalDoor(door))pen.transform(0,-1,-1,0,0,0);pen.scale(dx,-dy)
  pen.fillStyle=warn?'#dc502335':'#13806f30';pen.strokeStyle=warn?'#a83413':'#126956';pen.lineWidth=selected?3:1.4
  pen.beginPath();pen.moveTo(0,0);pen.arc(0,0,r*s,0,PI/2);pen.closePath();pen.fill();pen.stroke()
  pen.fillStyle=pen.strokeStyle;pen.beginPath();pen.arc(0,0,3,0,PI*2);pen.fill();pen.restore()
 })
}
function syncDoorList(){
 const selected=$('hingeDoor').selectedOptions[0]?.text
 $('hingeDoor').replaceChildren();$('doorResults').replaceChildren()
 for(let [i,b] of doors.entries()){
 $('hingeDoor').add(new Option(b[0].slice(3),i))
 let button=document.createElement('button')
 button.onclick=()=>{$('hingeDoor').selectedIndex=i;$('hingeDoor').onchange()}
 $('doorResults').append(button)
}
 const index=doors.findIndex(b=>b[0].slice(3)===selected)
 if(index>=0)$('hingeDoor').selectedIndex=index
}
function syncChecks(){
 syncDoorList()
 const door=doors[$('hingeDoor').selectedIndex]
 $('hingeDoor').disabled=$('swingDoor').disabled=!door
 $('swingDoor').replaceChildren()
 if(door){
  const labels=swingOptions(door)
  $('swingDoor').add(new Option('推定 '+labels[defaultSwing(door)],'-1'))
  labels.forEach((label,i)=>$('swingDoor').add(new Option(label,i)))
  $('swingDoor').value=String(swings[door[0]]??-1)
 }
 $('editTip').textContent=$('roomChecks').open?'点空地测净宽 · 红色需复核 · 单位 mm':'拖动家具 · 碰墙自动停下 · 方向键微调'
}
$('roomChecks').ontoggle=()=>{syncChecks();paintBoard()}
function showAll(){
 editRoom=-1;$('zone').value='-1';paintBoard()
}
$('hingeDoor').onchange=()=>{syncChecks();showAll()}
$('swingDoor').onchange=e=>{
 const name=doors[$('hingeDoor').selectedIndex][0]
 if(+e.target.value<0)delete swings[name]
 else swings[name]=+e.target.value
 savePlan();syncChecks();paintBoard()
}
$('clearWidth').onchange=e=>{
 if(!e.target.reportValidity()){e.target.value=clearance;return}
 clearance=+e.target.value;savePlan();paintBoard()
}
$('allDoors').onclick=showAll
$('clearProbe').onclick=()=>{probe=null;savePlan();paintBoard()}

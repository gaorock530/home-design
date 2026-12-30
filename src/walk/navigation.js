function free(x,y){
let j=getRoom(x,y);if(j<0)return false
for(let j=0;j<blocks.length;j++){let b=blocks[j];if(inBox(b,x,y,155))return false}
return true
}
function warp(x,y,zone){
for(let r=0;r<=900;r+=60)for(let i=0;i<(r?16:1);i++){let a=x+r*Math.cos(i*PI/8),b=y+r*Math.sin(i*PI/8);if((!zone||zoneAt(a,b)===zone)&&free(a,b)){X=a;Y=b;invalidate();return true}}
return false
}
function go(i){let [,x,y,degrees,tilt]=spots[i]
if(!warp(x,y)&&!free(X,Y)){
 for(let [,a,b] of spots)if(warp(a,b))break
 if(!free(X,Y)){X=x;Y=y}
}
yaw=degrees*PI/180;pitch=tilt??(i===0?-.34:i===4?-.39:i===6?-.29:-.16);invalidate();jump.value=''}
function step(l,f){
let x=Math.sin(yaw)*f+Math.cos(yaw)*l,y=Math.cos(yaw)*f-Math.sin(yaw)*l,n=Math.ceil(Math.hypot(x,y)/55)
for(let j=0;j<n;j++){if(free(X+x/n,Y))X+=x/n;if(free(X,Y+y/n))Y+=y/n}invalidate()
}
let lastMap=-Infinity
function map(moving){
const now=performance.now()
if(moving&&mapLayer&&now-lastMap<32)return
lastMap=now
let m=mc
if(!mapLayer){mapLayer=document.createElement('canvas');mapLayer.width=400;mapLayer.height=300;m=mapLayer.getContext('2d')
m.save();m.translate(7,294);m.scale(.0275,-.0275)
for(const box of walkBoxes()){const [n,,,z,,,t]=box;if(z===-120||n.startsWith('墙体')&&z===0||visible([n])&&/^(家具|柜体|厨卫)/.test(n)&&t>200){m.fillStyle=z===-120?'#586b68':n.startsWith('墙')?'#f6f5ed':'#8a9993';traceBox(m,box);m.fill()}}
m.restore();m=mc}
m.clearRect(0,0,400,300);m.drawImage(mapLayer,0,0);m.save();m.translate(7,294);m.scale(.0275,-.0275)
if($('persons').checked)people.forEach((q,i)=>{if(i===role)return;m.fillStyle=M.P[19+i];m.beginPath();m.arc(q[2],q[3],190,0,7);m.fill()})
m.translate(X,Y);m.rotate(-yaw);m.fillStyle='#9bffda7a';m.beginPath();m.moveTo(0,0);m.lineTo(-1500,2000);m.lineTo(1500,2000);m.fill();m.fillStyle='#64ffba';m.beginPath();m.arc(0,0,330,0,7);m.fill();m.strokeStyle='white';m.lineWidth=75;m.stroke();m.restore()
const index=getRoom(X,Y),area=zoneAt(X,Y),room=area?area.name+' · '+area.area.toFixed(2)+' m²':rooms[index][0].slice(3)
if($('room').textContent!==room){$('room').textContent=room;$('kidBtn').hidden=index!==2}
}
function measureWalk(){
 let canvas=$('measureWalk')
 const hidden=!motorMark&&!studio?.piece()&&!measureKeys.some(k=>measurements[k])
 if(canvas.hidden!==hidden)canvas.hidden=hidden
 if(hidden){directEdit.clear();return}
 let d=Math.min(2,devicePixelRatio),w=Math.round(cv.clientWidth*d),h=Math.round(cv.clientHeight*d)
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 let pen=canvas.getContext('2d')
 pen.clearRect(0,0,w,h)
 let f=Math.max(h,w*.58)*.5/Math.tan(+$('fov').value*PI/360)
 const sa=Math.sin(yaw),ca=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
 const project=(x,y,z)=>{
  x-=X;y-=Y;z-=Z
  let forward=x*sa+y*ca,depth=forward*cp+z*sp
  return [w/2+f*(x*ca-y*sa)/depth,h/2-f*(z*cp-forward*sp)/depth,depth]
 }
 sizeLabels(pen,project,w,h,d,getRoom(X,Y))
 drawMotorGap(pen,project,d)
}
function changeMeasurements(){
 syncMeasures();savePlan()
 if(active)measureWalk()
 else draw()
 if(editing)paintBoard()
}
for(let input of document.querySelectorAll('[data-measure]'))input.onchange=()=>{
 measurements[input.dataset.measure]=input.checked;changeMeasurements()
}
for(let button of document.querySelectorAll('[data-clear]'))button.onclick=()=>{
 measurements=readMeasures();changeMeasurements()
}
const category=$('category')
for(const k of measureKeys)category.add(new Option(categories[k],k))
function listParts(){
 const key=category.value,rows=[],query=$('findPart').value.trim().toLowerCase()
 const add=(name,size,info)=>{
  if((name+' '+info).toLowerCase().includes(query))rows.push([name,size,info])
 }
 if(key==='objectDims'){
  for(let o of items){
   add(pieceName(o),sizeText(dimensions(o)),'底高 '+Math.round(elevation(o)))
  }
 }else if(key==='houseDims'){
  add('全屋',sizeText([14045.49,10419.84]),'墙高 2800')
  for(const zone of zones)add(zone.name,zone.area.toFixed(2)+' m²','识别净面积')
 }else for(const row of componentRows(true))if(row.key===key)add(row.title,row.size,row.info)
 const axes={objectDims:'东西 × 南北 × 高',houseDims:'东西 × 南北',lightDims:'东西 × 南北 · 离地'}
 $('countParts').textContent=rows.length+' 项　·　'+(axes[key]||'长 × 高 × 厚')+'　mm'
 const result=$('partRows')
 result.replaceChildren()
 for(const [name,size,info] of rows){
  const row=document.createElement('div')
  for(const [tag,value] of [['b',name],['span',size],['small',info]]){
   const el=document.createElement(tag);el.textContent=value;row.append(el)
  }
  result.append(row)
 }
 result.scrollTop=0
}
category.onchange=$('findPart').oninput=listParts
for(const button of document.querySelectorAll('[data-list]'))button.onclick=()=>{
 release();category.value=measureKeys.find(k=>measurements[k])||'objectDims'
 $('findPart').value='';listParts();$('schedule').showModal()
}
$('closeSchedule').onclick=()=>$('schedule').close()

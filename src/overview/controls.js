function scale(f,e){
 const old=zoom
 clearTimeout(zooming);zooming=setTimeout(()=>{zooming=0;draw()},135)
 zoom=Math.max(.48,Math.min(mode===1?16:6,zoom*f))
 if(mode===1){
  const t=zoom/old
  dx=dx*t+(1-t)*(e?e.offsetX-c.clientWidth/2:0)
  dy=dy*t+(1-t)*(e?e.offsetY-c.clientHeight/2:0)
 }
 studio?.syncView();draw()
}
function select(i){selected=i;$('read').textContent=i<0?'户型总览':people[i][0]+' · '+people[i][1]/10+' cm　点击地面放置';for(let j=0;j<3;j++)$('p'+j).classList.toggle('on',i===j);draw()}
function place(i,x,y){
let r=[245,212,149][i],q=people[i],j=getRoom(x,y)
if(j<0||M.B.some(b=>visible(b)&&b[3]<q[1]&&b[6]>20&&!b[0].startsWith('房门')&&x>b[1]-r&&x<b[4]+r&&y>b[2]-r&&y<b[5]+r)||people.some((p,k)=>i!==k&&Math.hypot(p[2]-x,p[3]-y)<r+[245,212,149][k])){$('read').textContent='位置受阻，请移到室内空地';return false}
q[2]=Math.round(x);q[3]=Math.round(y);queueSave();$('read').textContent=q[0]+' · '+q[1]/10+' cm　'+rooms[j][0].slice(3);draw();return true}
function pixelAt(e){return Math.floor(e.offsetY*H/c.clientHeight)*W+Math.floor(e.offsetX*W/c.clientWidth)}
function hit(e){
 const k=pixelAt(e)
 if(ids[k]<=-2)return ids[k]
 if(studio&&mode===1){
  hitSides[k]=0
  return planHit(...ground(e.offsetX,e.offsetY))
 }
 if(!axonPick)return ids[k]
 const pick=axonPick(2*e.offsetX/c.clientWidth-1,1-2*e.offsetY/c.clientHeight)
 hitSides[k]=pick?.side||0
 return pick?.id??-1
}
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);let x=e.offsetX,y=e.offsetY,id=hit(e),i=id<=-2?-id-2:marks.findIndex(([u,v])=>Math.abs(x-u)<35&&Math.abs(y-v)<13)
if(i>=0){let [l,r]=ground(x,y);select(i);move=[i,people[i][2]-l,people[i][3]-r];return}drag=[x,y,a,p,dx,dy]}
c.onpointermove=e=>{let u=e.offsetX,v=e.offsetY;if(move){let [l,r]=ground(u,v);place(move[0],l+move[1],r+move[2]);return}if(!drag)return;let x=u-drag[0],y=v-drag[1];if(e.shiftKey||mode===1||e.buttons===2){dx=drag[4]+x;dy=drag[5]+y}else{a=drag[2]+x*.008;p=Math.max(.18,Math.min(Math.PI/2,drag[3]+y*.006))}draw()}
c.onpointerup=e=>{if(drag&&Math.hypot(e.offsetX-drag[0],e.offsetY-drag[1])<4){if(selected>=0){if(place(selected,...ground(e.offsetX,e.offsetY)))select(-1)}else{let b=M.B[hit(e)];if(!studio?.hitLabel(e)){if(b)inspectOverview(b,sides[hitSides[pixelAt(e)]-1],e);else studio?.blank()}$('read').textContent=b?b[0].replace('/',' · ')+'　'+[b[4]-b[1],b[5]-b[2],b[6]-b[3]].join(' × ')+' mm':'户型总览'}}move=drag=null;flushSave();draw()}
c.onpointercancel=()=>{move=drag=null;flushSave();draw()};for(let i=0;i<3;i++)$('p'+i).onclick=()=>{$('persons').checked=true;savePlan();select(i===selected?-1:i)}
$('home').onclick=()=>{people.splice(0,3,...start.map(q=>q.slice()));savePlan();select(-1)}
$('persons').onchange=()=>select(-1);$('fixtures').onchange=draw;$('scene').onchange=lighting;$('power').oninput=()=>{queueSave();clearTimeout(sliding);sliding=setTimeout(()=>{sliding=0;draw()},140);lighting()}
c.oncontextmenu=e=>e.preventDefault();c.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001),e)}
;['iso','plan'].forEach((id,i)=>$(id).onclick=()=>view(i))
$('reset').onclick=()=>{view(0);$('read').textContent='户型总览'}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2)
for(let id of ['fur','tag','door'])$(id).onchange=draw
function changeStyle(i){
 for(let id of [0,6,9])if(choice(id)===-1&&!pref['color'+id])clearSample(id)
 $('stylepick').selectedIndex=i;palette(i);savePlan()
 if(!$('finishes').hidden)finishRows()
}
$('stylepick').onchange=e=>changeStyle(e.target.selectedIndex)
for(let id of [...toggles,'scene','power'])$(id).addEventListener('change',savePlan)
$('save').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([output()],{type:'model/vnd.collada+xml'}));a.download=styleNames[theme]+'.dae';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
window.onresize=draw;view(0);palette(0);loadPlan()

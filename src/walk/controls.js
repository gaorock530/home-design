// A short keystroke may begin and end between two expensive frames.
const pendingSteps=new Set()
function walkKey(e){
 return e.code&&e.code!=='Unidentified'?e.code:/^[wasd]$/i.test(e.key)?'Key'+e.key.toUpperCase():''
}
function wake(){
 if(active&&!tick&&!document.hidden){last=performance.now();tick=requestAnimationFrame(loop)}
}
function invalidate(){dirty=true;wake()}
function loop(time){
if(!active)return
let dt=clamp((time-last)/1000,0,.075);last=time
let held=k=>+(keys.has(k)||pendingSteps.has(k)),l=held('KeyD')-held('KeyA')+stickX,f=held('KeyW')+held('ArrowUp')-held('KeyS')-held('ArrowDown')+stickY,rot=held('ArrowRight')-held('ArrowLeft'),tilt=held('KeyE')-held('KeyQ'),speed=dt*(held('ShiftLeft')||held('ShiftRight')?2600:1460)/Math.max(1,Math.hypot(l,f))
if(rot||tilt){yaw+=rot*dt*1.72;pitch=clamp(pitch+tilt*dt*1.22,-1.42,1.42);invalidate()}
if(l||f){
 const amount=pendingSteps.size?Math.max(speed,32/Math.max(1,Math.hypot(l,f))):speed
 step(l*amount,f*amount)
}
pendingSteps.clear()
let shifting=!!(l||f||rot||tilt||(pan&&dirty));if(shifting)settle=time+145;let moving=shifting||time<settle
if(shifting&&quality&&dt>0){stats+=dt;if(++frames===24){let mean=stats/frames;frames=stats=0
if(gpu){if(mean>.024)frameBudget=Math.max(200000,Math.round(frameBudget*.68));else if(mean<.0176)frameBudget=Math.min(1250000,Math.round(frameBudget*1.14))}
else if(mean>.027)softBudget=Math.max(59000,Math.round(softBudget*.8));else if(mean<.018)softBudget=Math.min(145000,Math.round(softBudget*1.12))}}
if(!walkPending&&(dirty||quality!==moving)){paint(moving);dirty=false;quality=moving;viewLoad.painted()}
tick=moving?requestAnimationFrame(loop):0
}
function release(){settle=0;keys.clear();pendingSteps.clear();pad=pan=null;stickX=stickY=0;$('stick').style.transform=''}
function leave(){if(!active)return;walkPending=null;viewLoad.overview(mode);$('finishes').hidden=true;active=false;release();cancelAnimationFrame(tick);tick=0;screen.hidden=true;$('opts').hidden=true;draw();$('enter').focus();studio?.left()}
$('enter').onclick=()=>startTour(false)
let entering,walkCache
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function startTour(resume){
if(entering||active)return
viewLoad.show('加载漫游场景')
if(studio){
 screen.hidden=false
 const ticket=entering={}
 const assets=plateAssets(snapshot(true))
 // Allow the browser to composite the transition before GL setup and mesh assembly.
 await nextPaint();await nextPaint()
 if(entering!==ticket)return
 initRenderer()
 requestMaps()
 await Promise.all([assets,texturesReady])
 if(entering!==ticket)return
 viewLoad.show('加载漫游场景 · 准备光影')
 await nextPaint()
 if(entering!==ticket)return
 entering=null
}
$('finishes').hidden=true;
screen.hidden=false;active=true;release();$('ws').selectedIndex=theme;$('wl').selectedIndex=scene;$('wp').checked=$('persons').checked;$('wf').checked=$('fur').checked
if(gpu&&walkCache?.boxes===M.B&&walkCache.state===JSON.stringify(snapshot(true)))invalidate()
else build()
requestMaps()
if(resume&&free(X,Y))invalidate()
else go(0)
$('enter').blur();studio?.syncView()
}
$('leave').onclick=leave

// A height preview keeps the axon camera. Only a plan needs a second pose.
let originView
function heightView(){
 if(!active&&mode===2){
  if(originView?.mode===1)({a,p,zoom,dx,dy}=originView)
  mode=originView?.mode??0
  if(originView?.walk){startTour(true);return}
 }else{
  originView={walk:active,mode:mode===2?0:mode,a,p,zoom,dx,dy}
  if(active)leave()
  if(mode===1){view(2);return}
  mode=2
 }
 viewLoad.overview(mode)
 studio?.syncView();draw()
}
$('full').onclick=heightView
$('closeOpts').onclick=()=>{$('opts').hidden=true;measureWalk();$('more').focus()}
$('more').onclick=()=>{$('finishes').hidden=true;$('opts').hidden=!$('opts').hidden;measureWalk()}
function choose(i){
role=i;Z=roleEye[i];for(let j=0;j<3;j++){let b=$('role'+j);b.classList.toggle('chosen',j===i);b.setAttribute('aria-pressed',String(j===i))}
$('eyeLabel').textContent=roleNames[i]+' · 身高 '+people[i][1]/10+' cm · 视高 '+Z/10+' cm';invalidate()}
for(let j=0;j<3;j++)$('role'+j).onclick=()=>choose(j)
choose(1)
$('gotoActor').onclick=()=>{let q=people[role];if(warp(q[2],q[3])){yaw=PI;pitch=-.12;invalidate()}else $('eyeLabel').textContent='该处空间不足，请先在俯视图移动人物'}

jump.onchange=()=>{
 const z=zones[+jump.value-spots.length]
 if(z){
  if(!warp(z.x,z.y,z))for(const p of z.parts){
   const y=(p.y+p.top)/2
   if(warp((p.left(y)+p.right(y))/2,y,z))break
  }
  jump.value=''
 }else if(jump.value!=='')go(+jump.value)
 jump.blur()
}
$('ws').onchange=e=>{let i=e.target.selectedIndex;changeStyle(i);build();if(!free(X,Y)&&!warp(X,Y))go(0);e.target.blur()}
function relight(){
 const updateLights=scene!==+$('scene').value&&dress.ceilings?.some(v=>v.lights)
 lighting()
 if(active&&updateLights){build();savePlan();return}
 if(!active){savePlan();return}
 if(sun.key!==bakedSun)projectSun()
 refreshLight();gpu?.light();invalidate();savePlan()
}
const siteFields=['latitude','longitude','utc','bearing']
function fillSite(site){
 for(const key of siteFields)$(key).value=site[key]
 $('solarDate').value=site.date
 $('solarTime').value=clockLabel(site.minute)
}
$('solarOpen').onclick=()=>{
 const now=new Date(Date.now()+8*3600000)
 fillSite(solar||{latitude:'',longitude:'',bearing:180,utc:8,date:now.toISOString().slice(0,10),minute:(pref.sunHour??13)*60})
 $('solarOff').hidden=!solar
 $('solarDialog').showModal()
}
$('sampleSite').onclick=()=>fillSite({latitude:31.2304,longitude:121.4737,bearing:180,utc:8,date:$('solarDate').value||'2026-12-21',minute:720})
$('solarCancel').onclick=()=>$('solarDialog').close()
function applySite(site){
 solar=site
 $('solarDialog').close()
 relight()
}
$('solarOff').onclick=()=>applySite(null)
$('solarForm').onsubmit=e=>{
 e.preventDefault()
 const site=Object.fromEntries(siteFields.map(k=>[k,$(k).valueAsNumber]))
 site.bearing%=360
 site.date=$('solarDate').value
 site.minute=$('solarTime').valueAsNumber/60000
 if(validSolar(site))applySite(site)
}
$('seasons').onclick=e=>{
 if(!e.target.dataset.md)return
 solar.date=solar.date.slice(0,5)+e.target.dataset.md
 relight()
}
$('localDate').onchange=e=>{
 if(e.target.validity.valid)solar.date=e.target.value
 relight()
}
$('localTime').onchange=e=>{
 if(e.target.validity.valid)solar.minute=e.target.valueAsNumber/60000
 relight()
}
$('minuteBar').oninput=e=>{
 solar.minute=+e.target.value
 $('localTime').value=clockLabel(solar.minute)
 $('minuteBar').setAttribute('aria-valuetext',$('localTime').value)
}
$('minuteBar').onchange=()=>relight()
$('sunHour').oninput=e=>showHour(+e.target.value)
$('sunHour').onchange=e=>{
 pref.sunHour=+e.target.value
 relight()
}
$('wl').onchange=e=>{$('scene').selectedIndex=e.target.selectedIndex;relight();e.target.blur()}
for(let [a,b] of [['wp','persons'],['wf','fur']])$(a).onchange=()=>{$(b).checked=$(a).checked;savePlan();build();if(!free(X,Y)&&!warp(X,Y))go(0)}
$('level').onclick=()=>{pitch=0;invalidate()};$('backhome').onclick=()=>go(0)
$('fov').oninput=()=>{invalidate();queueSave()}
$('speed').onchange=$('fov').onchange=()=>{invalidate();savePlan()}
mini.onpointerdown=e=>{let b=mini.getBoundingClientRect();warp(((e.clientX-b.left)*400/b.width-7)/.0275,(294-(e.clientY-b.top)*300/b.height)/.0275)}
let tapped=false
cv.onpointerdown=e=>{if(e.button!==0)return;cv.setPointerCapture(e.pointerId);tapped=true;pan=[e.pointerId,e.clientX,e.clientY];if(!$('opts').hidden){$('opts').hidden=true;measureWalk()}document.activeElement?.blur()}
cv.onpointermove=e=>{if(pan&&pan[0]===e.pointerId){if(tapped&&Math.hypot(e.clientX-pan[1],e.clientY-pan[2])<5)return;tapped=false;let s=3.4/Math.max(500,cv.clientWidth);yaw+=(e.clientX-pan[1])*s;pitch=clamp(pitch-(e.clientY-pan[2])*s,-1.42,1.42);pan=[e.pointerId,e.clientX,e.clientY];invalidate()}}
cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=e=>{if(pan&&e.pointerId===pan[0]){
 let click=tapped&&e.type==='pointerup'&&Math.hypot(e.clientX-pan[1],e.clientY-pan[2])<5
 pan=null;if(click)pickWalk(e)
}}
let joy=$('pad')
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);pad=e.pointerId;joy.onpointermove(e)}
joy.onpointermove=e=>{if(e.pointerId!==pad)return;let b=joy.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.31),y=(e.clientY-b.top-b.height/2)/(b.height*.31),k=Math.max(1,Math.hypot(x,y));stickX=x/k;stickY=-y/k;wake();$('stick').style.transform='translate('+stickX*b.width*.31+'px,'+(-stickY*b.height*.31)+'px)'}
joy.onpointerup=joy.onlostpointercapture=joy.onpointercancel=e=>{if(e.pointerId===pad){pad=null;stickX=stickY=0;$('stick').style.transform=''}}
window.addEventListener('keydown',e=>{
if(!active||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog:modal'))return
const code=walkKey(e)
if(/^Key[WASD]$/.test(code)){
 if(e.target.isContentEditable||e.target.matches?.('input,textarea,select'))return
 if(!keys.has(code))pendingSteps.add(code)
 keys.add(code);wake();e.preventDefault();return
}
if($('property').open)return
if(e.code==='Escape'&&!$('opts').hidden&&!document.querySelector('dialog[open]')){$('closeOpts').click();return}
if(!$('finishes').hidden){
 if(e.code==='Escape'){$('finishes').hidden=true;return}
 if(['SELECT','INPUT'].includes(e.target.tagName))return
}
if(e.code==='Escape'){if(!$('dragPanel').hidden)$('editDrag').click();else leave();return}
if(e.code.startsWith('Arrow')&&['INPUT','SELECT'].includes(e.target.tagName))return
if(/^Digit[123]$/.test(e.code)){choose(+e.code.slice(-1)-1);return}if(e.code==='KeyR')go(0)
if(/^(Key[QE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)){keys.add(e.code);wake();e.preventDefault()}})
window.addEventListener('keyup',e=>keys.delete(walkKey(e)))
document.addEventListener('visibilitychange',()=>{
 if(!active)return
 if(document.hidden){release();cancelAnimationFrame(tick);tick=0}
 else invalidate()
})
window.addEventListener('blur',release);window.addEventListener('resize',()=>invalidate())

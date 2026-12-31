// Use the local wall axes for lengths, opening offsets and wall-to-wall
// distances. The nearest face on each normal is measured at the midpoint.
function wallRulers(ctx,box,g,name,mode=frameMode){
 const ring=outline(box),vertical=mode?g.vertical:verticalDoor(box)
 const [a,b,c]=vertical?[ring[0],ring[3],ring[2]]:ring
 const length=distance2(a,b),depth=distance2(b,c)
 if(!(length>0&&depth>0))return
 const m=ctx.getTransform(),d=shellSheet.width/(shellSheet.clientWidth||480)
 const project=([x,y])=>[x*m.a+m.e,y*m.d+m.f]
 ctx.save();ctx.resetTransform()
 const ruler=dimensionLayer(ctx,shellSheet.width,shellSheet.height,d,[],false)
 const values=[]
 function mark(label,p,q,offset){
  const n=distance2(p,q)
  values.push(label+' '+gapMM(n))
  if(n<.05)return
  const caption=()=>{}
  caption.gap=gapMM(n)+' mm'
  caption.fill=label.endsWith('净距')?'#255878':'#116459'
  for(const k of [offset,-offset,offset*2,-offset*2])
   if(ruler.span(project(p),project(q),n,d*k,false,caption))break
 }
 mark(mode?'洞宽':'墙长',a,b,vertical?-28:28)
 if(mode){
  const u=vertical?2:1,local=box.local||box
  const point=t=>[a[0]+(b[0]-a[0])*t/length,a[1]+(b[1]-a[1])*t/length]
  mark('起点至洞口',point(g.lo-local[u]),a,vertical?-28:28)
  mark('洞口至终点',b,point(g.hi-local[u]),vertical?-28:28)
 }else{
  mark('厚',b,c,vertical?-22:22)
  const mid=[(a[0]+c[0])/2,(a[1]+c[1])/2],angle=Math.atan2(c[1]-b[1],c[0]-b[0])
  const points=[Infinity,Infinity]
  for(const wall of wallBases){
   if(wall[0]===name)continue
   const q=outline(wall).map(([x,y])=>rotated(x-mid[0],y-mid[1],0,0,-angle*180/PI))
   const span=spanAt(orientedBox(wall,q),0,0)
   if(!span)continue
   if(span[0]>=depth/2-.001)points[1]=Math.min(points[1],span[0])
   if(span[1]<=-depth/2+.001)points[0]=Math.min(points[0],-span[1])
  }
  points.forEach((n,i)=>{
   if(!Number.isFinite(n))return
   const ux=(i?1:-1)*Math.cos(angle),uy=(i?1:-1)*Math.sin(angle)
   const at=t=>[mid[0]+ux*t,mid[1]+uy*t]
   const label=Math.abs(ux)>Math.abs(uy)?ux>0?'东':'西':uy>0?'北':'南'
   mark(label+'侧净距',at(depth/2),at(n),Math.min(22,length*m.a/(2*d)+10))
  })
 }
 ctx.restore()
 $('shellMeasure').textContent=values.join(' · ')+' mm'
 return ruler
}

let wallLine=null
function linePoint(e){
 const p=mapPoint(shellSheet,e)
 if(snapEnabled&&!e.altKey){
  const hit=closestJoint(p,new Set(),Math.min(170,pinRadius()))
  if(hit)return hit.point
 }
 return p.map(mm)
}
shellSheet.addEventListener('pointerdown',e=>{
 if(e.button||wallPicking||frameMode||wallLine||shellSheet.classList.contains('planHand')||
   $('locateWall').getAttribute('aria-pressed')!=='true'||currentWalls.has($('wallSelect').value))return
 wallLine={id:e.pointerId,x:e.clientX,y:e.clientY,start:linePoint(e),
  fields:['X','Y','Length','Degrees','Axis'].map(k=>[$('wall'+k),$('wall'+k).value])}
 shellSheet.setPointerCapture(e.pointerId)
})
function updateLine(e){
 const t=wallLine
 if(!t||e.pointerId!==t.id)return
 if(!t.drag&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<4)return
 t.drag=true
 const [x,y]=t.start
 let [u,v]=linePoint(e)
 const limit=e.shiftKey?Infinity:snapEnabled&&!e.altKey?pinRadius()*.5:0
 if(Math.min(Math.abs(u-x),Math.abs(v-y))<limit){
  if(Math.abs(u-x)>Math.abs(v-y))v=y
  else u=x
 }
 const len=Math.hypot(u-x,v-y)
 t.valid=len>=Math.max(100,+$('wallDepth').value)
 if(!t.valid){$('shellFeedback').textContent='请拉长墙段，墙长需至少 100 mm 且不小于墙厚。';return}
 const angle=Math.atan2(v-y,u-x)*180/PI
 $('wallAxis').value=Math.abs(v-y)>Math.abs(u-x)?'y':'x'
 for(const [k,n] of Object.entries({X:(x+u)/2,Y:(y+v)/2,Length:len,Degrees:angle}))
  $('wall'+k).value=+n.toFixed(k==='Degrees'?4:2)
 $('shellFeedback').textContent='起点 '+[x,y].map(mm).join(', ')+' → 终点 '+[u,v].map(mm).join(', ')+' mm · '+mm(angle)+'°'
 drawShell()
}
function finishLine(e){
 if(!wallLine||e.pointerId!==wallLine.id)return
 const released=e.type==='pointerup'
 if(released)updateLine(e)
 const t=wallLine
 wallLine=null
 if(released&&!t.drag)return
 suppressTap=true
 if(!released||!t.valid){
  for(const [el,value] of t.fields)el.value=value
  if(!released)$('shellFeedback').textContent='已取消拖画，重新拖动可继续。'
 }else{
  positionMode(false)
  $('shellFeedback').textContent+=' · 核对后点「确认新增」'
 }
 drawShell()
}
shellSheet.addEventListener('pointermove',updateLine)
for(const event of ['pointerup','pointercancel','lostpointercapture'])shellSheet.addEventListener(event,finishLine)
window.addEventListener('keydown',e=>{
 if(!wallLine||e.key!=='Escape')return
 e.preventDefault();e.stopImmediatePropagation()
 finishLine({pointerId:wallLine.id})
},true)

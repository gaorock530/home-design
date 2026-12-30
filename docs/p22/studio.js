const $=id=>document.getElementById(id)
const paths={
 logo:'M3 8 12 3l9 5v10l-9 4-9-4Z M3 8l9 5 9-5M12 13v9M7 10.2v5.3l2.5 1.4 M7 5.8l9 5v5',
 space:'M3 21V9l9-7 9 7v12h-7v-7h-4v7Z',
 flat:'M3 3h18v18H3z M10 3v8h4m4 0h3M3 15h7v6',
 cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10',
 walk:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 0 -6 0a3 3 0 1 0 6 0',
 wall:'M3 21V4h18v17M7 21V8h10v13M6 21H2m20 0h-6M14 15v-1',
 furniture:'M5 10V6q0-2 2-2h10q2 0 2 2v4M3 18v-6a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6ZM5 18v2m14-2v2',
 mat:'M4 3h6v15a3 3 0 0 1-6 0ZM10 11l7-7 4 4-11 11m5-5h6v7H7M4 9h6M7 18v-.1',
 pipe:'M6 8v10h6m5-4V5h-7M3 3h6v5H3zm10 11h7v7h-7z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 compare:'M4 5h16v14H4ZM12 2v20M8 10l-2 2 2 2m8-4 2 2-2 2',
 arrow:'M4 12h16m-6-6 6 6-6 6',next:'m9 6 6 6-6 6',
 close:'M6 6l12 12M6 18 18 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
 dim:'M2 15 15 2l7 7L9 22ZM6 11l3 3m0-6 2 2m1-5 3 3',
 tag:'M3 3h9l10 10-9 9L3 12ZM8 7v1',
 bed:'M3 20V5h18v15M3 12h18M3 18h18M7 12V8h10v4',
 bath:'M2 11h20M4 11l1 5q0 2 3 2h8q3 0 3-2l1-5M6 11V5a2 2 0 0 1 4 0v1M7 18v2m10-2v2',
 desk:'M3 11H21v4H3zM5 15v6m14-6v6M8 11V4h8v7',
 plant:'M9 21h6l2-6H7ZM12 15V9M12 12Q4 12 4 5q8 0 8 7M12 9q0-7 8-7 0 7-8 7'
}
const icon=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const button=(action,label,symbol,pressed,cls='')=>'<button data-act="'+action+'" class="'+cls+'"'+(pressed==null?'':' aria-pressed="'+pressed+'"')+'>'+(symbol?icon(symbol):'')+label+'</button>'
const views=['平面','轴测','漫游'],tools=['空间','结构','家具','选材','水电','光照']
const rooms=['封闭阳台','主卧','东次卧','工作室','客餐厅','主卫','公卫','儿童房']
const symbols=['plant','bed','bed','desk','furniture','bath','bath','bed']
const areas=[1,5,7,4,6,4,4,4,4,3,4,2,0,1,2]
const centers=[[7330,785],[1770,2430],[12320,2840],[5030,3010],[8770,5070],[1190,6000],[4470,7980],[2220,8500]]
const finishes=[['奶油柔光砖','marble_interior','#f3e4ce'],['自然橡木','oak_veneer_01','#dcb38a'],['灰色岩板','marble_01','#bec2c5']]
const inks={'#127bb7':['上水','#58c2ff'],'#34766d':['下水','#72e3bd'],'#935431':['排污','#e49c71'],'#df3648':['电气','#ff697c'],'#bf6417':['燃气','#ffca54']}
const narrow=matchMedia('(max-width:870px)')
let view=1,tool=0,zone=-1,item=-1,day=false,dims=false,labels=true,zoom=1,x=0,y=0,layer='',shot=1
const surfaces={},shots=[1,0,13,14]
function pt(a,b){
 return view===0?[100*(a+965)/16000,100*(11235-b)/12050]:[1.699+a*.005058+b*.002408,61.984+a*.002325-b*.004882]
}
function rect(x,y,w,h,r=0){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>'}
function poly(loops,id){
 const geometry=loops.map(r=>'M'+r.map(([a,b])=>pt(a,b).join(',')).join('L')+'Z').join('')
 const active=zone===id&&tool!==4
 let fill=active?'#324945':'#262d35'
 if(surfaces[id]!=null)fill=finishes[surfaces[id]][2]+'8a'
 return '<path data-zone="'+id+'" d="'+geometry+'" fill-rule="evenodd" fill="'+(view===1?'transparent':fill)+'" stroke="'+(active&&view===0?'#89e3ce':'none')+'" stroke-width=".24"/>'
}
function furniture([name,x,y,r,w,h],i){
 const u=-w/2,v=-h/2
 let inside=''
 if(name.endsWith('床')){
  inside=rect(u+30,v+28,w-60,h-56,88)+rect(u+96,v+96,348,h/2-133,82)+rect(u+96,42,348,h/2-133,82)+rect(u+580,v+35,w-620,h-70,42)
 }else if(name==='沙发'){
  for(let k=0;k<3;k++)inside+=rect(u+235,v+155+k*830,659,818,80)+rect(u+46,v+155+k*830,173,818,65)
 }else if(name.includes('柜')){
  inside='<path d="M'+u+' '+v+'L'+(-u)+' '+(-v)+'M'+u+' '+(-v)+'L'+(-u)+' '+v+'"/>'
 }else inside=rect(u+55,v+55,w-110,h-110,54)
 return '<g transform="translate('+x+','+y+')" data-item="'+i+'" stroke="'+(item===i?'#a6fff0':'#849096')+'" fill="'+(item===i?'#356a65':name.includes('毯')?'#363738':'#323943')+'" stroke-width="'+(item===i?36:12)+'">'+rect(u,v,w,h,46)+'<g fill="none">'+inside+'</g></g>'
}
function flat(){
 let walls='',fixtures='',glass='',doors=''
 for(const [name,x,y,z,X,Y] of parts){
  const w=X-x,h=Y-y
  if(name.startsWith('墙'))walls+=rect(x,y,w,h)
  else if(name.startsWith('玻璃'))glass+=rect(x,y,w,h)
  else if(name.startsWith('房门')){
   const up=/儿童房|主卫|公卫/.test(name)
   doors+='<path d="M'+x+' '+y+'v'+(up?w:-w)+'a'+w+' '+w+' 0 0 '+(up?0:1)+' '+w+' '+(up?-w:w)+'"/>'
  }else fixtures+=rect(x,y,w,h,28)
 }
 const routes=tool===4?lines.filter(([,c])=>!layer||c===layer).map(([p,c])=>'<polyline fill="none" stroke="'+inks[c][1]+'" stroke-width="39" stroke-linejoin="round" points="'+p+'"/>').join(''):''
 return '<svg viewBox="0 0 16000 12050" aria-hidden="true"><g transform="translate(965 11235) scale(1 -1)"><g fill="#313944" stroke="#79828b" stroke-width="11">'+fixtures+'</g><g fill="#c5c9cc">'+walls+'</g><g fill="#88e4ce" stroke="#86e8d3" stroke-width="38">'+glass+'</g><g fill="none" stroke="#a7b7c0" stroke-width="15">'+doors+'</g><g opacity="'+(tool===4?.25:1)+'">'+items.map(furniture).join('')+'</g></g><g pointer-events="none" transform="translate(965 815)">'+routes+'</g></svg>'
}
function measure(){
 const [a,b,c]=[pt(0,0),pt(14045,0),pt(14045,10420)]
 function line(p,q,t,dx,dy){
  const x1=p[0]*16+dx,y1=p[1]*12+dy,x2=q[0]*16+dx,y2=q[1]*12+dy
  const angle=Math.atan2(y2-y1,x2-x1)*180/Math.PI
  return '<g transform="translate('+x1+' '+y1+') rotate('+angle+')"><path stroke="#ebca92" stroke-width="2" d="M0 -12V12 M0 0H'+Math.hypot(x2-x1,y2-y1)+'m0 -12v24"/><text x="'+Math.hypot(x2-x1,y2-y1)/2+'" y="8" font-size="26" fill="#ffe1b5" text-anchor="middle" stroke="#1c2027" stroke-width="12" paint-order="stroke">'+t+' mm</text></g>'
 }
 return '<svg viewBox="0 0 1600 1200" preserveAspectRatio="none" style="pointer-events:none">'+line(a,b,'14 045',-10,44)+line(b,c,'10 420',44,0)+'</svg>'
}
function transform(){$('canvas').style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')'}
function scene(){
 const walk=view===2,plan=view===0
 $('expand').setAttribute('aria-label',walk?'退出漫游样片':document.body.classList.contains('solo')?'退出专注看图':'专注看图')
 $('workspace').className=walk?'walk':plan?'flat':''
 $('north').style.transform='rotate('+(plan?0:25)+'deg)'
 $('viewname').textContent=['平面图  /  2D','剖切总览  /  3D','漫游样片  /  P21'][view]
 $('focus').textContent=walk?['客厅 · 沙发区','客厅 · 朝窗','客厅 · 地面','客厅 · 灯带'][shots.indexOf(shot)]:item>=0?items[item][0]:rooms[zone]||'全屋视图'
 let content=plan?'':'<img alt="'+(walk?'漫游视角样片':'天穹默认方案剖切图')+'" src="'+(walk?'../p21/p21-'+shot+'.png':day?'day.png':'overview.png')+'">'
 if(!walk){
  content+='<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+rings.map(poly).join('')+'</svg>'
  if(plan)content+=flat()
  if(dims)content+=measure()
  if(labels&&tool!==4&&tool!==2)for(const [i,p] of centers.entries()){
   const [l,t]=pt(...p);const active=zone===i
   content+='<button data-zone="'+i+'" class="tag" style="left:'+l+'%;top:'+(view===1?t-4:t)+'%" aria-pressed="'+(zone===i)+'">'+rooms[i]+(active&&view===1&&!narrow.matches?'　'+zones[i][1].toFixed(2)+' m²':'')+'</button>'
  }
 }
 $('canvas').innerHTML=content
 if(plan)$('canvas').querySelectorAll('svg')[1].style.pointerEvents='none'
 if(plan)$('canvas').querySelectorAll('[data-item]').forEach(e=>e.style.pointerEvents=tool===2?'auto':'none')
 const image=$('canvas').querySelector('img')
 if(image)image.onerror=()=>{$('hint').textContent='样稿未载入，请切换平面图'}
 $('hint').textContent=''
 $('dock').innerHTML=walk?['沙发','朝窗','地面','灯带'].map((n,i)=>button('shot'+i,n,'',shot===shots[i])).join(''):button('out','','minus')+button('fit',Math.round(zoom*100)+'%')+button('in','','plus')+'<i></i>'+button('labels','名称','tag',labels&&tool!==4&&tool!==2)+button('dims','尺寸','dim',dims)+'<i></i>'+button('day',plan?'轴测':day?'白昼':'暖夜',plan?'cube':day?'sun':'moon')
 for(const [act,label] of [['in','放大'],['out','缩小'],['fit','恢复全图']]){
  const el=document.querySelector('[data-act="'+act+'"]')
  if(el){el.title=label;el.setAttribute('aria-label',act==='fit'?el.textContent+' '+label:label)}
 }
 transform()
}
function row(action,text,info='',symbol='',on=false){
 return '<button class="row" data-act="'+action+'" aria-pressed="'+on+'">'+(symbol?icon(symbol):'')+text+'<b>'+info+'</b>'+icon('next')+'</button>'
}
function list(){
 return [4,1,2,7,3,5,6,0].map(i=>row('zone'+i,rooms[i],zones[i][1].toFixed(2)+' m²',symbols[i],zone===i)).join('')
}
function stats(id){
 const count=id===-1?items.length:items.filter(t=>areas[t[7]]===id).length
 return '<div class="stat"><span><b>'+(id<0?'101.70':zones[id][1].toFixed(2))+' <small>m²</small></b>识别净面积</span><span><b>'+count+'</b>家具</span>'+(id<0?'<span><b>8</b>连通空间</span>':'')+'</div>'
}
function swatches(){
 return '<div class="swatches">'+finishes.map(([name,file,col],i)=>button('finish'+i,'<span class="sample" style="background-color:'+col+';background-image:url(../../assets/materials/'+file+'.webp)"></span>'+name,'',surfaces[zone]===i)).join('')+'</div>'
}
function panel(){
 let title='',body=''
 const selected=zone!==-1
 const back=button('back',narrow.matches?'收起 ×':'返回全屋')
 const head='<div class="tally"><span class="eyebrow">户型提案　/　'+tools[tool]+'</span>'+((selected||tool||narrow.matches)?back:'<span>默认方案</span>')+'</div>'
 if(tool===0){
  title=selected?rooms[zone]:'全屋概览'
  body=stats(zone)
  if(zone===4)body+='<p>含客厅、玄关与餐厅的连通区域。</p>'
  if(selected)body+='<hr><h3>当前空间</h3>'+row('tool2','查看家具','','furniture')+row('tool3','地面试色','','mat')+row('tool1','查看尺寸','','dim')
  else body+='<hr><h3>空间导航</h3>'+list()
  body+='<hr><div class="row"><h3>地面选材</h3><b>试色样本</b></div>'+swatches()+'<p>点样本预览'+(selected?rooms[zone]:'客餐厅')+'平面配色。</p>'
 }
 if(tool===1){
  title='结构与尺寸'
  body='<p>CAD 外轮廓 · 毫米</p><div class="stat"><span><b>14 045</b>东西向</span><span><b>10 420</b>南北向</span></div>'+button('dims',dims?'隐藏尺寸':'显示尺寸','dim',dims,'wide')+'<hr><h3>定位空间</h3>'+list()+'<p>正式版将把墙体、门窗与连续拆改合并到此处。</p>'
 }
 if(tool===2){
  title=item>=0?items[item][0]:'家具与陈设'
  const group=items.map((v,i)=>[v,i]).filter(([v])=>!selected||areas[v[7]]===zone)
  body='<p>'+(rooms[zone]||'全屋')+' · '+group.length+' 件家具</p>'
  if(item>=0){
   const v=items[item]
   body+='<div class="stat">'+['X 宽','Y 深','高度'].map((t,i)=>'<span><b>'+v[i+4]+'</b>'+t+' mm</span>').join('')+'</div><p>中心位置　X '+v[1]+'　Y '+v[2]+' mm</p>'
  }
  body+='<hr><h3>点图或列表查看尺寸</h3>'+group.map(([v,i])=>row('item'+i,v[0],'','furniture',item===i)).join('')
  if(!group.length)body+='<p>该区域没有独立家具。厨卫配套未计入此清单。</p>'
  body+=button('all','查看全部家具','',null,'wide')
 }
 if(tool===3){
  title='地面试色'
  body='<p>'+rooms[zone]+' · 仅在平面图预览</p>'+swatches()+button('clear','还原此处试色','',null,'wide')+'<hr><h3>选择空间</h3>'+list()
 }
 if(tool===4){
  title='水电与燃气'
  body='<p>P21 示例 · 41 条管线</p><hr><h3>显示图层</h3>'+row('layer','综合图','','pipe',!layer)+Object.keys(inks).map(c=>row('layer'+c,'<span class="dot" style="background:'+inks[c][1]+'"></span>'+inks[c][0],lines.filter(a=>a[1]===c).length+' 条','',layer===c)).join('')+'<hr><h3>待复核　50 项</h3><p>正式版点提示定位管段，在此预览修复。施工图保持白底。</p><a class="wide" href="../p21/example.pdf" target="_blank" rel="noopener">查看现有示例图纸 ↗</a>'
 }
 if(tool===5){
  title='光照与氛围'
  body='<p>同一机位 · Blender 静帧</p><hr>'+row('light1','自然日光','','sun',day)+row('light0','暖夜灯光','','moon',!day)+'<hr><p>此处比较两种展示氛围。正式版将收纳灯具、地理朝向、时段与日照分析。</p>'
 }
 $('panel').innerHTML=head+'<h2>'+title+'</h2>'+body
}
function reset(){x=0;y=0;zoom=1}
function draw(){
 const active=document.activeElement?.dataset.act
 $('views').innerHTML=views.map((n,i)=>button('view'+i,n,['flat','cube','walk'][i],i===view)).join('')
 $('tools').innerHTML=tools.map((n,i)=>button('tool'+i,n,['space','wall','furniture','mat','pipe','sun'][i],i===tool)).join('')
 scene();panel()
 if(active)document.querySelector('[data-act="'+active+'"]')?.focus({preventScroll:true})
}
function choose(i){
 zone=i;item=-1
 if(![1,2,3].includes(tool))tool=0
 if(tool===2)view=0
 document.body.classList.add('open')
}
function action(a){
 const b=document.body
 const i=Number(a.at(-1))
 if(a==='brief'||a==='previous'){
  $('proposal').hidden=a!=='brief';$('before').hidden=a!=='previous'
  $('sheet').showModal();$('sheet').scrollTop=0;return
 }
 if(a==='close'){$('sheet').close();return}
 if(a.startsWith('view')){
  view=i;b.classList.toggle('solo',i===2);b.classList.remove('open')
  if(view!==0&&[1,2,3,4].includes(tool)){tool=0;item=-1}
  if(view===0&&tool===5)tool=0
  reset()
 }else if(a.startsWith('tool')){
  tool=i;item=-1;reset();b.classList.add('open')
  if([1,2,3,4].includes(i))view=0
  if(i===5)view=1
  if(i===3&&zone<0)zone=4
  if(i===1)dims=true
  if(i===4){zone=-1;dims=false}
  if(i===0)zone=-1
 }else if(a.startsWith('zone'))choose(+a.slice(4))
 else if(a.startsWith('item')){
  item=+a.slice(4);zone=areas[items[item][7]];tool=2;view=0;b.classList.add('open')
 }else if(a.startsWith('finish')){
  if(zone<0)zone=4
  surfaces[zone]=i;tool=3;view=0;reset()
 }else if(a==='clear')delete surfaces[zone]
 else if(a==='all'){item=zone=-1}
 else if(a.startsWith('layer'))layer=a.slice(5)
 else if(a.startsWith('shot'))shot=shots[i]
 else if(a.startsWith('light'))day=!!i
 else if(a==='day'){if(view===0){view=1;tool=0}else{day=!day;tool=5}item=-1;reset()}
 else if(a==='back'){
  if(!narrow.matches){tool=0;zone=item=-1}
  b.classList.remove('open')
 }else if(a==='fit')reset()
 else if(a==='out'||a==='in'){zoom=Math.max(.6,Math.min(2.6,zoom+(a==='in'?.2:-.2)))}
 else if(a==='dims')dims=!dims
 else if(a==='labels'){labels=!labels;if(tool===4||tool===2){tool=0;item=-1;labels=true}}
 else if(a==='expand'){
  if(view===2){view=1;tool=0;item=-1;b.classList.remove('solo')}
  else b.classList.toggle('solo')
  reset()
 }
 draw()
 if(!['dims','labels','out','in','fit'].includes(a))document.querySelector('aside').scrollTop=0
}
let drag,slid=false
$('stage').onpointerdown=e=>{slid=false;drag=[e.clientX,e.clientY,x,y]}
window.onpointermove=e=>{
 if(!drag||zoom<=1)return
 const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
 if(Math.hypot(dx,dy)>5)slid=true
 const cap=(n,size)=>Math.min(size*(zoom-1)/2,Math.max(-size*(zoom-1)/2,n))
 x=cap(drag[2]+dx,$('canvas').clientWidth);y=cap(drag[3]+dy,$('canvas').clientHeight)
 transform()
}
window.onpointerup=window.onpointercancel=()=>{drag=null}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act],[data-zone],[data-item]')
 if(!el||slid&&e.detail&&$('stage').contains(el))return
 const {act,zone,item}=el.dataset
 action(act||(item?'item'+item:'zone'+zone))
})
document.onkeydown=e=>{
 if(e.key==='Escape'&&!$('sheet').open){
  if(document.body.classList.contains('solo'))action('expand')
  else if(narrow.matches&&document.body.classList.contains('open'))action('back')
  else action('tool0')
 }
}
draw()

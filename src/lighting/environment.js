const environmentFields=['floor','cloud','glass','backGlass']
const siteField=id=>$(id==='floor'?'siteFloor':id)
const blockFields={x:'中心 X',y:'中心 Y',width:'宽度',depth:'进深',height:'总高'}
function fillEnvironment(o){
 for(const k of environmentFields)siteField(k).value=o[k]
 const list=$('blockList')
 list.replaceChildren()
 $('blockCount').textContent='周边楼栋 · '+o.blocks.length+' / 8'
 $('addBlock').disabled=o.blocks.length>=8
 o.blocks.forEach((b,i)=>{
  const row=document.createElement('article')
  row.innerHTML='<div class="dRow"><strong>楼栋 '+(i+1)+'</strong><button type="button">移除</button></div><div class="dFields"></div>'
  for(const [key,text] of Object.entries(blockFields)){
   const label=document.createElement('label'),input=document.createElement('input')
   label.textContent=text;input.type='number';input.step='any';input.required=true
   input.value=b[key];input.name=key
   label.append(input);row.lastChild.append(label)
  }
  row.querySelector('button').onclick=()=>{
   const draft=readEnvironment()
   draft.blocks.splice(i,1);fillEnvironment(draft)
  }
  list.append(row)
 })
 drawSite(o)
}
function readEnvironment(){
 const o=Object.fromEntries(environmentFields.map(k=>[k,siteField(k).valueAsNumber]))
 o.blocks=[...$('blockList').children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.name,input.valueAsNumber])))
 return o
}
function drawSite(o){
 const c=$('siteMap'),ctx=c.getContext('2d')
 ctx.clearRect(0,0,c.width,c.height)
 $('envError').textContent=''
 if(!validSite(o)){
  $('envError').textContent='请检查参数。楼栋不可与本户相交。中心坐标 ±500 m，宽深 1–250 m，高 1–600 m。'
  return
 }
 const scale=Math.min(13,...o.blocks.map(b=>Math.min(426/(Math.abs(b.x)+b.width/2),315/(Math.abs(b.y)+b.depth/2))))
 ctx.fillStyle='#d9e3da'
 for(let a=0;a<960;a+=10*scale)for(const sign of [-1,1]){
  ctx.fillRect(480+a*sign,0,1,760);ctx.fillRect(0,380+a*sign,960,1)
 }
 ctx.fillStyle='#155547';ctx.textAlign='center';ctx.font='26px system-ui'
 ctx.fillText('图上方 ↑　'+(solar?wrapAngle(solar.bearing+180).toFixed(1)+'°':'朝向未设置'),480,40)
 ctx.fillText('客厅阳台 ↓　·　每格 10 m',480,733)
 ctx.fillRect(480-7*scale,380-5.21*scale,14*scale,10.42*scale)
 o.blocks.forEach((b,i)=>{
  ctx.fillStyle='#bc8251';ctx.fillRect(480+scale*(b.x-b.width/2),380-scale*(b.y+b.depth/2),scale*b.width,scale*b.depth)
  ctx.fillStyle='#152f2a';ctx.fillText((i+1)+' 号 · '+b.height+' m',480+b.x*scale,389-b.y*scale)
 })
}
$('envOpen').onclick=()=>{release();fillEnvironment(outside);$('envDialog').showModal()}
$('addBlock').onclick=()=>{
 const draft=readEnvironment()
 draft.blocks.push({x:0,y:-28-20*draft.blocks.length,width:24,depth:12,height:32})
 fillEnvironment(draft)
 $('blockList').lastChild.querySelector('input').focus()
}
$('envReset').onclick=()=>fillEnvironment(defaultSite())
$('envForm').oninput=()=>drawSite(readEnvironment())
$('envForm').onsubmit=e=>{
 e.preventDefault()
 const draft=readEnvironment()
 if(!validSite(draft)){drawSite(draft);return}
 outside=draft;$('envDialog').close();relight()
}
$('heatOpen').onclick=showYear

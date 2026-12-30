function computeYear({site,sky,panes,casters,cols,rows,pitch}){
 const project=projector(cols,rows,pitch,pitch/2)
 const beam=new Float32Array(cols*rows)
 const months=Array.from({length:12},()=>new Float32Array(beam.length*2))
 const year=Number(site.date.slice(0,4)),start=Date.UTC(year,0,1),end=Date.UTC(year+1,0,1)
 const solids=casters.concat(neighbors(sky))
 for(let date=start;date<end;date+=86400000){
  const civil=new Date(date)
  site.date=civil.toISOString().slice(0,10)
  const month=months[civil.getUTCMonth()]
  for(site.minute=15;site.minute<1440;site.minute+=30){
   const sun=siteSun(site)
   if(sun.z<=0)continue
   project.windows(beam,sun,panes,sky)
   if(!beam.some(v=>v>0))continue
   for(const b of solids)project.shade(beam,sun,b)
   for(let i=0;i<beam.length;i++)if(beam[i]>0){
    month[i]+=.5
    month[i+beam.length]+=.5*beam[i]
   }
  }
  if(civil.getUTCDate()===1)postMessage({progress:(date-start)/(end-start)})
 }
 postMessage({months})
}
const cols=70,rows=52,pitchCell=200
let annualJob,annualData,annualKey,heatPoint
function stopYear(){
 annualJob?.terminate();annualJob=null
}
$('heatDialog').onclose=stopYear
function showYear(){
 if(!solar){$('solarOpen').click();return}
 release()
 const site={...solar,date:solar.date.slice(0,4)+'-01-01',minute:0}
 const data={site,sky:outside,panes:apertures,casters:[...shellCasters,...movableCasters],cols,rows,pitch:pitchCell}
 const key=JSON.stringify([data,shell])
 const dialog=$('heatDialog')
 $('yearTitle').textContent=site.date.slice(0,4)+' · 全年日照'
 dialog.showModal()
 if(annualKey===key&&annualData){showHeat();return}
 $('heatBody').hidden=true
 $('yearStatus').textContent='正在本机计算全年日照…'
 $('yearProgress').hidden=false;$('yearProgress').value=0
 const source=['const rad=Math.PI/180,wrapAngle='+wrapAngle+';',solarPosition,siteSun,neighbors,transmission,projector,computeYear,
  'onmessage=e=>computeYear(e.data)'].join('\n')
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
 function fail(){
  stopYear();$('yearProgress').hidden=true
  $('yearStatus').textContent='计算未完成，请从本机 HTTP 站点打开后重试。'
 }
 try{
  const worker=annualJob=new Worker(url)
  worker.onerror=fail
  worker.onmessage=({data})=>{
   if(worker!==annualJob)return
   if(!data.months){$('yearProgress').value=data.progress;return}
   annualKey=key;annualData=data.months;heatPoint=null;stopYear();showHeat()
  }
  worker.postMessage(data)
 }catch{fail()}finally{URL.revokeObjectURL(url)}
}
const heatMap=$('heatMap')
for(let i=1;i<=12;i++)$('heatMonth').add(new Option(i+' 月',i))
$('heatMonth').onchange=$('heatKind').onchange=showHeat
heatMap.onclick=e=>{
 const p=mapPoint(heatMap,e)
 heatPoint=[Math.floor(p[0]/pitchCell),Math.floor(p[1]/pitchCell)]
 showHeat()
}
function showHeat(){
 $('yearProgress').hidden=true;$('heatBody').hidden=false
 const month=+$('heatMonth').value,kind=+$('heatKind').value
 const totals=new Float32Array(cols*rows)
 const floor=zones.map(()=>({sum:0,n:0,max:0}))
 const samples=month?[annualData[month-1]]:annualData
 const ctx=planBase(heatMap)
 let max=0
 for(let i=0;i<totals.length;i++){
  const x=(i%cols+.5)*pitchCell,y=(Math.floor(i/cols)+.5)*pitchCell
  const room=zoneAt(x,y)?.id
  if(!room){totals[i]=-1;continue}
  let value=0
  for(const sample of samples)value+=sample[i+totals.length*kind]
  totals[i]=value;max=Math.max(max,value)
  const stats=floor[room-1]
  stats.n++;stats.sum+=value;stats.max=Math.max(stats.max,value)
 }
 const palette=[[217,230,231],[91,166,166],[249,209,115],[219,93,48],[140,36,52]]
 for(let i=0;i<totals.length;i++){
  if(totals[i]<0)continue
  const t=max?Math.sqrt(totals[i]/max)*4:0,a=Math.min(3,Math.floor(t))
  ctx.fillStyle='rgb('+palette[a].map((c,j)=>Math.round(c+(palette[a+1][j]-c)*(t-a))).join(',')+')'
  ctx.fillRect(i%cols*pitchCell,Math.floor(i/cols)*pitchCell,pitchCell+1,pitchCell+1)
 }
 planWalls(ctx,wallBases)
 const table=$('heatRows');table.replaceChildren()
 floor.forEach((s,i)=>{
  if(!s.n)return
  const row=table.insertRow()
  for(const value of [zones[i].name,(s.sum/s.n).toFixed(1),s.max.toFixed(1)])row.insertCell().textContent=value
 })
 $('heatPeak').textContent=max.toFixed(1)+' h'
 $('heatMid').textContent=(max*.25).toFixed(1)
 $('yearStatus').textContent='每 30 分钟采样 · 200 mm 网格 · '+(kind?'按外窗可见光透射率折算':'透光口可见直射时长')
 let label='点选图中位置，查看该处累计小时数'
 if(heatPoint){
  const [x,y]=heatPoint,i=y*cols+x
  if(x>=0&&x<cols&&y>=0&&y<rows&&totals[i]>=0){
   const a=(x+.5)*pitchCell,b=(y+.5)*pitchCell
   ctx.beginPath();ctx.arc(a,b,124,0,2*PI);ctx.strokeStyle='#132c29';ctx.lineWidth=52;ctx.stroke()
   label=zoneAt(a,b).name+' · '+totals[i].toFixed(1)+' 小时'
  }else label='请点选户型内的地面'
 }
 $('heatValue').textContent=label
}
for(const b of document.querySelectorAll('.design [data-dismiss]'))b.onclick=()=>b.closest('dialog').close()

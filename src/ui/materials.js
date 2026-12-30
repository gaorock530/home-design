const choice=(id)=>pref[id]??(id===25||id===26||id===27?0:-1)
const tileSize=(id,axis='X')=>pref['tile'+axis+id]??finishes[id-25][2][choice(id)][2]
const jointDistance=(n,size)=>Math.abs(n-Math.round(n/size)*size)
function clearSample(id){
 delete pref['spec'+id];delete pref['checked'+id]
}
// Calibrated repeat dimensions in millimetres and average diffuse luminance (sRGB).
const patterns=[
 ['地砖',['marble_interior','米色石纹',316.41,316.41,164],['terrazzo_tiles','水磨石',218.75,218.75,116]],
 ['木饰面',['oak_veneer_01','橡木山纹',1830,1830,132],['walnut_veneer','胡桃直纹',1800,1800,113]],
 ['墙漆',['white_plaster_02','细砂漆面',1000,1000,136],['white_plaster_rough_01','粗砂漆面',1000,1000,114]],
 ['织物',['rough_linen','亚麻平织',270.71,271.3,167],['poly_wool_herringbone','人字斜纹',270.08,275.7,118]]
]
const lightFields={daylight:'自然采光',contact:'接触阴影',reflection:'表面反射',bounce:'间接光照'}
const materialRanges={}
for(let i=0;i<patterns.length;i++){
 materialRanges['pattern'+i]=[0,1];materialRanges['repeat'+i]=[25,400]
}
for(let key of Object.keys(lightFields))materialRanges[key]=[0,150]
for(let id of [25,26])for(let axis of 'XY')materialRanges['tile'+axis+id]=[150,3000]
// Plain dry tiles still use the CAD grout grid. Stone also serves wet areas and counters.
function plainTile(m=25){
 if(m===26||m>1000)return false
 return pref.pattern0===-1||pref.pattern0==null&&(m===25?choice(25)<3:m===800)
}
materialRanges.pattern0=[-1,1]
function patternAt(i){
 const [id,name,w,h,mean]=patterns[i][1+Math.max(0,pref['pattern'+i]??0)],ratio=(pref['repeat'+i]??100)/100
 return {id,name,width:+(w*ratio).toFixed(2),height:+(h*ratio).toFixed(2),mean}
}
function textureControls(){
 $('textureSwatches').innerHTML=patterns.map(([label,...options],i)=>'<div class="piece"><span class="sample" id="sample'+i+'"></span><span>'+label+
  '<select aria-label="'+label+'纹理" id="pattern'+i+'">'+options.map(([,name],k)=>'<option value="'+k+'">'+name+'</option>').join('')+'</select>'+
  '<label>比例<input type="number" id="repeat'+i+'" min="25" max="400" aria-label="'+label+'纹理比例"> %</label><small id="coverage'+i+'"></small></span></div>').join('')
 $('pattern0').add(new Option('素面柔光 · 保留砖缝','-1'),0)
 $('tileFields').innerHTML=[25,26].map(id=>{
  const label=id===25?'通铺':'湿区'
  return '<div class="pitch">'+label+['X','Y'].map(axis=>'<input type="number" min="150" max="3000" aria-label="'+label+axis+'模数" id="tile'+axis+id+'">').join(' × ')+'</div>'
 }).join('')
 $('lightFields').innerHTML=Object.entries(lightFields).map(([k,label])=>'<label>'+label+'<input type="range" min="0" max="150" id="'+k+'"><output id="'+k+'Value"></output></label>').join('')
 for(const [key,[lo,hi]] of Object.entries(materialRanges)){
  let el=$(key),slider=el.type==='range'
  function apply(){
   if(el.value===''){syncTextures();return}
   pref[key]=Math.min(hi,Math.max(lo,Math.round(+el.value)))
   if(key.startsWith('tile'))clearSample(+key.slice(-2))
   if(key.startsWith('pattern'))delete pref['repeat'+key.slice(-1)]
   if(key.startsWith('pattern')||key.startsWith('repeat')){
    for(const id of [[25,26],[6,9],[0],[]][+key.slice(-1)])clearSample(id)
   }
   if(slider){lightRevision++;$(key+'Value').value=el.value+'%';queueSave()}
   else{savePlan();finishRows()}
   refreshTextures()
  }
  if(slider){el.oninput=apply;el.onchange=flushSave}
  else el.onchange=apply
 }
 $('showTextures').onclick=()=>{
  let hide=$('textures').hidden=!$('textures').hidden
  $('showTextures').setAttribute('aria-expanded',String(!hide))
  $('showTextures').textContent=(hide?'＋':'−')+' 纹理、铺砖尺寸与光照'
 }
}
function syncTextures(){
 patterns.forEach((_,i)=>{
  let p=patternAt(i)
  const plain=i===0&&plainTile()
  $('pattern'+i).value=plain?-1:pref['pattern'+i]??0
  $('repeat'+i).disabled=plain
  $('repeat'+i).value=pref['repeat'+i]??100
  $('coverage'+i).textContent=plain?'通铺无石纹 · 尺寸见铺砖设置':p.width+' × '+p.height+' mm'
  $('sample'+i).style.backgroundColor=plain?M.P[25]:''
  $('sample'+i).style.backgroundImage=plain?'none':'url(assets/materials/'+p.id+'.webp)'
 })
 for(let id of [25,26])for(let axis of 'XY')$('tile'+axis+id).value=tileSize(id,axis)
 for(let key of Object.keys(lightFields)){
  $(key).value=pref[key]??100;$(key+'Value').value=$(key).value+'%'
 }
}
let refreshTextures
textureControls()
function finishRows(){
 syncTextures()
 $('matRows').innerHTML=finishes.map(([label,id,opts])=>{
 let j=choice(id),style=[0,9,6].includes(id)
 return '<div class="piece"><span class="sample" style="background-color:'+M.P[id]+'"></span><span>'+label+'<select aria-label="'+label+'" id="pick'+id+'">'+
 (style?'<option value="-1" '+(j===-1?'selected':'')+'>跟随装修风格</option>':'')+
 opts.map(([name,color,size],i)=>'<option value="'+i+'" '+(j===i?'selected':'')+'>'+name+(size?'　'+(j===i?tileSize(id):size)+' × '+(j===i?tileSize(id,'Y'):size)+' mm':'')+'</option>').join('')+
 (pref['color'+id]?'<option value="-2" selected>自定义色 '+M.P[id]+'</option>':'')+'</select>'+
 '<span class="spec"><input type="text" maxlength="80" placeholder="品牌 / 型号 / 色号" aria-label="'+label+'型号" id="spec'+id+'"><label><input type="checkbox" id="checked'+id+'">已核样</label></span></span></div>'
 }).join('')
 for(let [,id] of finishes){
  let spec=$('spec'+id),checked=$('checked'+id)
  spec.value=pref['spec'+id]||'';checked.checked=!!pref['checked'+id]
  spec.oninput=()=>{pref['spec'+id]=spec.value;pref['checked'+id]=checked.checked=false;queueSave()}
  spec.onchange=flushSave
  checked.onchange=()=>{pref['checked'+id]=checked.checked;savePlan()}
  $('pick'+id).onchange=e=>{
   let value=+e.target.value;if(value===-2)return
   delete pref['tileX'+id];delete pref['tileY'+id]
   clearSample(id);pref[id]=value;delete pref['color'+id];updateMaterials(true)
   $('pick'+id).focus({preventScroll:true})
  }
 }
 $('showRug').checked=!pref.hideRug
 for(let [key,d] of [['wetW',1000],['wetH',850],['wetP',900]])$(key).value=pref[key]??d
}
function floorParts(b){
 if(b.quad)return [b]
 let [name,x,y,z,u,v,t,m]=b
 if(z!==-120){
  if(name.startsWith('厨卫/')&&z===840&&m===7)m=27
  return [[name,x,y,z,u,v,t,m]]
 }
 const piece=(a,c,d,e,wet=false)=>[name+(wet?'淋浴湿区':''),a,c,z,d,e,0,wet?26:25]
 if(name==='地面/主卫'){
  const east=206+(pref.wetW??1000),south=6806.84-(pref.wetH??850)
  return [piece(x,y,u,south),piece(east,south,u,v),piece(x,south,east,v,true)]
 }
 if(name==='地面/公卫'){
  let south=9109.84-(pref.wetP??900)
  return [piece(x,y,u,south),piece(x,south,u,v,true)]
 }
 return [piece(x,y,u,v)]
}

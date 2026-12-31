const catalogView=previewCanvas('catalogView',$('seriesSize'))
function previewChoice(){
 const type=$('pieceType').value
 productPreview(catalogView,{type,mat:0,...catalogOptions(type)})
}
$('seriesSize').onchange=$('fridgeTone').onchange=previewChoice

const selectedView=previewCanvas('selectedView',$('propStrip'))
let pendingRests,pendingPose
function seriesOptions(type,field){
 const sizes=products.get(type)?.sizes||[]
 field.replaceChildren(...sizes.map((v,i)=>{
  const [w,d]=v
  const note=type===g513?' · '+(w>=3300?'四座':'三座')+(d===1560?'展开':'收起'):
   type===vanity?' · 盆宽 '+bowls.get(w):''
  const label=field.id==='propSeries'&&products.get(type).rise?'桌板 '+w+' × '+d:v.join(' × ')
  return new Option(label+' mm'+note,i)
 }))
 field.hidden=!sizes.length
}
function updateSample(recall=false){
 if(!products.has(picked?.type))return
 const size=Array.from('XYZ',k=>+$('size'+k).value)
 if(!validSize(size))return
 const o={...picked,size,tint:customTint,mat:+$('propMaterial').value}
 if(o.type===g513){
  o.rests=pendingRests;o.recline=pendingPose
  const pose=sofaPose(o)
  motorFields.forEach((id,i)=>{
   const el=$(id)
   el.value=pose[i];el.previousElementSibling.textContent=pose[i]+'%'
  })
  for(const [id,bit] of [['leftRest',1],['rightRest',2]]){
   const open=!!(footrests(o)&bit)
   UI.pressed($(id),open)
   $(id).textContent=(open?'收起':'展开')+(bit===1?'左':'右')+'脚托'
  }
 }
 const range=deskRange(o.type,size[0])
 if(range){
  const slider=$('deskHeight')
  slider.min=range[0];slider.max=range[1];slider.value=size[2]
  $('deskReadout').textContent=size[2]+' mm'
 }
 const sizes=products.get(o.type).sizes
 if(sizes){
  const i=sizes.findIndex(v=>v[0]===size[0]&&v[1]===size[1]&&(range||v[2]===size[2]))
  const field=$('propSeries'),solo=o.type===g513&&[1,2].includes(footrests(o))
  field.options[0].text=solo?size[0]+' mm · '+(footrests(o)===1?'左':'右')+'脚托 '+Math.max(...sofaPose(o).slice(0,2))+'%':'自定规格'
  field.value=i<0||solo?'':String(i)
 }
 if(cabinetTypes[o.type])drawCabinet()
 motorPreview(o,recall===true)
}
function productControls(o){
 builtInControls(o)
 cancelMotor()
 memoryControls(o)
 pendingPose=o?.recline?.slice()
 const product=products.get(o?.type)
 if(!product){productPreview(selectedView,null);$('productTools').hidden=true;return}
 pendingRests=o.rests
 $('productTools').hidden=false
 seriesOptions(o.type,$('propSeries'))
 $('propSeries').prepend(new Option('自定规格',''))
 $('propSeries').options[0].disabled=true
 $('reclineControls').hidden=$('footControls').hidden=o.type!==g513
 $('liftControl').hidden=!product.rise
 const colors=Object.entries(product.tones||{})
 $('propTone').hidden=!colors.length
 $('propTone').replaceChildren(new Option('自定颜色',''),...colors.map(([name,value])=>new Option(name,value)))
 $('propTone').options[0].disabled=true
 $('propTone').value=colors.find(([,value])=>baseColor(o)===value)?.[1]||''
 updateSample()
}
$('propSeries').onchange=e=>{
 if(!e.target.value)return
 const size=products.get(picked.type).sizes[+e.target.value].slice()
 const range=deskRange(picked.type,size[0])
 if(range)size[2]=clamp(+$('sizeZ').value,...range)
 if(picked.type===g513){pendingPose=undefined;pendingRests=size[1]===1560?3:0}
 size.forEach((v,i)=>$('size'+'XYZ'[i]).value=v)
 updateSample()
}
$('propTone').onchange=e=>{
 if(e.target.value){customTint=e.target.value;setColor(customTint);updateSample()}
}
$('deskHeight').oninput=e=>{$('sizeZ').value=e.target.value;updateSample()}
function changeChannel(i,value){
 const depth=$('sizeY')
 const old=sofaPose({rests:pendingRests,size:[0,+depth.value,0],recline:pendingPose})
 const next=old.slice()
 next[i]=value
 pendingRests=restMask(next)
 pendingPose=next.some((v,j)=>v&& (j>=2||v!==100))?next:undefined
 depth.value=+(+depth.value*sofaSpan(next).depth/sofaSpan(old).depth).toFixed(4)
 depth.dispatchEvent(new window.Event('input',{bubbles:true}))
}
for(const [i,id] of ['leftRest','rightRest'].entries())$(id).onclick=()=>changeChannel(i,+$(motorFields[i]).value?0:100)
for(const id of ['sizeX','sizeY','sizeZ','propColor','propMaterial']){
 $(id).addEventListener('input',e=>{
  if(!products.has(picked?.type))return
  if(id==='propColor'){$('propTone').value='';customTint=e.target.value}
  updateSample()
 })
}


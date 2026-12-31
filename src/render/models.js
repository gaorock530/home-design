function furnitureModels(plan){
const {fineSofa,fineRoom}=plan
const detailed=fineSofa&&plan.visible.fur&&plan.items.some(o=>o.type==='沙发')
if(detailed&&!sofaAsset)loadSofa()
const required=requiredBundles(plan)
for(const key of required)if(!bundles[key].asset)loadBundle(key)
const models=new Map()
for(const key of required)for(const [name,parts] of bundles[key].asset||[])models.set(name,parts)
if(models.has('厨房水槽'))models.set('副槽',models.get('厨房水槽'))
if(!fineRoom)models.delete('电视柜')
if(models.has('主卧床头柜北')){
 if(fineRoom)for(const o of plan.items){
  if(o.type.includes('床头柜'))models.set(o.type,models.get('主卧床头柜北'))
 }
 else models.delete('主卧床头柜北')
}
if(models.has('餐椅1')){
 for(let i=2;i<=4;i++)models.set('餐椅'+i,models.get('餐椅1'))
 models.set('东卧双人床',models.get('主卧大床'))
}
if(detailed&&sofaAsset)models.set('沙发',sofaAsset.parts)
return models
}
// GLB occlusion is normalized unsigned short. Share the transfer curve
// across instances and preview rebuilds without retaining additional meshes.
const contactGamma=new Float32Array(65536)
function modelParts(models,colors,type,parts,o,decor,emit){
 const lamp=!o,k=decor?{x:0,y:0,z:0}:lamp?{x:8550,y:7520,z:1810}:kit.get(o.type)
 const base=type===vanity?299:type==='床头灯'?480:k.z
 const hide=lamp?null:rgb(baseColor(o))
 const side=type==='西橱柜'||type==='公卫洗手台'
 const sign=/^餐椅[34]$/.test(type)||type==='南橱柜'||type==='洗衣机'?-1:1
 let sy=type==='东卧双人床'?k.h/1795:type.includes('床头柜')?k.h/430:1
 let sx=1
 const width=o&&dimensions(o)[0]
 const rig=type===g513&&sofaRig(o)
 if(rig){
  const four=width>=3300,count=four?'Four':'Three'
  const rods=models.get(reclineNames[count+'Open']).filter(p=>p.rest&&p.material!=='Nappa')
  parts=models.get(reclineNames[count+'Closed']).concat(rods)
  sx=k.w/(four?3400:3150)
 }
 if(type===sofa513&&width<=3000){parts=models.get('PS513 三座');sx=3570/2830}
 if(type===walnutTV&&width>=2100){
  const wide=width>=2300
  parts=models.get(wide?'五抽柜':'四抽柜');sx=2000/(wide?2400:2200)
 }
 const finish=k.service?(/柜|洗手台/.test(type)?'Panel':/盆|坐便器/.test(type)?'Ceramic':type==='洗衣机'?'Enamel':type==='厨房灶具'?'Slate':'Steel'):null
 const main=finish||products.get(type)?.main||(type===piano?'Piano':type===gaming?'Seat':type.startsWith('餐椅')?'Fabric':
  type==='玄关柜'||type==='电视柜'||type.includes('床')?'Oak':({单椅:'Fabric',茶几:'Stone',餐桌:'Oak'})[type])
 const lift=products.get(type)?.rise,level=hasStrip(o)?stripLevel(o):0
 for(const part of parts){
  const {pos,norm,index,uv,tag,contact}=part,points=[],joint=rig&&rig(part)
  for(let j=0,i=0;j<pos.length;j+=3,i+=2){
   const p=[k.x+1000*sign*sx*pos[j],k.y-sign*sy*1000*pos[j+2],base+1000*pos[j+1]]
   // Standalone sinks may still sit on a legacy, uncut countertop.
   if(type===fittingNames.Bowl&&!o.inset&&p[2]<base+6)p[2]=base+6+(p[2]-base-6)/31
   p.normal=[sign*norm[j]/sx,-sign*norm[j+2]/sy,norm[j+1]]
   if(joint)joint(j,p,p.normal)
   if(side){
    p[0]=k.x+1000*pos[j+2];p[1]=k.y+1000*pos[j]
    p.normal=[norm[j+2],norm[j],norm[j+1]]
   }
   if(type===vanity&&bowls.has(width)&&part.material==='Porcelain'&&Math.abs(p[0]-k.x)<320)
    p[0]=k.x+(p[0]-k.x)*bowls.get(width)*910/(570*width)
   const raw=contact[i*2]
   p.occlusion=contactGamma[raw]||=Math.pow(raw/65535,1/2.2)
   // Rib vertices at both ends sit inside the frame. Interpolating their
   // unbounded contact darkening across the whole exposed span hides the slots.
   if(type===studyChair&&part.material==='Putty')p.occlusion=.72+.28*p.occlusion
   if(lift&&tag!==16&&level){
    const distance=Math.hypot(p[1]+k.h/2-69,p[2]-715)
    p.stripLight=.28*(level/100)/(1+(distance/175)**2)
   }else if(level&&tag!==16&&tag!==45){
    const [nx,ny,nz]=p.normal,z=p[2],desk=type===studyDesk
    // Limit spill below the work surface and behind the opaque shelf back.
    if(desk?z>=720&&p[1]-k.y<310:z>=790&&z<1250){
     const span=desk?465:435,dx=clamp(p[0]-k.x,-span,span)-(p[0]-k.x)
     const dy=(desk?(z<1300?185:29):100)-(p[1]-k.y)
     const dz=(desk?(z<1300?1313:1520):1256)-z
     const distance=Math.hypot(dx,dy,dz)||1
     const diffuse=Math.max(0,(nx*dx+ny*dy+nz*dz)/distance)
     p.stripLight=.4*level/100*(.14+.86*diffuse)/(1+(distance/530)**2)
    }
   }
   if(uv)p.uv=[uv[i],uv[i+1]]
   points.push(p)
  }
  const primary=part.material===main
  const blackLeg=type===activeNames.ChillDesk&&o.tint===products.get(type).tones['黑胡桃色 · 黑腿']&&part.material==='Putty'
  const color=blackLeg?[34,34,37]:k.service&&part.material==='Stone'?colors[27]:tag===36||primary&&(!k.service||o.tint||part.material==='Panel')?hide:tag===37?hide.map(v=>v*.64):part.color
  const strip=tag===16&&hasStrip(o)
  const mat=strip?(level?46:35):(type===fridge&&part.material==='Enamel'||type===fittingNames.Washer&&primary)&&!o.mat?47:o?.mat&&(primary||tag===36&&o.mat!==3)?30+o.mat:tag
  const tint=strip?color.map(v=>v*(.27+.73*level/100)):color
  emit(points,index,tint,mat,strip,part)
 }
}
// If edited pillows or bedding are part of a single Blender mesh, use the
// independently addressable procedural parts for that instance.
const usesProxy=o=>o.decor&&Object.keys(o.decor).some(k=>/枕|被|毯/.test(k))

// Embedded meshes share the cabinet's pick target. Rotate the original
// north-south cooktop so its controls face the front edge of the counter.
function embeddedPiece(b){
 const {type,x,y,width,depth,height}=b.source.unit
 const [dx,dy]=turnVec(x,y,b.owner.r),hob=type==='厨房灶具'
 return {type,inset:true,x:b.owner.x+dx,y:b.owner.y+dy,r:(b.owner.r+Number(hob))%4,mat:0,
  size:hob?[depth,width,height]:[width,depth,height]}
}

// Blender front = -Y, Z up. Transform in millimetres before instance scaling.
function sofaRig(o){
 const pose=sofaPose(o),{depth,offset}=sofaSpan(pose)
 const channels=pose.map((percent,i)=>{
  const t=percent/100,a=t*(i<2?1.27:25*Math.PI/180)
  return {t,c:Math.cos(a),s:Math.sin(a)}
 })
 return function joint(part){
  const back=part.back,rest=part.rest
  const axis=channels[back?back+1:rest-1]
  const link=rest&&part.material!=='Nappa'
  let dy=0,dz=0,y0=0,z0=0,sy=1,sz=1,c=1,s=0
  if(axis){
   const t=axis.t
   if(link){
    // The scissor links slide out from under the seat, anchored at the base.
    sy=.12+.88*t
    dy=-310+sy*(310-265);dz=-40*(1-t)
   }else{
    c=axis.c;s=axis.s
    if(back){
     // The slide descends as the back tips, keeping the head below 970 mm.
     y0=dy=350;z0=365;dz=365-139*s
    }else{
     y0=-431;z0=195
     sz=1+121*t/148
     dz=195+126*t
     // Use the actual seam contour so its front matches the footprint.
     let min=Infinity
     for(let j=0;j<part.pos.length;j+=3){
      min=Math.min(min,c*(-1000*part.pos[j+2]-y0)+s*sz*(1000*part.pos[j+1]-z0))
     }
     dy=-515-530*t-min
    }
   }
  }
  return (j,p,n)=>{
   const y=(-1000*part.pos[j+2]-y0)*sy,z=(1000*part.pos[j+1]-z0)*sz
   const ny=-part.norm[j+2]/sy,nz=part.norm[j+1]/sz
   p[1]=(offset+dy+c*y+s*z)*1030/depth
   p[2]=dz+c*z-s*y
   n[1]=(c*ny+s*nz)*depth/1030
   n[2]=c*nz-s*ny
  }
 }
}

// Both renderers store a single scene buffer. Keep only references to the
// movable GLB ranges and write draft positions without mutating the plan.
function trackMotor(map,o,part,slots,dz){
 if(!part||!(o?.type===g513||products.get(o?.type)?.rise))return
 if(!map.has(o))map.set(o,[])
 map.get(o).push({part,slots,dz})
}
function writeMotor(ranges,o,geo){
 if(!ranges?.length||!geo)return false
 const rig=o.type===g513&&sofaRig(o)
 const [w,d,h]=dimensions(o),[sx,sy,sz]=scaleFactors(o)
 const {position:pos,normal,norm}=geo.attributes,dir=normal||norm
 const yaw=o.r*Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw),p=[],n=[]
 // The sofa's origin shifts with the envelope. Only skip channels when
 // the physical frame, scale and mounting height are unchanged.
 const pose=rig&&sofaPose(o),prev=ranges.lastPose
 if(rig){
  const span=sofaSpan(pose),scale=d/span.depth
  const frame=[o.x-s*span.offset*scale,o.y+c*span.offset*scale,o.r,w,scale,h]
  const stable=ranges.frame?.every((v,i)=>Math.abs(v-frame[i])<1e-6)
  ranges.frame=frame
  ranges.lastPose=pose.slice()
  if(!stable)ranges.changed=null
  else ranges.changed=pose.map((v,i)=>v!==prev[i])
 }
 const range=!rig&&deskRange(o.type,w)
 const lift=range&&h>=range[0]&&h<=range[1]
 let begin=Infinity,end=-1
 for(const {part,slots,dz} of ranges){
  if(rig&&ranges.changed&&!ranges.changed[part.back?part.back+1:part.rest-1])continue
  const joint=rig&&rig(part)
  for(let i=0,j=0;j<part.pos.length;i++,j+=3){
   const slot=typeof slots==='number'?slots+i:slots[i].slot
   if(slot===undefined)continue
   begin=Math.min(begin,slot);end=Math.max(end,slot)
   if(!joint){
    const z=1000*part.pos[j+1]
    pos.setZ(slot,lift?z+dz+(h-750)*liftFraction(z):scaledZ(o,z,dz))
    continue
   }
   joint(j,p,n)
   const x=1000*part.pos[j]*w/(w>=3300?3400:3150),y=p[1]*d/1030
   pos.setXYZ(slot,o.x+c*x-s*y,o.y+s*x+c*y,dz+p[2]*h/970)
   const nx=part.norm[j]*(w>=3300?3400:3150)/3150/sx,ny=n[1]/sy,nz=n[2]/sz
   const len=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
   dir.setXYZ(slot,(c*nx-s*ny)/len,(s*nx+c*ny)/len,nz/len)
  }
 }
 if(end<0)return !!rig
 // Walk uses one interleaved buffer. Upload just the selected item's span.
 if(pos.data){
  const packed=pos.data
  packed.addUpdateRange(begin*packed.stride,(end+1-begin)*packed.stride)
  packed.needsUpdate=true
 }else{
  pos.addUpdateRange(3*begin,3*(end+1-begin))
  pos.needsUpdate=true
  if(rig){
   dir.addUpdateRange(3*begin,3*(end+1-begin))
   dir.needsUpdate=true
  }
 }
 return true
}

// Store original Z once per uploaded vertex. Successive slider moves and
// cancellation always use the same reference, including nested mount links.
function motorHost(owner,accessory){
 let p=accessories.get(accessory)?.value
 if(!p?.mount)p=owner
 for(let n=0;n<items.length&&p?.mount?.kind==='table';n++){
  p=items[p.mount.host]
  if(products.get(p?.type)?.rise)return p
 }
}
function loadRange(map,host,first,end){
 if(!host||first===end)return
 if(!map.has(host))map.set(host,[])
 const spans=map.get(host),last=spans.at(-1)
 if(last?.end===first)last.end=end
 else spans.push({first,end})
}
function moveLoads(map,owner,draft,geo){
 const spans=map.get(owner)
 if(!spans||!geo)return false
 const dz=dimensions(draft)[2]-dimensions(owner)[2],pos=geo.attributes.position
 for(const span of spans){
  const {first,end}=span
  span.z??=Float32Array.from({length:end-first},(_,i)=>pos.getZ(first+i))
  for(let i=first;i<end;i++)pos.setZ(i,span.z[i-first]+dz)
  const data=pos.data
  if(data)data.addUpdateRange(first*data.stride,(end-first)*data.stride)
  else pos.addUpdateRange(first*3,(end-first)*3)
 }
 pos.needsUpdate=true
 return true
}

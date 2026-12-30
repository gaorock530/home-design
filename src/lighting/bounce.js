const transfer=new Uint8Array(150*115*4)
// Small accessories contribute diffuse colour without extra render passes.
function scatterProps(){
 const finish={绿植:'#466037',书籍:'#9a7250',陶瓷花器:'#e0daca',靠枕:'#959f85',层板:'#b6946d',窗帘:'#ddcfc1'}
 for(const {value:p} of accessories.values()){
  if(!p||!Object.hasOwn(finish,p.type))continue
  const [w,d,h]=decorDimensions(p),color=rgb(finish[p.type])
  const radius=clamp((w+d+h)*.52,340,1050)
  const strength=Math.min(43,Math.sqrt(w*h)/11)/(1+p.z/1700)
  const cell=Math.round((p.y+500)/50)*300+Math.round((p.x+500)/50)
  const room=getRoom(p.x,p.y)
  for(let y=Math.max(0,Math.ceil((p.y+500-radius)/100));y<Math.min(115,(p.y+500+radius)/100);y++){
   for(let x=Math.max(0,Math.ceil((p.x+500-radius)/100));x<Math.min(150,(p.x+500+radius)/100);x++){
    const a=x*100-500,b=y*100-500,t=1-Math.hypot(a-p.x,b-p.y)/radius
    if(t<=0||(permeability?!lightPath(a,b,p.x,p.y):getRoom(a,b)!==room))continue
    const i=(150*y+x)*4
    for(let c=0;c<3;c++)transfer[i+c]=Math.min(255,transfer[i+c]+strength*t*t*grid[3*cell+c]*(color[c]/255)**2)
   }
  }
 }
}
function scatterFurniture(){
 transfer.fill(0)
 if(!$('fur').checked)return
 for(const {o} of placed){
  if(rug(o)&&(pref.hideRug||muted('客厅地毯',o)))continue
  const [x,y,u,v]=foot(o),room=getRoom(o.x,o.y)
  const [width,depth,height]=dimensions(o),angle=o.r*PI/2,c=Math.cos(angle),s=Math.sin(angle)
  const reach=clamp(height*1.6,540,1550)
  const color=rgb(baseColor(o)),albedo=color.map(c=>Math.pow(c/255,1.55))
  const worktop=kit.get(o.type).service&&/柜|洗手台/.test(o.type)
  if(worktop){
   const top=rgb(M.P[27])
   for(let c=0;c<3;c++)albedo[c]=.76*albedo[c]+.24*(top[c]/255)**1.55
  }
  const weight=Math.min(1,Math.sqrt(width*depth)/880)*(o.mat===4 ? .35 : 1)
  const softness=o.type==='茶几'||o.type===sideTea ? .5 : 1
  const clearance=elevation(o)+(o.type===vanity?299*height/2000:0),grounding=1/(1+clearance/220)
  // A taller panel sees more of the incident hemisphere. Sample both sides
  // of the edge so the panel's own floor shadow cannot black out its bounce.
  const reflectance=(.78+.22*grounding)*clamp(.72+height/1800,.74,1.25)
  const daylight=sun.day
  const endY=Math.min(115,(v+reach+500)/100),endX=Math.min(150,(u+reach+500)/100)
  for(let j=Math.max(0,Math.ceil((y-reach+500)/100));j<endY;j++){
   const b=j*100-500
   for(let i=Math.max(0,Math.ceil((x-reach+500)/100));i<endX;i++){
    const a=i*100-500,cell=2*i+600*j
    let sx=clamp(a,x,u),sy=clamp(b,y,v)
    if(!Number.isInteger(o.r)){
     const l=clamp(c*(a-o.x)+s*(b-o.y),-width/2,width/2)
     const m=clamp(c*(b-o.y)-s*(a-o.x),-depth/2,depth/2)
     sx=o.x+c*l-s*m;sy=o.y+s*l+c*m
    }
    if(permeability ? !lightPath(a,b,sx,sy) : roomGrid[cell]!==room)continue
    const d=Math.sqrt((a-sx)**2+(b-sy)**2)
    if(d>=reach)continue
    const at=(j*150+i)*4
    const source=Math.round((sx+500)/50)+300*Math.round((sy+500)/50)
    const incident=(sunSeat[source]*.72+sunSeat[cell]*.28)*daylight*sun.beam*(pref.daylight??100)/100
    // An open desk and a raised vanity intercept less light than a solid cabinet.
    const coverage=o.type===studyDesk?.48:o.type===studyChair?.35:o.type===vanity?.58:1
    const falloff=reflectance*weight*coverage*(1-d/reach)**2
    for(let k=0;k<3;k++){
     const energy=albedo[k]*(.67*grid[source*3+k]+.33*grid[cell*3+k]+.68*incident)
     transfer[at+k]=Math.min(255,transfer[at+k]+Math.round(190*falloff*energy))
    }
    if(height>150)transfer[at+3]=Math.max(transfer[at+3],grounding*softness*weight*(96*Math.max(0,1-d/470)**2+49*Math.max(0,1-d/205)**2))
   }
  }
 }
}
// Diffuse light from the sunlit floor and furniture. Limit the two lateral
// passes using wall visibility after a structural change.
const flux=new Float32Array(transfer.length),horizontal=new Float32Array(transfer.length)
function spreadBounce(){
 const floorColors=zoneCells?zones.map(z=>rgb(surfaceLook(z.key).color)):rooms.map(b=>rgb(surfaceLook(b[0]).color))
 const cells=zoneCells||roomGrid
 horizontal.fill(0)
 // A narrow lobe retains local colour under furniture. Both filters use
 // the same visibility tests and are only evaluated when the scene changes.
 const power=+$('power').value/100
 const strength=sun.day*sun.z*sun.beam*(pref.daylight??100)/100
 for(let i=0;i<transfer.length/4;i++){
  const cell=2*(i%150)+600*Math.floor(i/150),room=cells[cell],at=i*4
  const incident=sunFloor[cell]*strength
  // A second diffuse contribution retains the hue of the receiving floor.
  const visibility=1-transfer[at+3]/255
  const direct=incident*(.11+.89*visibility*visibility)
  // Retain the lamp spectrum and floor tint in secondary diffuse light.
  for(let c=0;c<3;c++){
   const lamp=power*lightBasis[scene][cell*3+c]*visibility
   const reflect=room<0?0:(floorColors[room][c]/255)**2.2
   flux[at+c]=room<0?0:(direct*194+lamp*45)*reflect+transfer[at+c]*(.16+.34*reflect*visibility)
  }
 }
 // Separable 1.6 m tent, sampled every 200 mm. Do not diffuse contact alpha.
 for(const stride of [1,150]){
  const src=stride===1?flux:horizontal
  for(let i=0;i<transfer.length/4;i++){
   const x=i%150,y=Math.floor(i/150),cell=x*2+y*600,room=cells[cell]
   if(room<0)continue
   let r=0,g=0,b=0
   for(let k=-4;k<=4;k++){
    const pos=(stride===1?x:y)+k*2
    if(pos<0||pos>=(stride===1?150:115))continue
    if(permeability){
     if(!lightPath(x*100-500,y*100-500,(stride===1?pos:x)*100-500,(stride===1?y:pos)*100-500))continue
    }else if(roomGrid[cell+k*(stride===1?4:1200)]!==room)continue
    const at=(i+stride*k*2)*4,w=.72*(5-Math.abs(k))/25+.28*Math.max(0,3-Math.abs(k))/9
    r+=src[at]*w;g+=src[at+1]*w;b+=src[at+2]*w
   }
   const at=i*4
   if(stride===1){horizontal[at]=r;horizontal[at+1]=g;horizontal[at+2]=b}
   else{
    transfer[at]=Math.min(255,transfer[at]+r)
    transfer[at+1]=Math.min(255,transfer[at+1]+g)
    transfer[at+2]=Math.min(255,transfer[at+2]+b)
   }
  }
 }
}
function updateTransfer(){
 scatterFurniture()
 if($('fur').checked)scatterProps()
 spreadBounce()
}

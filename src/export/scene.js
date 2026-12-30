function tiledExport(b){
 const [name,x,y,z,u,v,,m]=b
 if(z!==-120)return [b]
 const {pitch:size,pitchY}=surfaceLook(name),parts=[[name,x,y,z,u,v,-8,28]]
 for(let i=Math.floor(x/size)*size;i<u;i+=size)for(let j=Math.floor(y/pitchY)*pitchY;j<v;j+=pitchY){
  const a=Math.max(x,i+1),c=Math.max(y,j+1),d=Math.min(u,i+size-1),e=Math.min(v,j+pitchY-1)
  if(d>a&&e>c)parts.push([name,a,c,-8,d,e,0,m])
 }
 return parts
}
function output(){
 let P=M.P.slice(),ids=new Map()
 for(let key of Object.keys(surfaces))if(surfaceCatalog.has(key))ids.set(key,P.push(surfaceLook(key).color)-1)
 let B=M.B.filter(visible).flatMap(b=>{
  if(b[3]===-120){
   if(b.patch)return [[b[0],b.quad.map(q=>[...q,b[6]]),[[0,1,2],[0,2,3]],ids.get(b[0])??25]]
   let tiles=tiledExport(b)
   if(ids.has(b[0]))for(let tile of tiles.slice(1))tile[7]=ids.get(b[0])
   return tiles
  }
  return [b]
 })
 if($('persons').checked)people.forEach((o,i)=>human(i,(n,m,V,F)=>B.push([n,V,F,m])));return dae({B,P,ids})}
// Dimension labels share millimetre coordinates with the editor. Prefer nearby large pieces.

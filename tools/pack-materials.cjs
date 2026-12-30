// From the project root: node tools/pack-materials.cjs <directory of Poly Haven 1K JPGs>
// djpeg (libjpeg-turbo), cwebp and dwebp (libwebp). No network access.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const root=process.argv[2],out='assets/materials'
fs.mkdirSync(out,{recursive:true})
const sources='marble_01 marble_interior terrazzo_tiles oak_veneer_01 walnut_veneer white_plaster_02 white_plaster_rough_01 rough_linen poly_wool_herringbone'.split(' ')
// Sample inside one tile. Do not bake the source grout into the CAD grid.
const crop={marble_01:[350,732,256],marble_interior:[356,738,216],terrazzo_tiles:[8,8,112]}
for(const id of sources){
 if(process.argv[3]&&id!==process.argv[3])continue
 const file=type=>path.join(root,(id==='marble_interior'?'marble_01':id)+'_'+type+'_1k.jpg')
 const [x,y,w]=crop[id]||[0,0,1024]
 const height=({rough_linen:1026,poly_wool_herringbone:1045})[id]||1024
 const h=w===1024?height:w
 const size=w===112?128:Math.min(512,w)
 const base=out+'/'+id+'.webp'
 execFileSync('cwebp',['-quiet','-q','88','-crop',x,y,w,h,'-resize',size,size,file('diff'),'-o',base])
 function pixels(type){
  const ppm=execFileSync('djpeg',['-rgb',file(type)],{maxBuffer:5e6})
  if(!ppm.toString('ascii',0,20).startsWith('P6\n1024 '+height+'\n255\n'))throw Error(file(type))
  return ppm.subarray(-3*1024*height)
 }
 const normal=pixels('nor_gl'),rough=pixels('rough'),data=Buffer.alloc(3*1024*height)
 for(let i=0;i<data.length;i+=3){
  data[i]=normal[i];data[i+1]=normal[i+1];data[i+2]=rough[i]
 }
 const packed=Buffer.concat([Buffer.from('P6\n1024 '+height+'\n255\n'),data])
 const n=Math.min(size,256)
 execFileSync('cwebp',['-quiet','-lossless','-crop',x,y,w,h,'-resize',n,n,'-o',out+'/'+id+'-nr.webp','--','-'],{input:packed})
 const rgb=execFileSync('dwebp',[base,'-quiet','-ppm','-o','-']).subarray(-3*size*size)
 let sum=0
 for(let j=0;j<rgb.length;j+=3)sum+=.299*rgb[j]+.587*rgb[j+1]+.114*rgb[j+2]
 console.log(id,Math.round(sum/size**2))
}

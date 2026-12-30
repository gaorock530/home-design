const dae=({B,P,ids})=>{
let xml='<?xml version="1.0" encoding="UTF-8"?><COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><created>2026-12-24T00:00:00Z</created><modified>2026-12-24T00:00:00Z</modified><unit name="millimeter" meter="0.001"/><up_axis>Z_UP</up_axis></asset>'
let each=f=>P.map((c,i)=>f(i,c.slice(1).match(/../g).map(s=>(parseInt(s,16)/255).toFixed(4)).join(' '))).join('')
xml+='<library_effects>'+each((i,c)=>'<effect id="e'+i+'"><profile_COMMON><technique sid="common"><lambert><diffuse><color>'+c+' 1</color></diffuse>'+(i==5?'<transparent opaque="A_ONE"><color>1 1 1 1</color></transparent><transparency><float>0.32</float></transparency>':'')+'</lambert></technique></profile_COMMON></effect>')+'</library_effects><library_materials>'+each(i=>'<material id="m'+i+'" name="Finish_'+i+'"><instance_effect url="#e'+i+'"/></material>')+'</library_materials><library_geometries>'
let nodes={},groups={}
for(let b of B)(groups[b[0]]??=[]).push(b)
let i=0
for(let [key,boxes] of Object.entries(groups)){
let [cat,n]=key.split('/'),id='g'+(++i),verts=[],faces={},bind=''
for(const box of boxes){
let [name,x,y,z,a,b,h,m]=box
let j=verts.length/3
if(Array.isArray(x)){verts.push(...x.flat());(faces[z]??=[]).push(...y.flat().map(v=>v+j));continue}
let left=x===12742.49&&a>12853&&a<12861?12853.36+7.13*(y-4792)/524:a
let right=left===a?a:12853.36+7.13*(b-4792)/524
if(box.quad)for(const level of [z,h])for(const point of box.quad)verts.push(...point,level)
else verts.push(x,y,z,left,y,z,right,b,z,x,b,z,x,y,h,left,y,h,right,b,h,x,b,h)
let facesOfBox=[[0,3,2,0,2,1],[4,5,6,4,6,7],[0,1,5,0,5,4],[1,2,6,1,6,5],[2,3,7,2,7,6],[3,0,4,3,4,7]]
facesOfBox.forEach((triangles,index)=>{
 let side=['','','南','东','北','西'][index]
 let mat=side&&name.startsWith('墙体/')?ids.get(wallKey([name,x,y,z],side))??m:m
 ;(faces[mat]??=[]).push(...triangles.map(v=>v+j))
})
}
xml+='<geometry id="'+id+'" name="'+n+'"><mesh><source id="'+id+'p"><float_array id="'+id+'a" count="'+verts.length+'">'+verts.join(' ')+'</float_array><technique_common><accessor source="#'+id+'a" count="'+verts.length/3+'" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><vertices id="'+id+'v"><input semantic="POSITION" source="#'+id+'p"/></vertices>'
for(let [m,f] of Object.entries(faces)){xml+='<triangles material="s'+m+'" count="'+f.length/3+'"><input semantic="VERTEX" source="#'+id+'v" offset="0"/><p>'+f.join(' ')+'</p></triangles>';bind+='<instance_material symbol="s'+m+'" target="#m'+m+'"/>'}
xml+='</mesh></geometry>'
nodes[cat]=(nodes[cat]||'')+'<node id="n'+i+'" name="'+n+'"><instance_geometry url="#'+id+'"><bind_material><technique_common>'+bind+'</technique_common></bind_material></instance_geometry></node>'
}
return xml+'</library_geometries><library_visual_scenes><visual_scene id="Scene">'+Object.entries(nodes).map(([k,v],i)=>'<node id="cat'+i+'" name="'+k+'">'+v+'</node>').join('')+'</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#Scene"/></scene></COLLADA>'
}

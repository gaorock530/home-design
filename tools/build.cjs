// Zero-dependency static build. Keep the legacy model and editor scopes separate.
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {createHash}=require('node:crypto')
const root=path.resolve(__dirname,'..')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const modules=JSON.parse(read('src/modules.json'))
const check=process.argv.includes('--check')
function emit(file,body){
 if(check){
  if(read(file)!==body)throw Error(file+' 与源码不一致，请运行 node tools/build.cjs')
 }else if(!fs.existsSync(path.join(root,file))||read(file)!==body)fs.writeFileSync(path.join(root,file),body)
}
function assemble(names,dir='',extension='js'){
 return names.map(name=>{
  const file='src/'+dir+name+'.'+extension
  const body=read(file)
  if(extension==='js')new vm.Script(body,{filename:file})
  return extension==='html'?body:'/* '+file+' */\n'+body
 }).join(extension==='js'?'\n;\n':'\n')
}
const runtime=assemble(modules.model)+'\n;(()=>{\n'+assemble(modules.editor)+'\n})();\n'
new vm.Script(runtime)
emit('app/studio.js',runtime)
emit('app/workspace.css',assemble(modules.styles,'styles/','css'))
const scripts=['vendor/three.min','house','geometry','ui/controls','render/interior','studio']
const tags=scripts.map(name=>{
 const file='app/'+name+'.js'
 new vm.Script(read(file),{filename:file})
 return '<script defer src="'+file+'"></script>'
}).join('\n')
const views=assemble(modules.views,'views/','html')
const html=read('src/index.html').replace('<!-- scripts -->',tags).replace('<!-- views -->',()=>views)
// Local and generic HTTP servers can both cache unchanged assets safely.
const page=html.replace(/(src|href)="(app\/[^"]+\.(?:js|css))"/g,(_,attr,file)=>{
 const version=createHash('sha256').update(read(file)).digest('hex').slice(0,16)
 return attr+'="'+file+'?v='+version+'"'
})
for(const file of ['index.html','Tianqiong-CAD.html'])emit(file,page)


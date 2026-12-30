const fs=require('node:fs')
const path=require('node:path')

// The historical interaction suite expects the retired control positions.
// Run today's editor code with the archived toolbar only inside those tests.
let archive
function previous(){
 return archive??=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync('tests/fixtures/p22.5.json.gz')))
}
module.exports=function staticModule(route,patch,legacy=false){
 legacy=legacy&&route.request().frame().url().endsWith('?classic')
 const file=new URL(route.request().url()).pathname.slice(1)
 if(!/^app\/(?:[a-z]+\/)?[a-zA-Z0-9.-]+\.(js|css)$/.test(file))return
 if(legacy&&file==='app/workspace.css')return route.fulfill({contentType:'text/css',body:previous().css})
 if(file==='app/studio.js'&&(legacy||patch)){
  let js=fs.readFileSync(file,'utf8')
  if(legacy){
   const shell=previous().html.match(/<header><div><h1>[\s\S]*?<\/footer>/)[0]
   js="document.querySelector('main').remove();document.getElementById('sourceControls').outerHTML="+JSON.stringify(shell)+";\n"+
    js.replace('studio=createWorkspace();view(0)',"$('enter').click()")
  }
  return route.fulfill({contentType:'application/javascript',body:patch?patch(js):js})
 }
 return route.fulfill({path:path.resolve(file)})
}
module.exports.previous=previous

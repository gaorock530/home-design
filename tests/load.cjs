// Compare the pre-split HTML with the built app, including the two local
// serving policies. Use separate fresh profiles and the same assets for both.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {mkdirSync,writeFileSync}=require('node:fs')
const assert=require('node:assert/strict')

// Optional first argument is a built P22.10 archive for the same-policy comparison.
const baseline=process.argv[2]
const servers=String.raw`import gzip
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from functools import partial
from tools.preview import Viewer
import sys

with TemporaryDirectory() as tmp:
    roots = [Path(tmp)/version for version in ("before", "after")]
    for root in roots:
        root.mkdir()
        (root/"assets").symlink_to(Path("assets").resolve())
    (roots[0]/"index.html").write_bytes(gzip.decompress(Path("tests/fixtures/p22.3.html.gz").read_bytes()))
    for file in ["app", "index.html"]:
        (roots[1]/file).symlink_to(Path(file).resolve())
    if len(sys.argv)>1:
        roots[0]=Path(sys.argv[1]).resolve()
    servers = []
    for root, handler in zip(roots, [Viewer if len(sys.argv)>1 else SimpleHTTPRequestHandler, Viewer]):
        http = ThreadingHTTPServer(("127.0.0.1", 0), partial(handler, directory=str(root)))
        Thread(target=http.serve_forever, daemon=True).start()
        servers.append(http)
    print(*(s.server_port for s in servers), flush=True)
    sys.stdin.read()
    for s in servers:
        s.shutdown()
        s.server_close()
`
async function main(){
 const server=spawn('python3',['-B','-c',servers,...(baseline?[baseline]:[])],{stdio:['pipe','pipe','inherit']})
 let browser
 try{
  const [chunk]=await once(server.stdout,'data')
  const ports=chunk.toString().trim().split(' ')
  browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
  const viewport={width:1440,height:960},samples=[]
  const order=[0,1,1,0,1,0,0,1]
  for(const i of baseline?[...order,...order,...order]:order){
   const page=await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'reduce'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
     if(document.querySelector('#viewLoad[aria-busy=false]')){
      window.firstView=performance.now()
      observer.disconnect()
     }
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['aria-busy']})
   })
   for(const visit of ['cold','reload']){
    if(visit==='cold')await page.goto('http://127.0.0.1:'+ports[i]+'/')
    else await page.reload()
    await page.waitForFunction(()=>window.firstView&&studio?.labels.length>0)
    const sample=await page.evaluate(()=>{
     const [nav]=performance.getEntriesByType('navigation')
     const files=[nav,...performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.startsWith('/app/'))]
     return {firstViewMs:Math.round(window.firstView),domReadyMs:Math.round(nav.domContentLoadedEventEnd),
      requests:files.length,transfer:files.reduce((n,r)=>n+r.transferSize,0),storage:localStorage.length}
    })
    assert.equal(sample.storage,0)
    assert.equal(sample.requests,i||baseline?9:1)
    samples.push({version:baseline?(i?'P22.11':'P22.10'):(i?'P22.4':'P22.3'),visit,...sample})
    await page.waitForLoadState('networkidle')
   }
   assert.deepEqual(errors,[])
   await page.close()
  }
  const out=process.argv[3]||(baseline?'docs/p22.11/load.json':'docs/p22.4/load.json')
  mkdirSync(require('node:path').dirname(out),{recursive:true})
  writeFileSync(out,JSON.stringify({chrome:browser.version(),viewport,samples},null,2)+'\n')
  console.table(samples)
 }finally{
  server.stdin.end()
  await browser?.close()
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})

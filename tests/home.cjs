// Run with Node and Playwright from the repository root. No external requests.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {test,before,after}=require('node:test')
const key='tianqiong.floor2.plan.v1'
const url='http://home.test/'
const cad=url+'Tianqiong-CAD.html?classic'
let browser
before(async()=>{browser=await chromium.launch({args:['--disable-webgl']})})
after(async()=>browser?.close())

async function open(t,hook='',entry='?classic'){
 const ctx=await browser.newContext({viewport:{width:1000,height:760}})
 const errors=[]
 t.after(async()=>{await ctx.close();assert.deepEqual(errors,[])})
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
 await ctx.route('**/*',r=>{
  const mod=require('./static.cjs')(r,js=>hook?js.replace('/* src/start.js */',()=>hook+'\n;'):js,entry==='?classic')
  if(mod)return mod
  const filePath=new URL(r.request().url()).pathname.slice(1)
  if(/^assets\/materials\/[a-z0-9_-]+\.webp$/.test(filePath))return r.fulfill({path:path.resolve(filePath)})
  if(['assets/Sofa-2800-detail.glb','assets/Furniture-detail.glb','assets/Residence-detail.glb','assets/Products-detail.glb','assets/Decor-detail.glb','assets/Studio-detail.glb','assets/Atelier-detail.glb','assets/Family-detail.glb','assets/FamilyFine-detail.glb','assets/FamilyStudio-detail.glb','assets/FamilyCraft-detail.glb','assets/FamilyPlus-detail.glb','assets/Services-detail.glb','assets/SalonFine-detail.glb','assets/Active-detail.glb','assets/Fittings-detail.glb','assets/G513-detail.glb'].includes(filePath))return r.fulfill({path:path.resolve(filePath)})
  const file=filePath==='Tianqiong-CAD.html'?'Tianqiong-CAD.html':'index.html'
  return r.fulfill({path:path.resolve(file)})
 })
 const page=await ctx.newPage()
 page.setDefaultTimeout(15000)
 await page.goto(url+entry)
 return page
}
const stored=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
const current=p=>p.evaluate(()=>snapshot())

test('same standalone CAD and home pages, no initial write',async t=>{
 assert.ok(fs.readFileSync('index.html').equals(fs.readFileSync('Tianqiong-CAD.html')))
 const p=await open(t)
 assert.equal(await stored(p),null)
 assert.ok(await p.evaluate(()=>validPlan(snapshot())))
})

test('legacy layout and finishes migrate with the original sofa offset',async t=>{
 const p=await open(t)
 await p.evaluate(()=>{
  localStorage.setItem('tianqiong.layout.v1',JSON.stringify([{type:'沙发',x:7222.5,y:3530,r:0,mat:3,tint:'#118877'}]))
  localStorage.setItem('tianqiong.floor2.materials.v1',JSON.stringify({25:3,wetW:800}))
 })
 await p.reload()
 const data=await stored(p)
 assert.equal(data.items.length,1)
 assert.equal(data.items[0].x,7300)
 assert.equal(data.materials.wetW,800)
 await p.goto(cad)
 assert.deepEqual(await current(p),data)
})

test('style, lighting, people, finishes and verification persist across entries',async t=>{
 const p=await open(t)
 await p.click('#more')
 await p.selectOption('#ws',{index:2})
 await p.selectOption('#wl',{index:1})
 await p.click('#wp')
 await p.click('#matWalk')
 await p.selectOption('#pick0','2')
 await p.fill('#spec0','A, "雾灰" 05')
 await p.check('#checked0')
 await p.click('#showRug')
 await p.click('#finishes summary')
 await p.fill('#wetW','843')
 await p.press('#wetW','Enter')
 await p.click('#matDone')
 await p.click('#leave')
 await p.check('#door')
 await p.evaluate(()=>{
  power.value='112';power.dispatchEvent(new Event('input'))
  wc.focus();fc.value='#112233';fc.dispatchEvent(new Event('input'))
  place(0,9500,2500)
 })
 const data=await current(p)
 assert.equal(data.theme,2)
 assert.equal(data.scene,1)
 assert.equal(data.power,112)
 assert.equal(data.materials.checked0,true)
 assert.equal(data.materials.wetW,843)
 assert.equal(data.materials.color25,'#112233')
 assert.equal(data.people[0][0],9500)
 await p.goto(cad)
 assert.deepEqual(await current(p),data)
 await p.click('#matWalk')
 assert.equal(await p.inputValue('#spec0'),'A, "雾灰" 05')
 const download=p.waitForEvent('download')
 await p.click('#matCSV')
 assert.match(fs.readFileSync(await (await download).path(),'utf8'),/"A, ""雾灰"" 05","已核样"/)
 await p.selectOption('#pick0','1')
 assert.equal(await p.inputValue('#spec0'),'')
 assert.equal(await p.isChecked('#checked0'),false)
})

test('precise placement, collision, undo and redo survive reload',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.fill('#stepPiece','17')
 await p.click('#moveRight')
 const sofa=async()=> (await stored(p)).items.find(o=>o.type==='沙发').x
 assert.equal(await sofa(),7317)
 await p.click('#undoPiece')
 assert.equal(await sofa(),7300)
 await p.click('#redoPiece')
 assert.equal(await sofa(),7317)
 await p.fill('#stepPiece','3000')
 await p.click('#moveRight')
 assert.ok(await sofa()<10317)
 assert.match(await p.innerText('#editStatus'),/实际/)
 await p.click('#hideTones button:nth-child(3)')
 const data=await stored(p)
 await p.reload()
 assert.deepEqual(await current(p),data)
})

test('backup round trip, invalid inputs and cancelled replacement',async t=>{
 const p=await open(t)
 await p.click('#more')
 await p.selectOption('#ws',{index:1})
 await p.click('#draftWalk')
 const download=p.waitForEvent('download')
 await p.click('#backup')
 const file=await (await download).path()
 const data=JSON.parse(fs.readFileSync(file))
 assert.deepEqual(await stored(p),data)
 await p.click('#draftClose')
 await p.click('#more')
 await p.selectOption('#ws',{index:0})
 await p.click('#draftWalk')
 const changed=await current(p)
 for(const bad of ['{',JSON.stringify({...data,materials:{25:-1}}),JSON.stringify({...data,items:[null]})]){
  await p.setInputFiles('#planFile',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from(bad)})
  await p.waitForSelector('#draftError')
  assert.deepEqual(await stored(p),changed)
 }
 p.once('dialog',d=>d.dismiss())
 await p.setInputFiles('#planFile',file)
 await p.waitForTimeout(100)
 assert.deepEqual(await stored(p),changed)
 p.once('dialog',d=>d.accept())
 await p.setInputFiles('#planFile',file)
 await p.waitForFunction(()=>theme===1)
 assert.deepEqual(await stored(p),data)
 assert.deepEqual(await current(p),data)
})

test('corrupt data and denied storage permit editing and backup',async t=>{
 const p=await open(t)
 await p.evaluate(k=>localStorage.setItem(k,'bad'),key)
 await p.reload()
 assert.match(await p.textContent('#draft [data-storage]'),/无法读取/)
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('quota')}})
 await p.click('#matWalk')
 await p.selectOption('#pick0','1')
 assert.match(await p.innerText('#finishes [data-storage]'),/未能保存/)
 assert.equal((await current(p)).materials[0],1)
})

test('a stale tab cannot overwrite another saved revision',async t=>{
 const p=await open(t)
 const other=await p.context().newPage()
 await other.goto(cad)
 await p.click('#matWalk')
 await p.selectOption('#pick0','2')
 await other.click('#matWalk')
 await other.selectOption('#pick0','3')
 assert.match(await other.innerText('#finishes [data-storage]'),/其他页面/)
 assert.equal((await stored(p)).materials[0],2)
})

async function renderedFrame(p){
 await p.waitForFunction(()=>document.getElementById('textureStatus').textContent.length>0)
 return p.evaluate(async()=>{
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  return document.querySelector('#walkcanvas').toDataURL()
 })
}

test('idle walkthrough sleeps, keyboard movement wakes it and it settles again',async t=>{
 const p=await open(t)
 await p.waitForFunction(()=>textureStatus.textContent.length>0)
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 await p.evaluate(()=>{window.framesRequested=0;const raf=requestAnimationFrame;window.requestAnimationFrame=f=>{framesRequested++;return raf(f)}})
 await p.waitForTimeout(300)
 assert.equal(await p.evaluate(()=>framesRequested),0)
 await p.keyboard.down('ArrowLeft')
 await p.waitForFunction(()=>framesRequested>3)
 await p.keyboard.up('ArrowLeft')
 await p.waitForTimeout(500)
 const n=await p.evaluate(()=>framesRequested)
 await p.waitForTimeout(300)
 assert.equal(await p.evaluate(()=>framesRequested),n)
})

test('incremental light and material updates match a full scene rebuild',async t=>{
 const p=await open(t)
 await p.click('#matWalk')
 await p.selectOption('#pick0','3')
 await p.selectOption('#pick6','1')
 await p.selectOption('#pick25','3')
 await p.click('#matDone')
 await p.click('#more')
 await p.selectOption('#wl',{index:2})
 const pixels=()=>renderedFrame(p)
 const changed=await pixels()
 await p.reload()
 assert.ok(changed===await pixels(),'rendered pixels differ after reload')
})

test('dragged sofa is committed on release and can be undone',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 const area=await p.locator('#floorEdit').boundingBox()
 const x=area.x+area.width*.2,y=area.y+area.height*.5
 await p.mouse.move(x,y)
 await p.mouse.down()
 await p.mouse.move(x+15,y,{steps:5})
 assert.equal(await stored(p),null)
 await p.mouse.up()
 const data=await stored(p)
 assert.ok(data.items.find(o=>o.type==='沙发').x>7300)
 await p.click('#undoPiece')
 assert.equal((await stored(p)).items.find(o=>o.type==='沙发').x,7300)
})

async function scene(t){
 const p=await open(t)
 await p.setViewportSize({width:1100,height:780})
 await p.waitForFunction(()=>document.querySelector('#walkcanvas').width===1100)
 return p
}
async function tapObject(p,x,y,name){
 await p.mouse.click(x,y)
 await p.waitForSelector('#property[open]')
 assert.match(await p.innerText('#propTitle'),name)
}
async function tint(p,value){
 await p.evaluate(color=>{
  const input=document.querySelector('#propColor')
  input.value=color;input.dispatchEvent(new Event('input'))
 },value)
}

test('3D tap edits only the selected wall face, a drag stays in walkthrough',async t=>{
 const p=await scene(t)
 await tapObject(p,520,260,/CAD34 · 朝东/)
 await p.selectOption('#propMaterial','1')
 await tint(p,'#ab2244')
 await p.click('#propApply')
 const data=await stored(p)
 assert.equal(Object.keys(data.surfaces).length,1)
 assert.deepEqual(Object.values(data.surfaces)[0],{index:1,tint:'#ab2244'})
 await p.selectOption('#faceSide',{label:'朝西'})
 assert.equal(await p.inputValue('#propMaterial'),'-1')
 assert.notEqual(await p.inputValue('#propColor'),'#ab2244')
 await p.goto(cad)
 await tapObject(p,520,260,/CAD34 · 朝东/)
 assert.equal(await p.inputValue('#propColor'),'#ab2244')
 await p.click('#propReset');await p.click('#propApply')
 assert.deepEqual((await stored(p)).surfaces,{})
 await p.click('#propClose')
 await p.mouse.move(520,260);await p.mouse.down();await p.mouse.move(650,310);await p.mouse.up()
 assert.equal(await p.isVisible('#property'),false)
})

test('local floor preset changes tile size independently, survives backup and export',async t=>{
 const p=await scene(t)
 await tapObject(p,150,400,/封闭阳台地面/)
 assert.equal(await p.isVisible('#faceSide'),false)
 await p.selectOption('#propMaterial','3')
 await p.click('#propApply')
 const data=await stored(p)
 assert.equal(data.surfaces['地面/封闭阳台'].index,3)
 await p.reload()
 assert.deepEqual(await current(p),data)
 assert.deepEqual(await p.evaluate(()=>[surfaceLook('地面/封闭阳台').pitch,surfaceLook('地面/客厅').pitch]),[600,800])
 assert.ok(await p.evaluate(()=>{
  const doc=new DOMParser().parseFromString(output(),'application/xml')
  return !doc.querySelector('parsererror')&&doc.querySelectorAll('geometry').length>0
 }))
 await p.click('#matWalk')
 const download=p.waitForEvent('download')
 await p.click('#matCSV')
 assert.match(fs.readFileSync(await (await download).path(),'utf8'),/封闭阳台地面.*600 × 600.*局部覆盖/)
})

test('sofa resizing updates the geometry, clearance and persisted finish, blocked edits are atomic',async t=>{
 const p=await scene(t)
 await tapObject(p,550,390,/沙发/)
 assert.equal(await p.isVisible('#faceSide'),false)
 assert.match(await p.innerText('#propGaps'),/西 41 /)
 await p.fill('#sizeX','850');await p.fill('#sizeY','2500');await p.fill('#sizeZ','810')
 await p.selectOption('#propMaterial','2');await tint(p,'#128865')
 await p.click('#propApply')
 assert.equal(await p.innerText('#propError'),'')
 const data=await stored(p),sofa=data.items.find(o=>o.type==='沙发')
 assert.deepEqual(sofa.size,[850,2500,810])
 assert.equal(sofa.tint,'#128865')
 assert.equal(sofa.mat,2)
 assert.match(await p.innerText('#propGaps'),/西 91 /)
 const actual=p=>p.evaluate(()=>{
  let {boxes}=placed.find(g=>g.o.type==='沙发')
  const [x,y,z,u,v,t]=bounds(boxes.filter(body))
  return [u-x,v-y,t-z].map(Math.round)
 })
 assert.deepEqual(await actual(p),sofa.size)
 await p.fill('#sizeX','4800');await tint(p,'#f10000');await p.click('#propApply')
 assert.match(await p.innerText('#propError'),/未应用/)
 assert.deepEqual(await stored(p),data)
 assert.deepEqual(await current(p),data)
 await p.click('#propArrange')
 await p.click('#undoPiece')
 assert.equal((await stored(p)).items.find(o=>o.type==='沙发').size,undefined)
 await p.click('#redoPiece')
 await p.reload()
 assert.deepEqual(await actual(p),sofa.size)
 assert.deepEqual(await current(p),data)
})

test('swing conflicts, adjustable target and a measured cross section persist',async t=>{
 const p=await scene(t)
 await p.click('#arrangeTour');await p.click('#roomChecks summary')
 assert.equal(await p.locator('#doorResults button').count(),7)
 await p.waitForSelector('#doorResults button:has-text("入户")')
 const entrance=p.locator('#doorResults button').last()
 assert.match(await entrance.innerText(),/受阻于 玄关柜/)
 await entrance.click();await p.selectOption('#swingDoor','0')
 assert.match(await entrance.innerText(),/室外待复核/)
 await p.fill('#clearWidth','950');await p.press('#clearWidth','Tab')
 assert.match(await entrance.innerText(),/偏窄/)
 const b=await p.locator('#floorEdit').boundingBox()
 await p.mouse.click(b.x+b.width*.53,b.y+b.height*.44)
 assert.match(await p.innerText('#passageReport'),/东西.*南北/)
 const data=await stored(p)
 assert.equal(data.swings['房门/入户'],0)
 assert.equal(data.clearance,950)
 assert.equal(data.probe.length,2)
 await p.reload()
 assert.deepEqual(await current(p),data)
 await p.click('#arrangeTour');await p.click('#roomChecks summary')
 await p.waitForSelector('#passageReport:has-text("东西")')
 assert.equal(await p.inputValue('#clearWidth'),'950')
 assert.match(await p.innerText('#passageReport'),/东西.*南北/)
 await p.click('#clearProbe')
 assert.equal((await stored(p)).probe,null)
})

test('old v1 snapshots still load, malformed dimensions and surface keys are rejected',async t=>{
 const p=await open(t)
 const old=await current(p)
 for(const k of ['probe','swings','clearance','surfaces','measurements'])delete old[k]
 await p.evaluate(([key,old])=>localStorage.setItem(key,JSON.stringify(old)),[key,old])
 await p.reload()
 const data=await current(p)
 assert.equal(data.clearance,800)
 assert.deepEqual(data.measurements,{objectDims:false,houseDims:false,wallDims:false,glassDims:false,lightDims:false,doorDims:false})
 assert.match(await p.textContent('#draft [data-storage]'),/已恢复/)
 assert.ok(await p.evaluate(()=>{
  const p=snapshot()
  return !validPlan({...p,items:[{...p.items[0],size:[0,0,0]}]})&&
   !validPlan({...p,surfaces:{unknown:{index:0}}})&&!validPlan({...p,probe:[-1,0]})&&
   !validPlan({...p,swings:{'房门/主卧':4}})&&!validPlan({...p,clearance:0})
 }))
})

test('P1 edits round-trip together via JSON, including local finishes after a global change',async t=>{
 const p=await scene(t)
 await tapObject(p,520,260,/CAD34/)
 await p.selectOption('#propMaterial','3');await p.click('#propApply');await p.click('#propClose')
 await tapObject(p,150,400,/封闭阳台/)
 await p.selectOption('#propMaterial','3');await p.click('#propApply');await p.click('#propClose')
 await p.click('#matWalk');await p.selectOption('#pick0','2');await p.click('#matDone')
 const pixels=()=>renderedFrame(p)
 const incremental=await pixels()
 await p.reload()
 assert.ok(incremental===await pixels())
 await tapObject(p,550,390,/沙发/)
 await p.fill('#sizeX','800');await p.click('#propApply')
 await p.click('#propArrange')
 await p.selectOption('#hingeDoor','6')
 await p.selectOption('#swingDoor','1')
 await p.fill('#clearWidth','920');await p.press('#clearWidth','Tab')
 await p.click('#finishEdit')
 await p.waitForFunction(()=>document.querySelector('#layoutEdit').open===false)
 await p.click('#more');await p.click('#draftWalk')
 const data=await current(p),download=p.waitForEvent('download')
 await p.click('#backup')
 const file=await (await download).path()
 await p.evaluate(()=>localStorage.clear())
 await p.reload()
 await p.click('#more');await p.click('#draftWalk')
 p.once('dialog',d=>d.accept())
 await p.setInputFiles('#planFile',file)
 await p.waitForFunction(()=>clearance===920)
 assert.deepEqual(await current(p),data)
 assert.deepEqual(await stored(p),data)
})

test('living-room cross section responds to furniture movement and threshold changes',async t=>{
 const p=await scene(t)
 await p.click('#arrangeTour')
 await p.click('#roomChecks summary')
 const b=await p.locator('#floorEdit').boundingBox()
 // Living-room centre is (8830, 3348.5). Probe x=8000 between sofa and coffee table.
 const scale=Math.min((b.width-18)/4858,(b.height-42)/4181)
 await p.mouse.click(b.x+b.width/2-830*scale,b.y+b.height/2-10)
 const report=()=>p.innerText('#passageReport')
 assert.match(await report(),/东西 430 mm · 不足/)
 await p.fill('#clearWidth','425')
 // A delayed details toggle may run between typing a new threshold and blur.
 await p.dispatchEvent('#roomChecks','toggle')
 assert.equal(await p.inputValue('#clearWidth'),'425')
 await p.press('#clearWidth','Tab')
 assert.match(await report(),/东西 430 mm · 满足目标/)
 await p.click('#moveRight')
 await p.waitForSelector('#passageReport:has-text("东西 420 mm")')
 assert.match(await report(),/东西 420 mm · 不足/)
 assert.match(await p.locator('#doorResults button').last().innerText(),/距门轴 682.7 mm/)
 await p.click('#undoPiece')
 assert.match(await report(),/东西 430 mm · 满足目标/)
})

async function plans(p){
 await p.click('#more')
 await p.click('#draftWalk')
}
async function duplicate(p,name){
 await plans(p)
 await p.fill('#planName',name)
 await p.click('#duplicatePlan')
}

test('named copies isolate v1 edits, survive entry changes and support rename and delete',async t=>{
 const p=await open(t)
 await p.click('#more');await p.selectOption('#wl',{index:1})
 await p.click('#more')
 const first=await stored(p)
 await duplicate(p,'傍晚')
 await p.click('#more');await p.selectOption('#wl',{index:2})
 await p.click('#draftWalk')
 await p.fill('#planName','初始方案');await p.click('#renamePlan')
 assert.ok(await p.isVisible('#draftError'))
 await p.fill('#planName','夜间');await p.click('#renamePlan')
 const group=await stored(p)
 assert.equal(group.active,1)
 assert.deepEqual(group.plans[0].data,first)
 assert.equal(group.plans[1].data.scene,2)
 await p.goto(cad)
 assert.deepEqual(await current(p),group.plans[1].data)
 await plans(p)
 assert.match(await p.textContent('#currentName'),/夜间/)
 await p.click('#switchPlan')
 assert.deepEqual(await current(p),first)
 await plans(p)
 p.once('dialog',d=>d.dismiss());await p.click('#deletePlan')
 assert.equal((await stored(p)).plans.length,2)
 p.once('dialog',d=>d.accept());await p.click('#deletePlan')
 assert.deepEqual((await stored(p)).plans,[group.plans[0]])
})

test('comparison uses the same view, shows different lighting and writes neither plan',async t=>{
 const p=await open(t)
 await duplicate(p,'夜景')
 await p.click('#more');await p.selectOption('#wl',{index:2});await p.click('#draftWalk')
 const before=await stored(p)
 const currentImage=()=>p.evaluate(()=>document.querySelector('#walkcanvas').toDataURL())
 const original=await currentImage()
 await p.click('#comparePlan')
 await p.waitForSelector('#compare[open]')
 assert.ok(await p.evaluate(()=>imageA.toDataURL()!==imageB.toDataURL()))
 assert.ok(await p.evaluate(x=>imageA.toDataURL()===x,original))
 await p.press('#split','ArrowRight')
 assert.equal(await p.inputValue('#split'),'51')
 await p.click('#compareClose')
 assert.deepEqual(await stored(p),before)
 assert.deepEqual(await current(p),before.plans[1].data)
 await p.click('#switchPlan')
 await p.click('#leave');await p.click('#draftPlan')
 await p.click('#comparePlan')
 assert.ok(await p.evaluate(()=>imageA.width===imageB.width&&imageA.toDataURL()!==imageB.toDataURL()))
 await p.press('#split','Escape')
 assert.equal((await stored(p)).active,0)
})

test('failed library writes do not activate or overwrite another plan',async t=>{
 const p=await open(t)
 await duplicate(p,'备用')
 const before=await stored(p)
 await plans(p)
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota')}})
 await p.click('#switchPlan')
 assert.match(await p.innerText('#draft [data-storage]'),/未能保存/)
 assert.deepEqual(await stored(p),before)
 assert.equal(await p.evaluate(()=>library.active),1)
})

test('Blender loads on demand once, previews without saving and remains editable after reload',async t=>{
 const p=await scene(t)
 const requests=[]
 p.on('request',r=>requests.push(r.url()))
 await plans(p)
 assert.deepEqual(requests,[])
 await p.click('#compareSofa')
 await p.waitForSelector('#compare[open]')
 assert.ok(await p.evaluate(()=>imageA.toDataURL()!==imageB.toDataURL()))
 await p.click('#compareClose')
 assert.equal(await stored(p),null)
 await p.selectOption('#sofaMode',{index:1})
 await p.waitForFunction(()=>sofaInfo.textContent.includes('精细网格'))
 await p.click('#draftClose')
 assert.deepEqual(requests,[url+'assets/Sofa-2800-detail.glb'])
 await tapObject(p,550,390,/沙发/)
 await p.fill('#sizeY','2500');await tint(p,'#228854');await p.click('#propApply')
 const data=await stored(p)
 assert.equal(data.fineSofa,true)
 assert.deepEqual(data.items.find(o=>o.type==='沙发').size,[950,2500,880])
 await p.reload()
 await p.waitForFunction(()=>sofaInfo.textContent.includes('精细网格'))
 assert.deepEqual(await current(p),data)
 await tapObject(p,550,390,/沙发/)
 assert.equal(await p.inputValue('#propColor'),'#228854')
})

test('missing GLB keeps the layout usable and prevents a misleading comparison',async t=>{
 const p=await scene(t)
 await p.route('**/*.glb',r=>r.fulfill({status:404,body:''}))
 await plans(p)
 await p.selectOption('#sofaMode',{index:1})
 await p.waitForFunction(()=>sofaInfo.textContent.includes('回退'))
 await p.click('#compareSofa')
 await p.waitForSelector('#draftError')
 assert.equal(await p.isVisible('#compare'),false)
 await p.click('#draftClose')
 await tapObject(p,550,390,/沙发/)
 assert.equal((await stored(p)).fineSofa,true)
})

test('current plan JSON includes the model preference and import leaves other plans intact',async t=>{
 const p=await open(t)
 await duplicate(p,'皮革')
 await plans(p)
 await p.selectOption('#sofaMode',{index:1})
 await p.waitForFunction(()=>sofaInfo.textContent.includes('精细网格'))
 const saved=await stored(p)
 const download=p.waitForEvent('download')
 await p.click('#backup')
 const file=await download
 assert.match(file.suggestedFilename(),/皮革/)
 assert.deepEqual(JSON.parse(fs.readFileSync(await file.path())),saved.plans[1].data)
 await p.selectOption('#sofaMode',{index:0})
 p.once('dialog',d=>d.accept())
 await p.setInputFiles('#planFile',await file.path())
 await p.waitForFunction(()=>snapshot().fineSofa)
 assert.deepEqual(await stored(p),saved)
 assert.equal(await p.evaluate(()=>validPlan({...snapshot(),fineSofa:'yes'})),false)
})

test('calibrated textures, rectangular tiles, lighting and CSV survive a reload',async t=>{
 const p=await open(t)
 await p.click('#matWalk');await p.click('#showTextures')
 assert.match(await p.innerText('#textureStatus'),/8 组本地纹理/)
 for(let i=0;i<4;i++)await p.selectOption('#pattern'+i,'1')
 for(const [key,n] of [['repeat1',50],['tileX25',600],['tileY25',1200],['tileY26',450]]){
  await p.fill('#'+key,String(n));await p.press('#'+key,'Enter')
 }
 assert.match(await p.innerText('#coverage1'),/900 × 900/)
 for(const key of ['daylight','contact','reflection'])await p.press('#'+key,'ArrowLeft')
 const data=await stored(p)
 for(const key of ['daylight','contact','reflection'])assert.equal(data.materials[key],99)
 const tiles=()=>p.evaluate(()=>{
  const b=M.B.find(b=>b[0]==='地面/客厅')
  return tiledExport(b).some(([,x,y,,u,v])=>u-x===598&&v-y===1198)
 })
 assert.ok(await tiles())
 const download=p.waitForEvent('download')
 await p.click('#matCSV')
 const csv=fs.readFileSync(await (await download).path(),'utf8')
 assert.match(csv,/600 × 1200/);assert.match(csv,/胡桃直纹.*900 × 900/)
 await p.reload()
 assert.deepEqual(await current(p),data)
 assert.ok(await tiles())
 assert.ok(await p.evaluate(()=>{
  const q=snapshot(),m=q.materials
  return !validPlan({...q,materials:{...m,pattern0:2}})&&!validPlan({...q,materials:{...m,tileY25:0}})&&
   !validPlan({...q,materials:{...m,daylight:151}})&&!validPlan({...q,materials:{...m,repeat1:-1}})
 }))
})

test('independent measurement controls follow the active plan across walkthrough, overview and board',async t=>{
 const p=await open(t)
 assert.ok(!await p.isVisible('#measureWalk'))
 const ink=()=>p.evaluate(()=>measureWalk.getContext('2d').getImageData(0,0,measureWalk.width,measureWalk.height).data.some(v=>v))
 await p.click('#more');await p.check('#objectDimsWalk')
 assert.ok(await ink())
 await p.uncheck('#objectDimsWalk');await p.check('#houseDimsWalk')
 assert.ok(await ink())
 await p.click('#leave')
 assert.ok(await p.isChecked('#houseDimsPlan'))
 await p.check('#objectDimsPlan')
 await p.click('#arrangePlan')
 assert.ok(await p.isChecked('#objectDimsBoard'))
 await p.uncheck('#houseDimsBoard');await p.click('#finishEdit')
 await p.click('#enter');await duplicate(p,'标注对照')
 await p.click('#more');await p.uncheck('#objectDimsWalk')
 assert.ok(!await p.isVisible('#measureWalk'))
 await p.click('#draftWalk');await p.click('#switchPlan')
 await p.reload()
 assert.deepEqual((await current(p)).measurements,{objectDims:true,houseDims:false,wallDims:false,glassDims:false,lightDims:false,doorDims:false})
 await p.waitForSelector('#measureWalk:visible')
 assert.ok(await ink())
})

test('local square overrides retain their pitch over a rectangular whole-house layout',async t=>{
 const p=await open(t)
 assert.deepEqual(await p.evaluate(()=>{
  pref.tileX25=750;pref.tileY25=1500
  surfaces['地面/主卧']={index:3,tint:null}
  savePlan()
  return ['地面/主卧','地面/客厅'].map(key=>[surfaceLook(key).pitch,surfaceLook(key).pitchY])
 }),[[600,600],[750,1500]])
 await p.reload()
 assert.equal((await current(p)).materials.tileY25,1500)
 await p.click('#matWalk');await p.selectOption('#pick25','1')
 assert.equal(await p.evaluate(()=>tileSize(25,'Y')),800)
})

test('missing maps fall back without blocking a saved finish or dimension flags',async t=>{
 const p=await open(t)
 await p.route('**/oak_veneer_01.webp',r=>r.fulfill({status:404,body:''}))
 await p.reload()
 await p.waitForFunction(()=>textureStatus.textContent.includes('1 组贴图不可用'))
 await p.click('#more');await p.check('#houseDimsWalk')
 await p.click('#matWalk');await p.click('#showTextures')
 await p.selectOption('#pattern1','1')
 const data=await stored(p)
 assert.equal(data.materials.pattern1,1)
 assert.equal(data.measurements.houseDims,true)
})

test('component schedules use CAD dimensions and the current light layout, with persistent filters',async t=>{
 const p=await open(t)
 await p.click('#more')
 await p.selectOption('#speed',{index:2})
 await p.press('#fov','ArrowRight')
 for(const k of ['wall','glass','light','door'])await p.check('#'+k+'DimsWalk')
 await p.click('#opts [data-list]')
 for(const [key,count,match] of [['wall',88,/6935 × 2800 × 206/],['door',7,/816 × 2098 × 18/],
  ['glass',24,/926 × 1998 × 18/],['light',await p.evaluate(()=>lamps.length),/460 × 460 · 底高 2680/]]){
  await p.selectOption('#category',key+'Dims')
  assert.equal(await p.locator('#partRows>div').count(),count,key)
  assert.match(await p.innerText('#partRows'),match)
 }
 await p.fill('#findPart','客厅木框灯')
 assert.equal(await p.locator('#partRows>div').count(),2)
 await p.press('#findPart','Escape');await p.click('#closeSchedule')
 await p.selectOption('#ws',{index:2});await p.click('#opts [data-list]')
 await p.selectOption('#category','lightDims')
 assert.match(await p.innerText('#partRows'),/轨道射灯/)
 await p.reload()
 assert.equal((await current(p)).fov,65)
 assert.equal((await current(p)).speed,2)
 await p.click('#leave')
 for(const k of ['wall','glass','light','door'])assert.ok(await p.isChecked('#'+k+'DimsPlan'))
 await p.click('footer [data-clear]')
 assert.ok(!Object.values((await stored(p)).measurements).some(Boolean))
 assert.ok(await p.evaluate(()=>{
  const p=snapshot()
  return validPlan({...p,measurements:{houseDims:true,objectDims:false}})&&
   !validPlan({...p,measurements:{...p.measurements,glassDims:2}})&&!validPlan({...p,fineSet:3})
 }))
})

test('Blender pack is optional, plan-specific and retains the same furniture dimensions',async t=>{
 const p=await open(t),before=await current(p)
 await duplicate(p,'精细家具')
 await p.click('#more');await p.click('#draftWalk')
 await p.selectOption('#setMode',{index:1})
 await p.waitForFunction(()=>setInfo.textContent.includes('就绪'))
 await p.reload()
 assert.ok((await current(p)).fineSet)
 assert.deepEqual((await current(p)).items,before.items)
 await p.click('#more');await p.click('#draftWalk')
 await p.click('#switchPlan')
 assert.equal((await current(p)).fineSet,false)
})

test('missing Blender pack falls back and keeps the plan editable',async t=>{
 const p=await open(t)
 await p.route('**/Furniture-detail.glb',r=>r.fulfill({status:404,body:''}))
 await p.click('#more');await p.click('#draftWalk')
 await p.selectOption('#setMode',{index:1})
 await p.waitForFunction(()=>setInfo.textContent.includes('回退'))
 assert.equal((await stored(p)).fineSet,true)
 await p.selectOption('#setMode',{index:0})
 assert.equal((await stored(p)).fineSet,false)
})

test('P5 catalog adds both products in free space and preserves chair lift, tint and undo',async t=>{
 const p=await open(t)
 assert.equal((await current(p)).items.length,28)
 await p.click('#arrangeTour')
 await p.selectOption('#zone','-1')
 for(const [type,label] of [['钢琴 KAWAI CA901EP',/1445 × 470 × 1010/],['电竞椅 傲风 C3 Pro',/全钢框架/]]){
  await p.selectOption('#pieceType',type)
  assert.match(await p.innerText('#catalogSpec'),label)
  await p.click('#addPiece')
  assert.equal((await stored(p)).items.at(-1).type,type)
  assert.match(await p.innerText('#productSpec'),label)
 }
 assert.ok(await p.evaluate(()=>items.slice(-2).every(o=>!items.some(q=>q!==o&&!rug(q)&&overlap(foot(o),foot(q))))))
 await p.click('#undoPiece')
 assert.equal((await stored(p)).items.length,29)
 await p.click('#redoPiece')
 await p.selectOption('#pieceList','29')
 await p.click('#resizePiece')
 assert.match(await p.innerText('#propProduct'),/AutoFull/)
 await p.fill('#sizeZ','1270');await tint(p,'#284578');await p.click('#propApply')
 assert.equal(await p.innerText('#propError'),'')
 await p.click('#propClose')
 assert.match(await p.innerText('#pieceSize'),/座高 520/)
 await p.click('#finishEdit')
 const data=await stored(p)
 assert.equal(data.items.at(-1).tint,'#284578')
 await p.reload()
 assert.deepEqual(await current(p),data)
 assert.deepEqual(await p.evaluate(()=>items.slice(-2).map(dimensions)),[[1445,470,1010],[700,700,1270]])
 await p.waitForFunction(()=>document.querySelector('#engine').textContent.includes('兼容'))
})

test('P5 bounce strength and Blender room switch persist per plan with compatibility defaults',async t=>{
 const p=await open(t)
 await duplicate(p,'间接光')
 await p.click('#matWalk');await p.click('#showTextures');await p.press('#bounce','Home')
 await p.click('#matClose');await plans(p)
 await p.selectOption('#roomMode',{index:1})
 await p.waitForFunction(()=>roomInfo.textContent.includes('就绪'))
 await p.reload()
 const saved=await current(p)
 assert.equal(saved.fineRoom,true)
 assert.equal(saved.materials.bounce,0)
 await plans(p);await p.click('#switchPlan')
 assert.equal((await current(p)).fineRoom,false)
 assert.equal((await current(p)).materials.bounce,undefined)
 assert.ok(await p.evaluate(()=>{
  const p=snapshot()
  delete p.fineRoom
  return validPlan(p)&&!validPlan({...p,fineRoom:1})&&!validPlan({...p,materials:{bounce:151}})
 }))
})

test('P5 failed room assets keep lightweight geometry and retry after toggling',async t=>{
 const p=await open(t)
 await p.route('**/Residence-detail.glb',r=>r.fulfill({status:404,body:''}),{times:1})
 await plans(p);await p.selectOption('#roomMode',{index:1})
 await p.waitForFunction(()=>roomInfo.textContent.includes('回退'))
 await p.selectOption('#roomMode',{index:0});await p.selectOption('#roomMode',{index:1})
 await p.waitForFunction(()=>roomInfo.textContent.includes('就绪'))
 assert.equal((await stored(p)).fineRoom,true)
})

test('P5 studio import survives unavailable product geometry and opens the window view',async t=>{
 const p=await open(t)
 const file=path.resolve('docs/p5/studio.json'),plan=JSON.parse(fs.readFileSync(file))
 await plans(p)
 await p.route('**/Products-detail.glb',r=>r.fulfill({status:404,body:''}),{times:1})
 p.once('dialog',d=>d.accept())
 await p.setInputFiles('#planFile',file)
 await p.waitForFunction(()=>document.getElementById('engine').textContent.includes('商品模型不可用'))
 assert.deepEqual(await stored(p),plan)
 const loaded=p.waitForResponse(r=>r.url().endsWith('/Products-detail.glb')&&r.ok())
 await p.reload()
 await loaded
 await p.selectOption('#jump',{label:'工作室 · 窗边回看'})
 assert.deepEqual(await current(p),plan)
})

test('P6 daylight changes the direction of the beam and persists through reload and evening',async t=>{
 const p=await open(t)
 await p.click('#more')
 assert.equal(await p.inputValue('#sunHour'),'13')
 await p.press('#sunHour','Home')
 assert.match(await p.innerText('#sunTime'),/07:00/)
 assert.equal((await stored(p)).materials.sunHour,7)
 const morning=await renderedFrame(p)
 await p.press('#sunHour','End')
 assert.equal((await stored(p)).materials.sunHour,18)
 const evening=await renderedFrame(p)
 assert.notEqual(morning,evening)
 await p.selectOption('#wl',{index:2})
 assert.equal(await p.isVisible('#sunHour'),false)
 await p.reload();await p.click('#more')
 await p.selectOption('#wl',{index:0})
 assert.equal(await p.inputValue('#sunHour'),'18')
 assert.equal(await renderedFrame(p),evening)
})

test('P6 plan changes restore daylight without leaking the hour to legacy plans',async t=>{
 const p=await open(t)
 await duplicate(p,'上午')
 await p.click('#more');await p.press('#sunHour','Home')
 assert.equal((await current(p)).materials.sunHour,7)
 await p.click('#draftWalk');await p.click('#switchPlan')
 assert.equal((await current(p)).materials.sunHour,undefined)
 assert.equal(await p.inputValue('#sunHour'),'13')
 assert.deepEqual(await p.evaluate(()=>[6,7,12.5,18,19,'9'].map(sunHour=>validPlan({...snapshot(),materials:{sunHour}}))),[false,true,false,true,false,false])
})

test('P7 solar angles agree with the NREL SPA worked example and handle civil time offsets',async t=>{
 const p=await open(t)
 const result=await p.evaluate(()=>{
  const site={latitude:39.742476,longitude:-105.1786,utc:-7,date:'2003-10-17'}
  const pole={...site,latitude:82,longitude:0,utc:0}
  return {
   example:solarPosition(site,750.5),
   same:solarPosition({...site,date:'2003-10-18',utc:5.5},60.5),
   summer:daylightHours({...pole,date:'2026-06-21'}),
   winter:daylightHours({...pole,date:'2026-12-21'})
  }
 })
 assert.ok(Math.abs(result.example.azimuth-194.34024)<.01)
 assert.ok(Math.abs(result.example.apparent-(90-50.11162))<.01)
 assert.ok(Math.abs(result.example.azimuth-result.same.azimuth)<1e-8)
 assert.match(result.summer,/极昼/)
 assert.match(result.winter,/极夜/)
})

async function useSite(p){
 await p.click('#more');await p.click('#solarOpen')
 await p.click('#sampleSite')
 await p.fill('#solarDate','2026-12-21')
 await p.click('#solarApply')
}

test('P7 seasonal shortcuts, midnight, orientation and a fractional zone survive reload',async t=>{
 const p=await open(t)
 await useSite(p)
 const winter=await p.evaluate(()=>sun.apparent)
 assert.ok(winter>35&&winter<36)
 assert.match(await p.innerText('#solarSide'),/客厅阳台/)
 const frame=await renderedFrame(p)
 await p.click('[data-md="06-21"]')
 assert.ok(await p.evaluate(()=>sun.apparent>82))
 assert.ok(frame!==await renderedFrame(p))
 await p.click('#solarOpen')
 await p.fill('#bearing','0');await p.fill('#utc','8.25')
 await p.click('#solarApply')
 assert.match(await p.innerText('#solarSide'),/餐厅阳台/)
 await p.press('#minuteBar','Home')
 assert.equal(await p.inputValue('#localTime'),'00:00')
 assert.match(await p.innerText('#solarSide'),/地平线下/)
 await p.fill('#localTime','09:37')
 const snapshot=await stored(p)
 assert.deepEqual(snapshot.solar,{latitude:31.2304,longitude:121.4737,bearing:0,utc:8.25,date:'2026-06-21',minute:577})
 await p.reload()
 assert.deepEqual(await current(p),snapshot)
 assert.equal(await p.inputValue('#localTime'),'09:37')
 await p.click('#more');await p.click('#solarOpen');await p.click('#solarOff')
 assert.equal((await stored(p)).solar,undefined)
 assert.equal(await p.isVisible('#sunHour'),true)
})

test('P7 cancels drafting, rejects invalid dates and coordinates, and isolates the active scheme',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#solarOpen')
 await p.click('#sampleSite');await p.fill('#latitude','91');await p.click('#solarApply')
 assert.equal(await p.isVisible('#solarDialog'),true)
 await p.click('#solarCancel')
 assert.equal(await stored(p),null)
 await p.click('#closeOpts')
 await duplicate(p,'实地采光')
 await useSite(p)
 const saved=await stored(p)
 assert.equal(saved.plans[0].data.solar,undefined)
 assert.equal(saved.plans[1].data.solar.bearing,180)
 assert.deepEqual(await p.evaluate(()=>{
  const d=snapshot()
  return [{date:'2024-02-29'},{date:'2025-02-29'},{utc:-13},{longitude:181},{latitude:92},
   {bearing:360},{minute:1440},{minute:.1},{utc:'8'}].map(edit=>validPlan({...d,solar:{...d.solar,...edit}}))
 }),[true,false,false,false,false,false,false,false,false])
 await p.click('#draftWalk')
 const download=p.waitForEvent('download')
 await p.click('#backup')
 const file=await (await download).path()
 assert.deepEqual(JSON.parse(fs.readFileSync(file)).solar,saved.plans[1].data.solar)
 await p.click('#switchPlan')
 assert.equal((await current(p)).solar,undefined)
 assert.equal(await p.inputValue('#sunHour'),'13')
})

test('P8 local environment validates footprints and keeps per-plan settings across entry points',async t=>{
 const p=await open(t)
 await duplicate(p,'楼间距试算')
 await p.click('#more')
 await p.click('#envOpen')
 await p.click('#addBlock')
 await p.fill('#blockList [name=y]','0')
 await p.click('#envApply')
 assert.equal(await p.isVisible('#envDialog'),true)
 assert.match(await p.innerText('#envError'),/相交/)
 await p.fill('#blockList [name=y]','-32')
 await p.fill('#glass','36');await p.fill('#cloud','60')
 await p.click('#envApply')
 const saved=await stored(p)
 assert.equal(saved.plans[0].data.outside,undefined)
 const site=saved.plans[1].data.outside
 assert.deepEqual(site,{floor:3,glass:36,backGlass:78,cloud:60,blocks:[{x:0,y:-32,width:24,depth:12,height:32}]})
 await p.goto(cad)
 assert.deepEqual((await current(p)).outside,site)
 assert.equal(await p.evaluate(()=>validPlan({...snapshot(),outside:{...outside,glass:101}})),false)
})

test('P8 annual solar hours respond to neighbors and glazing without saving transient results',async t=>{
 const p=await open(t)
 await useSite(p)
 const living=async()=>{
  await p.click('#heatOpen')
  await p.waitForSelector('#heatPeak',{timeout:40000})
  return +(await p.innerText('#heatRows tr:has-text("客厅") td:nth-child(2)'))
 }
 const clear=await living()
 assert.ok(clear>1)
 await p.selectOption('#heatKind','1')
 const equivalent=+(await p.innerText('#heatRows tr:has-text("客厅") td:nth-child(2)'))
 assert.ok(Math.abs(equivalent-clear*.78)<.15)
 await p.selectOption('#heatKind','0')
 await p.selectOption('#heatMonth','12')
 assert.ok(+(await p.innerText('#heatRows tr:has-text("客厅") td:nth-child(2)'))<clear)
 await p.selectOption('#heatMonth','0')
 await p.keyboard.press('Escape')
 await p.click('#envOpen');await p.click('#addBlock');await p.click('#envApply')
 assert.ok(await living()<clear)
 await p.keyboard.press('Escape')
 await p.click('#envOpen');await p.fill('#glass','0');await p.click('#envApply')
 assert.equal(await living(),0)
 assert.equal((await stored(p)).months,undefined)
})

test('P8 removed walls leave the collision model, undo restores them and a new vertical frame persists',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#shellOpen')
 await p.selectOption('#wallSelect','墙体/CAD34')
 await p.click('#wallToggle')
 assert.deepEqual((await stored(p)).shell.removed,['墙体/CAD34'])
 assert.ok(await p.evaluate(()=>!M.B.some(b=>b[0]==='墙体/CAD34')&&!wallBases.some(b=>b[0]==='墙体/CAD34')))
 await p.click('#shellUndo')
 assert.ok(await p.evaluate(()=>wallBases.some(b=>b[0]==='墙体/CAD34')))
 await p.click('#newDoor');await p.fill('#frameW','930');await p.click('#frameApply')
 assert.equal(await p.evaluate(()=>doors.length),8)
 assert.ok(await p.evaluate(()=>verticalDoor(doors[7])&&doors[7][5]-doors[7][2]===858))
 await p.reload()
 assert.equal(await p.evaluate(()=>doors.length),8)
 await p.click('#arrangeTour');await p.click('#roomChecks summary')
 await p.selectOption('#hingeDoor','7')
 assert.match(await p.innerText('#swingDoor'),/南铰向东/)
 assert.match(await p.locator('#doorResults button').last().innerText(),/858 mm/)
})

test('P8 resized, shifted, stripped and restored frames regenerate the opening, wall fill and schedule',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#shellOpen');await p.click('#pickFrame')
 await p.selectOption('#frameSelect','工作室')
 await p.fill('#frameShift','900');await p.click('#frameApply')
 assert.match(await p.innerText('#shellFeedback'),/超出/)
 assert.equal(await stored(p),null)
 await p.fill('#frameShift','-200');await p.fill('#frameW','950');await p.fill('#frameH','2260')
 await p.click('#frameApply')
 assert.deepEqual(await p.evaluate(()=>doors[2].slice(1,7)),[5507,5110.45,12,6385,5128.45,2220])
 const inside=x=>wallBases.some(b=>b[1]<=x&&x<b[4]&&b[2]<5120&&b[5]>5120)
 assert.equal(await p.evaluate(inside,6500),true)
 assert.equal(await p.evaluate(inside,5600),false)
 await p.selectOption('#frameMode','open');await p.click('#frameApply')
 assert.equal(await p.evaluate(()=>doors.length),6)
 await p.selectOption('#frameMode','fill');await p.click('#frameApply')
 assert.equal(await p.evaluate(inside,5600),true)
 await p.click('#frameReset')
 assert.equal(await p.evaluate(()=>doors[2][1]),5707)
 await p.selectOption('#frameSelect','客厅移门');await p.fill('#frameW','3100')
 await p.fill('#frameShift','100');await p.click('#frameApply')
 assert.equal(await p.evaluate(()=>M.B.find(b=>b[0]==='玻璃/客厅移门')[1]),6920)
 assert.ok(await p.evaluate(()=>validPlan(snapshot())&&!validPlan({...snapshot(),shell:{removed:['墙体/未知'],frames:{}}})))
})

test('P8 all nine original door widths match CAD and window headers retain their legacy finish keys',async t=>{
 const p=await open(t)
 assert.equal(await p.evaluate(()=>wallByName.size),88)
 assert.ok(await p.evaluate(()=>['主卫','儿童房','公卫'].every(label=>{
  const name='墙体/'+label+'上方'
  const b=wallByName.get('墙体/'+label+'外窗上方')
  return b[3]===2245&&wallByName.get(name)[3]===2150&&surfaceCatalog.has(name+'@'+b.slice(1,4).join(',')+'·北')
 })))
 await p.click('#more');await p.click('#shellOpen');await p.click('#pickFrame')
 for(const [name,width] of Object.entries({主卧:891,主卫:883,工作室:884,东次卧:987.49,儿童房:891,公卫:921,入户:888,工作室移门:1782,客厅移门:3532.36})){
  await p.selectOption('#frameSelect',name)
  assert.equal(Number(await p.inputValue('#frameW')),width,name)
 }
 await p.selectOption('#frameSelect','主卫');await p.fill('#frameW','800');await p.click('#frameApply')
 assert.ok(await p.evaluate(()=>M.B.some(b=>b[0]==='墙体/主卫外窗上方'&&b[1]===206&&b[3]===2245)&&doors[1][4]-doors[1][1]===728))
})

test('P9 new wall, centre relocation, window, invalid resize and undo across entries',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#shellOpen');await p.click('#addWall')
 const set=async (id,n)=>p.fill('#'+id,String(n))
 await set('wallX',8800);await set('wallY',5590)
 await set('wallDepth',110);await set('wallHeight',2450);await set('wallLength',1600)
 await p.click('#wallApply')
 const wall='墙体/隔墙1'
 assert.equal(await p.innerText('#shellFeedback'),'已应用到当前方案并保存。')
 assert.deepEqual((await stored(p)).shell.walls[wall],[8000,5535,0,9600,5645,2450])
 await p.click('#newWindow');await set('winWidth',900);await set('winOffset',150)
 await set('winSill',840);await set('winHeight',1000);await p.click('#winApply')
 const pane=()=>p.evaluate(()=>M.B.find(b=>b[0]==='玻璃/新窗1')?.slice(1,7))
 assert.deepEqual(await pane(),[8186,5581,852,9014,5599,1800])
 await p.click('#pickWall');await set('wallY',5690);await p.click('#wallApply')
 assert.deepEqual(await pane(),[8186,5681,852,9014,5699,1800])
 const data=await stored(p)
 await set('wallLength',770);await p.click('#wallApply')
 assert.match(await p.innerText('#shellFeedback'),/窗洞超出/)
 assert.deepEqual(await stored(p),data)
 await p.click('#shellUndo')
 assert.deepEqual(await pane(),[8186,5581,852,9014,5599,1800])
 const saved=await stored(p)
 await p.goto(cad)
 assert.deepEqual(await current(p),saved)
 assert.ok(await p.evaluate(()=>output().includes('新窗1')&&validPlan(snapshot())))
})

test('P9 existing window closes its old opening, slides into adjacent wall and resets',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#shellOpen');await p.click('#pickWindow')
 await p.selectOption('#winSelect','阳台')
 await p.fill('#winWidth','2200');await p.fill('#winOffset','200');await p.fill('#winHeight','1800')
 await p.fill('#winSill','470');await p.click('#winApply')
 assert.match(await p.innerText('#shellFeedback'),/已应用/)
 const solid=x=>M.B.some(b=>b[0].startsWith('墙体/')&&b[1]<x&&b[4]>x&&b[2]<100&&b[5]>100&&b[3]<900&&b[6]>900)
 assert.equal(await p.evaluate(solid,4240),false)
 assert.equal(await p.evaluate(solid,8100),true)
 await p.reload()
 assert.equal(await p.evaluate(solid,8100),true)
 await p.click('#more');await p.click('#shellOpen');await p.click('#pickWindow');await p.click('#winReset')
 assert.equal(await p.evaluate(solid,8100),false)
 assert.equal((await stored(p)).shell,undefined)
})

test('P9 furniture transfers preserve direction and finish, reject blocked rooms and undo',async t=>{
 const p=await scene(t)
 await tapObject(p,550,390,/沙发/)
 const initial=(await current(p)).items
 await p.selectOption('#propRoom','1');await p.click('#propApply')
 assert.match(await p.innerText('#propError'),/空位/)
 assert.deepEqual((await current(p)).items,initial)
 await p.fill('#sizeX','650');await p.fill('#sizeY','1150')
 await p.selectOption('#propAngle','1');await p.selectOption('#propRoom','8')
 await tint(p,'#125643');await p.click('#propApply')
 assert.equal(await p.innerText('#propError'),'')
 assert.match(await p.innerText('#propScope'),/玄关.*90°/)
 await p.click('#propArrange');await p.selectOption('#moveRoom','12');await p.selectOption('#moveAngle','3')
 await p.click('#placePiece')
 assert.match(await p.innerText('#editStatus'),/封闭阳台.*270°/)
 const data=await stored(p),sofa=data.items.find(o=>o.type==='沙发')
 assert.equal(sofa.tint,'#125643');assert.equal(sofa.r,3)
 assert.equal(data.items.length,initial.length)
 await p.click('#undoPiece');assert.equal(await p.inputValue('#moveRoom'),'8')
 await p.click('#redoPiece');await p.reload()
 assert.deepEqual(await current(p),data)
})

test('P9 edits to original walls retain material identity and invalidate light paths per plan',async t=>{
 const p=await open(t)
 await duplicate(p,'书房调整')
 await p.click('#more');await p.click('#shellOpen')
 await p.selectOption('#wallSelect','墙体/CAD34')
 await p.fill('#wallDepth','100');await p.fill('#wallLength','2800')
 await p.fill('#wallHeight','2200');await p.fill('#wallX','6710');await p.fill('#wallY','3350')
 await p.click('#wallApply')
 assert.match(await p.innerText('#shellFeedback'),/已应用/)
 assert.deepEqual((await current(p)).shell.walls['墙体/CAD34'],[6660,1950,0,6760,4750,2200])
 assert.ok(await p.evaluate(()=>{
  const b=currentWalls.get('墙体/CAD34'),src=wallByName.get(b[0])
  return wallKey(b,'东')===wallKey(src,'东')&&lightPath(6200,3200,7200,3200)<.3
 }))
 await p.click('#wallToggle')
 assert.equal(await p.evaluate(()=>lightPath(6200,3200,7200,3200)),1)
 await p.click('#shellUndo')
 await p.keyboard.press('Escape')
 await plans(p);await p.click('#switchPlan')
 assert.equal((await current(p)).shell,undefined)
 assert.equal(await p.evaluate(()=>permeability===null),true)
 await plans(p);await p.click('#switchPlan')
 assert.ok(await p.evaluate(()=>!!permeability&&validPlan(snapshot())))
 await p.click('#more');await p.click('#shellOpen')
 await p.click('#newDoor');await p.click('#frameApply')
 assert.match(await p.innerText('#shellFeedback'),/已应用/)
 assert.ok(await p.evaluate(()=>doors.some(b=>b[0]==='房门/新增·CAD34'&&b[1]===6701)))
})

test('P9 annual sunlight follows effective external glazing; restored opening recovers exact hours',async t=>{
 const p=await open(t)
 await useSite(p)
 const living=async()=>{
  await p.click('#heatOpen');await p.waitForSelector('#heatPeak',{timeout:40000})
  const hours=+(await p.innerText('#heatRows tr:has-text("客厅") td:nth-child(2)'))
  await p.keyboard.press('Escape')
  return hours
 }
 const before=await living()
 await p.click('#shellOpen');await p.click('#pickWindow');await p.fill('#winWidth','1200')
 await p.click('#winApply');await p.keyboard.press('Escape');await p.click('#more')
 const narrow=await living()
 assert.ok(narrow<before)
 await p.click('#shellOpen');await p.click('#shellUndo');await p.keyboard.press('Escape');await p.click('#more')
 assert.equal(await living(),before)
})

test('P9 vertical window host, overlapping openings and malformed structural imports',async t=>{
 const p=await open(t)
 assert.ok(await p.evaluate(()=>{
  const w={host:'墙体/CAD34',width:1300,height:1100,sill:960,offset:500}
  const valid=s=>validPlan({...snapshot(),shell:{...blankShell(),...s}})
  return !valid({removed:null})&&valid({windows:{新窗1:w}})&&!valid({windows:{新窗1:w,新窗2:w}})&&
   !valid({windows:{新窗1:{...w,offset:-1}}})&&!valid({windows:{新窗1:null}})&&
   !valid({walls:{'墙体/隔墙1':[2,0,0,5,900,2800]}})&&!valid({walls:{'墙体/任意名':[0,0,0,130,900,2800]}})
 }))
 await p.click('#more');await p.click('#shellOpen');await p.click('#newWindow')
 await p.fill('#winOffset','500');await p.fill('#winWidth','1300')
 await p.click('#winApply')
 assert.match(await p.innerText('#shellFeedback'),/已应用/)
 assert.ok(await p.evaluate(()=>interiorPane('玻璃/新窗1')&&M.B.some(b=>b[0]==='玻璃/新窗1'&&b[5]>b[2]+500)))
 await p.click('#pickWall');await p.click('#newDoor');await p.click('#frameApply')
 assert.match(await p.innerText('#shellFeedback'),/重叠/)
 await p.click('#pickWindow');await p.click('#winReset')
 assert.equal((await current(p)).shell,undefined)
})

async function shellSheet(p){
 await p.click('#more');await p.click('#shellOpen')
 return async (a,b,dx,dy)=>{
  const {x,y,width,height}=await p.locator('#shellMap').boundingBox()
  const move=(u,v)=>p.mouse.move(x+(u+200)*width/14400,y+(10600-v)*height/10800)
  await move(a,b);await p.mouse.down();await move(a+dx,b+dy);await p.mouse.up()
 }
}

test('P10 room recognition merges, splits and restores measured free floor',async t=>{
 const p=await open(t)
 await shellSheet(p)
 const rooms=()=>p.evaluate(()=>zones.map(z=>z.area))
 const initial=await rooms(),sum=a=>a.reduce((s,x)=>s+x,0)
 assert.equal(initial.length,8)
 await p.click('#wallToggle')
 const merged=await rooms()
 assert.ok(merged.length<initial.length)
 assert.ok(await p.evaluate(()=>zoneAt(5400,3200)===zoneAt(8100,3200)))
 assert.ok(sum(merged)>sum(initial))
 await p.reload()
 assert.deepEqual(await rooms(),merged)
 await shellSheet(p);await p.click('#wallToggle')
 assert.deepEqual(await rooms(),initial)
 await p.click('#newDoor');await p.click('#frameApply')
 assert.equal((await rooms()).length,8)
 await p.selectOption('#frameMode','open');await p.click('#frameApply')
 assert.equal((await rooms()).length,7)
})

test('P10 angled partition, attached glazing, plan dragging and local recovery',async t=>{
 const p=await open(t),drag=await shellSheet(p)
 await p.click('#addWall')
 for(const [k,v] of Object.entries({X:8800,Y:5590,Length:1500,Depth:110,Height:2450,Degrees:18.5}))await p.fill('#wall'+k,String(v))
 await p.click('#wallApply')
 const wall='墙体/隔墙1'
 assert.equal((await stored(p))?.shell.angles[wall],18.5,await p.innerText('#shellFeedback'))
 await p.click('#newWindow');await p.fill('#winWidth','650');await p.fill('#winOffset','150')
 await p.click('#winApply')
 const glass=()=>p.evaluate(()=>M.B.find(b=>b[0]==='玻璃/新窗1').quad)
 assert.ok((await glass())[1][1]>(await glass())[0][1])
 await drag(8560,5510,200,70)
 const moved=await stored(p)
 assert.ok(moved.shell.windows.新窗1.offset>150,await p.innerText('#shellFeedback'))
 assert.equal(moved.shell.windows.新窗1.offset,425)
 await p.click('#snapPlan')
 const before=await glass()
 await drag(9400,5790,0,180)
 assert.ok((await glass())[0][1]-before[0][1]>140,await p.innerText('#shellFeedback'))
 const data=await stored(p)
 assert.equal(data.snap,false)
 await p.goto(cad)
 assert.deepEqual(await current(p),data)
 assert.ok(await p.evaluate(()=>validPlan(snapshot())&&!validPlan({...snapshot(),shell:{...shell,angles:{'墙体/隔墙1':Infinity}}})))
})

test('P10 dragging a door and a sofa, and adding furniture at a fractional angle',async t=>{
 const p=await open(t),drag=await shellSheet(p)
 await drag(6000,5120,-160,0)
 assert.ok((await stored(p))?.shell.frames.工作室.shift<0,await p.innerText('#shellFeedback'))
 const sofa=()=>p.evaluate(()=>items.find(o=>o.type==='沙发'))
 const before=await sofa()
 await drag(before.x,before.y,130,0)
 assert.ok((await sofa()).x>before.x,await p.innerText('#shellFeedback'))
 await p.click('#shellDialog [data-dismiss]')
 await p.click('#arrangeTour');await p.selectOption('#zone','-1')
 await p.fill('#addAngle','-27.5');await p.click('#addPiece')
 assert.equal((await stored(p)).items.at(-1).r*90,332.5)
 await p.fill('#moveDegrees','-28');await p.click('#placePiece')
 assert.equal((await stored(p)).items.at(-1).r*90,332)
 await p.reload()
 assert.ok(await p.evaluate(()=>placed.at(-1).boxes.every(b=>b.quad)&&validPlan(snapshot())))
})

test('P10 walkthrough drag previews before release and saves the selected wall',async t=>{
 const p=await scene(t)
 await p.click('#editDrag');await p.click('#snapWalk')
 await p.mouse.move(520,260);await p.mouse.down();await p.mouse.move(520,248)
 assert.ok(await p.isVisible('#dragGhost'))
 assert.equal((await stored(p)).shell,undefined)
 await p.mouse.up()
 assert.ok((await stored(p)).shell?.walls['墙体/CAD34'],await p.innerText('#dragHint'))
 assert.ok(await p.isHidden('#dragGhost'))
 await p.reload()
 assert.deepEqual(await current(p),await stored(p))
})

test('P10 remove, replace, add, restore and persist decorations and light sources',async t=>{
 const p=await open(t),count=()=>p.evaluate(()=>lamps.length)
 await p.click('#more');await p.click('#decorOpen')
 const n=await count()
 await p.selectOption('#decorList','餐桌纸灯');await p.click('#decorDelete')
 assert.equal(await count(),n-1)
 assert.ok(await p.evaluate(()=>!M.B.some(b=>b[0]==='灯具/餐桌纸灯')&&!!permeability))
 await p.selectOption('#decorType','吊灯');await p.click('#decorReplace')
 assert.equal(await count(),n)
 await p.click('#decorReset')
 assert.equal(await count(),n)
 await p.selectOption('#decorList','@13:茶几花瓶');await p.click('#decorDelete')
 await p.selectOption('#decorType','台灯');await p.click('#decorAdd')
 assert.equal(await count(),n+1)
 const data=await stored(p)
 assert.equal(data.items[13].decor.茶几花瓶,false)
 assert.equal(data.dress.added[0].type,'台灯')
 await p.reload()
 assert.deepEqual(await current(p),data)
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorList','+0');await p.selectOption('#decorType','绿植');await p.click('#decorReplace')
 assert.equal(await count(),n)
 await p.click('#decorDelete')
 assert.equal(await p.evaluate(()=>dress.added.length),0)
})

test('P10 every theme allows clearing its fixtures and decorations, with no ghost lights',async t=>{
 const p=await open(t)
 for(let theme=0;theme<3;theme++){
  const result=await p.evaluate(i=>{
   dress=blankDress();items=defaults();palette(i)
   const lights=lamps.length,slots=accessories.size
   for(const a of accessories.values())(a.owner?(a.owner.decor??={}):dress.overrides)[a.key]=false
   palette(i)
   return {lights,slots,cleared:lamps.length===0&&!M.B.some(b=>b[0].startsWith('灯具/')||b.accessory),valid:validPlan(snapshot())}
  },theme)
  assert.ok(result.lights>0&&result.slots>result.lights&&result.cleared&&result.valid)
 }
 assert.ok(await p.evaluate(()=>!validPlan({...snapshot(),dress:{added:[{type:'原型'}],overrides:{}}})))
})

test('P10 attached replacement follows the host across a rotation, multiple plans and reload',async t=>{
 const p=await open(t)
 await duplicate(p,'茶几装饰')
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorList','@13:茶几花瓶')
 await p.selectOption('#decorType','艺术摆件')
 await p.click('#decorReplace');await p.click('#decorDialog [data-dismiss]')
 const value=()=>p.evaluate(()=>accessories.get('@13:茶几花瓶').value)
 const a=await value()
 await p.click('#arrangeTour');await p.selectOption('#pieceList','13')
 await p.fill('#moveDegrees','10');await p.click('#placePiece');await p.click('#finishEdit')
 const b=await value()
 assert.equal(b.angle,10)
 assert.notEqual(b.x,a.x)
 await p.reload()
 assert.deepEqual(await value(),b)
 await p.click('#more');await p.click('#draftWalk');await p.click('#switchPlan')
 assert.equal(await value(),undefined)
})

test('P11 polygon areas preserve submillimetre strips, oblique cuts, holes and overlapping walls',async t=>{
 const p=await open(t)
 const areas=await p.evaluate(()=>{
  const floor=['',0,0,0,4000,4000],bar=['',1900,0,0,2100,4000]
  const area=walls=>partitionFloor([floor],walls).groups.map(g=>g.reduce((v,p)=>v+p.area,0))
  const island=['',900,1600,0,3100,2400]
  const slant=twist(['',1900,-2000,0,2100,6000],floor,30)
  return [area([twist(island,floor,37)]),area([slant]),area([bar,bar,['',0,1900,0,4000,2100]]),
   area([['',.125,0,0,2100,4000]]),area([['',1900,0,0,2100,3999.99]])]
 })
 const expected=[[14240000],Array(2).fill(8000000-400000/Math.cos(Math.PI/6)),Array(4).fill(3610000),[500,7600000],[15200002]]
 for(let i=0;i<expected.length;i++){
  assert.equal(areas[i].length,expected[i].length)
  areas[i].forEach((v,j)=>assert.ok(Math.abs(v-expected[i][j])<1e-5))
 }
})

test('P11 edited room finish follows splits and merges, with exact undo and local reload',async t=>{
 const p=await open(t)
 await shellSheet(p)
 const setFloor=async(name,id)=>{
  await p.locator('#areaList button').filter({hasText:name}).first().click()
  assert.match(await p.innerText('#propScope'),/m²/)
  await p.selectOption('#propMaterial',id)
  await p.click('#propApply');await p.click('#propClose')
 }
 const finishes=()=>p.evaluate(()=>[5500,8100].map(x=>{
  const z=zoneAt(x,3200)
  return [z.name,surfaces[z.key]?.index,M.B.some(b=>b.patch&&b[0]===z.key)]
 }))
 await setFloor('工作室','2');await setFloor('客厅','3')
 const original=await finishes()
 assert.deepEqual(original.map(a=>a[1]),[2,3])
 await p.click('#wallToggle')
 const merged=await finishes()
 assert.deepEqual(merged[0],merged[1])
 assert.deepEqual(merged[0].slice(1),[3,true])
 await p.click('#shellUndo')
 assert.deepEqual(await finishes(),original)
 await p.click('#wallToggle');await setFloor('客厅','1')
 await p.click('#wallToggle')
 assert.deepEqual((await finishes()).map(a=>a[1]),[1,1])
 await p.reload()
 assert.deepEqual((await finishes()).map(a=>a[1]),[1,1])
})

test('P11 solar table, room transfer destinations and navigation share the demolished layout',async t=>{
 const p=await open(t)
 await useSite(p)
 await p.click('#shellOpen');await p.click('#wallToggle')
 const names=await p.evaluate(()=>zones.map(z=>z.name))
 await p.keyboard.press('Escape')
 await p.click('#arrangeTour')
 assert.deepEqual(await p.locator('#moveRoom option').allTextContents(),names)
 assert.deepEqual((await p.locator('#zone option').allTextContents()).slice(1),names)
 await p.selectOption('#pieceList','13')
 assert.match(await p.locator('#moveRoom option:checked').innerText(),/工作室/)
 await p.click('#finishEdit')
 await p.click('#more');await p.click('#heatOpen')
 await p.waitForSelector('#heatPeak',{timeout:40000})
 assert.deepEqual(await p.locator('#heatRows td:first-child').allTextContents(),names)
 assert.deepEqual(await p.locator('#jump option').evaluateAll(nodes=>nodes.filter(n=>n.label.includes('m²')).map(n=>n.label.split(' · ')[0])),names)
})

test('P11 drag, rotate and scale an original light on the plan without changing its style',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#decorOpen')
 const key='餐桌纸灯'
 const slide=async(tool,dx)=>{
  await p.click('#decorDialog [data-pose="'+tool+'"]')
  const r=await p.locator('#decorMap').boundingBox()
  const a=await p.evaluate(key=>decorPose(accessories.get(key)),key)
  const x=r.x+(a.x+200)*r.width/14400,y=r.y+(10600-a.y)*r.height/10800
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y,{steps:3});await p.mouse.up()
  return (await stored(p)).dress.overrides[key]
 }
 const a=await slide('move',20)
 assert.notEqual(a.x,8550)
 assert.equal(a.type,'原件')
 assert.ok(await p.evaluate(x=>lamps.some(l=>l[0]===x&&l[1]===7520),a.x))
 assert.equal((await slide('rotate',35)).angle,35)
 const c=await slide('scale',-25)
 assert.equal(c.scale,.75)
 assert.equal(await p.evaluate(()=>componentRows(true).find(q=>q.title==='餐桌纸灯').size),'368 × 368 · 底高 '+Math.round(c.z))
 await p.reload()
 assert.deepEqual((await current(p)).dress.overrides[key],c)
 assert.ok(await p.evaluate(()=>M.B.some(b=>b.original&&b.accessory==='餐桌纸灯')))
})

test('P11 Blender pack loads on demand, invalid scales are rejected and a missing model keeps controls',async t=>{
 const p=await open(t)
 assert.ok(await p.evaluate(()=>!performance.getEntriesByType('resource').some(r=>r.name.includes('Decor-detail'))))
 await p.route('**/Decor-detail.glb',r=>r.fulfill({status:404,body:''}),{times:1})
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorType','落地灯');await p.fill('#decscale','120');await p.click('#decorAdd')
 await p.waitForFunction(()=>document.querySelector('#engine').textContent.includes('简化'))
 assert.ok(await p.evaluate(()=>M.B.some(b=>b.customDecor&&b[6]===1896)))
 for(const scale of [-1,0,4,2])assert.equal(await p.evaluate(scale=>{
  const plan=snapshot();plan.dress.added[0].scale=scale;return validPlan(plan)
 },scale),false)
 const ok=p.waitForResponse(r=>r.url().endsWith('Decor-detail.glb')&&r.ok())
 await p.reload();await ok
 assert.equal((await current(p)).dress.added[0].scale,1.2)
})

test('P11 walk ray selects the Blender lamp, previews three tools and persists on release',async t=>{
 const p=await open(t,`window.aimAtLamp=async()=>{
  await loadBundle('decor')
  const value=dress.added[0]
  X=value.x+1450;Y=value.y;Z=value.z+1380*value.scale;yaw=-PI/2;pitch=0
  invalidate()
  return [!!bundles.decor.asset,pickWalk({clientX:500,clientY:380},true).target]
 }`)
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorType','落地灯')
 await p.fill('#decx','7220');await p.fill('#decy','5320');await p.click('#decorAdd')
 await p.click('#decorDialog [data-dismiss]')
 await p.click('#editDrag')
 for(const [tool,dx] of [['move',48],['rotate',30],['scale',-20]]){
  await p.click('#dragPanel [data-pose="'+tool+'"]')
  assert.deepEqual(await p.evaluate(()=>window.aimAtLamp()),[true,'装饰/+0'])
  const before=await stored(p)
  await p.mouse.move(500,380);await p.mouse.down();await p.mouse.move(500+dx,380,{steps:3})
  assert.ok(await p.isVisible('#dragGhost'))
  assert.deepEqual(await stored(p),before)
  await p.mouse.up()
  assert.ok(await p.isHidden('#dragGhost'))
  assert.notDeepEqual(await stored(p),before)
 }
 const lamp=(await stored(p)).dress.added[0]
 assert.equal(lamp.angle,30)
 assert.equal(lamp.scale,.8)
 assert.notEqual(lamp.y,5320)
 await p.reload()
 assert.deepEqual((await current(p)).dress.added[0],lamp)
})

test('P11 thin lamp bases cast contact shadows without staining rugs',async t=>{
 const p=await open(t,`window.contactAtCentre=name=>{
  const field=new Float32Array(300*230).fill(1)
  collectShadow([name,3900,2900,0,4100,3100,18,4],[],field)
  return field[70*300+90]
 }`)
 assert.equal(await p.evaluate(()=>window.contactAtCentre('饰面/地毯织边')),1)
 assert.ok(await p.evaluate(()=>window.contactAtCentre('灯具/落地灯'))<.6)
})

test('P11 filter lamps, remove and restore one, then transform a movable decoration',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#decorOpen')
 const count=()=>p.locator('#decorList option').count()
 const all=await count()
 await p.click('[data-filter="light"]')
 assert.ok(await count()<all)
 await p.selectOption('#decorList','餐桌纸灯')
 await p.click('#decorDelete')
 await p.click('[data-filter="removed"]')
 assert.equal(await count(),2)
 await p.selectOption('#decorList','餐桌纸灯');await p.click('#decorReset')
 await p.click('[data-filter="item"]')
 await p.selectOption('#decorList','@13:茶几花瓶')
 await p.fill('#decangle','-42.5');await p.fill('#decscale','125');await p.click('#decorReplace')
 const saved=await stored(p),v=saved.items[13].decor.茶几花瓶
 assert.deepEqual([v.type,v.angle,v.scale],['原件',-42.5,1.25])
 assert.ok(!saved.dress)
 await p.reload()
 assert.deepEqual(await current(p),saved)
})

test('P12 plan joins endpoints, moves a shared corner and rejects a collapsed wall',async t=>{
 const p=await open(t,`window.corners=()=>['墙体/隔墙1','墙体/隔墙2'].map(n=>endpoints(currentWalls.get(n)))`)
 await p.evaluate(()=>{
  items=[]
  shell.walls={'墙体/隔墙1':[7200,5600,0,8600,5720,2700],'墙体/隔墙2':[9250,5600,0,9370,6700,2700]}
  palette(theme)
 })
 const drag=await shellSheet(p)
 await p.selectOption('#wallSelect','墙体/隔墙1')
 const area=await p.innerText('#areaSum')
 await drag(8600,5660,665,5)
 assert.match(await p.innerText('#shellFeedback'),/接端点/)
 const near=(a,b)=>assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.01,JSON.stringify([a,b]))
 let [a,b]=await p.evaluate(()=>window.corners())
 near(a[1],b[0]);near(a[0],[7200,5660])
 assert.notEqual(await p.innerText('#areaSum'),area)
 await drag(...a[1],-315,310)
 assert.match(await p.innerText('#shellFeedback'),/联动 2 段/)
 ;[a,b]=await p.evaluate(()=>window.corners())
 near(a[1],b[0]);near(a[0],[7200,5660]);near(b[1],[9310,6700])
 const plan=await stored(p)
 await drag(...a[1],7200-a[1][0],5660-a[1][1])
 assert.match(await p.innerText('#shellFeedback'),/墙长至少/)
 assert.deepEqual(await stored(p),plan)
 await p.reload()
 assert.deepEqual(await current(p),plan)
})

test('P12 walk wall end tool previews, fixes the far end and saves the new outline',async t=>{
 const p=await scene(t)
 await p.click('#editDrag')
 await p.click('#dragPanel [data-pose="end"]')
 await p.mouse.move(520,260);await p.mouse.down()
 assert.ok(await p.isVisible('#wallPins'),await p.innerText('#dragHint'))
 await p.mouse.move(520,247,{steps:2})
 assert.ok(await p.isVisible('#dragGhost'))
 assert.equal((await current(p)).shell,undefined)
 await p.mouse.up()
 const data=await stored(p)
 assert.ok(data?.shell?.walls?.['墙体/CAD34'],await p.innerText('#dragHint'))
 assert.ok(data.shell.angles?.['墙体/CAD34'])
 await p.reload()
 assert.deepEqual(await current(p),data)
})

test('P12 books seat on a tabletop, reject overlap, leave no old contact and restore locally',async t=>{
 const p=await open(t,`window.contact=()=>tableContact[77*300+177]
 window.studio=async()=>{await loadBundle('studio');return bundles.studio.asset?.size}`)
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorType','书籍')
 await p.fill('#decx','8350');await p.fill('#decy','3350')
 await p.click('#decorAdd')
 assert.match(await p.innerText('#decorHint'),/桌面|台面/)
 const first=await stored(p)
 assert.equal(first.dress.added[0].z,410)
 assert.equal(await p.evaluate(()=>window.studio()),7)
 assert.ok(await p.evaluate(()=>window.contact())>.25)
 await p.click('#decorAdd')
 assert.match(await p.innerText('#decorHint'),/碰到/)
 assert.deepEqual(await stored(p),first)
 await p.fill('#decx','7220');await p.fill('#decy','5320')
 await p.click('#decorReplace')
 const moved=await stored(p)
 assert.equal(moved.dress.added[0].z,0,await p.innerText('#decorHint'))
 assert.ok(await p.evaluate(()=>window.contact())<.15)
 await p.reload()
 assert.deepEqual(await current(p),moved)
})

test('P12 furniture uses the actual tabletop height, wall clearance and floor after reload',async t=>{
 const p=await open(t)
 await p.evaluate(()=>{
  items=items.filter(o=>o.type==='茶几')
  items.push({type:'餐椅1',x:7220,y:5320,r:0,mat:0,tint:null,size:[145,145,220]})
  palette(theme)
 })
 let drag=await shellSheet(p)
 await drag(7220,5320,1150,-1980)
 const data=await stored(p)
 assert.equal(data?.items[1].lift,395,await p.innerText('#shellFeedback'))
 await p.reload()
 assert.deepEqual(await current(p),data)
 drag=await shellSheet(p)
 let {x,y}=data.items[1]
 await drag(x,y,6900-x,2300-y)
 const seat=(await stored(p)).items[1]
 assert.equal(seat.lift,undefined,await p.innerText('#shellFeedback'))
 assert.equal(seat.x,6784+145/2)
})

test('P12 angled wall aligns art, table lamp requires support and cannot intersect a book',async t=>{
 const p=await open(t,`window.tryFit=(pose,mode)=>({...fitOrnament(pose,null,mode),pose})`)
 const attempts=await p.evaluate(()=>{
  shell.walls={'墙体/隔墙1':[8000,5535,0,9600,5645,2450]}
  shell.angles={'墙体/隔墙1':18}
  dress.added=[{type:'书籍',x:8350,y:3350,z:410,angle:0,power:100}]
  palette(theme)
  const fit=(type,x,y,z,mode)=>window.tryFit({type,x,y,z,angle:0,power:100},mode)
  return [fit('装饰画',8760,5710,1200,'wall'),fit('台灯',8350,3350,0,'auto'),
   fit('台灯',7220,5320,780,'table'),fit('台灯',7220,5320,780,'auto')]
 })
 const [art,lamp,off,floor]=attempts
 assert.equal(art.issue,'')
 assert.ok(Math.abs(art.pose.angle%180-18)<1e-6)
 assert.equal(lamp.pose.z,410)
 assert.match(lamp.issue,/碰到/)
 assert.match(off.issue,/桌面/)
 assert.equal(floor.pose.z,0)
 assert.equal(floor.issue,'')
})

test('P12 attached window follows a rotated host and blocks invalid shortening, Escape cancels a gesture',async t=>{
 const p=await open(t)
 await p.evaluate(()=>{
  shell.walls={'墙体/隔墙1':[7990,5540,0,9490,5640,2450]}
  shell.windows={'新窗1':{host:'墙体/隔墙1',width:700,height:900,offset:250,sill:840}}
  palette(theme)
 })
 const drag=await shellSheet(p)
 await p.selectOption('#wallSelect','墙体/隔墙1')
 const {x,y,width,height}=await p.locator('#shellMap').boundingBox()
 await p.mouse.move(x+9690*width/14400,y+5010*height/10800);await p.mouse.down()
 await p.mouse.move(x+9900*width/14400,y+4600*height/10800)
 await p.keyboard.press('Escape');await p.mouse.up()
 assert.ok(await p.isVisible('#shellDialog'))
 assert.equal((await current(p)).shell.angles,undefined)
 await drag(9490,5590,70,260)
 const plan=await stored(p)
 assert.ok(plan?.shell?.angles?.['墙体/隔墙1'],await p.innerText('#shellFeedback'))
 assert.ok(await p.evaluate(()=>M.B.find(b=>b[0]==='玻璃/新窗1').quad[1][1]>M.B.find(b=>b[0]==='玻璃/新窗1').quad[0][1]))
 await drag(9560,5850,-1100,-215)
 assert.match(await p.innerText('#shellFeedback'),/窗/)
 assert.deepEqual(await stored(p),plan)
})

test('P12 bedside lamp remains an independent light and mesh on the detailed cabinet',async t=>{
 const p=await open(t,`window.bedroom=async()=>{
  fineRoom=true;await loadBundle('studio');build()
  return [mesh.filter(f=>f[8]==='@1:床头灯').length,lamps.length]
 }`)
 const [faces,lights]=await p.evaluate(()=>window.bedroom())
 assert.ok(faces>300)
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorList','@1:床头灯');await p.click('#decorDelete')
 assert.deepEqual(await p.evaluate(()=>window.bedroom()),[0,lights-1])
 await p.reload()
 assert.deepEqual(await p.evaluate(()=>window.bedroom()),[0,lights-1])
})

test('P13 tabletop keeps local coordinates on rotate, resize, undo, reload and explicit detach',async t=>{
 const p=await open(t)
 await p.evaluate(()=>{items=items.filter(o=>o.type==='茶几');palette(theme)})
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorType','书籍')
 await p.fill('#decx','8350');await p.fill('#decy','3350')
 await p.click('#decorAdd')
 assert.match(await p.innerText('#decorMount'),/茶几/)
 const first=await stored(p)
 assert.equal(first.dress.added[0].mount.host,0)
 await p.click('#decorDialog [data-dismiss]')
 await p.click('#arrangeTour');await p.selectOption('#pieceList','0')
 assert.match(await p.innerText('#itemMount'),/承托 1/)
 await p.fill('#moveDegrees','90');await p.click('#placePiece')
 const turned=await stored(p),a=turned.dress.added[0]
 assert.equal(a.angle,90,await p.innerText('#editStatus'))
 assert.equal(a.x,8560);assert.equal(a.y,3225)
 await p.click('#resizePiece');await p.fill('#sizeZ','520')
 await p.click('#propApply')
 const resized=await stored(p)
 assert.ok(resized.dress.added[0].z>430,await p.innerText('#propError'))
 await p.click('#propClose');await p.click('#undoPiece')
 assert.deepEqual((await stored(p)).dress,turned.dress)
 await p.click('#redoPiece')
 await p.reload()
 assert.deepEqual(await current(p),resized)
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorList','+0');await p.click('#detachDecor')
 const loose=(await stored(p)).dress.added[0]
 assert.equal(loose.mount,undefined)
 assert.equal(loose.z,resized.dress.added[0].z)
})

test('P13 wall anchors follow length, angle and height, preserve lost items and undo demolition',async t=>{
 const p=await open(t,`window.modifyWall=(next)=>{commitShell(next,false,'墙体/隔墙1');return $('shellFeedback').textContent}`)
 const name='墙体/隔墙1'
 await p.evaluate(name=>{
  items=[]
  shell.walls={[name]:[7400,5540,0,9400,5640,2400]}
  palette(theme)
 },name)
 await p.click('#more');await p.click('#decorOpen')
 await p.selectOption('#decorType','装饰画')
 await p.fill('#decx','8100');await p.fill('#decy','5700')
 await p.click('#decorAdd')
 const old=(await stored(p))?.dress?.added[0]
 assert.equal(old?.mount?.kind,'wall',await p.innerText('#decorHint'))
 await p.click('#decorDialog [data-dismiss]')
 await shellSheet(p)
 const next={removed:[],frames:{},walls:{[name]:[7600,5600,0,10000,5720,2160]},angles:{[name]:12}}
 const result=await p.evaluate(s=>window.modifyWall(s),next)
 const changed=(await stored(p)).dress.added[0]
 assert.ok(Math.abs(changed.angle-old.angle-12)<.001,result)
 assert.ok(Math.abs(changed.z-old.z*.9)<.001)
 assert.ok(changed.x>old.x+220)
 const lost=await p.evaluate(()=>window.modifyWall(blankShell()))
 assert.match(lost,/待重新吸附/)
 assert.equal((await stored(p)).dress.added[0].mount.lost,true)
 await p.click('#shellUndo')
 assert.deepEqual((await stored(p)).dress.added[0],changed)
 await p.reload()
 assert.deepEqual(await current(p),await stored(p))
})

test('P13 host collision is atomic, invalid references fail validation and floor follows the rug',async t=>{
 const p=await open(t,`window.verifyLinks=()=>{
  items=items.filter(o=>['茶几','客厅地毯'].includes(o.type))
  const host=items[1],book={type:'书籍',x:8350,y:3350,z:0,angle:0,power:100}
  const pot={...book,type:'绿植',x:7250,y:3200}
  palette(theme)
  fitOrnament(book,null,'auto');fitOrnament(pot,null,'floor')
  dress.added.push(book,pot);applyPieces()
  const before=copyState()
  host.size=[155,200,380]
  const error=confirmMove(before),restored=before===copyState()
  const saved=structuredClone(snapshot()),bad=structuredClone(saved)
  bad.dress.added[0].mount.host=999
  const cycle=structuredClone(saved)
  cycle.items[1].mount=cycle.dress.added[0].mount
  items[0].size=[2500,3170,32]
  const floorError=followSurfaces()
  return {error,restored,valid:validPlan(saved),bad:validPlan(bad),cycle:validPlan(cycle),
   floorError,z:dress.added[1].z,top:dress.added[0].z}
 }`)
 const a=await p.evaluate(()=>window.verifyLinks())
 assert.match(a.error,/台面过小/)
 assert.ok(a.restored&&a.valid&&!a.bad&&!a.cycle)
 assert.equal(a.floorError,'')
 assert.equal(a.z,32);assert.equal(a.top,427)
})

test('P13 plain and stone finishes retain the same CAD joints, survive reload and decode Atelier',async t=>{
 const p=await open(t,`window.packSize=async()=>{await loadBundle('atelier');return bundles.atelier.asset?.size}`)
 await p.click('#matWalk');await p.click('#showTextures')
 assert.equal(await p.inputValue('#pattern0'),'-1')
 assert.equal(await p.evaluate(()=>tileSize(25)),800)
 await p.selectOption('#pattern0','0')
 assert.match(await p.innerText('#coverage0'),/316.41/)
 await p.selectOption('#pattern0','-1')
 await p.reload()
 assert.equal((await current(p)).materials.pattern0,-1)
 assert.equal(await p.evaluate(()=>window.packSize()),5)
})

test('P13 demolition snaps to the adjacent face and collisions cancel the whole wall edit',async t=>{
 const p=await open(t,`window.tryDemolition=()=>{
  items=[]
  const a='墙体/隔墙1',b='墙体/隔墙2'
  shell.walls={[a]:[7400,5540,0,9400,5640,2400],[b]:[7400,5300,0,9400,5400,2400]}
  palette(theme)
  const art={type:'装饰画',x:8100,y:5700,z:1200,angle:0,power:100}
  const fit=fitOrnament(art,null,'wall'),old=structuredClone(art)
  dress.added.push(art,{...old,mount:undefined,y:old.y-240});palette(theme)
  const next=structuredClone(shell)
  delete next.walls[a]
  commitShell(next,false,b)
  const conflict=$('shellFeedback').textContent,unchanged=!!shell.walls[a]&&dress.added[0].y===old.y
  dress.added.pop();palette(theme)
  commitShell(next,false,b)
  return {conflict,unchanged,error:fit.issue,old,after:dress.added[0]}
 }`)
 const r=await p.evaluate(()=>window.tryDemolition())
 assert.equal(r.error,'')
 assert.ok(r.unchanged,r.conflict)
 assert.match(r.conflict,/碰到/)
 assert.equal(r.old.mount.name,'隔墙1')
 assert.equal(r.after.mount.name,'隔墙2')
 assert.equal(r.old.y-r.after.y,240)
 assert.deepEqual((await stored(p)).dress.added[0],r.after)
})

test('P13 a table lamp follows rotation, survives host renumbering and lands when its table is removed',async t=>{
 const p=await open(t,`window.lampSupport=()=>{
  items=items.filter(o=>['客厅地毯','茶几'].includes(o.type))
  const [rug,table]=items
  table.decor={'茶几书册':false,'茶几花瓶':false}
  palette(theme)
  const lamp={type:'台灯',x:8475,y:3650,z:0,power:80,angle:0}
  const fit=fitOrnament(lamp,null,'table')
  dress.added.push(lamp)
  table.r=1;table.x+=60
  const errors=[fit.issue,followSurfaces()]
  const pose=structuredClone(lamp)
  removeHost(rug);errors.push(followSurfaces())
  const renumbered=structuredClone(lamp)
  removeHost(table);errors.push(followSurfaces())
  return {errors,pose,renumbered,lamp,valid:validPlan(snapshot())}
 }`)
 const {errors,pose,renumbered,lamp,valid}=await p.evaluate(()=>window.lampSupport())
 assert.deepEqual(errors,['','','',''])
 assert.deepEqual([pose.x,pose.y,pose.z,pose.angle],[8320,3350,410,90])
 assert.equal(renumbered.mount.host,0)
 assert.equal(renumbered.z,395)
 assert.equal(lamp.mount.kind,'floor')
 assert.equal(lamp.z,0)
 assert.ok(valid)
})

async function openSelection(t){
 const p=await open(t,"window.fitOrnament=fitOrnament;window.viewGroup=()=>{X=8517.5;Y=2170;Z=1370;yaw=0;pitch=-.69;paint(false)}")
 await p.evaluate(()=>{
  items=items.filter(o=>o.type==='茶几')
  items[0].decor={'茶几花瓶':false,'茶几书册':false}
  palette(theme)
  for(const [type,y] of [['书籍',3150],['台灯',3560]]){
   const a={type,x:8475,y,z:0,power:100,angle:0}
   const fit=fitOrnament(a,null,'table')
   if(fit.issue)throw Error(fit.issue)
   dress.added.push(a)
  }
  palette(theme)
 })
 await p.click('#editDrag')
 await p.click('#batchWalk')
 for(const id of ['f0','d+0','d+1'])await p.click('#batchList input[value="'+id+'"]')
 return p
}

test('P14 mixed group rotation, copy to a different table, undo, reload and split',async t=>{
 const p=await openSelection(t)
 await p.click('#batchJoin')
 const start=await stored(p)
 assert.equal(start.items[0].group,1)
 assert.ok(start.dress.added.every(o=>o.group===1))
 await p.click('#batchRotate')
 const rotated=await stored(p)
 assert.equal(rotated.items[0].r,1,await p.innerText('#batchStatus'))
 assert.deepEqual(rotated.dress.added.map(o=>[o.x,o.y,o.angle,o.z]),[[8760,3350,90,395],[8350,3350,90,395]])
 await p.fill('#batchY','1100')
 await p.click('#batchCopy')
 const copy=await stored(p)
 assert.equal(copy.items.length,2,await p.innerText('#batchStatus'))
 assert.equal(copy.items[1].group,2)
 assert.deepEqual(copy.dress.added.map(o=>[o.group,o.mount.host]),[[1,0],[1,0],[2,1],[2,1]])
 await p.click('#batchUndo')
 assert.deepEqual(await stored(p),rotated)
 await p.click('#batchRedo')
 assert.deepEqual(await stored(p),copy)
 await p.reload()
 assert.deepEqual(await current(p),copy)
 await p.click('#editDrag');await p.click('#batchWalk')
 await p.click('#batchList input[value="d+3"]')
 assert.equal(await p.locator('#batchList input:checked').count(),3)
 await p.click('#batchSplit')
 const split=await stored(p)
 assert.equal(split.items[1].group,undefined)
 assert.equal(split.dress.added[3].group,undefined)
 assert.equal(split.dress.added[3].mount.host,1)
 assert.equal(split.items[0].group,1)
})

test('P14 rejected copies and out of bounds motion never leave partial objects',async t=>{
 const p=await openSelection(t)
 await p.click('#batchJoin')
 const start=await stored(p)
 await p.fill('#batchX','30')
 await p.click('#batchCopy')
 assert.match(await p.innerText('#batchStatus'),/整组保持/)
 assert.deepEqual(await current(p),start)
 await p.fill('#batchX','-10000')
 await p.click('#batchApply')
 assert.deepEqual(await current(p),start)
 await p.fill('#batchX','70')
 await p.fill('#batchAngle','-15')
 await p.click('#batchApply')
 const edit=await stored(p)
 assert.equal(edit.items[0].x,start.items[0].x+70,await p.innerText('#batchStatus'))
 assert.equal(edit.dress.added[1].angle,345)
 assert.equal(await p.evaluate(()=>{const d=structuredClone(snapshot());d.items[0].group='1';return validPlan(d)}),false)
})

test('P14 Salon sizes, new catalog entries, real positions and local persistence',async t=>{
 const p=await open(t,`window.salon=async()=>{
  await loadBundle('salon')
  return [bundles.salon.asset?.size,...[sofa513,solo8001,walnutTV,sideTea,smartmi].map(type=>dimensions({type}))]
 }`)
 assert.deepEqual(await p.evaluate(()=>window.salon()),[8,[3570,1090,920],[880,910,1000],[2000,300,360],[1200,600,380],[410,693,465]])
 await p.evaluate(()=>{items=[];palette(theme)})
 await p.click('#arrangeTour')
 await p.selectOption('#pieceType','PS513 组合沙发')
 assert.equal(await p.locator('#seriesSize option').count(),5)
 await p.selectOption('#pieceType','双层茶几')
 assert.equal(await p.locator('#seriesSize option').count(),8)
 await p.selectOption('#pieceType','胡桃木电视柜')
 await p.selectOption('#seriesSize','4')
 await p.click('#addPiece')
 const data=await stored(p)
 assert.deepEqual(data?.items[0]?.size,[2400,300,360],await p.innerText('#editStatus'))
 await p.reload()
 assert.deepEqual(await current(p),data)
})

test('P14 drag on the batch map, nudge in furniture editor and move the group in 3D',async t=>{
 const p=await openSelection(t)
 await p.click('#batchJoin')
 const base=await stored(p)
 const bounds=await p.locator('#batchMap').boundingBox()
 const x=bounds.x+bounds.width*(8517.5+200)/14400,y=bounds.y+bounds.height*(10600-3392.5)/10800
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+12,y,{steps:3})
 assert.deepEqual(await stored(p),base)
 await p.mouse.up()
 const shifted=await stored(p)
 const diff=shifted.items[0].x-base.items[0].x
 assert.ok(diff>100,await p.innerText('#batchStatus'))
 assert.ok(Math.abs(shifted.dress.added[0].x-base.dress.added[0].x-diff)<.001)
 await p.click('#batchUndo')
 await p.click('#batchDone')
 await p.click('#arrangeTour');await p.selectOption('#pieceList','0')
 await p.click('#moveRight')
 const nudged=await stored(p)
 assert.equal(nudged.dress.added[1].x,base.dress.added[1].x+10)
 await p.click('#finishEdit')
 await p.evaluate(()=>window.viewGroup())
 await p.mouse.move(500,380);await p.mouse.down();await p.mouse.move(539,380,{steps:3})
 assert.ok(await p.isVisible('#dragGhost'))
 await p.mouse.up()
 const after=await stored(p)
 assert.ok(after.items[0].x>nudged.items[0].x,await p.innerText('#dragHint'))
 assert.equal(after.dress.added[0].x,after.items[0].x-42.5)
 await p.reload()
 assert.deepEqual(await current(p),after)
})

test('P14 built-in artwork and lamps remain separate items after grouping and splitting',async t=>{
 const p=await open(t)
 await p.click('#editDrag');await p.click('#batchWalk')
 for(const id of ['d沙发挂画','d餐桌纸灯'])await p.click('#batchList input[value="'+id+'"]')
 await p.click('#batchJoin')
 const saved=await stored(p)
 assert.equal(saved.dress.overrides.沙发挂画.group,1)
 assert.equal(saved.dress.overrides.餐桌纸灯.group,1)
 await p.click('#batchSplit')
 const split=await stored(p)
 assert.ok(!split.dress?.overrides.沙发挂画?.group)
 await p.click('#batchClear')
 await p.click('#batchList input[value="d餐桌纸灯"]')
 await p.fill('#batchX','-1000')
 await p.click('#batchCopy')
 assert.match(await p.innerText('#batchStatus'),/碰到厨房洞口上方/)
 await p.fill('#batchX','0');await p.fill('#batchY','-2100')
 await p.click('#batchCopy')
 const copy=await stored(p)
 assert.equal(copy.dress.added[0]?.template,'餐桌纸灯',await p.innerText('#batchStatus'))
 await p.reload()
 assert.deepEqual(await current(p),copy)
})

test('P14 automatic group copy follows a distinct support and stays isolated across local plans',async t=>{
 const p=await openSelection(t)
 await p.click('#batchJoin')
 const first=await stored(p)
 await p.click('#batchDone')
 await duplicate(p,'茶几组合副本')
 await p.click('#arrangeTour')
 await p.selectOption('#pieceList','0')
 await p.click('#batchRoom')
 await p.click('#batchCopy')
 const data=await stored(p),second=data.plans[1].data
 assert.deepEqual(data.plans[0].data,first)
 assert.equal(second.items.length,2,await p.innerText('#batchStatus'))
 assert.equal(second.dress.added[3].mount.host,1)
 assert.notEqual(second.items[1].group,second.items[0].group)
 await p.goto(cad)
 assert.deepEqual(await current(p),second)
})

const chooseMember=(p,id)=>p.click('#batchList input[value="'+id+'"]')
async function nestedSelection(t){
 const p=await openSelection(t)
 await chooseMember(p,'f0')
 await p.click('#batchJoin')
 await chooseMember(p,'f0')
 await p.click('#batchJoin')
 const a=await stored(p)
 assert.equal(a.items[0].group,2,await p.innerText('#batchStatus'))
 assert.deepEqual(a.dress.added.map(o=>[o.group,o.inside]),[[2,[1]],[2,[1]]])
 return p
}
test('P15 edit through two levels, preserve the tabletop link and release one level at a time',async t=>{
 const p=await nestedSelection(t)
 await p.click('#layerEnter')
 await chooseMember(p,'d+1')
 assert.equal(await p.locator('#batchList input:checked').count(),2)
 await p.click('#layerEnter')
 await chooseMember(p,'d+1')
 const start=await stored(p)
 await p.fill('#batchX','55')
 await p.click('#batchApply')
 const result=await stored(p)
 assert.equal(result.dress.added[1].x,start.dress.added[1].x+55,await p.innerText('#batchStatus'))
 assert.equal(result.dress.added[1].mount.host,0)
 assert.deepEqual(result.dress.added[0],start.dress.added[0])
 await p.click('#layerBack');await p.click('#layerBack')
 await p.click('#batchSplit')
 const split=await stored(p)
 assert.equal(split.items[0].group,undefined)
 assert.deepEqual(split.dress.added.map(d=>d.group),[1,1])
 await p.click('#batchUndo')
 await p.goto(cad)
 assert.deepEqual(await current(p),result)
})
test('P15 uniform scale follows the support once and out-of-range scale rolls back every item',async t=>{
 const p=await nestedSelection(t)
 const base=await stored(p)
 await p.fill('#batchScale','80')
 await p.click('#applyScale')
 const data=await stored(p)
 assert.equal(data.dress.added[0].scale,.8,await p.innerText('#batchStatus'))
 assert.equal(data.dress.added[1].z,316)
 assert.equal(data.dress.added[0].x,data.items[0].x-34)
 assert.deepEqual(data.dress.added[1].inside,[1])
 await p.fill('#batchScale','500')
 await p.click('#applyScale')
 assert.ok(await p.locator('#batchStatus[data-error]').count())
 assert.deepEqual(await stored(p),data)
 await p.click('#batchUndo')
 assert.deepEqual(await stored(p),base)
})
test('P15 named model in a different plan remaps nested groups and hosts, blocked insert and undo leave no ghosts',async t=>{
 const p=await nestedSelection(t)
 const a=await stored(p)
 await p.click('#toolShelf')
 await p.fill('#modelName','阅读角')
 await p.click('#saveModel')
 assert.match(await p.innerText('#models'),/阅读角/,await p.innerText('#batchStatus'))
 await p.click('#batchDone')
 await duplicate(p,'新客厅')
 await p.reload()
 await p.click('#editDrag');await p.click('#batchWalk');await p.click('#toolShelf')
 const b=await p.locator('#batchMap').boundingBox()
 const place=async x=>{
  await p.click('#placeModel')
  await p.mouse.click(b.x+b.width*(x+200)/14400,b.y+b.height*(10600-3350)/10800)
 }
 await place(8517)
 assert.ok(await p.locator('#batchStatus[data-error]').count())
 assert.deepEqual((await stored(p)).plans[1].data,a)
 await place(9800)
 const data=await stored(p),second=data.plans[1].data
 assert.equal(second.items.length,2,await p.innerText('#batchStatus'))
 assert.deepEqual(data.plans[0].data,a)
 assert.notEqual(second.items[1].group,2)
 assert.deepEqual(second.dress.added.slice(2).map(q=>q.mount.host),[1,1])
 assert.notEqual(second.dress.added[2].inside[0],1)
 assert.equal(second.dress.added[2].inside[0],second.dress.added[3].inside[0])
 await p.click('#batchUndo')
 assert.deepEqual((await stored(p)).plans[1].data,a)
 await p.click('#batchRedo')
 p.once('dialog',d=>d.accept())
 await p.click('#dropModel')
 await p.reload()
 assert.deepEqual(await current(p),second)
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('tianqiong.floor2.models.v1'))),[])
})
async function layoutSelection(t){
 const p=await open(t)
 await p.evaluate(()=>{
  items=[]
  dress.added=[['书籍',7350,3170,30],['艺术摆件',7850,3550,0],['台灯',9290,4100,0]].map(([type,x,y,angle])=>({type,x,y,angle,z:0,power:100,mount:{kind:'floor'}}))
  palette(theme)
 })
 await p.click('#editDrag');await p.click('#batchWalk')
 for(const id of ['d+0','d+1','d+2'])await chooseMember(p,id)
 await p.click('#toolLayout')
 return p
}
test('P15 align and distribute by projected bounds, overlapping alignment rejected atomically',async t=>{
 const p=await layoutSelection(t)
 await p.click('[data-align=ymid]')
 const flat=await stored(p)
 assert.ok(flat?.dress.added.every(o=>o.y===flat.dress.added[0].y),await p.innerText('#batchStatus'))
 await p.click('[data-align=xgap]')
 const data=await stored(p)
 const [l,m,r]=data.dress.added
 const width=270*Math.cos(Math.PI/6)+185*.5
 const last=await p.evaluate(()=>decorTypes['台灯'][0])
 assert.ok(Math.abs(m.x-l.x-width/2-(r.x-m.x-last/2))<.01,await p.innerText('#batchStatus'))
 await p.click('[data-align=xmin]')
 assert.ok(await p.locator('#batchStatus[data-error]').count())
 assert.deepEqual(await current(p),data)
 await p.click('#batchUndo')
 assert.deepEqual(await stored(p),flat)
})
test('P15 nested subgroup alignment retains relative position and group copy creates distinct paths',async t=>{
 const p=await layoutSelection(t)
 await chooseMember(p,'d+2')
 await p.click('#batchJoin')
 await chooseMember(p,'d+2')
 await p.click('[data-align=ymin]')
 const scene=await stored(p),[a,b,c]=scene.dress.added
 assert.equal(b.y-a.y,380)
 assert.ok(c.y<3400,await p.innerText('#batchStatus'))
 await p.click('#batchJoin')
 await p.click('#toolMove')
 await p.fill('#batchY','1150')
 await p.click('#batchCopy')
 const copy=(await stored(p)).dress.added
 assert.equal(copy.length,6,await p.innerText('#batchStatus'))
 assert.equal(new Set([copy[0].group,copy[0].inside[0],copy[3].group,copy[3].inside[0]]).size,4)
 assert.equal(copy[4].inside[0],copy[3].inside[0])
 assert.equal(copy[5].inside,undefined)
})
test('P15 reject cyclic, non-array and multi-parent group paths and preserve damaged local libraries',async t=>{
 const p=await openSelection(t)
 assert.deepEqual(await p.evaluate(()=>{
  const v=snapshot(),a=v.items[0],b=v.dress.added[0]
  a.group=5;a.inside=[5]
  const loop=validPlan(v)
  a.inside='1'
  const invalid=validPlan(v)
  a.inside=[2];b.group=7;b.inside=[2]
  localStorage.setItem('tianqiong.floor2.models.v1','{')
  return [loop,invalid,validPlan(v)]
 }),[false,false,false])
 await p.click('#toolShelf')
 await p.fill('#modelName','测试')
 await p.click('#saveModel')
 assert.ok(await p.locator('#batchStatus[data-error]').count())
 assert.equal(await p.evaluate(()=>localStorage.getItem('tianqiong.floor2.models.v1')),'{')
})
test('P15 focused drag uses the zoomed scale, individual light power and tint stay inside the assembly',async t=>{
 const p=await openSelection(t)
 await p.click('#batchJoin')
 await p.click('#layerEnter')
 await chooseMember(p,'d+1')
 await p.fill('#memberPower','48')
 await p.click('#memberApply')
 const start=await stored(p)
 assert.equal(start.dress.added[1].power,48)
 const point=await p.locator('#batchMap').evaluate((canvas,lamp)=>{
  const r=canvas.getBoundingClientRect(),m=canvas.getContext('2d').getTransform()
  return [r.x+(lamp.x*m.a+m.e)*r.width/canvas.width,r.y+(lamp.y*m.d+m.f)*r.height/canvas.height,m.a*r.width/canvas.width]
 },start.dress.added[1])
 assert.ok(point[2]>.12)
 await p.mouse.move(point[0],point[1])
 await p.mouse.down();await p.mouse.move(point[0]+45*point[2],point[1],{steps:4});await p.mouse.up()
 const moved=await stored(p)
 assert.ok(Math.abs(moved.dress.added[1].x-start.dress.added[1].x-45)<4,await p.innerText('#batchStatus'))
 assert.deepEqual(moved.items,start.items)
 await p.click('#batchClear')
 await chooseMember(p,'f0')
 await p.fill('#memberColor','#417065')
 await p.click('#memberApply')
 await p.reload()
 const saved=await current(p)
 assert.equal(saved.items[0].tint,'#417065')
 assert.equal(saved.items[0].group,saved.dress.added[1].group)
 assert.deepEqual(saved.dress.added,moved.dress.added)
})
test('P15 uniform resize keeps wall-mounted art flush with its wall, including after reload',async t=>{
 const p=await open(t,'window.fitArt=fitOrnament')
 await p.evaluate(()=>{
  items=[]
  shell.walls={'墙体/隔墙1':[7400,5540,0,9400,5640,2400]}
  palette(theme)
  for(const x of [7950,8850]){
   const art={type:'装饰画',x,y:5700,z:1100,angle:0,power:100}
   const fit=window.fitArt(art,null,'wall')
   if(fit.issue)throw Error(fit.issue)
   dress.added.push(art)
  }
  palette(theme)
 })
 await p.click('#editDrag');await p.click('#batchWalk')
 await chooseMember(p,'d+0');await chooseMember(p,'d+1')
 await p.click('#batchJoin')
 await p.fill('#batchScale','80');await p.click('#applyScale')
 const data=await stored(p)
 const [a,b]=data.dress.added
 assert.equal(a.scale,.8,await p.innerText('#batchStatus'))
 assert.equal(a.mount.kind,'wall')
 assert.equal(b.mount.name,'隔墙1')
 assert.equal(b.x-a.x,720)
 assert.ok(Math.abs(a.y-5640-21*.8)<.001)
 await p.reload()
 assert.deepEqual(await current(p),data)
})
test('P15 auto-insert model searches for free space and preserves the library after undo',async t=>{
 const p=await openSelection(t)
 await p.click('#batchJoin')
 await p.click('#toolShelf')
 await p.fill('#modelName','可复用茶几')
 await p.click('#saveModel')
 const base=await stored(p)
 await p.click('#autoModel')
 const data=await stored(p)
 assert.equal(data.items.length,2,await p.innerText('#batchStatus'))
 assert.equal(data.dress.added[3].mount.host,1)
 assert.notEqual(data.items[1].group,data.items[0].group)
 await p.click('#batchUndo')
 assert.deepEqual(await stored(p),base)
 await p.reload()
 await p.click('#editDrag');await p.click('#batchWalk');await p.click('#toolShelf')
 assert.equal(await p.inputValue('#models'),'可复用茶几')
 await p.click('#placeModel')
 await p.keyboard.press('Escape')
 assert.equal(await p.getAttribute('#placeModel','aria-pressed'),'false')
 assert.deepEqual(await stored(p),base)
})

test('P15 kitchen and bath fixtures move independently, preserve supported sinks, delete and undo across reload',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 assert.equal(await p.locator('#serviceList option').count(),16)
 await p.selectOption('#serviceList','洗衣机')
 const base=await stored(p)
 assert.ok(base.dress.services)
 const find=(plan,name)=>plan.items.find(q=>q.type===name)
 assert.equal(find(base,'厨房灶具').mount.name,'西橱柜')
 for(const type of ['厨房水槽','副槽','厨房灶具','主卫盆','公卫盆'])assert.equal(find(base,type).lift,885)
 await p.click('#moveRight')
 const moved=await stored(p)
 assert.equal(find(moved,'洗衣机').x,find(base,'洗衣机').x+10,await p.innerText('#editStatus'))
 const select=async name=>p.selectOption('#serviceList',String(base.items.indexOf(find(base,name))))
 await select('北橱柜')
 await p.click('#moveRight')
 const kitchen=await stored(p)
 for(const name of ['北橱柜','厨房水槽','副槽'])
  assert.equal(find(kitchen,name).x,find(base,name).x+3,await p.innerText('#editStatus'))
 await p.click('#deletePiece')
 const reduced=await stored(p)
 assert.ok(!find(reduced,'北橱柜')&&!find(reduced,'厨房水槽')&&!find(reduced,'副槽'))
 assert.ok(find(reduced,'厨房灶具'))
 await p.click('#undoPiece')
 assert.deepEqual(await stored(p),kitchen)
 await select('主卫坐便器')
 await p.click('#deletePiece')
 const saved=await stored(p)
 assert.ok(!find(saved,'主卫坐便器'))
 assert.ok(find(saved,'主卫花洒'))
 await p.goto(cad)
 assert.deepEqual(await current(p),saved)
 assert.equal(await p.evaluate(()=>M.B.filter(b=>b[0]==='厨卫/主卫坐便器').length),0)
 assert.equal(await p.evaluate(()=>M.B.filter(b=>b[0]==='厨卫/主卫花洒').length),2)
 assert.ok(await p.evaluate(()=>validPlan(snapshot())))
})

test('P15 tap a standard basin in the walk, delete it alone and restore by undo',async t=>{
 const p=await open(t,'window.inspectSink=()=>{X=6348;Y=7820;Z=1400;yaw=0;pitch=-.5;paint(false)}')
 await p.evaluate(()=>window.inspectSink())
 await p.mouse.click(500,380)
 assert.equal(await p.innerText('#propTitle'),'厨房水槽')
 await p.click('#deleteService')
 const data=await stored(p)
 assert.ok(!data.items.some(o=>o.type==='厨房水槽'))
 assert.ok(data.items.some(o=>o.type==='副槽'))
 await p.click('#arrangeTour')
 await p.click('#undoPiece')
 assert.ok((await stored(p)).items.some(o=>o.type==='厨房水槽'))
})

test('P15 nested furniture paths survive v1 restore and collapse only at the selected level',async t=>{
 const p=await openSelection(t)
 await chooseMember(p,'d+0')
 await p.click('#batchJoin')
 await chooseMember(p,'d+0')
 await p.click('#batchJoin')
 const data=await stored(p)
 assert.deepEqual(data.items[0].inside,[1])
 await p.reload()
 assert.deepEqual(await current(p),data)
})

test('P16 CAD50–61 remove, restore and undo preserve adjacent segments and partial edits',async t=>{
 const p=await open(t)
 await shellSheet(p)
 const names=Array.from({length:12},(_,i)=>'墙体/CAD'+(50+i))
 await p.selectOption('#wallSelect',names[0])
 await p.click('#wallToggle')
 const partial=await stored(p)
 await p.click('#cadPreview')
 await p.click('#cadRemove')
 const all=await stored(p)
 assert.deepEqual(all.shell.removed,names,await p.innerText('#shellFeedback'))
 assert.equal(await p.isDisabled('#cadRemove'),true)
 await p.click('#shellUndo')
 assert.deepEqual(await stored(p),partial)
 await p.click('#cadRemove')
 await p.click('#cadRestore')
 assert.equal((await stored(p)).shell,undefined)
 await p.click('#shellUndo')
 await p.reload()
 assert.deepEqual(await current(p),all)
})

test('P16 a replacement preserves the equipment slot and can be reverted, a new sink sits on its counter',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.selectOption('#serviceList','主卫坐便器')
 const base=await stored(p),index=base.items.findIndex(o=>o.type==='主卫坐便器')
 await p.selectOption('#serviceCatalog','智米智能马桶 3S')
 await p.click('#replaceService')
 const after=await stored(p)
 assert.equal(after.items[index].type,'智米智能马桶 3S',await p.innerText('#editStatus'))
 assert.equal(after.items[index].r,1)
 assert.equal(after.items.length,base.items.length)
 await p.click('#undoPiece')
 assert.deepEqual(await stored(p),base)
 await p.selectOption('#serviceList',String(base.items.findIndex(o=>o.type==='厨房水槽')))
 await p.click('#deletePiece')
 await p.selectOption('#serviceCatalog','厨房水槽')
 await p.click('#addService')
 const added=await stored(p)
 assert.equal(added.items.at(-1).mount?.name,'北橱柜',await p.innerText('#editStatus'))
 assert.equal(added.items.at(-1).lift,885)
 await p.reload()
 assert.deepEqual(await current(p),added)
})

test('P16 pipe diameter, outlet rotation and margins persist, respond to moving the washer and support undo',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.selectOption('#serviceList','洗衣机')
 await p.click('#openUtilities')
 const set=async data=>{for(const [key,value] of Object.entries(data))await p.fill('#net_'+key,String(value))}
 await set({x:3780,y:600,z:100,x2:3780,y2:600,z2:850,dia:60})
 await p.click('#netApply')
 await p.click('#netNew')
 await p.selectOption('#netType','插座')
 await set({x:4100,y:590,z:420,w:120,h:90,d:30,angle:35})
 await p.click('#netApply')
 await set({front:630,side:5,back:10,top:20})
 await p.click('#netSet')
 const saved=await stored(p)
 assert.equal(saved.dress.install.front,630)
 assert.equal(saved.dress.utilities[1].angle,35)
 await p.click('#netClose')
 assert.match(await p.innerText('#fitNotice'),/上水 #1 相交.*插座 #2 被遮挡/)
 await p.click('#moveRight')
 assert.doesNotMatch(await p.innerText('#fitNotice'),/上水/)
 assert.match(await p.innerText('#fitNotice'),/插座/)
 await p.click('#openUtilities')
 await set({side:12})
 assert.match(await p.innerText('#netWarnings'),/洗衣机.*上水 #1 占用余量/)
 await set({side:5})
 await p.click('#netDelete')
 await p.click('#netClose')
 assert.equal((await stored(p)).dress.utilities.length,1)
 await p.click('#undoPiece')
 await p.click('#undoPiece')
 await p.reload()
 assert.deepEqual(await current(p),saved)
})

test('P16 malformed networks rejected and finite diagonal lines checked at their actual height',async t=>{
 const p=await open(t,'window.pipeTest=lineHit')
 assert.deepEqual(await p.evaluate(()=>{
  const plan=snapshot(),o={x:0,y:0,r:.5}
  const u={type:'燃气',x:-900,y:0,z:0,x2:900,y2:0,z2:1500,dia:30}
  const valid=v=>validPlan({...plan,dress:{overrides:{},added:[],utilities:[v]}})
  return [valid(u),valid({...u,dia:0}),valid({...u,type:'插座'}),valid({...u,x:Infinity}),
   window.pipeTest(u,o,300,200,400,600),window.pipeTest({...u,z2:0},o,300,200,400,600)]
 }),[true,false,false,false,true,false])
})

test('P16 a point-only plan keeps CAD fixtures lazy, map endpoints and edits remain local to a named copy',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.click('#openUtilities')
 await p.selectOption('#netType','排污')
 const box=await p.locator('#netMap').boundingBox()
 await p.mouse.click(box.x+box.width*.25,box.y+box.height*.25)
 await p.mouse.click(box.x+box.width*.5,box.y+box.height*.5)
 await p.click('#netApply')
 const first=await stored(p)
 assert.equal(first.dress.services,undefined)
 const [line]=first.dress.utilities
 assert.ok(Math.abs(line.x-3400)<30&&Math.abs(line.y-7900)<30)
 assert.ok(Math.abs(line.x2-7000)<30&&Math.abs(line.y2-5200)<30)
 await p.click('#netClose')
 await p.click('#finishEdit')
 await duplicate(p,'改管')
 await p.click('#arrangeTour')
 await p.click('#openUtilities')
 await p.selectOption('#netType','开关')
 await p.fill('#net_w','170')
 await p.click('#netApply')
 const library=await stored(p)
 assert.deepEqual(library.plans[0].data,first)
 const [plate]=library.plans[1].data.dress.utilities
 assert.equal(plate.type,'开关')
 assert.equal(plate.w,170)
 assert.equal(plate.dia,undefined)
 await p.goto(cad)
 assert.deepEqual(await current(p),library.plans[1].data)
})

test('P16 incompatible replacements preserve the original countertop and plumbing, washer can be added again',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.selectOption('#serviceList','北橱柜')
 const base=await stored(p)
 await p.selectOption('#serviceCatalog','厨房水槽')
 await p.click('#replaceService')
 assert.deepEqual(await current(p),base)
 assert.match(await p.innerText('#editStatus'),/分别替换/)
 const index=base.items.findIndex(o=>o.type==='洗衣机')
 await p.selectOption('#serviceList',String(index))
 await p.click('#deletePiece')
 await p.selectOption('#serviceCatalog','洗衣机')
 await p.click('#addService')
 const items=(await stored(p)).items
 assert.equal(items.length,base.items.length)
 const washer=items.at(-1)
 assert.equal(washer.type,'洗衣机')
 assert.equal(washer.x,base.items[index].x)
 assert.equal(washer.y,base.items[index].y)
})

test('P17 direct drawing, translating, snapping and continuing routes persist across entry points',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.click('#openUtilities')
 await p.selectOption('#netType','电线')
 const box=await p.locator('#netMap').boundingBox()
 const point=(x,y)=>[box.x+x*box.width,box.y+y*box.height]
 const drag=async(a,b)=>{
  await p.mouse.move(...point(...a));await p.mouse.down()
  await p.mouse.move(...point(...b),{steps:4});await p.mouse.up()
 }
 await drag([.25,.4],[.6,.4])
 const initial=(await stored(p)).dress.utilities[0]
 assert.equal(initial.type,'电线')
 await drag([.4,.4],[.4,.6])
 const u=(await stored(p)).dress.utilities[0]
 assert.ok(Math.abs(u.y-initial.y+2160)<45)
 assert.equal(u.y2-u.y,initial.y2-initial.y)
 await drag([.6,.6],[.7,.6])
 const edited=(await stored(p)).dress.utilities[0]
 assert.ok(Math.abs(edited.x2-9880)<45)
 await p.click('#netNext')
 await p.mouse.click(...point(.7,.83))
 const saved=await stored(p)
 const second=saved.dress.utilities[1]
 assert.deepEqual([second.x,second.y,second.z],[edited.x2,edited.y2,edited.z2])
 await p.goto(cad)
 assert.deepEqual(await current(p),saved)
})

test('P17 perspective drawing and moving at height roundtrip with camera and plan',async t=>{
 const p=await open(t,'window.projectNet=projectNet')
 await p.click('#more');await p.click('#netWalk');await p.click('#netDown')
 await p.fill('#net_z2','350')
 const drag=async(x,y,a,b)=>{
  const r=await p.locator('#netMap').boundingBox()
  await p.mouse.move(r.x+x*r.width,r.y+y*r.height)
  await p.mouse.down();await p.mouse.move(r.x+a*r.width,r.y+b*r.height,{steps:3});await p.mouse.up()
 }
 const screen=()=>p.evaluate(()=>{
  const u=dress.utilities[0],c=document.getElementById('netMap')
  return [window.projectNet([u.x,u.y,u.z]),window.projectNet([u.x2,u.y2,u.z2])].map(([x,y])=>[x/c.width,y/c.height])
 })
 await drag(.25,.54,.69,.54)
 const [a,b]=await screen()
 assert.ok(Math.abs(a[0]-.25)<.01&&Math.abs(b[0]-.69)<.01)
 await drag(.69,.54,.74,.81)
 assert.ok(Math.abs((await screen())[1][1]-.81)<.01)
 await p.click('#netScene')
 assert.equal(await p.getAttribute('#netScene','aria-pressed'),'false')
 await p.click('#netClose')
 const saved=await stored(p)
 await p.reload()
 assert.deepEqual(await current(p),saved)
})

test('P17 socket stays fixed as its appliance moves, reconnect, invalid hosts and undo',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour')
 await p.selectOption('#serviceList','洗衣机')
 const host=await p.inputValue('#pieceList')
 await p.click('#openUtilities')
 await p.selectOption('#netType','插座')
 await p.selectOption('#netHost',host)
 await p.click('#netJoin');await p.click('#netApply')
 const first=(await stored(p)).dress.utilities[0]
 assert.equal(first.link.name,'洗衣机')
 assert.equal(await p.evaluate(()=>{const d=snapshot();d.dress.utilities[0].link.host=199;return validPlan(d)}),false)
 await p.reload()
 await p.click('#arrangeTour')
 await p.selectOption('#serviceList',host)
 await p.click('#moveRight')
 assert.match(await p.innerText('#fitNotice'),/接口偏离/)
 assert.deepEqual((await stored(p)).dress.utilities[0],first)
 await p.click('#openUtilities')
 await p.click('#netJoin');await p.click('#netApply')
 assert.notEqual((await stored(p)).dress.utilities[0].x,first.x)
 await p.click('#netClose')
 await p.click('#deletePiece')
 assert.equal((await stored(p)).dress.utilities[0].link,undefined)
 await p.click('#undoPiece')
 assert.deepEqual((await stored(p)).dress.utilities[0].link,first.link)
})

test('P17 pipe checks distinguish risers, crossed pipes, separated elevations and sockets',async t=>{
 const p=await open(t,'window.routes=routeChecks')
 const checks=await p.evaluate(()=>{
  const a={type:'电线',x:0,y:500,z:350,x2:900,y2:500,z2:350,dia:20}
  const b={type:'燃气',x:300,y:0,z:350,x2:300,y2:700,z2:350,dia:20}
  const plate={type:'插座',x:900,y:500,z:350,w:86,d:20,h:86,angle:0}
  return [[a,b],[a,{...b,z:430,z2:430}],[a,{...b,y:500,y2:500,z:200,z2:500}],[a,plate],
   [a,{...a,x:900,x2:1200,dia:30}],[{...b,type:'下水',z2:600}]].map(lines=>window.routes(lines).map(q=>q.text).join(' '))
 })
 assert.match(checks[0],/管身相交/)
 assert.doesNotMatch(checks[1],/管身相交/)
 assert.match(checks[2],/管身相交/)
 assert.match(checks[3],/起点 未接续/)
 assert.match(checks[4],/外径不同/)
 assert.match(checks[5],/复核排水方向/)
})

test('P17 a continuous wall run stops at gaps, accepts rotated walls and supports partial removal and undo',async t=>{
 const p=await open(t,'window.run=continuousWalls')
 assert.deepEqual(await p.evaluate(()=>{
  const map=new Map([0,1,3].map(i=>{
   const x=i*500/Math.sqrt(2)
   return [''+i,[''+i,x,x,0,x+500,x+120,2800]]
  }))
  return window.run('0',map,{0:45,1:45,3:45})
 }),['0','1'])
 await shellSheet(p)
 await p.selectOption('#wallSelect','墙体/CAD53')
 await p.click('#autoRun summary')
 const list=await p.locator('#runList input').evaluateAll(nodes=>nodes.map(x=>x.value))
 assert.ok(list.includes('墙体/CAD50')&&list.includes('墙体/CAD61'))
 await p.uncheck('#runList input[value="墙体/CAD51"]')
 await p.click('#runRemove')
 const saved=await stored(p)
 assert.deepEqual(saved?.shell?.removed,list.filter(x=>x!=='墙体/CAD51'),await p.innerText('#shellFeedback'))
 await p.click('#shellUndo')
 assert.equal((await stored(p)).shell,undefined)
})

test('P17 reference dimensions, desk pair, fridge colour and vanity presets survive reload',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.selectOption('#zone','-1')
 for(const type of ['浪森昼光 Ultra 3.0 学习桌','海尔 617L 十字对开冰箱','多瑞 R30 洗漱台与镜柜']){
  await p.selectOption('#pieceType',type)
  if(type.startsWith('浪'))await p.selectOption('#seriesSize','1')
  if(type.startsWith('海'))await p.selectOption('#fridgeTone','#f4f5f3')
  if(type.startsWith('多'))assert.equal(await p.locator('#seriesSize option').count(),7)
  await p.click('#addPiece')
  assert.ok(await p.evaluate(type=>items.some(o=>o.type===type),type),await p.innerText('#editStatus'))
 }
 const saved=await stored(p)
 await p.reload()
 assert.deepEqual(await current(p),saved)
 const [desk,chair,fridge,vanity]=await p.evaluate(()=>items.slice(-4).map(o=>[dimensions(o),o.group||0,o.tint]))
 assert.deepEqual(desk[0],[1200,650,1590]);assert.ok(desk[1]&&desk[1]===chair[1])
 assert.deepEqual(chair[0],[600,680,890])
 assert.deepEqual(fridge,[[905,594,1925],0,'#f4f5f3'])
 assert.deepEqual(vanity[0],[910,500,2000])
})

test('P17 batch height, invalid translation, undo and one-step restoration keep a complete run',async t=>{
 const p=await open(t)
 await shellSheet(p)
 await p.selectOption('#wallSelect','墙体/CAD50')
 await p.click('#autoRun summary')
 const selected=await p.locator('#runList input').evaluateAll(nodes=>nodes.map(n=>n.value))
 await p.fill('#runH','2450')
 await p.click('#runForm button')
 const saved=await stored(p)
 assert.ok(selected.length>=12&&selected.every(n=>saved?.shell?.walls?.[n]?.[5]===2450),await p.innerText('#shellFeedback'))
 await p.fill('#runX','3000')
 await p.click('#runForm button')
 assert.deepEqual(await stored(p),saved)
 await p.click('#runRemove')
 assert.equal((await stored(p)).shell.removed.length,selected.length)
 await p.click('#runRestore')
 assert.deepEqual(await stored(p),saved)
 await p.click('#shellUndo')
 assert.equal((await stored(p)).shell.removed.length,selected.length)
})

test('P17 linked pipe follows the fixture coordinate system while the route stays put',async t=>{
 const p=await open(t,'window.pipeAnchor={joint,equipmentLink,removeHost}')
 await p.click('#arrangeTour')
 await p.click('#openUtilities')
 await p.click('#netServices')
 await p.selectOption('#netHost',await p.evaluate(()=>String(items.findIndex(o=>o.type==='洗衣机'))))
 await p.click('#netJoin');await p.click('#netApply')
 assert.equal((await stored(p)).dress.utilities[0].link.end,1)
 assert.deepEqual(await p.evaluate(()=>{
  const {joint,removeHost}=window.pipeAnchor
  const u=dress.utilities[0],host=items[u.link.host]
  const a=joint(u)
  host.r+=1;host.size=dimensions(host).map(n=>n*.8)
  const b=joint(u)
  removeHost(items[0])
  return [a.gap<=1,b.gap>1,JSON.stringify(a.point)===JSON.stringify(b.point),items[u.link.host]===host,validPlan(snapshot())]
 }),[true,true,true,true,true])
})

test('P18 automatic turns, branch connection, deletion and takeoff in both views',async t=>{
 const p=await open(t,'window.pipes={branchPoint,takeoff,terminal}')
 await p.click('#netQuick')
 assert.equal(await p.getAttribute('#netScene','aria-pressed'),'true')
 await p.click('#netScene')
 for(const [k,v] of Object.entries({x:8000,y:4420,z:2100,x2:9400,y2:5520,z2:2100}))await p.fill('#net_'+k,String(v))
 await p.click('#netAutoNow')
 const first=(await stored(p)).dress.utilities[0]
 assert.ok(first.auto&&first.via.length>=1)
 await p.click('#netBranch')
 await p.fill('#net_x2','8550');await p.fill('#net_y2','5890');await p.click('#netApply')
 const saved=await stored(p)
 assert.equal(saved.dress.utilities[1].parent,0)
 assert.equal(await p.evaluate(()=>{
  const [a,b]=dress.utilities,{branchPoint,terminal}=window.pipes
  return JSON.stringify(branchPoint(a,terminal(b,1)))===JSON.stringify(terminal(b,0))
 }),true)
 await p.click('#netTotal')
 assert.match(await p.innerText('#netBill'),/上水/)
 const download=p.waitForEvent('download')
 await p.click('#netCSV')
 assert.match(fs.readFileSync(await (await download).path(),'utf8'),/三通/)
 await p.click('#billClose')
 await p.selectOption('#netList','0');await p.click('#netDelete')
 assert.equal((await stored(p)).dress.utilities[0].parent,undefined)
 await p.click('#netUndo')
 assert.deepEqual(await stored(p),saved)
 await p.reload()
 assert.deepEqual(await current(p),saved)
})

test('P18 wall and floor channels have measurable depth and never mutate the original shell',async t=>{
 const p=await open(t,'window.tally=takeoff;window.cutFaces=()=>mesh.filter(f=>f.channel).map(f=>f[0])')
 await p.click('#arrangeTour');await p.click('#openUtilities')
 for(const [k,v] of Object.entries({x:8000,y:4420,x2:9400,y2:5520}))await p.fill('#net_'+k,String(v))
 await p.selectOption('#groove','floor')
 await p.fill('#grooveDepth','40')
 await p.click('#netApply')
 const floor=(await stored(p)).dress.utilities[0]
 assert.ok(floor.track.points.every(q=>q[2]===-20))
 const bill=await p.evaluate(()=>window.tally(dress.utilities)[0])
 assert.ok(bill.floor>=2500)
 assert.equal(bill.volume,bill.floor*45*40/1e6)
 await p.click('#netScene')
 assert.ok(await p.evaluate(()=>window.cutFaces().some(face=>face.every(q=>Math.abs(q[2]+40)<.01))))
 await p.click('#netScene')
 await p.selectOption('#groove','wall')
 await p.fill('#grooveWidth','15')
 await p.click('#netClose')
 const saved=await stored(p)
 assert.match(saved.dress.utilities[0].track.wall,/墙体/)
 assert.equal(saved.shell,undefined)
 await p.reload()
 assert.deepEqual(await current(p),saved)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 assert.match(await p.innerText('#netWarnings'),/槽尺寸小于管径/)
 await p.click('#netScene')
 assert.ok(await p.evaluate(()=>window.cutFaces().length>=3))
 await p.click('#netDelete')
 assert.equal(await p.evaluate(()=>window.cutFaces().length),0)
})

test('P18 auto link replans after appliance movement and undo restores the whole network',async t=>{
 const p=await open(t,'window.anchor=joint')
 await p.click('#arrangeTour')
 await p.selectOption('#serviceList','洗衣机')
 const host=await p.inputValue('#pieceList')
 await p.click('#openUtilities')
 await p.fill('#net_x','4400')
 await p.selectOption('#netHost',host)
 await p.click('#netAutoNow')
 await p.click('#netClose')
 const first=await stored(p)
 await p.click('#moveRight')
 const moved=await stored(p)
 assert.notEqual(first.dress.utilities[0].x2,moved.dress.utilities[0].x2)
 assert.ok(await p.evaluate(()=>window.anchor(dress.utilities[0]).gap<=1))
 await p.click('#undoPiece')
 assert.deepEqual(await stored(p),first)
 await p.click('#redoPiece')
 await p.reload()
 assert.deepEqual(await current(p),moved)
})

test('P18 vanity and desk lights are independent and retain their levels on reload',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.selectOption('#zone','-1')
 for(const type of ['多瑞 R30 洗漱台与镜柜','浪森昼光 Ultra 3.0 学习桌']){
  await p.selectOption('#pieceType',type);await p.click('#addPiece')
  const pos=await p.evaluate(type=>items.findIndex(o=>o.type===type),type)
  await p.selectOption('#pieceList',String(pos))
  if(type.startsWith('多'))await p.click('#boardStrip button')
  else await p.locator('#boardStrip input').press('ArrowLeft')
 }
 const saved=await stored(p)
 assert.deepEqual(saved.items.filter(o=>o.strip!=null).map(o=>o.strip),[0,74])
 await p.reload()
 assert.deepEqual(await current(p),saved)
 assert.equal(await p.evaluate(()=>lamps.filter(l=>l[5]===3).length),2)
})

test('P18 input validation, fittings and connection counts',async t=>{
 const p=await open(t,'window.counts=takeoff')
 const [checks,row]=await p.evaluate(()=>{
  const u={auto:true,type:'电线',x:300,y:500,z:350,x2:900,y2:500,z2:350,dia:20}
  const lines=[u,{...u,x:900,x2:1200},{...u,x:600,x2:600,y2:800,parent:0}]
  return [[lines,[{...u,parent:0}],[{...u,via:[[1,2,Infinity]]}],[u,{...u,type:'上水',parent:0}],
   [{...u,groove:{kind:'wall',w:0,d:40}}]].map(utilities=>validUtilities({utilities})),window.counts(lines)[0]]
 })
 assert.deepEqual(checks,[true,false,false,false,false])
 assert.deepEqual([row.tee,row.join,row.bends,row.length],[1,1,0,1200])
})


test('P18 equipment shortcut connects a wire to a socket and follows a relocated supply',async t=>{
 const p=await open(t,'window.openUnit=()=>inspect(items.find(x=>x.type.includes("冰箱")))')
 await p.click('#arrangeTour');await p.selectOption('#zone','-1')
 await p.selectOption('#pieceType','海尔 617L 十字对开冰箱')
 await p.click('#addPiece')
 await p.click('#openUtilities')
 await p.selectOption('#netType','插座')
 await p.fill('#net_x','5340')
 await p.click('#netClose')
 await p.reload()
 await p.evaluate(()=>window.openUnit())
 await p.click('#netFromPiece')
 assert.equal(await p.inputValue('#netType'),'电线')
 assert.ok(await p.isChecked('#netAuto'))
 await p.click('#netClose')
 const initial=(await stored(p)).dress.utilities
 assert.equal(initial[1].parent,0)
 assert.equal(initial[1].x,5340)
 assert.equal(initial[1].link.name,'海尔 617L 十字对开冰箱')
 await p.click('#netQuick')
 await p.fill('#net_x','5790');await p.click('#netApply')
 const moved=(await stored(p)).dress.utilities
 assert.equal(moved[1].x,5790)
 assert.equal(moved[1].x2,initial[1].x2)
 await p.selectOption('#netList','1')
 await p.click('#netDetach');await p.click('#netClose')
 assert.equal((await stored(p)).dress.utilities[1].parent,undefined)
})

test('P18 detours round an obstruction and returns to the short route once clear',async t=>{
 const p=await open(t,'window.choosePath=autoPath')
 const routes=await p.evaluate(()=>{
  const u={auto:true,type:'燃气',dia:25,x:7800,y:5330,z:650,x2:9100,y2:5330,z2:650}
  const block=[['',8250,5130,0,8650,5530,1000],{x:8450,y:5330,r:0},400,400]
  return [[block],[]].map(blocks=>window.choosePath(u,{blocks,walls:[]},[]))
 })
 assert.equal(routes[0].length,4)
 assert.ok(Math.abs(routes[0][1][1]-5330)>212)
 assert.equal(routes[1].length,2)
})

test('P18 a crossing can change elevation while a buried run stays in its slot',async t=>{
 const p=await open(t,'window.planTest={autoPath,pipeDistance}')
 const result=await p.evaluate(()=>{
  const {autoPath,pipeDistance}=window.planTest
  const fixed={type:'上水',x:8200,y:4700,z:650,x2:8200,y2:6150,z2:650,dia:40}
  const run={type:'电线',auto:true,dia:25,x:7800,y:5330,z:650,x2:9100,y2:5330,z2:650}
  const solve=()=>autoPath(run,{blocks:[],walls:[]},[fixed])
  const route=solve()
  const gap=pipeDistance({...run,via:route.slice(1,-1)},fixed)
  run.groove={kind:'floor',w:55,d:60}
  solve()
  return [route.length,gap,run.track.points]
 })
 assert.equal(result[0],4)
 assert.ok(result[1]>32.5)
 assert.deepEqual(result[2],[[7800,5330,-30],[9100,5330,-30]])
})

test('P19 prefers an opening, flags an explicit crossing and detours around a cabinet',async t=>{
 const p=await open(t,'window.grid={acrossRooms,crossingPoints,lineHit}')
 const [openRoute,shortcut,cabinet]=await p.evaluate(()=>{
  const {acrossRooms,crossingPoints,lineHit}=window.grid
  const box=[['墙体/试验',8400,4400,0,8500,6200,2600],{x:8450,y:5300,r:0},100,1800]
  return ['open','cross','object'].map(mode=>{
   const u={type:'上水',auto:true,mode:mode==='object'?'cross':mode,dia:20,x:7800,y:5330,z:600,x2:9100,y2:5330,z2:600}
   if(mode==='object')box[0][0]='柜体'
   const walls=mode==='object'?[]:[box]
   const result=acrossRooms(u,{walls,blocks:[box]},[])
   u.via=result.slice(1,-1)
   return [result.length,crossingPoints(u,walls).length,lineHit(u,box[1],100,1800,2600,0)]
  })
 })
 assert.equal(openRoute[1],0)
 assert.deepEqual(shortcut,[2,1,true])
 assert.equal(cabinet[2],false)
})

test('P19 runs around a corner and splits wall and floor takeoff without bridging a wall gap',async t=>{
 const p=await open(t,'window.chain={acrossRooms,takeoff,channels}')
 const data=await p.evaluate(()=>{
  const {acrossRooms,takeoff,channels}=window.chain
  const a=['墙体/A',7800,5000,0,8500,5100,2800],b=['墙体/B',8400,5000,0,8500,6000,2800]
  const walls=[[a,{},700,100],[b,{},100,1000]]
  return ['wall','mixed','gap'].map(kind=>{
   if(kind==='gap')a[4]=8200
   const u={type:'上水',auto:true,mode:'open',dia:20,x:7900,y:5150,z:600,x2:8350,y2:5900,z2:600,
    groove:{kind:kind==='gap'?'wall':kind,w:45,d:40}}
   u.via=acrossRooms(u,{walls,blocks:[]},[]).slice(1,-1)
   return [channels(u),takeoff([u])[0],validUtilities({utilities:[u]})]
  })
 })
 const [[parts,wall,valid],[mixed,row,ok],[gap]]=data
 assert.ok(valid&&ok)
 assert.equal(parts.length,2)
 assert.deepEqual(parts[0].points.at(-1),parts[1].points[0])
 assert.equal(wall.wall,(8420-7900)+(5900-5080))
 assert.equal(mixed.length,3)
 assert.equal(row.wall,1200)
 assert.ok(row.floor>0)
 assert.equal(gap.length,1)
 assert.equal(gap[0].partial,true)
})

test('P19 per-mille fall follows the horizontal route and warns when a floor channel is too shallow',async t=>{
 const p=await open(t,'window.fall={planNetwork,runLength,pipePoints,routeChecks}')
 const [a,b,checks]=await p.evaluate(()=>{
  const {planNetwork,runLength,pipePoints,routeChecks}=window.fall
  const u={type:'下水',auto:true,mode:'open',slope:20,dia:25,x:7800,y:5330,z:600,x2:9100,y2:5330,z2:600}
  planNetwork([u])
  const expected=runLength(pipePoints(u))*.02,actual=u.z-u.z2
  u.groove={kind:'floor',w:50,d:40}
  planNetwork([u])
  return [expected,actual,routeChecks([u]).map(t=>t.text)]
 })
 assert.ok(a>=26&&Math.abs(a-b)<.001)
 assert.match(checks.join(' '),/坡降超出槽深/)
})

test('P19 circuit selectors isolate supplies, reject damaged imports and aggregate wire by core count',async t=>{
 const p=await open(t,'window.estimate={materials,takeoff}')
 const [checks,rows]=await p.evaluate(()=>{
  const {materials,takeoff}=window.estimate
  const a={type:'电线',auto:true,mode:'open',circuit:'厨房',cores:3,dia:20,x:7800,y:5330,z:600,x2:8800,y2:5330,z2:600}
  const b={...a,circuit:'照明',cores:2}
  return [[{utilities:[a,b]},{utilities:[a,{...b,parent:0}]},{utilities:[{...a,slope:5}]},{utilities:[{...a,cores:0}]},
   {utilities:[{...a,circuit:'=bad'}]},{prices:{材料:-1}},{utilities:[{...a,moreTracks:[{}]}]}].map(validUtilities),materials(takeoff([a,b]))]
 })
 assert.deepEqual(checks,[true,false,false,false,false,false,false])
 assert.deepEqual(rows,[{name:'导线 · 电线 Ø20',quantity:5,unit:'m'}])
})

test('P19 circuit, cost and grade persist locally and appear in the CSV',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 await p.selectOption('#netType','电线')
 assert.equal(await p.isVisible('#netSlope'),false)
 await p.fill('#netCircuit','书房')
 await p.fill('#netCores','3')
 await p.fill('#net_x','7000');await p.fill('#net_x2','8000')
 await p.click('#netApply');await p.click('#netTotal')
 const price=p.locator('#priceTable input').first()
 await price.fill('2.5');await price.blur()
 assert.match(await p.innerText('#billCost'),/7.50/)
 const download=p.waitForEvent('download')
 await p.click('#netCSV')
 const csv=fs.readFileSync(await (await download).path(),'utf8')
 assert.match(csv,/书房/)
 assert.match(csv,/3.000 m,2.5,7.50/)
 await p.click('#billClose');await p.click('#netNew')
 await p.selectOption('#netType','下水')
 assert.equal(await p.isVisible('#netCircuit'),false)
 await p.fill('#net_x2','7600');await p.fill('#netSlope','12')
 await p.click('#netClose')
 const saved=await stored(p)
 assert.equal(saved.dress.utilities[1].slope,12)
 assert.equal(saved.dress.prices['导线 · 电线 Ø25'],2.5)
 await p.reload()
 assert.deepEqual(await current(p),saved)
})

test('P19 mixed routes and unit prices stay with the plan even after deleting the last pipe',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 for(const [k,v] of Object.entries({x:3256,y:3256,x2:6712,y2:3256}))await p.fill('#net_'+k,String(v))
 await p.selectOption('#groove','mixed')
 await p.selectOption('#pathMode','cross')
 await p.click('#netApply')
 const [run]=(await stored(p)).dress.utilities
 assert.equal(run.mode,'cross')
 assert.equal(run.moreTracks.length,2)
 await p.click('#netTotal')
 const price=p.locator('#priceTable input').first()
 await price.fill('11.25');await price.blur()
 await p.click('#billClose');await p.click('#netClose');await p.click('#finishEdit')
 const original=await stored(p)
 await duplicate(p,'改价')
 await p.click('#arrangeTour');await p.click('#openUtilities');await p.click('#netTotal')
 await price.fill('12');await price.blur()
 await p.click('#billClose');await p.click('#netDelete')
 const library=await stored(p)
 assert.deepEqual(library.plans[0].data,original)
 assert.equal(library.plans[1].data.dress.utilities,undefined)
 assert.equal(library.plans[1].data.dress.prices['上水 Ø25'],12)
 await p.goto(cad)
 assert.deepEqual(await current(p),library.plans[1].data)
})

const plannerHook='window.project={circuitLoads,checkLimits,designDraft,takeoff,materials,quoteLines,planDocument}'
test('P20 single-phase circuit checks input, drop, protection and corrected capacity separately',async t=>{
 const p=await open(t,plannerHook)
 const [unknown,drop,ok,over,far,partial]=await p.evaluate(()=>{
  const u={type:'电线',circuit:'书房',x:0,y:0,z:20,x2:10000,y2:0,z2:20,watts:2200}
  const calc=(u,config)=>window.project.circuitLoads([u],{...engineeringDefaults,...config})[0]
  const sizes={breaker:16,amps:[10,19]}
  return [calc({...u,watts:undefined}),calc(u),calc(u,sizes),calc(u,{...sizes,breaker:9}),
   calc({...u,x2:100000}),window.project.circuitLoads([u,{...u,watts:undefined}],sizes)[0]]
 })
 assert.equal(unknown.missing,1)
 assert.equal(drop.current,10)
 assert.equal(drop.minimum,1.5)
 assert.equal(drop.area,undefined)
 assert.equal(ok.area,2.5)
 assert.equal(ok.diameter.toFixed(2),'1.78')
 assert.equal(ok.loss.toFixed(2),'0.86')
 assert.deepEqual(ok.alerts,[])
 assert.equal(over.area,undefined)
 assert.match(over.alerts.join(''),/超过保护/)
 assert.ok(far.minimum>drop.minimum)
 assert.equal(partial.area,undefined)
})
test('P20 per-segment grade detects backfall and mixed limits do not treat blank as zero',async t=>{
 const p=await open(t,plannerHook)
 const [bad,good,unknown]=await p.evaluate(()=>{
  const u={type:'下水',x:0,y:0,z:40,x2:2000,y2:0,z2:0,groove:{kind:'mixed',w:80,d:50}}
  const r={minFall:10,maxFall:25,wallLimit:50,floorLimit:50}
  function check(line,settings){
   const out=[]
   window.project.checkLimits(line,settings,msg=>out.push(msg))
   return out.join(' ')
  }
  return [check({...u,via:[[1000,0,50]]},{...r,floorLimit:45,wallLimit:49}),check(u,r),check(u,engineeringDefaults)]
 })
 for(const term of ['倒坡','低于','超过上限','墙槽深','地槽深'])assert.ok(bad.includes(term),bad)
 assert.equal(good,'')
 assert.match(unknown,/待补排水坡度范围.*墙槽允许深度待核.*地槽允许深度待核/)
})
test('P20 project settings reject bogus values and malformed imported routes',async t=>{
 const p=await open(t)
 assert.deepEqual(await p.evaluate(()=>{
  const r=engineeringDefaults
  const a={type:'电线',x:1,y:1,z:1,x2:1,y2:2,z2:1,dia:20}
  return [validUtilities({engineering:r}),...[{pf:0},{voltage:0},{sources:r.sources.slice(1)},{minFall:20,maxFall:10},{amps:[-1]},{wallLimit:-1}].map(v=>validUtilities({engineering:{...r,...v}})),
   ...[{watts:-1},{watts:0,type:'燃气'},{house:true}].map(v=>validUtilities({utilities:[{...a,...v}]}))]
 }),[true,...Array(9).fill(false)])
})
test('P20 trial is side-effect free, keeps manual lines, branches only within a circuit and repeats without duplication',async t=>{
 const p=await open(t,plannerHook)
 const result=await p.evaluate(()=>{
  const a={type:'上水',dia:25,x:300,y:300,z:450,x2:800,y2:300,z2:450}
  dress.utilities=[a]
  const before=JSON.stringify(snapshot())
  const rules={...engineeringDefaults,minFall:10,maxFall:30,slot:'floor'}
  const one=window.project.designDraft(rules,true)
  const pure=before===JSON.stringify(snapshot())
  items=one.items;dress=one.dress
  const lamp=one.lines.find(u=>u.circuit==='照明'&&u.parent!=null)
  lamp.watts=25
  const two=window.project.designDraft(rules,true)
  return [pure,two.fixed,JSON.stringify(two.lines[0])===JSON.stringify(a),two.lines.length===one.lines.length,
   two.items.length===one.items.length,two.lines.some(u=>u.parent!=null),two.lines.every((u,i)=>u.parent==null||u.parent<i&&u.circuit===two.lines[u.parent].circuit),
   [...new Set(two.lines.map(u=>u.type))].sort(),two.lines.filter(drainage).every(u=>u.slope===10&&u.z2===0),
   two.lines.some(u=>u.track),two.lines.filter(u=>u.watts===25).length]
 })
 assert.deepEqual(result,[true,1,true,true,true,true,true,['上水','下水','排污','燃气','电线'].sort(),true,true,1])
})
test('P20 wire takeoff uses core count and quoted section without counting unpriced materials as free',async t=>{
 const p=await open(t,plannerHook)
 const quote=await p.evaluate(()=>{
  const {takeoff,materials,quoteLines}=window.project
  const a={type:'电线',circuit:'厨房',cores:3,dia:20,x:0,y:0,z:0,x2:1000,y2:0,z2:0}
  return quoteLines(materials(takeoff([a,{...a,circuit:'书房'}]),[{name:'厨房',area:2.5}]),{'铜导线 2.5 mm²':2.5})
 })
 assert.deepEqual(quote.rows[0],['铜导线 2.5 mm²','3.000 m',2.5,'7.50'])
 assert.deepEqual(quote.rows[1],['线管 Ø20','1.000 m','待报价','待报价'])
 assert.equal(quote.total,'已计价 ¥7.50 · 2 项待报价')
})
test('P20 whole-plan preview downloads offline layered drawings before applying and reloads through the CAD entry',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 const before=await stored(p)
 await p.click('#houseOpen')
 await p.selectOption('#houseLayer','电气')
 assert.equal(await p.locator('#houseMap svg').getAttribute('aria-label'),'电气管线平面图')
 await p.click('#wholeBudget summary')
 await p.fill('#unit_0','2.55')
 const cost=await p.innerText('#projectCost')
 assert.doesNotMatch(cost,/¥0\.00 /)
 await p.click('#loads summary')
 const input=p.locator('#loadRows input').first()
 await input.fill('200');await input.blur()
 await p.click('#houseGenerate')
 assert.equal(await input.inputValue(),'200')
 const download=p.waitForEvent('download')
 await p.click('#houseDownload')
 const body=fs.readFileSync(await (await download).path(),'utf8')
 assert.match(body,/材料预算清单/)
 assert.match(body,/导线（截面待核）· 线管 Ø20/)
 assert.ok(body.includes(cost))
 assert.match(body,/200 W/)
 assert.equal((body.match(/<svg /g)||[]).length,4)
 assert.doesNotMatch(body,/<script|<iframe|<img/i)
 assert.deepEqual(await stored(p),before)
 await p.click('#houseApply')
 const saved=await stored(p)
 assert.ok(saved.dress.utilities.some(v=>v.watts===200))
 assert.ok(Object.values(saved.dress.prices).includes(2.55))
 assert.equal(saved.dress.engineering.voltage,220)
 await p.goto(cad)
 assert.deepEqual(await current(p),saved)
})
test('P20 closing a preview discards edits, blocked local storage rolls back the entire plan',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 const old=await current(p)
 await p.click('#houseOpen');await p.click('#houseClose')
 assert.deepEqual(await current(p),old)
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('full')}})
 await p.click('#houseOpen');await p.click('#houseApply')
 assert.match(await p.innerText('#houseMessage'),/无法写入/)
 assert.deepEqual(await current(p),old)
})

test('P20 manual circuit wattage, corrected section and project pricing persist and undo as one operation',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 await p.selectOption('#netType','电线');await p.fill('#netCircuit','厨房')
 await p.fill('#net_x','7000');await p.fill('#net_x2','8000')
 await p.fill('#netWatts','2200');await p.click('#netApply')
 const initial=await stored(p)
 assert.equal(initial.dress.utilities[0].watts,2200)
 await p.click('#houseOpen')
 await p.locator('summary').filter({hasText:'单相铜线'}).click()
 await p.fill('#rule_breaker','16')
 await p.fill('#amp_1','19');await p.locator('#amp_1').blur()
 assert.match(await p.innerText('#circuitSummary'),/10.00 A[\s\S]*候选 2.5 mm²/)
 await p.click('#wholeBudget summary')
 await p.fill('#unit_0','5.60');await p.click('#houseApply')
 const saved=await stored(p)
 assert.deepEqual(saved.dress.utilities,initial.dress.utilities)
 assert.equal(saved.dress.prices['铜导线 2.5 mm²'],5.6)
 assert.equal(saved.dress.engineering.amps[1],19)
 await p.click('#netUndo')
 assert.deepEqual(await stored(p),initial)
})
test('P20 changed port, mixed channels and fall survive replan, reload and validation',async t=>{
 const p=await open(t)
 await p.click('#arrangeTour');await p.click('#openUtilities')
 await p.click('#houseOpen')
 await p.locator('summary').filter({hasText:'入口与排放点'}).click()
 await p.fill('#port_1_0','3800');await p.locator('#port_1_0').blur()
 await p.selectOption('#wholeSlot','mixed')
 await p.locator('summary').filter({hasText:'排水与槽深限值'}).click()
 await p.fill('#rule_minFall','10');await p.fill('#rule_maxFall','5')
 await p.click('#houseApply')
 assert.ok(await p.isVisible('#whole'))
 await p.fill('#rule_maxFall','30');await p.locator('#rule_maxFall').blur()
 await p.click('#houseApply')
 const saved=await stored(p)
 const {utilities,engineering}=saved.dress
 assert.equal(engineering.sources[1][0],3800)
 assert.ok(utilities.some(u=>u.groove?.kind==='mixed'))
 assert.ok(utilities.filter(u=>u.type==='下水').every(u=>u.x2===3800&&u.slope===10))
 await p.reload()
 assert.deepEqual(await current(p),saved)
})

const workshop='window.lab={designDraft,inDraft,repairTarget,pathIssues,planNetwork,pipeOverlap,circuitLoads,boardReport,materials,takeoff,branchSpec,planDocument}'

test('P21 independently calculates protection, load, drop and cabinet capacity',async t=>{
 const p=await open(t,workshop)
 const result=await p.evaluate(()=>{
  const {circuitLoads,branchSpec,boardReport}=window.lab
  const a={type:'电线',x:0,y:0,z:0,x2:3000,y2:0,z2:0,watts:2200,circuit:'书房'}
  const r={...engineeringDefaults,breaker:10,board:{name:'A',ways:1,main:20,margin:0}}
  const b={...branchSpec(r,'厨房'),device:'MCB+RCCB',type:'A',curve:'B',leak:30,breaker:16,rccb:10,pf:.8}
  b.amps[1]=20;r.branches=[b]
  const c=circuitLoads([a,{...a,circuit:'厨房'}],r)
  return {c,alerts:boardReport(c,r).alerts}
 })
 assert.deepEqual(result.c.map(g=>g.current),[10,12.5])
 assert.equal(result.c[0].spec.device,'待核')
 assert.equal(result.c[1].area,2.5)
 assert.match(result.c[1].alerts.join(),/独立漏保额定值/)
 assert.deepEqual(result.alerts,['出线回路超出箱体容量','已计电流超过总开关额定值'])
})

test('P21 rejects malformed overrides, duplicated circuit keys and forged bypasses',async t=>{
 const p=await open(t,workshop)
 const flags=await p.evaluate(()=>{
  const b=window.lab.branchSpec(engineeringDefaults,'厨电')
  const board={name:'DB',ways:4,main:null,margin:10}
  const valid=(branches,opts={})=>validUtilities({engineering:{...engineeringDefaults,board:{...board,...opts},branches}})
  return [valid([b]),valid([b,b]),valid([{...b,device:'other'}]),valid([{...b,amps:[]}]),valid([{...b,rccb:-1}]),
   valid([{...b,leak:0}]),valid([],{ways:2.5}),valid([],{margin:101}),valid([],{name:'  '}),
   validUtilities({utilities:[{type:'上水',x:0,y:0,z:1,x2:1,y2:1,z2:1,dia:10,local:true}]})]
 })
 assert.deepEqual(flags,[true,...Array(9).fill(false)])
})

test('P21 separates conduit and conductor waste from parts, groups identical devices',async t=>{
 const p=await open(t,workshop)
 const bill=await p.evaluate(()=>{
  const a={type:'电线',circuit:'厨房',cores:3,dia:20,x:0,y:0,z:0,x2:1000,y2:0,z2:0}
  const spec={device:'MCB+RCCB',breaker:16,curve:'C',type:'A',leak:30,rccb:25}
  const parts=window.lab.materials(window.lab.takeoff([a]),['厨房','书房'].map(name=>({name,area:2.5,spec})),
   {board:{ways:8,main:40,margin:10}})
  return Object.fromEntries(parts.map(row=>[row.name,row]))
 })
 assert.equal(bill['铜导线 2.5 mm²'].net,3)
 assert.equal(bill['铜导线 2.5 mm²'].quantity.toFixed(2),'3.30')
 assert.equal(bill['线管 Ø20'].quantity,1.1)
 assert.equal(bill['MCB C16 A'].quantity,2)
 assert.equal(bill['RCCB A 型 30 mA · 25 A'].quantity,2)
 assert.equal(bill['配电箱 8 路'].quantity,1)
 assert.equal(bill['总开关 40 A'].quantity,1)
})

test('P21 local repair preserves manual runs and unrelated paths, reevaluates the connected subtree',async t=>{
 const p=await open(t,workshop)
 const result=await p.evaluate(()=>{
  const {designDraft,inDraft,pathIssues,repairTarget,planNetwork}=window.lab
  const d=designDraft(structuredClone(engineeringDefaults),true)
  return inDraft(d,()=>{
   const lines=d.lines
   lines.push({type:'上水',x:5000,y:6000,z:4500,x2:6100,y2:6000,z2:4500,dia:25})
   const snapshot=JSON.stringify(lines)
   const issues=pathIssues(lines,d.rules)
   const best=repairTarget(lines,0,issues,d.rules,true)
   const next=best.lines
   const keys=xs=>xs.map(v=>[v.host,v.i,v.other,v.text].join('|')).sort()
   const full=keys(pathIssues(next,d.rules))
   const unchanged=next.every((u,i)=>u.local||u===lines[i])
   const manual=repairTarget(lines,lines.length-1,issues,d.rules,false)
   const copy=structuredClone(next)
   planNetwork(copy)
   return [!manual,snapshot===JSON.stringify(lines),unchanged,full.length<issues.length,
    JSON.stringify(full)===JSON.stringify(keys(best.issues)),next,copy]
  })
 })
 assert.deepEqual(result.slice(0,5),[true,true,true,true,true])
 assert.deepEqual(result[5],result[6])
})

test('P21 an endpoint change releases its saved bypass and 3D distance rules respect vertical clearance',async t=>{
 const p=await open(t,workshop)
 const result=await p.evaluate(()=>{
  const {pipeOverlap,planNetwork}=window.lab
  const line={type:'上水',x:7800,y:5330,z:600,x2:9100,y2:5330,z2:600,dia:25}
  const other=h=>({...line,x:8450,x2:8450,y:5000,y2:5600,z:h,z2:h})
  const a={...line,auto:true,local:true,house:true,mode:'open',via:[[7800,5200,600]]}
  const lines=[a]
  dress.engineering=structuredClone(engineeringDefaults)
  planNetwork(lines)
  return [pipeOverlap([line],[other(625)],25),pipeOverlap([line],[other(626)],25),!!lines[0].local,lines[0].x]
 })
 assert.deepEqual(result,[true,false,false,3870])
})

test('P21 undo a selected route without losing later prices or load edits',async t=>{
 const p=await open(t)
 p.setDefaultTimeout(60000)
 await p.click('#netQuick');await p.click('#houseOpen')
 const initial=await stored(p)
 await p.locator('#houseMap [data-route="0"]').dispatchEvent('click')
 assert.match(await p.innerText('#lineInfo'),/#1 ·/)
 await p.click('#repairRun');await p.waitForSelector('#repairBack')
 await p.click('#loads summary')
 const input=p.locator('#loadRows input').first()
 await input.fill('245');await input.blur()
 await p.click('#wholeBudget summary')
 await p.fill('#unit_0','7.12')
 await p.click('#repairBack')
 assert.equal(await input.inputValue(),'245')
 assert.deepEqual(await stored(p),initial)
 await p.click('#houseApply')
 const {dress}=await stored(p)
 assert.ok(dress.utilities.some(u=>u.watts===245))
 assert.ok(!dress.utilities.some(u=>u.local))
 assert.ok(Object.values(dress.prices).includes(7.12))
})

test('P21 repair all, edit a branch, export matching dimensions and reopen through CAD',async t=>{
 const p=await open(t,workshop)
 p.setDefaultTimeout(60000)
 await p.click('#netQuick');await p.click('#houseOpen')
 const count=async()=>parseInt(await p.innerText('#houseIssueCount'))
 const before=await count()
 await p.click('#repairRun');await p.waitForSelector('#repairBack')
 assert.ok(await count()<before)
 await p.locator('#circuitSummary button').first().click()
 await p.selectOption('#branch_device','RCBO')
 await p.selectOption('#branch_curve','C')
 await p.selectOption('#branch_type','A')
 await p.fill('#branch_breaker','16');await p.fill('#branch_leak','30')
 await p.click('#panelSettings summary')
 await p.fill('#boardWays','8');await p.fill('#boardMain','40')
 await p.fill('#boardTitle','DB-2')
 const pending=p.waitForEvent('download')
 await p.click('#houseDownload')
 const html=fs.readFileSync(await (await pending).path(),'utf8')
 for(const word of ['class="dimension"','管段尺寸表','中心线长','RCBO C16 A A 型 30 mA','DB-2','含损耗'])assert.ok(html.includes(word),word)
 assert.doesNotMatch(html,/<script|<iframe|data-route=/)
 await p.click('#houseApply')
 const data=await stored(p)
 assert.equal(data.dress.engineering.branches.length,1)
 assert.ok(data.dress.utilities.some(u=>u.local))
 await p.goto(cad)
 assert.deepEqual(await current(p),data)
 await p.click('#netQuick');await p.click('#houseOpen')
 await p.click('#branches summary')
 await p.click('#inheritBranch')
 await p.click('#houseApply')
 assert.deepEqual((await stored(p)).dress.engineering.branches,[])
})

test('P21 clears water, power and gas crossings without moving the fixed run or suppressing gas review',async t=>{
 const p=await open(t,workshop)
 const results=await p.evaluate(()=>{
  const {pathIssues,repairTarget,inDraft}=window.lab
  return inDraft({items:[],dress:{...dress,services:true}},()=>['上水','电线','燃气'].map(type=>{
   const fixed={type:type==='电线'?'上水':'电线',x:8200,y:4700,z:650,x2:8200,y2:6150,z2:650,dia:40}
   const run={type,auto:true,mode:'open',dia:25,x:7800,y:5330,z:650,x2:9100,y2:5330,z2:650}
   const lines=[fixed,run],issues=pathIssues(lines,engineeringDefaults)
   const next=repairTarget(lines,1,issues,engineeringDefaults,true)
   const crossing=warnings=>warnings.some(w=>w.text.includes('管身相交'))
   return [crossing(issues),!!next&&next.lines[0]===fixed&&!crossing(next.issues),
    !!next&&next.issues.some(w=>w.text.includes('燃气走向'))]
  }))
 })
 assert.deepEqual(results,[[true,true,false],[true,true,false],[true,true,true]])
})

const workspace=t=>open(t,'','')
test('P22.1 opens the live model without a save or walkthrough, edits a sofa across views and replays changes',async t=>{
 const p=await workspace(t)
 assert.equal(await stored(p),null)
 assert.ok(await p.isHidden('#tour'))
 assert.equal(await p.locator('#roomList button').count(),8)
 assert.match(await p.innerText('#stats'),/101\.70/)
 await p.locator('#roomList button').filter({hasText:'客餐厅'}).click()
 await p.locator('#roomPieces button').filter({hasText:'沙发'}).click()
 assert.ok(await p.isVisible('#property:not(:modal)'))
 await p.fill('#sizeX','850')
 await p.click('[data-view-to=plan]')
 await p.click('[data-tool=wall]')
 assert.equal(await p.inputValue('#sizeX'),'850')
 assert.match(await p.innerText('#propError'),/未应用/)
 await p.click('[data-view-to=enter]')
 assert.ok(await p.isVisible('#tour'))
 assert.equal(await p.inputValue('#sizeX'),'850')
 await p.click('#propApply')
 const size=async()=> (await stored(p)).items.find(o=>o.type==='沙发').size
 assert.equal((await size())[0],850)
 await p.click('[data-view-to=iso]')
 await p.click('#workUndo')
 assert.equal(await size(),undefined)
 await p.click('#workRedo')
 assert.equal((await size())[0],850)
 await p.goto(url+'Tianqiong-CAD.html')
 assert.equal(await p.evaluate(()=>items.find(o=>o.type==='沙发').size[0]),850)
 assert.ok(await p.isDisabled('#workUndo'))
})

test('P22.1 opens previous named schemes without rewriting them and keeps history per scheme',async t=>{
 const p=await open(t)
 await duplicate(p,'晚间客厅')
 const previous=await stored(p)
 await p.goto(url)
 assert.deepEqual(await stored(p),previous)
 assert.equal(await p.innerText('#activeName'),'晚间客厅')
 await p.click('[data-tool=mat]');await p.selectOption('#pick25','3')
 await p.click('#workDims');await p.check('#glassDimsPlan')
 const next=await stored(p)
 assert.deepEqual(next.plans[0],previous.plans[0])
 assert.equal(next.plans[1].data.materials[25],3)
 assert.ok(next.plans[1].data.measurements.glassDims)
 await p.click('#project');await p.click('#switchPlan')
 assert.ok(await p.isDisabled('#workUndo'))
 assert.deepEqual(await current(p),previous.plans[0].data)
 await p.goto(cad)
 assert.deepEqual(await current(p),previous.plans[0].data)
})

test('P22.1 mobile and tablet keep view buttons reachable, drawers dismiss and search opens properties',async t=>{
 const p=await workspace(t)
 for(const width of [768,390,320]){
  await p.setViewportSize({width,height:844})
  assert.ok(await p.evaluate(()=>{
   const bar=document.querySelector('#viewTabs').getBoundingClientRect()
   const project=document.querySelector('#project').getBoundingClientRect()
   return document.documentElement.scrollWidth===innerWidth&&bar.height<60&&(bar.top>=project.bottom||bar.left>=project.right)
  }))
  await p.click('[data-tool=furniture]')
  await p.fill('#findFurniture','沙发')
  await p.click('#workPieces button')
  assert.equal(await p.innerText('#propTitle'),'沙发')
  await p.keyboard.press('Escape')
  await p.click('#collapsePanel')
  assert.ok(await p.isHidden('#workPanel'))
  await p.click('[data-view-to=plan]')
 }
 assert.equal(await stored(p),null)
})

test('P22.1 light, structure, route inspection and walkthrough materials work from a cold overview',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=sun]');await p.click('[data-command=solarOpen]')
 await p.click('#sampleSite');await p.click('#solarApply')
 assert.ok((await stored(p)).solar)
 await p.click('[data-tool=wall]');await p.click('[data-command=shellPlan]')
 assert.ok(await p.isVisible('#shellDialog'))
 await p.keyboard.press('Escape')
 await p.click('[data-tool=pipe]');await p.click('[data-command=netPlan]')
 await p.click('#netScene');await p.click('#netScene')
 await p.click('#netApply')
 assert.equal((await stored(p)).dress.utilities.length,1)
 await p.click('#netClose')
 await p.locator('#workChecks button').last().click()
 assert.equal(await p.inputValue('#netList'),'0')
 await p.click('#netClose')
 await p.click('[data-view-to=enter]');await p.click('#more');await p.click('#matWalk')
 await p.selectOption('#pick0','1')
 assert.equal((await stored(p)).materials[0],1)
 await p.click('#collapsePanel')
 assert.ok(await p.isHidden('#workPanel'))
})

test('P22.1 stale scheme stays protected, shows a warning and offers backup',async t=>{
 const p=await workspace(t)
 await p.evaluate(key=>localStorage.setItem(key,JSON.stringify(snapshot())),key)
 const before=await stored(p)
 await p.click('#cycleScene')
 assert.deepEqual(await stored(p),before)
 assert.match(await p.innerText('#saveState'),/异常/)
 await p.click('#workExport')
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('[data-command=backup]')])
 assert.notEqual(JSON.parse(fs.readFileSync(await download.path())).scene,before.scene)
})


test('P22.1 room labels lead to floor editing and furniture search has an empty state',async t=>{
 const p=await workspace(t)
 await p.waitForFunction(()=>studio.labels.length>0)
 const pos=await p.evaluate(()=>{
  const {x,y}=studio.labels.find(tag=>studio.title(tag.zone)==='主卧')
  return {x,y}
 })
 await p.locator('#cv').click({position:pos})
 assert.equal(await p.innerText('#workTitle'),'主卧')
 await p.click('#roomFloor')
 assert.ok(await p.isVisible('#property:not(:modal)'))
 await p.selectOption('#propMaterial','1')
 await p.click('#propApply')
 assert.ok(Object.entries((await stored(p)).surfaces).some(([k,v])=>k.startsWith('分区/')&&v.index===1))
 await p.click('#propClose')
 await p.click('[data-tool=furniture]')
 await p.fill('#findFurniture','无此家具')
 assert.match(await p.innerText('#workPieces'),/没有匹配/)
 await p.click('#workUndo')
 assert.deepEqual((await stored(p)).surfaces,{})
})

test('P22.1 tool navigation skips canvas redraws and launching routes avoids opening the furniture dialog',async t=>{
 const p=await workspace(t)
 await p.waitForFunction(()=>studio.labels.length>0)
 const paints=await p.evaluate(async()=>{
  const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
  await settle()
  let count=0
  const put=ctx.putImageData
  ctx.putImageData=function(...args){count++;return put.apply(this,args)}
  try{
   for(const name of ['wall','sun','furniture','pipe']){
    document.querySelector('[data-tool="'+name+'"]').click()
    await settle()
   }
   return count
  }finally{ctx.putImageData=put}
 })
 assert.equal(paints,0)
 await p.click('[data-command=netPlan]')
 assert.equal(await p.locator('dialog[open]').count(),1)
 await p.click('#netClose')
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 assert.ok(await p.isVisible('#layoutEdit'))
 await p.click('#resizePiece')
 assert.ok(await p.isVisible('#property:modal'))
 assert.equal(await stored(p),null)
})

test('P22.2 line plan, orbit fallback and lighting do not overwrite a restored scheme',async t=>{
 const p=await open(t)
 await duplicate(p,'轴测兼容')
 const raw=()=>p.evaluate(()=>JSON.stringify({...localStorage}))
 const original=await raw()
 await p.goto(url)
 await p.waitForFunction(()=>$('qualityNote').textContent.includes('兼容'))
 for(const view of ['plan','iso','plan']){
  await p.click('[data-view-to='+view+']')
  await p.waitForFunction(isPlan=>document.body.classList.contains('blueprint')===isPlan,view==='plan')
  assert.equal(await raw(),original)
 }
 assert.equal(await p.evaluate(()=>document.querySelector('#qualityNote').hidden),true)
})

test('P22.2 plan hits the open door leaf in each direction and the glass between frame posts',async t=>{
 const p=await workspace(t)
 await p.click('[data-view-to=plan]')
 const data=await p.evaluate(()=>{
  const d=doors.find(b=>!verticalDoor(b)),doorHits=[]
  for(let i=0;i<4;i++){
   swings[d[0]]=i
   const {x,y,r,dy}=hinge(d)
   doorHits.push(M.B[planHit(x,y+r*dy*.72)]?.[0]===d[0])
  }
  const glass=M.B.find(b=>b[7]===5)
  const id=planHit((glass[1]+glass[4])/2,(glass[2]+glass[5])/2)
  return {doorHits,glass:M.B[id]?.[0]===glass[0]}
 })
 assert.deepEqual(data,{doorHits:[true,true,true,true],glass:true})
 assert.equal(await stored(p),null)
})

test('P22.2 room labels avoid each other and the dock after a resize, pan and zoom',async t=>{
 const p=await workspace(t)
 await p.click('[data-view-to=plan]')
 for(const width of [1440,768,390]){
  await p.setViewportSize({width,height:844})
  const result=await p.evaluate(()=>{
   dx=15;zoom=.89;measurements.houseDims=true;render()
   const r=c.getBoundingClientRect(),bar=$('dock').getBoundingClientRect()
   const used=[[bar.left-r.left,bar.top-r.top,bar.right-r.left,bar.bottom-r.top]]
   const valid=studio.labels.every(({x,y,w,h})=>{
    const box=[x-w,y-h,x+w,y+h]
    if(x<w||y<h||x+w>r.width||y+h>r.height||used.some(b=>overlap(b,box)))return false
    used.push(box)
    return true
   })
   return {valid,count:studio.labels.length}
  })
  assert.ok(result.valid&&result.count>=4,JSON.stringify(result))
 }
})

test('P22.2 point selection in plan uses the rotated furniture and still opens size editing',async t=>{
 const p=await workspace(t)
 await p.click('[data-view-to=plan]')
 await p.click('#workTags')
 const position=await p.evaluate(()=>{
  const o=items.find(o=>o.type==='沙发')
  o.r=.42;applyPieces();render()
  const s=Math.min(c.clientWidth/15500,c.clientHeight/12800)
  return {x:c.clientWidth/2+(o.x-6900)*s,y:c.clientHeight/2-(o.y-5150)*s}
 })
 await p.locator('#cv').click({position})
 assert.match(await p.innerText('#propTitle'),/沙发/)
 assert.equal(await p.inputValue('#sizeX'),'950')
})


test('P22.2 window symbols persist without cutting a new opening or changing the original floor zones',async t=>{
 const p=await open(t)
 await p.click('#more');await p.click('#shellOpen');await p.click('#pickWindow')
 await p.selectOption('#winSelect','阳台')
 assert.equal(await p.inputValue('#winSymbol'),'')
 await p.selectOption('#winSymbol','slide');await p.click('#winApply')
 const state=await stored(p)
 assert.equal(state.shell.symbols['阳台'],'slide')
 assert.ok(!state.shell.windows?.['阳台'])
 await p.goto(url)
 assert.deepEqual(await p.evaluate(()=>[shell.symbols['阳台'],zoneMode(),validPlan(snapshot())]),['slide',false,true])
 assert.equal(await p.evaluate(()=>{const v=snapshot();v.shell.symbols['阳台']='unknown';return validPlan(v)}),false)
})

test('P22.3 startup and rapid switches finish on the requested frame and respect reduced motion',async t=>{
 const p=await workspace(t)
 const loader=p.locator('#viewLoad')
 await loader.waitFor({state:'hidden'})
 for(const id of ['plan','iso','enter','plan']){
  const state=await p.evaluate(id=>{
   document.querySelector('[data-view-to='+id+']').click()
   return [$('viewLoad').ariaBusy,$('viewLoad').innerText]
  },id)
  assert.equal(state[0],'true')
  assert.match(state[1],{plan:/平面/,iso:/轴测/,enter:/漫游/}[id])
 }
 await loader.waitFor({state:'hidden'})
 assert.ok(await p.isVisible('.blueprint #cv'))
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.click('[data-view-to=iso]')
 assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#viewLoad i'),'::after').animationName),'none')
 await loader.waitFor({state:'hidden'})
 assert.equal(await stored(p),null)
})

test('P22.3 wall height preserves the axon camera and returns to a panned plan without saving',async t=>{
 const page=await workspace(t)
 const camera=()=>page.evaluate(()=>[mode,a,p,zoom,dx,dy])
 await page.click('[data-tool=wall]')
 for(const id of ['iso','plan']){
  await page.click('[data-view-to='+id+']')
  await page.evaluate(()=>{if(!mode){a=-.2;p=1}zoom=1.2;dx=40;dy=-25;draw()})
  const before=await camera()
  await page.click('[data-command=full]')
  assert.equal((await camera())[0],2)
  if(id==='iso')assert.deepEqual((await camera()).slice(1),before.slice(1))
  await page.click(id==='iso'?'#returnCut':'[data-command=full]')
  assert.deepEqual(await camera(),before)
  assert.ok(await page.isHidden('#returnCut'))
 }
 assert.equal(await stored(page),null)
})

test('P22.3 click and reverse box selection merge, cancel, remove, undo and restore across reload',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=wall]');await p.click('#batchWalls')
 const point=async(u,v)=>{
  const {x,y,width,height}=await p.locator('#shellMap').boundingBox()
  await p.mouse.move(x+(u+200)*width/14400,y+(10600-v)*height/10800)
 }
 const pick=async()=>{
  await point(6710,3400)
  await p.mouse.down();await p.mouse.up()
  await point(13000,5270);await p.mouse.down()
  await point(12776,4903);await p.mouse.up()
 }
 const names=['墙体/CAD34',...Array.from({length:12},(_,i)=>'墙体/CAD'+(50+i))]
 const checked=()=>p.locator('#wallCheckList input:checked').evaluateAll(list=>list.map(el=>el.value))
 await pick()
 assert.deepEqual(await checked(),names)
 await point(6710,3400);await p.mouse.down();await p.mouse.up()
 assert.deepEqual(await checked(),names.slice(1))
 await p.click('#clearPicked')
 assert.ok(await p.isDisabled('#removePicked'))
 await point(6000,5000);await p.mouse.down();await point(7000,3300)
 await p.keyboard.press('Escape');await p.mouse.up()
 assert.ok(await p.isVisible('#wallTab'))
 assert.equal(await stored(p),null)
 for(let i=0;i<2;i++){
  await p.click('#multiWall');await pick();await p.click('#removePicked')
  assert.deepEqual((await stored(p)).shell.removed,names,await p.innerText('#shellFeedback'))
  if(!i){await p.click('#shellUndo');assert.equal((await stored(p)).shell,undefined)}
 }
 await p.reload()
 await p.click('[data-tool=wall]');await p.click('#batchWalls');await pick()
 assert.deepEqual(await checked(),[],'removed walls cannot be picked from the plan')
 for(const name of names)await p.check('#wallCheckList input[value="'+name+'"]')
 assert.ok(await p.isDisabled('#removePicked'))
 await p.click('#restorePicked')
 assert.equal((await stored(p)).shell,undefined)
})

test('P22.3 compact wall editor uses shared native select spacing and accepts checkbox selection',async t=>{
 const p=await workspace(t)
 await p.setViewportSize({width:390,height:844})
 await p.click('[data-tool=wall]');await p.click('[data-command=shellPlan]')
 for(const id of ['wallSelect','jump','stylepick']){
  const [left,right,position]=await p.evaluate(id=>{
   const s=getComputedStyle($(id))
   return [s.paddingLeft,s.paddingRight,s.backgroundPosition]
  },id)
  assert.equal(parseFloat(right),parseFloat(left)+20)
  assert.ok(position.includes(left),position)
 }
 await p.click('#multiWall')
 await p.locator('#wallCheckList input[value="墙体/CAD34"]').check()
 assert.match(await p.innerText('#wallSelection'),/CAD34/)
 assert.equal(await p.evaluate(()=>$('shellDialog').scrollWidth),await p.evaluate(()=>$('shellDialog').clientWidth))
 await p.click('#pickWindow')
 assert.ok(await p.isHidden('#pickedTools'))
 assert.equal(await stored(p),null)
})

test('P22.3 classic toggle keeps the pose and marquee excludes lintels and empty corners of rotated walls',async t=>{
 const page=await open(t)
 await page.click('#leave')
 const camera=()=>page.evaluate(()=>[mode,a,p,dx,dy,zoom])
 await page.evaluate(()=>{a=-.31;dx=34;zoom=.9;draw()})
 const before=await camera()
 await page.click('#full')
 assert.deepEqual(await camera(),[2,...before.slice(1)])
 await page.click('#full')
 assert.deepEqual(await camera(),before)
 await page.evaluate(()=>{
  shell.walls={'墙体/隔墙1':[7990,6440,0,9490,6540,2450]}
  shell.angles={'墙体/隔墙1':45}
  palette(theme)
 })
 await page.click('#enter')
 const drag=await shellSheet(page)
 await page.click('#multiWall')
 await drag(13000,4810,480,90)
 await drag(8260,6760,190,150)
 assert.equal(await page.locator('#wallCheckList input:checked').count(),0)
 await drag(8480,6360,500,250)
 assert.equal(await page.innerText('#wallSelection'),'隔墙1')
 assert.equal(await stored(page),null)
})

test('P22.4 projected dimensions connect real rotated corners, heights and short spans, never clipped values',async t=>{
 const p=await open(t,'','')
 const result=await p.evaluate(()=>{
  const lines=[],labels=[],used=[]
  const pen=document.createElement('canvas').getContext('2d')
  const transform=()=>pen.getTransform()
  pen.moveTo=(x,y)=>lines.push([transform().transformPoint({x,y})])
  pen.lineTo=(x,y)=>lines.at(-1).push(transform().transformPoint({x,y}))
  pen.fillText=text=>labels.push(text)
  const layer=dimensionLayer(pen,800,700,1,used,true)
  const corners=outline(twist(['',0,0,0,1140,540,600],['',0,0,0,1140,540,600],32))
  const project=(x,y,z)=>[220+x*.25,440-y*.25-z*.25,500]
  const count=layer.draw(corners,0,600,project)
  const anchors=lines.filter((_,i)=>i%3===0||i%3===1)
  const aligned=anchors.every(([a])=>corners.some(q=>[0,600].some(z=>{
   const [x,y]=project(...q,z)
   return Math.hypot(a.x-x,a.y-y)<.01
  })))
  const short=layer.span([100,620,40],[122,620,40],88,14)
  const hidden=layer.span([1,320,-10],[410,320,180],999,14)
  return {count,labels,aligned,short,hidden,segments:lines.length}
 })
 assert.deepEqual(result,{count:3,labels:['1140 mm','540 mm','600 mm','88 mm'],aligned:true,short:true,hidden:false,segments:12})
})

test('P22.4 balcony appliance rotates and scales flush to the wall in walk mode, with persistence',async t=>{
 const p=await open(t,`window.focusWasher=()=>{
  X=6270;Y=602;Z=1550;yaw=-PI/2;pitch=-.43;invalidate()
 }`,'')
 await p.setViewportSize({width:834,height:960})
 await p.click('[data-view-to=enter]')
 await p.click('#editDrag')
 await p.evaluate(()=>focusWasher())
 const rect=await p.locator('#walkcanvas').boundingBox()
 const x=rect.x+rect.width/2,y=rect.y+rect.height/2
 const washer=()=>p.evaluate(()=>items.find(o=>o.type==='洗衣机'))
 for(const [tool,delta] of [['rotate',90],['scale',-20]]){
  await p.click('#dragPanel [data-pose='+tool+']')
  await p.mouse.move(x,y);await p.mouse.down()
  const before=await stored(p)
  await p.mouse.move(x+delta,y,{steps:3})
  assert.ok(await p.isVisible('#dragGhost'),await p.innerText('#dragHint'))
  assert.deepEqual(await stored(p),before)
  await p.mouse.up()
  const o=await washer()
  assert.deepEqual([o.x,o.y,o.r],[tool==='rotate'?4115.5:4054,602.5,1],await p.innerText('#dragHint'))
  if(tool==='scale')assert.deepEqual(o.size,[456,492,716])
 }
 const saved=await washer()
 await p.reload()
 assert.deepEqual(await washer(),saved)
})

for(const view of ['plan','iso','enter'])test('P22.5 '+view+' · furniture dimensions and rotation handle share preview, cancel and persistence',async t=>{
 const page=await open(t,'window.selectWasher=()=>{if(active){X=6270;Y=602;Z=1550;yaw=-PI/2;pitch=-.43;invalidate()}inspect(serviceFromHit("洗衣机"))}','')
 await page.setViewportSize({width:834,height:960})
 await page.click('[data-view-to='+view+']')
 await page.locator('#viewLoad').waitFor({state:'hidden'})
 await page.evaluate(()=>selectWasher())
 const width=page.getByRole('button',{name:'洗衣机 · 宽',exact:false}).first()
 const grip=page.locator('.turnGrip:visible').first()
 const washer=()=>page.evaluate(()=>items.find(o=>o.type==='洗衣机'))
 const before=await stored(page)
 await width.click({timeout:4500})
 assert.equal(await width.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
 assert.equal(await page.locator('#directSize label').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
 const input=page.locator('#measureValue')
 await input.fill('0');await input.press('Enter')
 assert.ok(await input.isVisible())
 await input.fill('8000');await input.press('Enter')
 assert.match(await page.innerText('#directError'),/碰到|超出/)
 assert.deepEqual(await stored(page),before)
 await input.fill('560');await input.press('Escape')
 assert.deepEqual(await stored(page),before)
 await width.click()
 await input.fill('560');await input.press('Enter')
 assert.equal((await washer()).size[0],560)
 assert.equal(await page.inputValue('#sizeX'),'560')
 const resized=await stored(page)
 for(const cancel of [true,false]){
  // A resize or cancellation projects the grip again on the next frame.
  // Wait for a stable, hittable control before measuring its pivot.
  await grip.hover()
  const [cx,cy,u,v]=await grip.evaluate(el=>{
   const rect=el.parentNode.getBoundingClientRect(),[x,y]=el.dataset.pivot.split(',').map(Number)
   const box=el.getBoundingClientRect()
   return [rect.left+x,rect.top+y,box.left+box.width/2,box.top+box.height/2]
  })
  await page.mouse.down()
  await page.mouse.move(cx+v-cy,cy-u+cx,{steps:5})
  assert.ok(await page.isVisible('#turnPreview'))
  assert.deepEqual(await stored(page),resized)
  if(cancel)await page.keyboard.press('Escape')
  await page.mouse.up()
  assert.equal((await washer()).r,cancel?0:1,await page.innerText('#directStatus'))
 }
 const saved=await washer()
 await page.click('#workUndo')
 assert.equal((await washer()).r,0)
 await page.click('#workRedo')
 await page.reload()
 assert.deepEqual(await washer(),saved)
})


test('P22.5 all dimensions avoid labels and controls, wall links focus their field and clearing removes targets',async t=>{
 const p=await workspace(t)
 for(const view of ['plan','iso']){
  await p.click('[data-view-to='+view+']')
  for(const width of [1440,834,390]){
   await p.setViewportSize({width,height:940})
   const result=await p.evaluate(()=>{
    for(const key of measureKeys)measurements[key]=true
    render()
    const r=c.getBoundingClientRect()
    const rect=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}
    const occupied=[rect($('dock')),rect($('cue')),...studio.labels.map(({x,y,w,h})=>[r.left+x-w,r.top+y-h,r.left+x+w,r.top+y+h])]
    const buttons=[...$('directTools').querySelectorAll('button:not([hidden])')]
    const collisions=buttons.filter(el=>{
     const box=rect(el),hit=occupied.some(q=>overlap(box,q))
     occupied.push(box)
     return hit
    })
    return {count:buttons.length,hits:collisions.map(el=>el.title)}
   })
   assert.ok(result.count>0)
   assert.deepEqual(result.hits,[])
  }
 }
 await p.setViewportSize({width:1440,height:940})
 await p.click('[data-view-to=plan]')
 const wall=p.locator('#directTools button[title^="墙体/"]:visible').first()
 await wall.click()
 assert.match(await p.evaluate(()=>document.activeElement.id),/^wall(Length|Depth|Height)$/)
 await p.evaluate(()=>{$('shellDialog').close();measurements=readMeasures();render()})
 assert.equal(await p.locator('#directTools button:visible').count(),0)
 assert.equal(await stored(p),null)
})

test('P22.5 projected labels preserve unsaved properties and never commit on pointer cancellation',async t=>{
 const p=await workspace(t)
 await p.click('[data-view-to=plan]')
 await p.evaluate(()=>inspectOverview({owner:items.find(o=>o.type==='沙发')}))
 await p.fill('#sizeX','875')
 const width=p.getByRole('button',{name:/沙发 · 宽/}).first()
 await width.click()
 assert.match(await p.innerText('#propError'),/未应用/)
 assert.ok(!await p.isVisible('#directSize'))
 assert.equal(await p.inputValue('#sizeX'),'875')
 await p.click('#propClose')
 await p.evaluate(()=>inspectOverview({owner:items.find(o=>o.type==='沙发')}))
 const grip=p.locator('.turnGrip')
 const box=await grip.boundingBox()
 await p.mouse.move(box.x+18,box.y+18);await p.mouse.down()
 await p.mouse.move(box.x+60,box.y+70)
 await grip.dispatchEvent('pointercancel',{pointerId:1})
 await p.mouse.up()
 assert.ok(!await p.isVisible('#turnPreview'))
 assert.equal(await stored(p),null)
})

for(const view of ['plan','iso','enter'])test('P22.6 '+view+' · resize with fixed far edge, preview cancel, exact gap and persistence',async t=>{
 const p=await open(t,'window.washer=()=>{if(active){X=6270;Y=602;Z=1550;yaw=-PI/2;pitch=-.43;invalidate()}inspect(serviceFromHit("洗衣机"))}','')
 await p.setViewportSize({width:834,height:960})
 await p.click('[data-view-to='+view+']')
 await p.locator('#viewLoad').waitFor({state:'hidden'})
 await p.evaluate(()=>washer())
 const read=()=>p.evaluate(()=>items.find(o=>o.type==='洗衣机'))
 const initial=await read()
 const handle=p.locator('.sizeGrip[data-axis="0"]:visible').first()
 await handle.waitFor({timeout:4000})
 for(const cancel of [true,false]){
  const {x,y,width,height}=await handle.boundingBox()
  const [dx,dy]=await handle.evaluate(el=>[el.resizeData.vx,el.resizeData.vy])
  const start=await stored(p)
  await p.mouse.move(x+width/2,y+height/2);await p.mouse.down()
  await p.mouse.move(x+width/2-dx*.28,y+height/2-dy*.28,{steps:4})
  assert.ok(await p.isVisible('#turnPreview'))
  assert.deepEqual(await stored(p),start)
  if(cancel)await p.keyboard.press('Escape')
  await p.mouse.up()
  if(cancel)assert.deepEqual(await read(),initial)
 }
 const resized=await read()
 assert.ok(resized.size[0]<570)
 assert.ok(Math.abs(2*Math.abs(resized.x-initial.x)+resized.size[0]-570)<.01)
 await p.click('#propGaps [data-gap="wall-0"]')
 await p.fill('#measureValue','65.5')
 await p.press('#measureValue','Enter')
 assert.equal(await p.innerText('#directError'),'')
 const saved=await read()
 assert.ok(Math.abs(saved.x-saved.size[0]/2-(initial.x-285)-65.5)<.01)
 await p.click('#workUndo')
 assert.deepEqual(await read(),resized)
 await p.click('#workRedo')
 await p.reload()
 assert.deepEqual(await read(),saved)
})


test('P22.6 两个旧书签只显示统一工作区，不重建旧工具栏或写入方案',async t=>{
 const p=await open(t,'','?classic=1')
 for(const address of [url+'?classic',cad]){
  await p.goto(address)
  await p.waitForSelector('#workUndo')
  assert.equal(await p.locator('body > header,body > footer,a[href*="classic"]').count(),0)
  assert.equal(await stored(p),null)
 }
})

test('P22.6 plan · click clear span, reject crossing obstacles and move only the selected piece',async t=>{
 const p=await open(t,'','')
 await p.click('[data-view-to=plan]')
 await p.evaluate(()=>{
  items=[8200,9500].map(x=>({x,y:3400,type:'茶几',size:[500,450,380],r:0,mat:0,tint:null}))
  applyPieces();zoom=1.7;dx=-230;dy=-140
  inspectOverview({owner:items[0]})
 })
 const gap=p.locator('#propGaps [data-gap="piece-2"]')
 assert.match(await gap.innerText(),/东 800/)
 assert.equal(await p.locator('#directTools button[title^="东侧 · 距 茶几"]:visible').count(),0)
 await p.click('#gapLines')
 await p.locator('#directTools button[title^="东侧 · 距 茶几"]:visible').click({timeout:3000})
 const before=await stored(p)
 await p.fill('#measureValue','5000');await p.press('#measureValue','Enter')
 assert.match(await p.innerText('#directError'),/障碍/)
 assert.deepEqual(await stored(p),before)
 await p.fill('#measureValue','650.25');await p.press('#measureValue','Enter')
 assert.equal(await p.innerText('#directError'),'')
 assert.deepEqual((await current(p)).items.map(o=>o.x),[8349.75,9500])
 await gap.click()
 await p.fill('#measureValue','0');await p.press('#measureValue','Enter')
 assert.equal(await p.innerText('#directError'),'')
 assert.deepEqual((await stored(p)).items.map(o=>o.x),[9000,9500])
 await p.click('#workUndo')
 assert.deepEqual((await current(p)).items.map(o=>o.x),[8349.75,9500])
})

test('P22.6 face snapping, Alt override, angled outlines and swept walls',async t=>{
 const p=await open(t,'Object.assign(window,{resizeProposal,directionalGaps,pathBlocked,footprint})','')
 const r=await p.evaluate(()=>{
  const o={x:8200,y:3400,type:'茶几',size:[500,450,380],r:0,mat:0,tint:null}
  const block=['wall',8612,3000,0,8620,3800,1800]
  const spec={o,size:o.size,axis:0,sign:1,references:[block],obs:[block]}
  const snap=resizeProposal(spec,654,true)
  const off=resizeProposal(spec,654,false)
  const large=resizeProposal(spec,790,false)
  const angled=directionalGaps({...o,r:.5},[block])[2]
  return [snap.value,snap.label,off.value,large.blocked,
   pathBlocked(footprint(o),800,0,[block]),pathBlocked(footprint(o),-800,0,[block]),
   Math.round(angled.gap),Math.round(angled.to[0]-angled.from[0])]
 })
 assert.deepEqual(r,[662,'贴墙',654,true,true,false,76,76])
})

test('P22.6 轴测可改高度、单独撤销，拖过墙面会取消',async t=>{
 const p=await open(t,'window.washer=()=>inspect(serviceFromHit("洗衣机"))','')
 await p.setViewportSize({width:1440,height:940})
 await p.evaluate(()=>washer())
 const read=()=>p.evaluate(()=>items.find(o=>o.type==='洗衣机'))
 const before=await read()
 async function drag(axis,factor){
  const grip=p.locator('.sizeGrip[data-axis="'+axis+'"]:visible').first()
  await grip.waitFor({timeout:3000})
  const {x,y,width,height}=await grip.boundingBox()
  const [dx,dy]=await grip.evaluate(el=>[el.resizeData.vx,el.resizeData.vy])
  await p.mouse.move(x+width/2,y+height/2);await p.mouse.down()
  await p.mouse.move(x+width/2+dx*factor,y+height/2+dy*factor,{steps:4})
  await p.mouse.up()
 }
 await drag(2,-.3)
 const after=await read()
 assert.ok(after.size[2]<895)
 assert.deepEqual([after.x,after.y],[before.x,before.y])
 await drag(1,3)
 assert.match(await p.innerText('#directStatus'),/受阻|碰到|超出/)
 assert.deepEqual(await read(),after)
 await p.click('#workUndo')
 assert.deepEqual(await read(),before)
})

test('关键尺寸 · 总览每类只取一处，选中家具只标自身长宽高',async t=>{
 const p=await workspace(t)
 await p.setViewportSize({width:1440,height:900})
 for(const view of ['plan','iso']){
  await p.click('[data-view-to='+view+']')
  const labels=await p.evaluate(()=>{
   for(const k of measureKeys)measurements[k]=true
   render()
   return [...$('directTools').querySelectorAll('button:not([hidden])')].map(b=>b.title)
  })
  assert.ok(labels.length>0&&labels.length<=5,labels.join(','))
  assert.equal(labels.filter(t=>t.startsWith('墙体/')).length,1)
  assert.ok(labels.every(t=>!t.includes('厚度')))
  const selected=await p.evaluate(()=>{
   inspectOverview({owner:items.find(o=>o.type==='沙发')})
   render()
   return [...$('directTools').querySelectorAll('button:not([hidden]):not(.sizeGrip):not(.turnGrip)')].map(b=>b.title)
  })
  assert.ok(selected.length>0&&selected.length<=(view==='plan'?2:3))
  assert.ok(selected.every(t=>/^沙发 · [宽深高]/.test(t)),selected.join(','))
  await p.click('#propClose')
 }
 await p.click('[data-view-to=enter]')
 await p.locator('#viewLoad').waitFor({state:'hidden'})
 const spans=p.locator('#directTools button:visible')
 await spans.first().waitFor()
 const titles=await spans.evaluateAll(buttons=>buttons.map(b=>b.title))
 assert.ok(titles.length<=3&&titles.every(t=>/^沙发 · [宽深高]/.test(t)),titles.join(','))
})

test('家具图库 · 按需解码 3 个本地模型包，13 种外形和升降尺寸匹配',async t=>{
 const p=await open(t,`window.inspectCollection=async()=>{
  const keys=['activeSet','fittings','recliners']
  const idle=requiredBundles(snapshot()).filter(k=>keys.includes(k))
  await Promise.all(keys.map(loadBundle))
  const models=new Map(keys.flatMap(k=>[...bundles[k].asset]))
  const cases=[]
  for(const type of [g513,...Object.values(activeNames),...Object.values(fittingNames)]){
   const product=products.get(type)
   const sizes=product.sizes||[dimensions({type})]
   for(const size of sizes.concat((product.rise||[]).map(h=>[...sizes[0].slice(0,2),h]))){
    const o={type,size,r:0,x:0,y:0}
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
    modelParts(models,[],type,models.get(type),o,false,(points,index)=>{
     for(const [a,b,c] of points){
      const xyz=[...position(o,a,b),scaledZ(o,c,0)]
      xyz.forEach((v,i)=>{lo[i]=Math.min(lo[i],v);hi[i]=Math.max(hi[i],v)})
     }
    })
    cases.push([type,size,hi.map((v,i)=>Math.round(v-lo[i]))])
   }
  }
  return [idle,models.size,cases]
 }`,'')
 const [idle,count,cases]=await p.evaluate(()=>window.inspectCollection())
 assert.deepEqual(idle,[])
 assert.equal(count,13)
 assert.equal(new Set(cases.map(c=>c[0])).size,10)
 for(const [type,size,actual] of cases)assert.deepEqual(actual,size,type)
})

test('家具图库 · 工作区添加十款、配色、台面和墙面关联、保存与恢复',async t=>{
 const p=await open(t,`window.newNeeds=type=>utilityNeeds(type)`,'')
 assert.equal(await stored(p),null)
 await p.evaluate(()=>{items=[];palette(theme)})
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 await p.selectOption('#zone','-1')
 for(const [part,size,tone] of [['G513','5','#a46440'],['I Chill','2','#654333'],['XD1','1'],['掌控者','0'],['OES'],['JSLQ27'],['X6P'],['烤箱'],['花洒套装',null,'#f6eee0'],['枪灰单槽','1']]){
  const type=await p.locator('#pieceType option').filter({hasText:part}).first().getAttribute('value')
  await p.selectOption('#pieceType',type)
  if(size)await p.selectOption('#seriesSize',size)
  if(tone)await p.selectOption('#fridgeTone',tone)
  await p.click('#addPiece')
  const o=(await stored(p))?.items.find(v=>v.type===type)
  assert.ok(o,part+' '+await p.innerText('#editStatus'))
  if(tone)assert.equal(o.tint,tone)
  if(part==='G513')assert.deepEqual(o.size,[3400,1560,970])
  if(part==='枪灰单槽'){
   assert.equal(o.mount.kind,'table')
   assert.deepEqual(o.size,[700,480,385])
  }
  if(part==='花洒套装'||part==='JSLQ27')assert.equal(o.mount.kind,'wall')
  if(part==='JSLQ27')assert.deepEqual(await p.evaluate(type=>window.newNeeds(type),type),['上水','燃气','电线'])
 }
 const saved=await stored(p)
 assert.ok(await p.evaluate(()=>validPlan(snapshot())))
 await p.reload()
 assert.deepEqual(await current(p),saved)
})


test('家具图库 · 原户型更换九牧水槽、随柜移动与撤销，洗碗机负载保留用户修改',async t=>{
 const p=await open(t,`window.dishwasherLoad=()=>{
  const load=lines=>wholeNetwork(lines,engineeringDefaults).lines.find(u=>u.link?.name===fittingNames.Washer&&u.type==='电线')
  const wire=load([])
  return [wire.watts,wire.circuit,load([{...wire,watts:1900}]).watts]
 }`,'')
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 await p.selectOption('#serviceList','厨房水槽')
 const before=await stored(p),slot=before.items.findIndex(o=>o.type==='厨房水槽')
 await p.selectOption('#serviceCatalog','九牧 枪灰单槽水槽')
 await p.click('#replaceService')
 const sink=(await stored(p)).items[slot]
 assert.equal(sink.type,'九牧 枪灰单槽水槽',await p.innerText('#editStatus'))
 assert.equal(sink.mount.host,before.items[slot].mount.host)
 assert.equal(sink.lift,885)
 await p.selectOption('#serviceList',String(sink.mount.host))
 await p.click('#moveRight')
 assert.equal((await stored(p)).items[slot].x,sink.x+3,await p.innerText('#editStatus'))
 await p.click('#undoPiece')
 await p.click('#undoPiece')
 assert.deepEqual(await stored(p),before)
 await p.selectOption('#pieceType','美的 X6P Ultra 洗碗机')
 await p.click('#addPiece')
 assert.deepEqual(await p.evaluate(()=>window.dishwasherLoad()),[1828,'厨房',1900])
})

const furnitureFixture=`window.stage=(kind='sofa',extra=false)=>{
 const desk=activeNames[kind]
 items=[{type:desk||g513,x:8750,y:3800,r:0,mat:0,tint:null,size:desk?[...products.get(desk).sizes[0]]:[2700,1030,970]}]
 if(extra)items.push(desk?{...items[0],y:2400}:{type:'茶几',x:8100,y:3030,r:0,mat:0,tint:null,size:[360,270,350]})
 palette(theme);inspect(items[0])
}
window.inspectSofa=()=>inspect(items[0])
window.deskPlate=()=>{const b=solids(items[0])[0];return b[6]-b[3]}
window.reach=async()=>{
 await loadBundle('recliners')
 const m=bundles.recliners.asset,o=items[0],front=[Infinity,Infinity]
 modelParts(m,[],g513,m.get(g513),o,false,pts=>{
  for(const [a,b] of pts){
   const [x,y]=position(o,a,b),i=x<o.x?0:1
   front[i]=Math.min(front[i],y)
  }
 })
 return front.map(Math.round)
}`

test('P22.7 · 独立开合、模型左右前沿、背线定位和旧方案兼容',async t=>{
 const p=await open(t,furnitureFixture,'')
 await p.evaluate(()=>stage())
 assert.ok(await p.isVisible('#selectedView'))
 for(const [id,mask] of [['left',1],['right',3],['left',2],['right',0]]){
  const old=await stored(p)
  await p.click('#'+id+'Rest')
  assert.deepEqual(await stored(p),old)
  await p.click('#propApply')
  const o=(await stored(p))?.items[0]
  assert.equal(o?.rests,mask,await p.innerText('#propError'))
  assert.equal(o.y+o.size[1]/2,4315)
  const front=await p.evaluate(()=>reach())
  assert.deepEqual(front.map(y=>y<3080),[!!(mask&1),!!(mask&2)])
  if(mask===3){
   await p.click('#workUndo')
   assert.deepEqual(await stored(p),old)
   await p.click('#workRedo')
   assert.equal((await stored(p)).items[0].rests,3)
   await p.evaluate(()=>inspectSofa())
  }
  if(mask===1){
   await p.reload()
   assert.deepEqual(await current(p),await stored(p))
   await p.evaluate(()=>inspectSofa())
  }
 }
 assert.deepEqual(await p.evaluate(()=>{
  const o=items[0];delete o.rests;o.size[1]=1560
  const old=validPlan(snapshot()),mask=footrests(o)
  o.rests=4
  return [old,mask,validPlan(snapshot())]
 }),[true,3,false])
})

test('P22.7 · 左脚托碰撞时允许独立展开右侧',async t=>{
 const p=await open(t,furnitureFixture,'')
 await p.evaluate(()=>stage('sofa',true))
 await p.click('#leftRest')
 await p.click('#propApply')
 assert.ok(await p.innerText('#propError'))
 assert.equal(await stored(p),null)
 await p.click('#leftRest')
 await p.click('#rightRest')
 await p.click('#propApply')
 assert.equal((await stored(p))?.items[0].rests,2,await p.innerText('#propError'))
})

test('P22.7 · 三款升降桌、规格切换、逐毫米调节、独立灯带和重载',async t=>{
 const p=await open(t,furnitureFixture,'')
 for(const [kind,min,max,w] of [['XD',720,1170,1400],['ChillDesk',730,1220,1200],['Wing',640,1290,1670]]){
  await p.evaluate(k=>stage(k,true),kind)
  await p.selectOption('#propSeries','1')
  if(kind==='ChillDesk')await p.selectOption('#propTone','#654333')
  const slider=p.locator('#deskHeight')
  assert.deepEqual(await slider.evaluate(e=>[+e.min,+e.max]),[min,max])
  await slider.evaluate(e=>{e.value=963;e.dispatchEvent(new Event('input',{bubbles:true}))})
  assert.equal(await p.inputValue('#sizeZ'),'963')
  assert.equal(await p.evaluate(()=>dimensions(items[0])[2]),750)
  await p.click('#propApply')
  const o=(await stored(p))?.items[0]
  assert.equal(o?.size[0],w,await p.innerText('#propError'))
  assert.equal(o.size[2],963)
  if(kind==='ChillDesk')assert.equal(o.tint,'#654333')
  assert.equal(await p.evaluate(()=>deskPlate()),25)
  await p.click('#propStrip button')
  const saved=await stored(p)
  assert.equal(saved.items[0].strip,kind==='ChillDesk'?75:0)
  assert.equal(saved.items[1].strip,undefined)
  await p.locator('#propStrip input').evaluate(e=>{
   e.value=37;e.dispatchEvent(new Event('change',{bubbles:true}))
  })
  saved.items[0].strip=37
  await p.reload()
  assert.deepEqual(await current(p),saved)
 }
})

test('P22.7 · 图库预览跟随规格，键盘旋转不写入方案',async t=>{
 const p=await open(t,'','')
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 await p.selectOption('#pieceType','九牧 枪灰单槽水槽')
 await p.selectOption('#seriesSize','1')
 const canvas=p.locator('#catalogView')
 assert.ok(await canvas.isVisible())
 assert.match(await canvas.getAttribute('aria-label'),/700 × 480/)
 const turn=await canvas.evaluate(e=>e.turn)
 await canvas.press('ArrowRight')
 assert.ok((await canvas.evaluate(e=>e.turn))>turn)
 assert.equal(await stored(p),null)
})

const motorFixture=furnitureFixture+`
window.motionSnapshot=()=>({
 pose:motorSample?.recline,height:motorSample?.size[2],running:!!motorFrame,
 drive:sceneMotor?.owner===items[0],error:$('motorInfo').textContent
})
window.motorSweep=()=>{
 const host=items[0],a={...host,size:[1400,750,755]},b={...host,size:[1400,750,1150]}
 const shelf=['家具/搁板',8300,3520,897,9100,3560,899,10]
 const scene={obs:[shelf],loads:[]}
 return [motionIssue(host,a,a,scene),motionIssue(host,b,b,scene),motionIssue(host,a,b,scene),motionIssue(host,b,a,scene)]
}
window.backObstacle=()=>{
 items.push({type:'茶几',size:[350,100,850],x:8100,y:4490,r:0,mat:0,tint:null})
 palette(theme)
}
window.motionGeometry=async()=>{
 await loadBundle('recliners')
 const models=bundles.recliners.asset
 return [2700,3400].flatMap(w=>[0,25,50,75,100].map(n=>{
  const recline=[n,0,n,0],{depth}=sofaSpan(recline)
  const o={type:g513,r:0,x:0,y:0,mat:0,recline,rests:restMask(recline),size:[w,depth,970]}
  const sides=[[Infinity,-Infinity],[Infinity,-Infinity]]
  let low=Infinity,high=-Infinity
  modelParts(models,[],g513,models.get(g513),o,false,points=>{
   for(const [a,b,z] of points){
    const [x,y]=position(o,a,b),s=sides[x<0?0:1]
    s[0]=Math.min(s[0],y-sofaSpan(recline).offset)
    s[1]=Math.max(s[1],y-sofaSpan(recline).offset)
    low=Math.min(low,z);high=Math.max(high,z)
   }
  })
  return {w,n,sides,low,high}
 }))
}`
async function motorInput(p,id,value){
 await p.locator('#'+id).evaluate((field,v)=>{
  field.value=v;field.dispatchEvent(new Event('input',{bubbles:true}))
 },value)
}
test('P22.8 · 四通道连续姿态、草稿撤销、重载及非法行程',async t=>{
 const p=await open(t,motorFixture,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>stage())
 for(const [id,v] of [['legL',60],['legR',35],['backL',40],['backR',70]])await motorInput(p,id,v)
 assert.equal(await stored(p),null)
 await p.click('#propApply')
 const saved=await stored(p),o=saved?.items[0]
 assert.deepEqual(o?.recline,[60,35,40,70],await p.innerText('#propError'))
 assert.equal(o.size[1],1477.5)
 assert.equal(o.y,3705.75)
 await p.reload()
 assert.deepEqual(await current(p),saved)
 await p.evaluate(()=>inspectSofa())
 await motorInput(p,'backR',10)
 await p.click('#propApply')
 await p.click('#workUndo')
 assert.deepEqual(await stored(p),saved)
 assert.ok(await p.evaluate(()=>{
  const plan=snapshot()
  return [[-1,35,40,70],[60,35,40,101],[60,0,0,0],[60,35,40],{}].every(v=>{
   plan.items[0].recline=v
   return !validPlan(plan)
  })
 }))
})
test('P22.8 · 仅左靠背遇阻，右侧可动，取消不保存',async t=>{
 const p=await open(t,motorFixture,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>{stage();backObstacle()})
 await motorInput(p,'backL',100)
 assert.match(await p.innerText('#motorInfo'),/停止.*茶几/)
 await p.click('#propApply')
 assert.equal(await stored(p),null)
 await motorInput(p,'backL',0)
 await motorInput(p,'backR',75)
 assert.match(await p.innerText('#motorInfo'),/完成/)
 await p.click('#propClose')
 assert.equal(await stored(p),null)
})
test('P22.8 · 升降桌双向穿越薄搁板均被拦截，停止保留当前行程',async t=>{
 const p=await open(t,motorFixture,'')
 await p.evaluate(()=>stage('ChillDesk'))
 assert.deepEqual(await p.evaluate(()=>motorSweep()),['','','碰到搁板','碰到搁板'])
 const h=await p.evaluate(()=>{
  const e=document.getElementById('deskHeight')
  e.value=1210;e.dispatchEvent(new Event('input',{bubbles:true}))
  // The first two frames may still round to 750 mm, which the plan omits.
  return new Promise(resolve=>{
   function stopAfterTravel(){
    const {height,running}=motionSnapshot()
    if(running&&height<751)return requestAnimationFrame(stopAfterTravel)
    document.getElementById('stopMotor').click()
    resolve(height)
   }
   requestAnimationFrame(stopAfterTravel)
  })
 })
 assert.ok(h>=751&&h<1210,h)
 assert.equal(+(await p.inputValue('#sizeZ')),Math.round(h))
 assert.equal(await stored(p),null)
 await p.click('#propApply')
 assert.equal((await stored(p)).items[0].size[2],Math.round(h))
})
test('P22.8 · 三座与四座的左右网格、靠背转轴及地面边界',async t=>{
 const p=await open(t,motorFixture,'')
 const data=await p.evaluate(()=>motionGeometry())
 for(const {w,n,sides,low,high} of data){
  const [l,r]=sides
  assert.ok(low>=-.1&&high<=971,JSON.stringify({w,n,low,high}))
  assert.ok(Math.abs(l[0]+515+5.3*n)<1,JSON.stringify(l))
  assert.ok(Math.abs(r[0]+515)<1&&Math.abs(r[1]-515)<1,JSON.stringify(r))
  if(n)assert.ok(l[1]>515&&l[1]<=516+1.85*n,JSON.stringify({w,n,l}))
 }
})

test('P22.8 · 不等动画完成直接应用也检查桌板经过的薄搁板',async t=>{
 const p=await open(t,motorFixture,'')
 await p.evaluate(()=>{
  stage('ChillDesk')
  M.B.push(['家具/搁板',8300,3520,897,9100,3560,899,10])
  const target=document.getElementById('deskHeight')
  target.value=1150
  target.dispatchEvent(new Event('input',{bubbles:true}))
  document.getElementById('propApply').click()
 })
 assert.match(await p.innerText('#propError'),/运动途中.*搁板/)
 assert.equal(await stored(p),null)
 await p.waitForFunction(()=>/停止.*搁板/.test(document.getElementById('motorInfo').textContent))
 assert.ok((await p.evaluate(()=>motionSnapshot())).height<897)
 await p.click('#propClose')
 assert.equal(await stored(p),null)
})

test('P22.8 · 转向后单侧连续伸缩不移动底座，收拢后回到原深度',async t=>{
 const p=await open(t,motorFixture,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>stage())
 await p.fill('#propDegrees','90')
 await p.click('#propApply')
 const base=(await stored(p))?.items[0]
 assert.equal(base?.r,1,await p.innerText('#propError'))
 for(const [leg,back] of [[63,17],[32,95],[0,0]]){
  await p.evaluate(()=>inspectSofa())
  await motorInput(p,'legR',leg)
  await motorInput(p,'backL',back)
  await p.click('#propApply')
  const o=(await stored(p)).items[0]
  assert.ok(Math.abs(o.x-base.x-(5.3*leg-1.85*back)/2)<.001,await p.innerText('#propError'))
  assert.equal(o.y,base.y)
  assert.ok(Math.abs(o.size[1]-1030-5.3*leg-1.85*back)<.001)
  assert.deepEqual(o.recline,leg?[0,leg,back,0]:undefined)
 }
})

const memoryFixture=motorFixture+`
window.gapNow=()=>motorMark
window.shelf=()=>M.B.push(['家具/搁板',8300,3520,897,9100,3560,899,10])
window.bookOnDesk=()=>{
 const book={type:'书籍',x:8750,y:3800,z:0,angle:0,power:100}
 const issue=fitOrnament(book,null,'table').issue
 dress.added.push(book)
 palette(theme);inspect(items[0])
 return {issue,book}
}
window.overBook=()=>{
 const loads=motionScene(items[0]).loads
 const top=Math.max(...loads.map(b=>b[6]))
 M.B.push(['家具/灯架',8720,3780,top+100,8780,3820,top+102,10])
 return top
}
window.spinGap=r=>{
 const o={...items[0],r}
 const obstacle=partBox(o,['家具/挡板',-830,-905,0,-470,-635,350,10])
 const measure=sofaClearances(o,o,{obs:[obstacle]},[1,0,0,0])
 const mark=measure(motionPose(o,o,[10,0,0,0]))
 const scene={obs:[obstacle],loads:[]}
 motionIssue(o,o,motionPose(o,o,[30,0,0,0]),scene)
 return {gap:mark?.gap,hit:scene.hit}
}
`
async function memoryPage(t){
 const p=await open(t,memoryFixture,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 return p
}
test('P22.9 · 沙发双记忆位独立保存、重载、切换及撤销',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>stage())
 const slots=p.locator('#poseMemory button')
 assert.equal(await slots.first().isDisabled(),true)
 await slots.nth(1).click()
 for(const [id,v] of [['legL',65],['legR',10],['backL',41],['backR',55]])await motorInput(p,id,v)
 await slots.nth(3).click()
 const first=await stored(p)
 assert.deepEqual(first.items[0].memories,[[0,0,0,0],[65,10,41,55]])
 assert.equal(first.items[0].recline,undefined)
 await p.click('#propClose')
 await p.reload()
 await p.evaluate(()=>inspectSofa())
 await slots.nth(2).click()
 const opened=await stored(p)
 assert.deepEqual(opened.items[0].recline,[65,10,41,55],await p.innerText('#motorInfo'))
 await p.evaluate(()=>inspectSofa())
 await slots.first().click()
 assert.equal((await stored(p)).items[0].size[1],1030)
 await p.click('#workUndo')
 assert.deepEqual(await stored(p),opened)
 assert.ok(await p.evaluate(()=>{
  const plan=structuredClone(snapshot())
  return [1,[],[null,3],[[0,101,0,0],null],[[0,0,0],null]].every(v=>{
   plan.items[0].memories=v
   return !validPlan(plan)
  })
 }))
})
test('P22.9 · 旋转后净距仍按座架计算，记忆目标遇阻标点且不提交',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>stage('sofa',true))
 for(const r of [0,.5,1,2,3]){
  const state=await p.evaluate(r=>spinGap(r),r)
  assert.ok(Math.abs(state.gap-67)<.001,JSON.stringify(state))
  assert.ok(state.hit.blocked&&state.hit.to.every(Number.isFinite))
 }
 await motorInput(p,'legL',10)
 assert.match(await p.innerText('#motorGap'),/净距 67 mm.*左脚托.*茶几/)
 await motorInput(p,'legL',100)
 await p.locator('#poseMemory button').nth(1).click()
 const saved=await stored(p)
 await motorInput(p,'legL',0)
 await p.locator('#poseMemory button').first().click()
 assert.match(await p.innerText('#motorGap'),/碰撞 0 mm.*茶几.*XYZ/)
 assert.deepEqual(await stored(p),saved)
 assert.ok(Math.abs((await p.evaluate(()=>gapNow().to))[1]-3165)<.1)
 if(process.env.POSE_CAPTURE)await p.screenshot({path:process.env.POSE_CAPTURE})
 await p.click('#propClose')
 await p.waitForFunction(()=>!gapNow())
})
test('P22.9 · 桌高记忆带动书籍，撤销及重载保持挂接',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>stage('ChillDesk'))
 const {issue,book}=await p.evaluate(()=>bookOnDesk())
 assert.ok(!issue,issue)
 assert.equal(book.mount.host,0)
 await motorInput(p,'deskHeight',990)
 await p.locator('#poseMemory button').nth(1).click()
 const saved=await stored(p)
 assert.equal(saved.items[0].size[2],750)
 await p.reload()
 await p.evaluate(()=>inspectSofa())
 await p.locator('#poseMemory button').first().click()
 const lifted=await stored(p)
 assert.equal(lifted.items[0].size[2],990,await p.innerText('#motorInfo'))
 assert.equal(lifted.dress.added[0].z,book.z+240)
 assert.deepEqual(lifted.dress.added[0].mount,book.mount)
 await p.click('#workUndo')
 assert.deepEqual(await stored(p),saved)
 await p.reload()
 assert.deepEqual(await current(p),saved)
})
test('P22.9 · 桌板对薄搁板的净距与碰撞点，独立草稿不被自动覆盖',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>{stage('ChillDesk');shelf()})
 await motorInput(p,'deskHeight',811)
 assert.match(await p.innerText('#motorGap'),/净距 86 mm.*搁板/)
 await p.locator('#poseMemory button').nth(1).click()
 await motorInput(p,'deskHeight',1150)
 const hit=await p.evaluate(()=>gapNow())
 assert.ok(hit.blocked&&hit.to[2]>=897&&hit.to[2]<=899)
 const saved=await stored(p)
 await motorInput(p,'sizeX',1420)
 await p.locator('#poseMemory button').first().click()
 assert.deepEqual(await stored(p),saved)
 assert.match(await p.innerText('#motorInfo'),/其他修改/)
})

test('P22.9 · 书籍先接触障碍，桌板仍有余量也不能穿越',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>{stage('ChillDesk');bookOnDesk()})
 const top=await p.evaluate(()=>overBook())
 assert.ok(top>750)
 await motorInput(p,'deskHeight',810)
 assert.match(await p.innerText('#motorGap'),/净距 40 mm.*桌上物品.*灯架/)
 await motorInput(p,'deskHeight',859)
 assert.match(await p.innerText('#motorInfo'),/停止.*灯架/)
 assert.ok(Math.abs(await p.evaluate(()=>gapNow().to[2])-top-100)<.1)
 await p.click('#propApply')
 assert.equal(await stored(p),null)
})
test('P22.9 · 升降桌快速切换记忆再关闭，取消未完成行程',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>stage('Wing'))
 const slots=p.locator('#poseMemory button')
 for(const [i,v] of [[1,1220],[3,680]]){
  await motorInput(p,'deskHeight',v)
  await slots.nth(i).click()
 }
 const saved=await stored(p)
 assert.deepEqual(saved.items[0].memories,[1220,680])
 await motorInput(p,'deskHeight',800)
 await p.emulateMedia({reducedMotion:'no-preference'})
 const moving=await p.evaluate(()=>{
  const controls=document.querySelectorAll('#poseMemory button')
  controls[0].click()
  controls[2].click()
  const moving=motionSnapshot().running
  document.getElementById('propClose').click()
  return moving
 })
 assert.ok(moving)
 await p.waitForFunction(()=>!motionSnapshot().running)
 assert.deepEqual(await stored(p),saved)
})

async function saveNamed(p,name,linked=false){
 await p.locator('#poseLibrary').evaluate(d=>d.open=true)
 await p.fill('#poseName',name)
 if(linked)await p.locator('#posePeers input').first().check()
 await p.click(linked?'#saveLinked':'#savePose')
}
test('P22.10 · 自定义多组沙发记忆、覆盖、重载、删除及非法导入',async t=>{
 const p=await memoryPage(t)
 await p.evaluate(()=>stage())
 await saveNamed(p,'坐姿')
 await motorInput(p,'backL',27)
 await saveNamed(p,'阅读')
 await motorInput(p,'legR',36)
 await saveNamed(p,'阅读')
 const saved=await stored(p)
 assert.deepEqual(saved.items[0].presets.map(v=>v.value),[[0,0,0,0],[0,36,27,0]])
 await p.reload()
 await p.evaluate(()=>{inspectSofa();document.querySelector('#poseLibrary').open=true})
 await p.getByText('姿态 · 阅读',{exact:true}).click()
 assert.deepEqual((await stored(p)).items[0].recline,[0,36,27,0])
 await p.evaluate(()=>{inspectSofa();document.querySelector('#poseLibrary').open=true})
 await p.getByLabel('删除姿态 · 阅读').click()
 assert.equal((await stored(p)).items[0].presets.length,1)
 assert.ok(await p.evaluate(()=>{
  const plan=structuredClone(snapshot()),o=plan.items[0],r=o.presets[0]
  return [[r,r],[{...r,name:' '}],[{...r,value:[0,0,0,101]}],[{...r,linked:1}],{}].every(v=>{
   o.presets=v;return !validPlan(plan)
  })
 }))
})
test('P22.10 · 预检薄板与茶几，安全位置可单独应用，目标不变',async t=>{
 for(const sofa of [false,true]){
  const p=await memoryPage(t)
  await p.evaluate(sofa=>{if(sofa)stage('sofa',true);else{stage('ChillDesk');shelf()}},sofa)
  await motorInput(p,sofa?'legL':'deskHeight',sofa?100:1150)
  const sample=await p.evaluate(()=>motionSnapshot())
  assert.equal(sofa?sample.pose[0]:sample.height,sofa?22:896)
  assert.match(await p.innerText('#motorLimit'),/安全上限/)
  assert.equal(await stored(p),null)
  await saveNamed(p,'全部展开')
  await p.click('#useSafe')
  const o=(await stored(p)).items[0]
  assert.equal(sofa?o.recline[0]:o.size[2],sofa?22:896)
  assert.equal(sofa?o.presets[0].value[0]:o.presets[0].value,sofa?100:1150)
 }
})
const linkedFixture=memoryFixture+`
window.resetDesks=()=>{
 items.forEach(o=>o.size=[1400,750,750])
 palette(theme);savePlan();loadProperty();$('poseLibrary').open=true
}
window.pair=()=>{
 stage('ChillDesk',true)
 items[1].size=[1400,750,950]
 palette(theme)
}`
async function linkedPage(t,hook=''){
 const p=await open(t,linkedFixture+hook,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>pair())
 await motorInput(p,'deskHeight',1050)
 await saveNamed(p,'站立',true)
 await p.evaluate(()=>resetDesks())
 return p
}
test('P22.10 · 联动整组保存、重载、一键切换、撤销和删除',async t=>{
 const p=await linkedPage(t),before=await stored(p)
 assert.deepEqual(before.items.map(o=>o.presets[0].value),[1050,950])
 await p.reload()
 await p.evaluate(()=>{inspectSofa();document.querySelector('#poseLibrary').open=true})
 await p.getByText('联动 · 站立',{exact:true}).click()
 assert.deepEqual((await stored(p)).items.map(o=>o.size[2]),[1050,950],await p.innerText('#motorInfo'))
 await p.click('#propClose')
 await p.click('#workUndo')
 assert.deepEqual(await stored(p),before)
 await p.evaluate(()=>{inspectSofa();document.querySelector('#poseLibrary').open=true})
 await p.getByLabel('删除联动 · 站立').click()
 assert.ok((await stored(p)).items.every(o=>!o.presets))
})
test('P22.10 · 联动共同行程、遇阻不写入、整组应用安全停点',async t=>{
 const p=await linkedPage(t),before=await stored(p)
 await p.evaluate(()=>shelf())
 await p.getByText('联动 · 站立',{exact:true}).click()
 assert.match(await p.innerText('#motorLimit'),/896 mm.*847 mm/)
 if(process.env.SCENE_CAPTURE)await p.locator('#property').screenshot({path:process.env.SCENE_CAPTURE})
 assert.deepEqual(await stored(p),before)
 await p.click('#useSafe')
 assert.deepEqual((await stored(p)).items.map(o=>o.size[2]),[896,847])
})
test('P22.10 · 运动前显示预检，联动中关闭取消全部草稿',async t=>{
 const p=await linkedPage(t),before=await stored(p)
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.getByText('联动 · 站立',{exact:true}).click()
 assert.match(await p.innerText('#motorLimit'),/1050 mm.*950 mm/)
 assert.ok((await p.evaluate(()=>motionSnapshot())).running)
 await p.click('#propClose')
 await p.waitForFunction(()=>!motionSnapshot().running)
 assert.deepEqual(await stored(p),before)
})

test('P22.10 · 沙发和升降桌跨品类联动，桌面挂件随动',async t=>{
 const p=await open(t,memoryFixture+`
 window.mixedScene=()=>{
  stage()
  const sofa=items[0]
  const desk={type:activeNames.ChillDesk,x:8750,y:2400,r:0,mat:0,tint:null,size:[1400,750,750]}
  items=[sofa,desk]
  palette(theme)
  const book={type:'书籍',x:8750,y:2400,z:0,angle:0,power:100}
  const result=fitOrnament(book,null,'table')
  if(result.issue)throw Error(result.issue)
  dress.added.push(book)
  for(const [o,value] of [[sofa,[32,0,20,0]],[desk,920]])o.presets=[{name:'阅读',linked:true,value}]
  palette(theme);inspect(sofa);$('poseLibrary').open=true
  return book.z
 }`,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 const z=await p.evaluate(()=>mixedScene())
 await p.getByText('联动 · 阅读',{exact:true}).click()
 const data=await stored(p)
 assert.ok(data,await p.innerText('#motorInfo'))
 assert.deepEqual(data.items[0].recline,[32,0,20,0])
 assert.equal(data.items[1].size[2],920)
 assert.equal(data.dress.added[0].z,z+170)
})
test('P22.10 · 首屏光照网格的 69000 个采样点与房间边界完全一致',async t=>{
 const p=await open(t,'window.sameGrid=()=>roomGrid.every((v,i)=>v===getRoom(i%300*50-500,Math.floor(i/300)*50-500))','')
 assert.ok(await p.evaluate(()=>sameGrid()))
})

test('P22.10 · 两张对向沙发的脚托只在相互展开后碰撞',async t=>{
 const p=await open(t,memoryFixture+`
 window.opposed=()=>{
  stage()
  const a=items[0]
  a.y=4260
  a.presets=[{name:'观影',linked:true,value:[100,100,0,0]}]
  items.push({...structuredClone(a),r:2,y:2500})
  palette(theme);inspect(a);$('poseLibrary').open=true
 }`,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>opposed())
 await p.getByText('联动 · 观影',{exact:true}).click()
 const info=await p.innerText('#motorLimit')
 assert.match(info,/68%.*68%.*68%.*68%/)
 assert.ok(await p.evaluate(()=>gapNow().blocked))
 assert.equal(await stored(p),null)
 await p.click('#useSafe')
 assert.deepEqual((await stored(p)).items.map(o=>o.recline),[[68,68,0,0],[68,68,0,0]])
})
test('P22.10 · 场景运行时改动房间或朝向可中断，草稿不会被丢弃',async t=>{
 const p=await linkedPage(t),before=await stored(p)
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.getByText('联动 · 站立',{exact:true}).click()
 await motorInput(p,'propDegrees',90)
 assert.equal((await p.evaluate(()=>motionSnapshot())).running,false)
 assert.equal(await p.inputValue('#propDegrees'),'90')
 assert.deepEqual(await stored(p),before)
})

test('P22.11 · 只保存时序，重载后延时、分组和速度生效，延时内可撤回',async t=>{
 const p=await linkedPage(t,`
 window.timeline=()=>{
  $('poseList').querySelector('button').click()
  const r=linkedMotion.route
  return [r.duration,...[200,450,650,1250,1850].map(ms=>r.sample(ms).map(poseValue))]
 }`)
 await p.getByLabel('设置联动 · 站立').click()
 const field=(name,i)=>p.locator('#sceneTiming [data-timing="'+name+'"]').nth(i)
 await field('step',0).fill('2')
 await field('delay',1).fill('0.25')
 await field('speed',1).fill('200')
 if(process.env.SEQUENCE_CAPTURE){
  await p.setViewportSize({width:1200,height:1260})
  await p.locator('#sceneSettings').scrollIntoViewIfNeeded()
  await p.locator('#property').screenshot({path:process.env.SEQUENCE_CAPTURE})
 }
 await p.click('#saveTiming')
 const saved=await stored(p)
 assert.deepEqual(saved.items.map(o=>o.presets[0].timing),[{step:2,delay:0,speed:100},{step:1,delay:250,speed:200}])
 assert.deepEqual(saved.items.map(o=>o.presets[0].value),[1050,950])
 await p.reload()
 await p.evaluate(()=>{inspectSofa();document.querySelector('#poseLibrary').open=true})
 await p.emulateMedia({reducedMotion:'no-preference'})
 assert.deepEqual(await p.evaluate(()=>timeline()),[1850,[750,750],[750,850],[750,950],[900,950],[1050,950]])
 await p.click('#stopMotor')
 assert.deepEqual(await stored(p),saved)
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.getByText('联动 · 站立',{exact:true}).click()
 assert.deepEqual((await stored(p)).items.map(o=>o.size[2]),[1050,950])
})
test('P22.11 · 对向沙发自动先收后放，整体撤销，目标记忆不变',async t=>{
 const p=await open(t,memoryFixture+`
 window.exchange=()=>{
  stage()
  const a=items[0]
  a.y=4260
  const b={...structuredClone(a),r:2,y:2500}
  const extended=motionPose(b,b,[100,100,0,0])
  items=[a,extended]
  a.presets=[{name:'换座',linked:true,value:[100,100,0,0],timing:{step:1,delay:0,speed:100}}]
  extended.presets=[{name:'换座',linked:true,value:[0,0,0,0],timing:{step:2,delay:0,speed:100}}]
  palette(theme);savePlan();inspect(a);$('poseLibrary').open=true
 }`,'')
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.evaluate(()=>exchange())
 const before=await stored(p)
 await p.getByText('联动 · 换座',{exact:true}).click()
 assert.match(await p.innerText('#motorInfo'),/自动让位 #2 → #1/)
 const data=await stored(p)
 assert.deepEqual(data.items.map(o=>o.recline),[[100,100,0,0],[0,0,0,0]])
 assert.deepEqual(data.items.map(o=>o.presets),before.items.map(o=>o.presets))
 await p.click('#propClose')
 await p.click('#workUndo')
 assert.deepEqual(await stored(p),before)
})
test('P22.11 · 旧场景可用，拒绝非法步骤、速度、延时及不完整设置',async t=>{
 const p=await linkedPage(t,`
 window.validateTiming=()=>{
  const o=items[0],preset=o.presets[0]
  return [undefined,null,{step:1},{step:0},{step:1.5},{speed:301},{speed:24},{delay:-1},{delay:60001},{delay:60000,speed:25,step:200}]
   .map((v,i)=>!!validPresets({...o,presets:[{...preset,timing:i<3?v:{...preset.timing,...v}}]}))
 }`)
 assert.deepEqual(await p.evaluate(()=>validateTiming()),[true,false,false,false,false,false,false,false,false,true])
 const before=await stored(p)
 await p.getByLabel('设置联动 · 站立').click()
 await p.locator('[data-timing="speed"]').first().fill('0')
 await p.click('#saveTiming')
 assert.match(await p.innerText('#motorInfo'),/25–300%/)
 assert.deepEqual(await stored(p),before)
})

test('P22.11 · 后一步遇薄板时保留已完成的步骤，预览无越界，停点需确认',async t=>{
 const p=await linkedPage(t,`
 window.orderedStop=()=>{
  shelf()
  $('poseList').querySelector('button').click()
  const r=linkedMotion.route
  const end=r.sample(r.duration).map(poseValue)
  let prior=[750,750]
  for(let ms=0;ms<r.duration;ms++){
   const frame=r.sample(ms).map(poseValue)
   if(frame.some((v,i)=>v<prior[i]||v>end[i]))return false
   prior=frame
  }
  return [r.sample(800).map(poseValue),end,r.hit.issue]
 }`)
 await p.getByLabel('设置联动 · 站立').click()
 await p.locator('[data-timing="step"]').first().fill('2')
 await p.click('#saveTiming')
 const before=await stored(p)
 await p.emulateMedia({reducedMotion:'no-preference'})
 const [boundary,end,issue]=await p.evaluate(()=>orderedStop())
 assert.deepEqual(boundary,[750,950])
 assert.deepEqual(end,[896,950])
 assert.match(issue,/搁板/)
 await p.waitForSelector('#useSafe')
 assert.deepEqual(await stored(p),before)
 await p.click('#useSafe')
 assert.deepEqual((await stored(p)).items.map(o=>o.size[2]),end)
})
test('P22.11 · 同步交接时以实际时刻判断相向净距，避免多余的串行让位',async t=>{
 const p=await open(t,memoryFixture+`
 window.crossFade=()=>{
  stage()
  const a=items[0]
  a.y=4260
  const b={...structuredClone(a),r:2,y:2500}
  items=[a,motionPose(b,b,[100,100,0,0])]
  palette(theme)
  const targets=items.map((host,i)=>({host,target:poseAt(host,host,i?[0,0,0,0]:[100,100,0,0]),timing:defaultTiming}))
  const paths=targets.map(({host,target})=>motorPath(host,target,host))
  const r=sequencePlan(paths,targets)
  return [r.order,r.duration,!!r.verify(),...[0,850,1700].map(t=>Math.round(peerClearance(paths,r.sample(t)).gap))]
 }`,'')
 assert.deepEqual(await p.evaluate(()=>crossFade()),['#1 + #2',1700,false,200,200,200])
})

test('P22.12 cabinet bays fit before commit, copy, undo and restore without resizing the appliances',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 await p.selectOption('#builtInType','定制橱柜')
 await p.click('#addBuiltIn')
 assert.equal(await p.innerText('#propTitle'),'定制橱柜')
 const initial=await stored(p)
 const bays=p.locator('#bayFields select')
 await bays.nth(0).selectOption('洗碗机')
 await bays.nth(1).selectOption('烤箱')
 await bays.nth(2).selectOption('燃气灶')
 await p.click('#propApply')
 assert.match(await p.innerText('#propError'),/至少需要/)
 assert.deepEqual(await stored(p),initial)
 await bays.nth(2).selectOption('抽屉')
 await p.click('#propApply')
 assert.equal(await p.innerText('#propError'),'')
 const cfg={bays:['洗碗机','烤箱','抽屉'],shelves:1}
 assert.deepEqual((await stored(p)).items.at(-1).cabinet,cfg)
 await p.click('#propClose')
 await p.click('#copyPiece')
 const copies=()=>p.evaluate(()=>items.filter(o=>o.type==='定制橱柜').map(o=>o.cabinet))
 assert.deepEqual(await copies(),[cfg,cfg])
 await p.click('#undoPiece')
 assert.deepEqual(await copies(),[cfg])
 await p.click('#finishEdit')
 await p.reload()
 assert.deepEqual(await copies(),[cfg])
 assert.deepEqual(await p.evaluate(()=>{
  const o=items.at(-1),p=snapshot()
  const shapes=pieceParts({...o,size:[2050,630,905]},kit.get(o.type)).filter(b=>b.unit).map(b=>b.unit.width)
  return [shapes,validPlan(p),...[null,{bays:[],shelves:4},{bays:['无效'],shelves:1},{bays:['层板'],shelves:99}].map(cabinet=>validPlan({...p,items:[{...o,cabinet}]}))]
 }),[[598,595],true,false,false,false,false])
})

test('P22.12 both sink widths, cooktop, dishwasher and oven fit fixed apertures and turn with their case',async t=>{
 const p=await open(t,`window.caseCheck=()=>{
 const o={type:'定制橱柜',x:8750,y:3600,r:1,mat:0,tint:null,size:[4200,620,900],cabinet:{bays:Object.keys(inserts),shelves:1}}
 const plan={...snapshot(),items:[o]}
 const parts=pieceParts(o,kit.get(o.type)),units=parts.filter(b=>b.unit)
 const poses=units.map(source=>embeddedPiece({owner:o,source}))
 const holes=units.slice(2).map(b=>!parts.some(m=>m[7]===27&&m[1]<b.unit.x*1800/4200&&m[4]>b.unit.x*1800/4200&&m[2]<0&&m[5]>0))
 return [validItems([o]),requiredBundles(plan),poses.map(v=>v.r),holes,poses.map(v=>v.size[0]),poses.every((v,i)=>!i||v.y>poses[i-1].y)]
 }`,'')
 const [ok,packs,turns,holes,widths,order]=await p.evaluate(()=>caseCheck())
 assert.ok(ok&&order)
 assert.ok(packs.includes('services')&&packs.includes('fittings'))
 assert.deepEqual(turns,[1,1,1,1,2])
 assert.deepEqual(holes,[true,true,true])
 assert.deepEqual(widths,[598,595,700,780,470])
})

test('P22.12 shelving, clothes rail, wall TV, hood and water heater persist with valid wall anchors',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 const types=await p.locator('#builtInType option').evaluateAll(opts=>opts.map(o=>o.value))
 for(const i of [0,2,3,4,5]){
  await p.selectOption('#builtInType',types[i])
  await p.click('#addBuiltIn')
  assert.equal(await p.innerText('#propTitle'),types[i])
  if(i<=2){
   await p.selectOption('#shelfCount','3')
   await p.selectOption('#bayCount','2')
  }else{
   assert.ok(await p.locator('#hangWall option').count()>1)
   const before=await stored(p)
   await p.fill('#hangHeight','2700')
   await p.click('#propApply')
   assert.match(await p.innerText('#propError'),/层高/)
   assert.deepEqual(await stored(p),before)
   await p.fill('#hangHeight','1300')
  }
  await p.click('#propApply')
  assert.equal(await p.innerText('#propError'),'')
  await p.click('#propClose')
 }
 await p.click('#finishEdit')
 await p.reload()
 const data=await current(p)
 const [wardrobe,shelf,...units]=data.items.slice(-5)
 assert.deepEqual(wardrobe.cabinet,{bays:['挂衣','柜门'],shelves:3})
 assert.deepEqual(shelf.cabinet,{bays:['层板','层板'],shelves:3})
 assert.ok(units.every(o=>o.mount.kind==='wall'&&!o.mount.lost&&o.hang===1300))
 assert.ok(await p.evaluate(()=>validPlan(snapshot())&&items.slice(-3).every(o=>elevation(o)===1300)))
})

test('P22.12 narrow case, appliance preset and manual wall selection stay local until applied',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=furniture]')
 await p.click('[data-command=arrangePlan]')
 await p.selectOption('#builtInType','定制橱柜')
 await p.fill('#caseWidth','800')
 await p.click('#addBuiltIn')
 assert.equal(await p.inputValue('#bayCount'),'1')
 const before=await stored(p)
 assert.equal(before.items.at(-1).size[0],800)
 await p.click('#fillKitchen')
 assert.equal(await p.inputValue('#sizeX'),'3100')
 assert.deepEqual(await p.locator('#bayFields select').evaluateAll(fields=>fields.map(f=>f.value)),['洗碗机','水槽 780','烤箱','燃气灶'])
 assert.deepEqual(await stored(p),before)
 await p.click('#propClose')
 await p.selectOption('#builtInType','壁挂电视')
 await p.click('#addBuiltIn')
 const tv=(await stored(p)).items.at(-1)
 await p.selectOption('#propRoom',{label:'主卧'})
 const faces=await p.locator('#hangWall option').evaluateAll(opts=>opts.map(o=>o.value))
 let changed=false
 for(const face of faces){
  if(!face||face==='墙体/'+tv.mount.name+':'+tv.mount.side)continue
  await p.selectOption('#hangWall',face)
  await p.click('#propApply')
  const next=(await stored(p)).items.at(-1)
  if(await p.innerText('#propError')){assert.deepEqual(next,tv);continue}
  assert.equal(face,'墙体/'+next.mount.name+':'+next.mount.side)
  changed=true
  break
 }
 assert.ok(changed)
})

test('P22.13 · WASD 轻触、长按、失焦、属性面板和打字互不干扰',async t=>{
 const p=await open(t,`
 window.walkState=()=>[X,Y,keys.size,active]
 window.inspectInWalk=()=>inspect(items[0])
 `,'')
 await p.click('[data-view-to=enter]')
 await p.waitForSelector('#viewLoad',{state:'hidden'})
 const state=()=>p.evaluate(()=>walkState())
 for(const key of 'wasd'){
  const [x,y]=await state()
  await p.keyboard.press(key)
  await p.waitForFunction(([x,y])=>Math.hypot(walkState()[0]-x,walkState()[1]-y)>1,[x,y])
 }
 await p.click('#more')
 await p.locator('#opts button').filter({hasText:'灯光与吊顶'}).click()
 assert.ok(await p.isVisible('#ceilingPlan'))
 await p.click('#collapsePanel')
 await p.evaluate(()=>inspectInWalk())
 await p.locator('#sizeX').focus()
 const before=await state()
 await p.keyboard.press('w')
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 assert.deepEqual(await state(),before)
 await p.focus('#propClose')
 await p.keyboard.down('w')
 await p.waitForFunction(x=>Math.abs(walkState()[0]-x)>36,before[0])
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
 assert.equal((await state())[2],0)
 await p.keyboard.up('w')
})

test('P22.13 · 自由净宽、逐格层板、柜门和抽屉开合、拆单及回退',async t=>{
 const p=await open(t,`
 window.showCase=()=>{
  items=[{type:'定制书柜',x:8660,y:4600,r:0,mat:1,size:[1800,430,1640],cabinet:{bays:['柜门','层板','抽屉'],shelves:2}}]
  palette(theme);inspect(items[0])
 }
 window.bill=()=>[solids(items[0]).filter(b=>b[2]<4200).length,caseBudget(picked).rows]
 `,'')
 await p.evaluate(()=>showCase())
 const parts=p.locator('#bayFields article')
 await parts.nth(0).locator('.span').fill('560')
 await parts.nth(1).locator('.levels').fill('380, 790, 1060')
 await parts.nth(0).locator('.openBay').click()
 await parts.nth(2).locator('.openBay').click()
 await p.click('#caseBill summary')
 await p.fill('#caseRate','205')
 await p.click('#propApply')
 assert.equal(await p.innerText('#propError'),'')
 const plan=await stored(p),cfg=plan.items[0].cabinet
 assert.deepEqual(cfg.opened,[1,0,1])
 assert.deepEqual(cfg.levels[1],[380,790,1060])
 assert.equal(cfg.rate,205)
 const [widths,opened,rows]=await p.evaluate(()=>[cabinetLayout(items[0]).widths,...bill()])
 assert.deepEqual(widths,[560,584,584])
 assert.ok(opened>=2)
 assert.equal(rows.filter(row=>row[3]==='层板').length,5)
 assert.ok(rows.some(row=>row[3]==='抽底'))
 assert.ok(rows.slice(1).every(row=>Math.abs(row[8]*205-row[9])<.02))
 const download=p.waitForEvent('download')
 await p.click('#exportCuts')
 assert.match(fs.readFileSync(await (await download).path(),'utf8'),/定制书柜.*层板/)
 await parts.nth(1).locator('.levels').fill('740,600')
 await p.click('#propApply')
 assert.match(await p.innerText('#propError'),/层板/)
 assert.deepEqual(await stored(p),plan)
 await parts.nth(1).locator('.levels').fill('380,790,1060')
 await parts.nth(0).locator('.openBay').click()
 await parts.nth(2).locator('.openBay').click()
 await p.click('#propApply')
 assert.deepEqual((await stored(p)).items[0].cabinet.opened,[0,0,2])
 await parts.nth(2).locator('.shutDrawer').click()
 await p.click('#propApply')
 assert.equal((await stored(p)).items[0].cabinet.opened,undefined)
 await p.reload()
 assert.deepEqual((await current(p)).items[0].cabinet.spans,[560,0,0])
})

test('P22.13 · 橱柜开孔和七条自动支线按格更新、旋转、删除并保留手工线路',async t=>{
 const p=await open(t,`
 window.testPorts=()=>{
  const o={type:'定制橱柜',x:8660,y:4600,r:0,mat:1,tint:null,size:[3260,620,900],cabinet:{bays:['洗碗机','水槽 780','烤箱','燃气灶'],shelves:1}}
  items=[o];dress=blankDress();palette(theme)
  dress.utilities=[{type:'上水',dia:20,x:500,y:500,z:600,x2:500,y2:1200,z2:600}]
  updateCaseLines(o);savePlan()
  const cuts=[];cabinetParts(o,cuts)
  const record=()=>[validPlan(snapshot()),dress.utilities.length,...dress.utilities.slice(1).map(u=>joint(u).gap<=1)]
  const start=record(),kinds=dress.utilities.slice(1).map(u=>u.type)
  o.r=1;o.cabinet.spans=[720,0,0,0]
  applyPieces();updateCaseLines(o);savePlan()
  const rotated=record()
  const replan=wholeNetwork(dress.utilities,engineeringDefaults).lines.filter(u=>u.link?.bay!=null).length
  o.cabinet.bays[0]='烤箱';updateCaseLines(o)
  const stale=dress.utilities.some(u=>u.watts===1828)
  o.cabinet.bays[0]='柜门';updateCaseLines(o);savePlan()
  const fewer=record()
  removeHost(o)
  return {stale,slabs:cuts.filter(c=>c.label==='整块台面').length,cuts:cuts.filter(c=>!c.thick).map(c=>c.long),start,kinds,rotated,replan,fewer,left:dress.utilities}
 }`,'')
 const r=await p.evaluate(()=>testPorts())
 assert.equal(r.stale,false)
 assert.equal(r.slabs,1)
 assert.deepEqual(r.cuts,[598,752,595,887])
 assert.deepEqual(r.kinds,['上水','下水','电线','上水','下水','电线','燃气'])
 assert.deepEqual(r.start,[true,8,...Array(7).fill(true)])
 assert.deepEqual(r.rotated,r.start)
 assert.equal(r.replan,7)
 assert.deepEqual(r.fewer,[true,5,...Array(4).fill(true)])
 assert.equal(r.left.length,1)
 assert.equal(r.left[0].y2,1200)
})

test('P22.13 · 分区灯位、色温、回形吊顶、灯带、恢复与撤销',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=sun]')
 const input=name=>'#ceilingPlan [name='+name+']'
 await p.fill(input('cols'),'4')
 await p.selectOption(input('kelvin'),'6000')
 await p.click('#ceilingPlan button[type=submit]')
 const saved=await stored(p),v=saved.dress.ceilings[0]
 assert.equal(v.kelvin,6000)
 const stats=()=>p.evaluate(()=>{
  const v=dress.ceilings[0],d=ceilingDesign(v)
  return [d.sources.length,d.boxes.filter(b=>b[0].startsWith('吊顶')).length,lamps.filter(l=>l[5]===4).length,validPlan(snapshot())]
 })
 assert.deepEqual(await stats(),[12,4,12,true])
 await p.reload()
 assert.deepEqual(await stats(),[12,4,12,true])
 await p.click('[data-tool=sun]')
 await p.selectOption(input('style'),'平顶')
 await p.click('#ceilingPlan button[type=submit]')
 assert.deepEqual(await stats(),[8,1,8,true])
 await p.click('#resetCeiling')
 assert.ok(!(await stored(p)).dress?.ceilings)
 await p.click('#workUndo')
 assert.deepEqual(await stats(),[8,1,8,true])
 assert.equal(await p.evaluate(()=>validCeilings([{...dress.ceilings[0],rows:99}])),false)
})

test('P22.14 · 门扇中段薄障碍，收拢和全开均不相交，直接应用也被拦截',async t=>{
 const p=await open(t,`
 window.sweepTest=()=>{
  const o={type:'定制书柜',x:8660,y:4600,r:0,mat:1,size:[630,430,1640],cabinet:{bays:['柜门'],shelves:2}}
  items=[o];palette(theme);inspect(o)
  const to={...o,cabinet:{...o.cabinet,opened:[1]}}
  const m=solids(to).find(b=>b.rig).rig
  const [x,y]=leafTransform(m,.47)(m.x-500,m.y+9)
  const hit=['家具/窄立柱',x-1,y-1,200,x+1,y+1,400,4]
  M.B.push(hit)
  return [collides(leafBox(m,0),hit),collides(leafBox(m,1),hit),caseSweep(o,o,to)(0,1)]
 }`,'')
 const [a,b,warning]=await p.evaluate(()=>sweepTest())
 assert.deepEqual([a,b],[false,false])
 assert.match(warning,/窄立柱/)
 await p.click('.openBay')
 await p.waitForFunction(()=>document.querySelector('#caseIssue').textContent.includes('窄立柱'))
 await p.click('#propApply')
 assert.match(await p.innerText('#propError'),/途中碰到窄立柱/)
 assert.equal(await p.evaluate(()=>items[0].cabinet.opened),undefined)
})

test('P22.14 · 左铰链和抽屉分格开度连续插值，保留半开状态及原始下料尺寸',async t=>{
 const p=await open(t,`
 window.partial=()=>{
  const o={type:'定制书柜',x:8660,y:4600,r:0,mat:1,size:[1200,430,1640],cabinet:{bays:['柜门','抽屉'],shelves:2}}
  items=[o];palette(theme);inspect(o)
  const cuts=[];cabinetParts(o,cuts)
  return cuts
 }
 window.checkOpen=()=>{
  const o=items[0],cuts=[];cabinetParts(o,cuts)
  const rigs=solids(o).filter(b=>b.rig).map(b=>b.rig)
  const door=rigs.find(m=>!m.drawer),rail=rigs.find(m=>m.drawer===1)
  const step=[0,.25,.5,.75,1].map(t=>leafBox(rail,leafPath({},o,rail,t))[2])
  return {cuts,step,sign:door.sign,base:door.base,valid:validPlan(snapshot()),bad:validCabinet({...o,cabinet:{...o.cabinet,travel:[101,0]}})}
 }`,'')
 const cuts=await p.evaluate(()=>partial())
 await p.locator('.hinge').first().check()
 for(const el of await p.locator('.travel').all())await el.evaluate(e=>{e.value=50;e.dispatchEvent(new Event('input',{bubbles:true}))})
 await p.click('#propApply')
 assert.equal(await p.innerText('#propError'),'')
 const result=await p.evaluate(()=>checkOpen())
 assert.equal(result.sign,-1)
 assert.equal(result.base,.5)
 assert.equal(result.valid,true);assert.equal(result.bad,false)
 assert.deepEqual(result.step.map(v=>v-result.step[0]),[0,-43.75,-87.5,-131.25,-175])
 assert.deepEqual(result.cuts,cuts)
 await p.reload()
 assert.deepEqual((await current(p)).items[0].cabinet.travel,[50,50])
})

test('P22.14 · 自由灯位拖动、独立调光、三场景切换与本地数据回读',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=sun]')
 await p.click('#manualLights')
 const canvas=p.locator('#ceilingPlan canvas')
 await canvas.scrollIntoViewIfNeeded()
 const box=await canvas.boundingBox()
 const x=box.x+box.width/2,y=box.y+box.height/2
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+18,y+8,{steps:3});await p.mouse.up()
 const index=await p.locator('#lightIndex').inputValue()
 assert.equal(index,'6')
 await p.selectOption('#lightType','线性灯')
 for(const [i,val] of [13,52,0].entries()){
  await p.selectOption('#lightScene',{index:i})
  await p.locator('#lightLevel').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))},val)
 }
 await p.click('#ceilingPlan button[type=submit]')
 const plan=await stored(p),lights=plan.dress.ceilings[0].lights
 assert.equal(lights.length,7);assert.deepEqual(lights[6].levels,[13,52,0])
 assert.deepEqual(lights[0].levels,[75,75,75])
 assert.equal(lights[6].kind,'线性灯')
 await p.reload()
 for(const i of [0,1,2]){
  const data=await p.evaluate(i=>{
   const v=dress.ceilings[0],l=v.lights[6],s=document.getElementById('scene')
   s.value=i;s.dispatchEvent(new Event('change'))
   const [,x,y,,u,w]=ceilingBounds(v)
   return [lamps.find(a=>Math.abs(a[0]-l.x)<1&&Math.abs(a[1]-l.y)<1)?.[4]||0,validPlan(snapshot()),l.x>(x+u)/2,l.y<(y+w)/2]
  },i)
  assert.deepEqual(data,[[.13,.52,0][i],true,true,true])
 }
})

test('P22.14 · 新墙分区与拆除后重排吊顶，灯具不穿墙、不重复，撤销复原',async t=>{
 const p=await open(t,`
 window.changeCeiling=()=>{
  items=[]
  const room=getRoom(8440,3320),key='墙体/隔墙1'
  const v={room,style:'平顶',kind:'筒灯',rows:2,cols:2,power:72,strip:40,kelvin:4000,drop:150,edge:200}
  v.lights=[{kind:'筒灯',levels:[1,2,3],x:8450,y:5600}]
  dress.ceilings=[v];palette(theme)
  const before=copyState()
  const next={removed:[],frames:{},walls:{[key]:[7400,5540,0,9400,5640,2700]}}
  commitShell(next,false,key)
  const plans=dress.ceilings
  const lights=plans.flatMap(p=>p.lights)
  const inside=plans.every(p=>ceilingDesign(p).boxes.filter(b=>b[0].startsWith('吊顶')).every(b=>b.quad&&zoneAt(...[0,1].map(i=>b.quad.reduce((s,v)=>s+v[i]/4,0)))?.id===p.zone))
  const first=[plans.length,lights.length,inside,validPlan(snapshot()),lights[0]?.y]
  const prev=shellHistory.pop()
  commitShell(prev.shell,false,key,prev)
  return [first,before===copyState(),$('shellFeedback').textContent]
 }`,'')
 const [[n,count,inside,valid,y],restored,msg]=await p.evaluate(()=>changeCeiling())
 assert.ok(n>0&&valid&&inside,msg)
 assert.equal(count,1);assert.ok(y<=5489||y>=5691)
 assert.ok(restored,msg)
})

test('P22.14 · 拆墙合并保留两区手动灯位、再分隔重排、灯位状态可校验',async t=>{
 const p=await open(t,`
 window.setupLights=()=>{
  dress.ceilings=[5400,8100].map((x,i)=>({
   room:getRoom(x,3200),style:'回形吊顶',kind:'筒灯',edge:200,rows:2,cols:3,drop:150,power:70,strip:30,kelvin:4000,
   lights:[{kind:'筒灯',x,y:3200,levels:[i,43,91]}]
  }))
  palette(theme)
 }
 window.countLights=()=>{
  const vs=dress.ceilings
  return [vs.length,vs.flatMap(v=>v.lights.map(l=>l.levels[0])).sort(),vs.every(v=>ceilingDesign(v).boxes.every(b=>b[4]>b[1]&&b[5]>b[2])),validPlan(snapshot())]
 }`)
 await p.evaluate(()=>setupLights())
 await shellSheet(p)
 await p.click('#wallToggle')
 assert.deepEqual(await p.evaluate(()=>countLights()),[1,[0,1],true,true])
 await p.reload()
 assert.deepEqual(await p.evaluate(()=>countLights()),[1,[0,1],true,true])
 await shellSheet(p)
 await p.click('#wallToggle')
 const [rooms,levels,valid,ok]=await p.evaluate(()=>countLights())
 assert.ok(rooms>=2&&valid&&ok)
 assert.deepEqual(levels,[0,1])
 assert.equal(await p.evaluate(()=>{
  const v=dress.ceilings[0],l={kind:'筒灯',x:1,y:2,levels:[45,100,101]}
  return validCeilings([{...v,lights:[l]}])
 }),false)
})

test('P22.14 · 旋转柜抽屉移动途中撞到横杆，减小行程后无冲突',async t=>{
 const p=await open(t,`
 window.checkDrawer=()=>{
  const o={type:'定制书柜',x:8660,y:4600,r:.37,mat:1,size:[630,430,1640],cabinet:{bays:['抽屉'],shelves:2}}
  items=[o];palette(theme)
  const to={...o,cabinet:{...o.cabinet,opened:[1]}}
  const m=solids(to).map(b=>b.rig).find(r=>r&&r.drawer===1&&r.closed[3]===64)
  const q=leafBox(m,.55).quad
  const [x,y]=[0,1].map(i=>q.reduce((a,v)=>a+v[i]/4,0))
  M.B.push(['家具/横杆',x-2,y-2,180,x+2,y+2,190,4])
  const path=caseSweep(o,o,to)
  return [path(0,.25)||'',path(.25,.85),path(.9,1)||'']
 }`,'')
 const [a,b,c]=await p.evaluate(()=>checkDrawer())
 assert.equal(a,'');assert.match(b,/横杆/);assert.equal(c,'')
})

test('P22.15 · 墙图缩放对准光标，拖线新墙与精确数值同源，取消无写入',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=wall]');await p.click('[data-command=shellPlan]')
 const map=p.locator('#shellMap'),r=await map.boundingBox()
 const x=r.x+r.width*.62,y=r.y+r.height*.47
 const matrix=()=>map.evaluate(el=>{const m=el.getContext('2d').getTransform();return [m.a,m.d,m.e,m.f]})
 const base=await matrix()
 await p.mouse.move(x,y);await p.mouse.wheel(0,-520);await p.waitForTimeout(180)
 const [a,d,e,f]=await matrix()
 assert.ok(a>base[0]*1.5)
 assert.ok(Math.abs((1120*.62-e)/a-(1120*.62-base[2])/base[0])<25)
 await p.click('#addWall')
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+55,y+28)
 await p.keyboard.press('Escape');await p.mouse.up()
 assert.ok(await p.isVisible('#shellDialog'))
 assert.equal(await stored(p),null)
 await p.keyboard.down('Alt')
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+55,y+28);await p.mouse.up()
 await p.keyboard.up('Alt')
 const length=+await p.inputValue('#wallLength')
 assert.ok(Math.abs(length-Math.hypot(55*1120/r.width/a,28*840/r.height/d))<3,String(length))
 assert.ok(+await p.inputValue('#wallDegrees')<0)
 assert.equal(await stored(p),null)
 if(process.env.PLAN_SHOTS)await p.screenshot({path:process.env.PLAN_SHOTS+'/wall.png'})
})
test('P22.15 · 墙图点家具只显示一个属性面板，返回后仍可拖动',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=wall]');await p.click('[data-command=shellPlan]')
 const r=await p.locator('#shellMap').boundingBox()
 const sofa=await p.evaluate(()=>items.find(o=>o.type==='沙发'))
 const x=r.x+(sofa.x+200)*r.width/14400,y=r.y+(10600-sofa.y)*r.height/10800
 await p.mouse.click(x,y)
 assert.equal(await p.locator('dialog:modal').count(),0)
 assert.ok(await p.isVisible('#property:not(:modal)'))
 await p.click('#returnShell')
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+7,y);await p.mouse.up()
 assert.ok((await stored(p)).items.find(o=>o.type==='沙发').x>sofa.x)
 await p.mouse.click(x+7,y)
 assert.ok(await p.isVisible('#returnShell'))
})
test('P22.15 · 距墙按实际高度过滤窗台，保留净距端点和小数',async t=>{
 const p=await open(t,`window.checkDistances=()=>{
  const o={type:'茶几',x:8000,y:3400,lift:1000,size:[500,450,380],r:0,mat:0,tint:null}
  const walls=[['墙体/窗台',8300,3000,0,8430,4000,900],['墙体/高墙',8600.25,3000,950,8800,4000,2700]]
  return wallDistances(o,walls)[2]
 }`,'')
 const g=await p.evaluate(()=>checkDistances())
 assert.deepEqual([g.from,g.to,g.gap],[[8250,3400],[8600.25,3400],350.25])
})

test('P22.15 · 漫游拖动编辑短距离脱离原吸附，松手提交，撤销复原',async t=>{
 const p=await open(t,`window.focusWasher=()=>{
  X=6270;Y=602;Z=1550;yaw=-PI/2;pitch=-.43;invalidate()
  return serviceFromHit('洗衣机').x
 }`,'')
 await p.setViewportSize({width:834,height:960})
 await p.click('[data-view-to=enter]')
 await p.click('#editDrag')
 const before=await p.evaluate(()=>focusWasher())
 const r=await p.locator('#walkcanvas').boundingBox()
 const x=r.x+r.width/2,y=r.y+r.height/2
 await p.mouse.move(x,y);await p.mouse.down()
 await p.mouse.move(x,y+14,{steps:3})
 assert.ok(await p.isVisible('#dragGhost'),await p.innerText('#dragHint'))
 const read=()=>p.evaluate(()=>items.find(o=>o.type==='洗衣机').x)
 assert.equal(await read(),before)
 await p.mouse.up()
 assert.ok(await read()>before,await p.innerText('#dragHint'))
 await p.click('#workUndo')
 assert.equal(await read(),before)
})

test('P22.15 · 俯视图、布置、组合、饰品和管线图缩放后反算同一个点，平移不编辑',async t=>{
 const p=await open(t,`window.mapProbe=(id,x,y)=>{
  const el=$(id),r=el.getBoundingClientRect(),e={clientX:x,clientY:y}
  if(el===c)return ground(x-r.left,y-r.top)
  if(el===board)return pointer(e)
  if(el===batchMap)return batchPoint(e)
  if(el===netMap)return worldNet(netPixel(e),0)
  return mapPoint(el,e)
 }`,'')
 await p.setViewportSize({width:1400,height:910})
 async function zoom(id){
  const map=p.locator('#'+id)
  await map.scrollIntoViewIfNeeded()
  const r=await map.boundingBox(),x=Math.round(r.x+r.width*.54),y=Math.round(r.y+r.height*.45)
  const read=(a,b)=>p.evaluate(args=>mapProbe(...args),[id,a,b])
  const a=await read(x,y),b=await read(x+30,y)
  await p.mouse.move(x,y);await p.mouse.wheel(0,-640);await p.waitForTimeout(360)
  const c=await read(x,y),d=await read(x+30,y)
  assert.ok(Math.abs(a[0]-c[0])+Math.abs(a[1]-c[1])<25,id+' '+a+' '+c)
  assert.ok(d[0]-c[0]<(b[0]-a[0])*.7,id)
  await p.mouse.down({button:'right'});await p.mouse.move(x+30,y);await p.mouse.up({button:'right'})
  await p.waitForTimeout(150)
  assert.ok(Math.abs((await read(x+30,y))[0]-a[0])<25,id)
 }
 await p.click('[data-view-to=plan]');await zoom('cv')
 await p.click('[data-tool=furniture]')
 for(const [tool,id] of [['arrangePlan','floorEdit'],['batchPlan','batchMap'],['decorPlan','decorMap'],['netPlan','netMap']]){
  if(id==='netMap')await p.click('[data-tool=pipe]')
  await p.click('[data-command='+tool+']')
  await zoom(id)
  await p.keyboard.press('Escape')
 }
 assert.equal(await stored(p),null)
})
test('P22.15 · 画墙精确长度、两侧净距标线、拆除隐藏并从列表恢复',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=wall]');await p.click('[data-command=shellPlan]')
 const map=p.locator('#shellMap')
 await p.click('#addWall')
 const r=await map.boundingBox()
 const move=(x,y)=>p.mouse.move(r.x+(x+200)*r.width/14400,r.y+(10600-y)*r.height/10800)
 await move(8000,5590);await p.mouse.down();await move(9450,5590);await p.mouse.up()
 await p.fill('#wallLength','1400.25')
 await p.fill('#wallY','5590')
 await p.fill('#wallDegrees','0')
 await p.click('#wallApply')
 const name='墙体/隔墙1',wall=(await stored(p))?.shell?.walls[name]
 assert.ok(wall,await p.innerText('#shellFeedback'))
 assert.equal(wall[3]-wall[0],1400.25)
 assert.match(await p.innerText('#wallDesc'),/1400\.25 ×/)
 assert.match(await p.innerText('#shellMeasure'),/墙长 1400\.25.*侧净距/)
 if(process.env.PLAN_SHOTS)await p.screenshot({path:process.env.PLAN_SHOTS+'/range.png'})
 await p.click('#wallToggle')
 assert.equal(await p.innerText('#shellMeasure'),'')
 assert.ok(await p.isHidden('#wallForm'))
 await p.click('#wallToggle')
 await p.reload()
 assert.deepEqual((await current(p)).shell.walls[name],wall)
})

test('P22.15 · 家具布置中的净距输入框可以聚焦和取消，关闭属性回到原图',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=furniture]');await p.click('[data-command=arrangePlan]')
 await p.click('#resizePiece')
 await p.locator('#propGaps [data-gap]').first().click({timeout:3000})
 assert.ok(await p.isVisible('#property:modal #measureValue:focus'))
 await p.fill('#measureValue','100.25')
 await p.click('#directSize [type=button]')
 await p.click('#propClose')
 assert.ok(await p.isVisible('#layoutEdit:modal'))
 assert.equal(await stored(p),null)
})

test('P22.15 · 门窗宽度标明两侧余量，图纸平移模式退出后可直接拖画',async t=>{
 const p=await workspace(t)
 await p.click('[data-tool=wall]');await p.click('[data-command=shellPlan]')
 for(const tab of ['pickFrame','pickWindow']){
  await p.click('#'+tab)
  assert.match(await p.innerText('#shellMeasure'),/^洞宽 [\d.]+ · 起点至洞口 [\d.]+ · 洞口至终点 [\d.]+ mm$/)
 }
 await p.click('#pickWall')
 await p.click('#shellDialog [aria-label="平移图纸"]')
 assert.ok(await p.isVisible('#shellMap.planHand'))
 await p.click('#addWall')
 assert.ok(await p.isVisible('#shellMap.drawingWall:not(.planHand)'))
 assert.equal(await stored(p),null)
})

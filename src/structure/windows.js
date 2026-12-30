function winInput(){
 const w={host:$('winHost').value}
 for(const key of ['width','height','sill','offset'])w[key]=$('win'+key[0].toUpperCase()+key.slice(1)).valueAsNumber
 return w
}
function fillWindow(w){
 $('winHost').value=w.host
 for(const key of ['Width','Height','Sill','Offset'])$('win'+key).value=+w[key.toLowerCase()].toFixed(4)
 updateWindow()
}
function defaultWindow(host){
 const g=windowHosts.get(host),width=Math.min(1200,Math.floor(g.hi-g.lo))
 const height=Math.min(1300,g.host[6]),sill=Math.min(900,g.host[6]-height)
 return {host,width,height,sill,offset:Math.floor((g.hi-g.lo-width)/2)}
}
function loadWindow(label,host){
 const names=[...panesByName.keys()]
 if(host)names.push(label)
 if(!names.includes(label))label=panesByName.has($('winSelect').value)?$('winSelect').value:'阳台'
 $('winSelect').replaceChildren(...names.map(n=>new Option(n,n)))
 $('winSelect').value=label
 $('winSymbol').value=shell.symbols?.[label]||''
 const band=windowBands.has(label)
 const list=[...windowHosts.keys()].filter(n=>band?n===label:!windowBands.has(n))
 $('winHost').replaceChildren(...list.map(n=>new Option(band?n+' · 原外窗带':n.slice(3),n)))
 $('winHost').disabled=band
 $('winReset').textContent=band?'还原原窗':host?'取消':'删除新窗'
 fillWindow(host?defaultWindow(host):panesByName.get(label))
}
function updateWindow(){
 const w=winInput(),g=windowHosts.get(w.host)
 $('winNote').textContent=(g.outer?'外窗':'室内通窗')+' · 从图'+(g.vertical?'下向上':'左向右')+'量，起点 '+(+g.lo.toFixed(2))+' mm，剩余 '+(+(g.hi-g.lo-w.offset-w.width).toFixed(2))+' mm。'
 drawShell()
}
function addWindow(host){
 const name=windowNames.find(n=>!panesByName.has(n))
 if(!name||!host){$('shellFeedback').textContent='需要可开窗墙段，最多新增 48 扇。';return}
 showShell('window',name,'调整位置和尺寸后应用。',host)
}
$('newWindow').onclick=()=>addWindow($('wallSelect').value)
$('winAdd').onclick=()=>{
 const current=$('winHost').value
 addWindow(windowBands.has(current)?[...windowHosts.keys()].find(n=>!windowBands.has(n)):current)
}
$('winHost').onchange=e=>fillWindow(defaultWindow(e.target.value))
$('windowTab').oninput=updateWindow
$('winSelect').onchange=e=>showShell('window',e.target.value)
$('pickWindow').onclick=()=>showShell('window')
$('windowTab').onsubmit=e=>{
 e.preventDefault()
 const next=structuredClone(shell),label=$('winSelect').value
 const w=winInput(),prior=panesByName.get(label),symbol=$('winSymbol').value
 if(!prior||w.host!==prior.host||['width','height','sill','offset'].some(k=>w[k]!==+prior[k].toFixed(4)))(next.windows??={})[label]=w
 if(symbol)(next.symbols??={})[label]=symbol
 else if(next.symbols)delete next.symbols[label]
 commitShell(next,'window',label)
}
$('winReset').onclick=()=>{
 const next=structuredClone(shell),label=$('winSelect').value
 if(next.windows)delete next.windows[label]
 if(next.symbols)delete next.symbols[label]
 commitShell(next,'window',windowBands.has(label)?label:'阳台')
}

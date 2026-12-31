// Shared DOM controls. Only the fixed icon paths produce SVG markup.
const UI=(()=>{
 const paths={
  logo:'M3 8 12 3l9 5v10l-9 4-9-4Z M3 8l9 5 9-5M12 13v9M7 10.2v5.3l2.5 1.4 M7 5.8l9 5v5',
  space:'M3 21V9l9-7 9 7v12h-7v-7h-4v7Z',
  flat:'M3 3h18v18H3z M10 3v8h4m4 0h3M3 15h7v6',
  cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10',
  walk:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 0 -6 0a3 3 0 1 0 6 0',
  wall:'M3 21V4h18v17M7 21V8h10v13M6 21H2m20 0h-6M14 15v-1',
  furniture:'M5 10V6q0-2 2-2h10q2 0 2 2v4M3 18v-6a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6ZM5 18v2m14-2v2',
  mat:'M4 3h6v15a3 3 0 0 1-6 0ZM10 11l7-7 4 4-11 11m5-5h6v7H7M4 9h6M7 18v-.1',
  pipe:'M6 8v10h6m5-4V5h-7M3 3h6v5H3zm10 11h7v7h-7z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  compare:'M4 5h16v14H4ZM12 2v20M8 10l-2 2 2 2m8-4 2 2-2 2',
  arrow:'M4 12h16m-6-6 6 6-6 6',next:'m9 6 6 6-6 6',
  close:'M6 6l12 12M6 18 18 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  dim:'M2 15 15 2l7 7L9 22ZM6 11l3 3m0-6 2 2m1-5 3 3',
  tag:'M3 3h9l10 10-9 9L3 12ZM8 7v1',
  bed:'M3 20V5h18v15M3 12h18M3 18h18M7 12V8h10v4',
  bath:'M2 11h20M4 11l1 5q0 2 3 2h8q3 0 3-2l1-5M6 11V5a2 2 0 0 1 4 0v1M7 18v2m10-2v2',
  desk:'M3 11H21v4H3zM5 15v6m14-6v6M8 11V4h8v7',
  plant:'M9 21h6l2-6H7ZM12 15V9M12 12Q4 12 4 5q8 0 8 7M12 9q0-7 8-7 0 7-8 7'
 }
 const icon=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
 Object.assign(paths,{undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',export:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6'})
 function entry(to,name,info,glyph,run){
  const el=document.createElement('button')
  el.className='entry'
  el.innerHTML=icon(glyph)+'<span></span><small></small>'+icon('next')
  el.querySelector('span').textContent=name;el.querySelector('small').textContent=info
  if(run)el.onclick=run
  else{el.disabled=true;el.lastChild.remove()}
  to.append(el)
 }
// A single pending frame owns the transition, including rapid tab changes.
 function loading(el){
  let pending=true,timer,since=performance.now()
  function show(label){
   clearTimeout(timer)
   if(!pending)since=performance.now()
   pending=true
   el.classList.add('switching')
   el.querySelector('span').textContent=label
   el.setAttribute('aria-busy','true')
  }
  function painted(){
   if(!pending)return
   pending=false
   // Count time already spent preparing the view towards the minimum dwell.
   const remaining=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.max(0,150-performance.now()+since)
   timer=setTimeout(()=>el.setAttribute('aria-busy','false'),remaining)
  }
  function overview(i){show(['加载轴测视图','加载平面图','加载完整墙高'][i])}
  return {show,overview,painted}
 }

 function icons(root){
  for(const el of root.querySelectorAll('[data-glyph]'))el.outerHTML=icon(el.dataset.glyph)
 }
 function pressed(el,on){
  const value=String(on)
  if(el.getAttribute('aria-pressed')!==value)el.setAttribute('aria-pressed',value)
 }
 function choice(value,text,checked=false){
  const label=document.createElement('label'),box=document.createElement('input')
  box.type='checkbox';box.checked=checked;box.value=value
  label.append(box,text)
  return label
 }
 function choices(list,options,checked){
  list.replaceChildren(...options.map(([value,text])=>choice(value,text,checked)))
 }
 function measures(group,categories){
  group.innerHTML='<div><strong>尺寸标注 · mm</strong><button data-list>尺寸清单</button></div>'
  for(const [key,text] of Object.entries(categories)){
   const label=choice(key,text)
   label.firstChild.id=key+group.dataset.view
   label.firstChild.dataset.measure=key
   group.append(label)
  }
  const clear=document.createElement('button')
  clear.dataset.clear='';clear.textContent='全部关闭';group.append(clear)
 }
 function actions(root,attribute,run){
  for(const button of root.querySelectorAll('['+attribute+']')){
   button.onclick=()=>run(button.getAttribute(attribute),button)
  }
 }
 return {icons,icon,entry,pressed,choices,measures,actions,loading}
})()

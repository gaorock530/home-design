studio=createWorkspace();view(0)
if(studio)installPlanViews()
if(location.hash==='#planning'){
 openNetwork(false)
 $('houseOpen').click()
}
// Decode only the current finishes, after the first interactive view.
if(window.requestIdleCallback&&window.THREE)$('viewLoad').addEventListener('transitionend',function idle(e){
 if(e.propertyName!=='opacity')return
 $('viewLoad').removeEventListener('transitionend',idle)
 window.requestIdleCallback(()=>{
  if(!active&&!entering&&plate&&document.visibilityState==='visible')
   for(const id of finishIDs(pref))loadMap(id,true)
 })
})

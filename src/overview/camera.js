let a,p,zoom,dx,dy,mode,drag,ids,W,H,frame
let directEdit,inspectOverview,hitSides,studio,axonPick,lightRevision=0
let overviewBuffers=[],zooming=0,sliding=0
function draw(){if(!$('tour').hidden)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(render)}
function view(i){
 if(mode!==undefined&&mode!==i)viewLoad.overview(i)
 mode=i;a=i===1?0:studio?-.53:-.28;p=i===1?Math.PI/2:(i===2||studio) ? .82 : .98
 zoom=1;dx=dy=0;studio?.syncView();draw()
}

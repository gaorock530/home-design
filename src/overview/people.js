function visible(b){if(b[0].startsWith('饰品/'))return $('fur').checked;return ($('fur').checked||!b.owner)&&!(pref.hideRug&&b[0].includes('地毯'))&&($('fur').checked||!(/^(家具|柜体|饰面)/.test(b[0])))&&($('fixtures').checked||!b[0].startsWith('灯具'))}
const humanCache=[]
function human(i,emit){let q=people[i],cache=humanCache[i]
if(!cache||cache.x!==q[2]||cache.y!==q[3]){cache=humanCache[i]={x:q[2],y:q[3],parts:[]};createHuman(i,(...args)=>cache.parts.push(args))}
for(let part of cache.parts)emit(...part)}
function createHuman(i,emit){
let [name,h,x,y]=people[i],kid=i===2,f=i===1,skin=17,hair=18,shirt=19+i,scale=kid?1.2:f?.94:1,K='人物/'+name+(h/10)+'cm'
function part(m,rings){let V=[],F=[],N=12
for(let [z,w,d,u=0,v=0] of rings)for(let j=0;j<N;j++){let a=j*Math.PI*2/N;V.push([x+Math.round(h*scale*(u+w*Math.cos(a))),y+Math.round(h*scale*(v+d*1.15*Math.sin(a))),Math.round(z*h)])}
for(let j=0;j<V.length-N;j++){let k=j%N===N-1?j+1-N:j+1;F.push([j,k,j+N],[k,k+N,j+N])}
let end=V.length-N;for(let j=1;j<N-1;j++)F.push([0,j+1,j],[end,end+j,end+j+1])
emit(K,m,V,F)}
let neck=kid?.775:.855,hip=kid?.42:.5
for(let t of [-1,1]){let a=t*.064
part(23,[[0,.042,.079,a,-.021],[.029,.044,.08,a,-.021],[.065,.032,.043,a]])
part(22,[[.053,.03,.037,a],[hip*.56,.042,.049,a*.92],[hip,.058,.071,a*.8],[hip+.035,.055,.06,a*.8]])
part(skin,[[hip-.105,.019,.022,t*.157,-.02],[hip-.063,.025,.031,t*.158,-.02],[hip+.06,.028,.034,t*.15],[neck-.14,.035,.04,t*.136]])
part(shirt,[[neck-.19,.036,.05,t*.14],[neck-.084,.043,.058,t*.118],[neck-.051,.021,.032,t*.103]])}
part(shirt,[[hip-.04,.117,.077],[hip+.066,.105,.068],[neck-.12,.123,.082],[neck-.06,.126,.066],[neck-.032,.065,.05]])
part(skin,[[neck-.045,.039,.042],[neck+.025,.041,.043]])
let q=kid?.087:.062
part(skin,[[neck,.025,.041,0,-.019],[neck+.032,q*.87,q,0,-.009],[1-(1-neck)*.45,q,q*1.12],[.97,q*.77,q*.85]])
part(hair,[[1-(1-neck)*.53,q*1.024,q*1.13,0,.003],[.972,q*.935,q*1.07],[.994,q*.56,q*.64],[1,.013,.014]])
if(f)part(hair,[[.76,.057,.034,0,.059],[.87,.065,.039,0,.055],[.95,.057,.03,0,.048]])
}
// Preserve the layout in viewers that read only DAE geometry.

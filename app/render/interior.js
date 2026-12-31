const InteriorShader=(()=>{
const shadowGLSL=`uniform sampler2D sunDepth;
uniform mat4 lightView;
uniform float warmth;
uniform vec4 weather; // cloud cover, clear-beam fraction, front and rear transmission
uniform vec4 towers[8];
uniform vec2 roofs[8];
uniform int towerCount;
// Intersect both outdoor view rays and shadow rays with the same buildings.
vec2 buildingHit(vec3 p,vec3 dir){
 vec2 hit=vec2(1.e8,-1.);
 if(towerCount==0)return hit;
 vec3 inv=1./(dir+mix(vec3(-.000001),vec3(.000001),step(vec3(0.),dir)));
 for(int i=0;i<8;i++){
  if(i>=towerCount)break;
  vec3 a=(vec3(towers[i].xy,roofs[i].x)-p)*inv;
  vec3 b=(vec3(towers[i].zw,roofs[i].y)-p)*inv;
  vec3 lower=min(a,b),upper=max(a,b);
  float start=max(max(lower.x,lower.y),lower.z);
  if(start>0.&&start<hit.x&&start<min(min(upper.x,upper.y),upper.z))
   hit=vec2(start,lower.z==start?2.:lower.y==start?1.:0.);
 }
 return hit;
}
float glazing(vec3 pos,vec3 ray){
 if(ray.y<0.)return weather.z;
 float x=pos.x+(10321.-pos.y)*ray.x/max(ray.y,.0001);
 return x>7434.&&x<10009.?1.:weather.w;
}
vec3 atmosphere(vec3 d){
 float h=max(d.z,0.),mu=clamp(dot(d,sunlight.xyz),-1.,1.);
 float mass=1./(.14+h);
 vec3 scatter=vec3(.055,.13,.29);
 vec3 air=exp(-scatter*mass);
 float rayleigh=.75*(1.+mu*mu);
 float mie=.034/pow(max(.02,1.58-1.54*mu),1.5);
 vec3 halo=mix(vec3(1.,.97,.92),vec3(1.,.56,.27),warmth);
 vec3 sky=air*vec3(.28,.46,.69)+(1.-air)*vec3(.76,.78,.75)*rayleigh;
 sky+=halo*(mie+2.*smoothstep(.99996,.999995,mu))*step(.0001,sunlight.z);
 sky=mix(sky,vec3(.99,.94,.83)*mix(vec3(1.),halo,.54),.7*exp(-5.*h));
 return mix(sky,vec3(.62,.68,.75)*(.8+.4*h),weather.x*.8);
}

float directSun(vec3 pos,vec3 normal){
 if(sunlight.z<=0.||dot(normal,sunlight.xyz)<=.001)return 0.;
 vec3 q=(lightView*vec4(pos+normal*(6.+5.*(1.-dot(normal,sunlight.xyz))),1.)).xyz*.5+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))>.5)return 0.;
 float d=q.z-.00024;
 float beam=weather.y*glazing(pos,sunlight.xyz);
 if(beam<=0.||buildingHit(pos,sunlight.xyz).y>=0.)return 0.;
 if(inMotion){
  // Widen the two-tap filter under grazing sunlight.
  vec2 tap=vec2(.63,.41)*(1.42-.62*dot(normal,sunlight.xyz))/2048.;
  return .5*beam*(step(d,texture2D(sunDepth,q.xy-tap).r)+step(d,texture2D(sunDepth,q.xy+tap).r));
 }
 // Estimate penumbra from the blocker distance in shadow space.
 float blocker=texture2D(sunDepth,q.xy).r;
 // Sample both sides of a shadow boundary so the transition width also
 // varies on the lit side. The moving view returns before this pass.
 vec2 probe=vec2(1.5/2048.,0.);
 float nearDepth=min(min(texture2D(sunDepth,q.xy-probe).r,texture2D(sunDepth,q.xy+probe).r),
                     min(texture2D(sunDepth,q.xy-probe.yx).r,texture2D(sunDepth,q.xy+probe.yx).r));
 float separation=max(0.,d-min(blocker,nearDepth));
 float penumbra=.44+3.78*sqrt(smoothstep(.0004,.086,separation));
 vec2 offset=vec2(.84,.54)*penumbra*(1.+.48*(1.-max(0.,dot(normal,sunlight.xyz))))/2048.;
 vec2 crossOffset=vec2(-offset.y,offset.x);
 vec2 diag=(offset+crossOffset)*.74;
 vec2 other=vec2(-diag.y,diag.x);
 float corners=step(d,texture2D(sunDepth,q.xy+diag).r)+step(d,texture2D(sunDepth,q.xy-diag).r)
  +step(d,texture2D(sunDepth,q.xy+other).r)+step(d,texture2D(sunDepth,q.xy-other).r);
 return beam*(.16*step(d,blocker)+.09*corners+.12*(step(d,texture2D(sunDepth,q.xy+offset).r)+step(d,texture2D(sunDepth,q.xy-offset).r)
  +step(d,texture2D(sunDepth,q.xy+crossOffset).r)+step(d,texture2D(sunDepth,q.xy-crossOffset).r)));
}
`
const noiseGLSL=`float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float grainAt(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`
const vertexShader=`
precision highp float;
attribute vec3 position,col,norm;
attribute vec2 info,texcoord;
uniform vec4 plane;
uniform float role;uniform mat4 modelViewMatrix,projectionMatrix;
varying vec3 world,base,N;
varying vec2 tag,st;
void main(){
 if(abs(info.x-4.0-role)<0.25){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 vertex=position;
 #ifdef MIRROR
 vertex-=2.*dot(vec4(vertex,1.),plane)*plane.xyz;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(vertex,1.);
 world=position;N=norm;base=col;tag=info;st=texcoord;
}`
const fragmentShader=`precision highp float;
varying vec3 world,base,N;
varying vec2 tag,st;
uniform sampler2D lightMap,transferMap,grainMap,clothMap,giMap;
uniform vec3 gi;
// Four square-root encoded pairs. Each pair holds the floor below the ceiling.
vec3 bounceAt(vec2 uv,float h){
 vec3 lower=texture2D(giMap,uv).rgb;
 vec3 upper=texture2D(giMap,uv+vec2(0.,gi.y<0. ? .25 : .125)).rgb;
 return mix(lower,upper,h);
}
uniform sampler2D stoneColor,stoneNR,timberColor,timberNR,paintColor,paintNR,weaveColor,weaveNR;
#ifdef MOVING
const bool inMotion=true;
#else
const bool inMotion=false;
#endif
uniform vec3 stoneScale,timberScale,paintScale,weaveScale,effects;
uniform vec4 tilePitch,sunlight;
uniform vec3 plainFinish;
${shadowGLSL}
uniform float amb,power;
uniform vec3 eye;
uniform sampler2D floorMirror,caseMirror;
uniform vec2 screenSize;
uniform vec4 pianoPlane;
uniform float mirrorOn;
vec3 blurred(sampler2D image,vec2 uv,float size){
 if(inMotion)return texture2D(image,uv).rgb;
 // A nine-tap tent reduces separated mirror edges at rest. Motion stays single-tap.
 // Foreshorten the filter across the reflected floor at grazing angles.
 vec2 d=size*mix(vec2(.72),vec2(.56,.91),smoothstep(2.,10.,size))/screenSize;
 vec3 sum=texture2D(image,uv).rgb*4.;
 sum+=2.*(texture2D(image,uv+d.xy*vec2(1.,0.)).rgb+texture2D(image,uv-d.xy*vec2(1.,0.)).rgb
         +texture2D(image,uv+d.xy*vec2(0.,1.)).rgb+texture2D(image,uv-d.xy*vec2(0.,1.)).rgb);
 sum+=texture2D(image,uv+d).rgb+texture2D(image,uv-d).rgb;
 sum+=texture2D(image,uv+vec2(d.x,-d.y)).rgb+texture2D(image,uv+vec2(-d.x,d.y)).rgb;
 return sum/16.;
}
${noiseGLSL}
// Diffuse luminance preserves the user's paint/tint. Normal and roughness stay linear.
void surface(inout vec3 c,inout vec3 n,inout float rough,sampler2D albedo,sampler2D nr,vec3 scale,vec2 uv,float contrast,float bump){
 if(scale.x==0.)return;
 vec2 coord=uv*scale.xy;
 float value=dot(texture2D(albedo,coord).rgb,vec3(.299,.587,.114))-abs(scale.z);
 c*=clamp(1.+contrast*value,.57,1.33);
 if(inMotion||scale.z<0.)return;
 vec3 data=texture2D(nr,coord).rgb;
 vec2 delta=(data.xy*2.-1.)*sign(.5-fract(coord*.5));
 vec3 t=abs(n.z)>.6?vec3(1,0,0):abs(n.x)>.6?vec3(0,1,0):vec3(1,0,0);
 vec3 b=abs(n.z)>.6?vec3(0,1,0):vec3(0,0,1);
 n=normalize(n+bump*(t*delta.x+b*delta.y));
 rough=mix(rough,data.b,.33);
}
float band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
void main(){
 float m=floor(tag.y+.5), k=floor(tag.x+.5), z=world.z;
 vec3 n=normalize(N),view=normalize(eye-world);
 float day=sunlight.w,dusk=warmth*step(.01,day);
 vec2 p=world.xy;
 if(world.x>4041.&&world.x<4048.&&world.y>2398.&&world.y<3632.&&z>919.&&z<1260.&&n.x>.9){
 gl_FragColor=vec4(base*.85+vec3(.05,.09,.12),1.);return;}
 if(m==46.){
  gl_FragColor=vec4(base*(.36+.93*min(1.,power*.01)),1.);return;
 }
 if(m==16.&&power>0.){
  float glow=.63+.34*smoothstep(0.,83.,power)+.05*abs(dot(n,view));
  gl_FragColor=vec4(glow*mix(vec3(1.,.91,.73),vec3(1.,.97,.88),day),1.);return;
 }
 vec2 uv=abs(n.z)>.6?p:vec2(abs(n.x)>.6?p.y:p.x,z);
 vec3 c=base;float rough=.65;
 float fine=1.-smoothstep(1600.,4300.,distance(world,eye));
 float grain=hash(gl_FragCoord.xy)-.5;
 if(m==36.&&!inMotion){
  vec3 bump=texture2D(grainMap,st).xyz*2.-1.;
  vec3 tangent=normalize(abs(n.z)>.85?cross(vec3(0,1,0),n):cross(vec3(0,0,1),n));
  n=normalize(n+.68*(tangent*bump.x+cross(n,tangent)*bump.y));
  c*=.97+.05*grainAt(st*3.)+.018*grain;
 }else if(m==43.||m==44.){
  rough=m==43.?.19:.29;
  if(!inMotion&&m==44.)c*=.985+.03*grainAt(uv*.095);
 }else if(m==38.){
  c*=texture2D(clothMap,st).rgb*(1.+.06*grain);
 }else if(m==2.||m==6.||m==9.||m==31.){
  rough=.47;
  surface(c,n,rough,timberColor,timberNR,timberScale,abs(n.z)>.6?uv.yx:uv,2.25,.53);
  if(!inMotion)rough=clamp(rough+.095*(grainAt(uv*vec2(.015,.002))-.5),.18,.87);
  if(timberScale.x==0.)c*=.93+.14*grainAt(uv*vec2(.052,.004));
 }else if(k==1.||m==27.||m==1.){
  bool wet=m==26.||m>1000.;
  vec2 size=m>=100.?vec2(mod(m,1000.)):wet?tilePitch.zw:tilePitch.xy;
  vec2 cell=floor(uv/size);
  vec2 stoneUV=uv+vec2(hash(cell),hash(cell+2.))*337.;
  bool plain=k==1.&&!wet&&(m==800.?plainFinish.y:m==600.?plainFinish.z:plainFinish.x)>.5;
  rough=wet?.83:plain?.54:.34;
  if(plain){
   if(!inMotion)c*=1.+.012*grain*fine;
  }else surface(c,n,rough,stoneColor,stoneNR,stoneScale,stoneUV,1.24,.29);
  if(k==1.){
   vec2 edges=abs(fract(uv/size+.5)-.5)*size;
   float feather=clamp(distance(world,eye)*.00067,.8,5.);
   float grout=1.-smoothstep(.3,1.+feather,min(edges.x,edges.y));
   c*=(plain?1.:.99+.02*hash(cell))-.16*grout;
   rough=mix(rough,.96,grout);
   if(!inMotion)n=normalize(n+vec3(sign(mod(uv+.5*size,size)-.5*size)*(.07*grout*(1.-grout)),0.));
  }
 }else if(m==8.||m==11.||m==13.||m==32.||k==7.){
  rough=.93;
  surface(c,n,rough,weaveColor,weaveNR,weaveScale,uv,1.7,.46);
  float weave=sin(uv.x*1.55)*sin(uv.y*1.87);
  c*=1.+(.042*grain+.038*weave)*fine;
  if(!inMotion)rough=clamp(rough+.065*weave*fine,.62,1.);
 }else if(k==3.||m==0.||m==30.){
  rough=.91;
  surface(c,n,rough,paintColor,paintNR,paintScale,uv,.38,.23);
 }else c*=1.+.018*grain;
 if(k==3.&&abs(n.z)<.1){
  c*=.78+.22*smoothstep(0.,420.,min(z,2800.-z));
  if(z<85.)c*=vec3(.76,.70,.64);
  if(abs(z-85.)<3.)c*=.53;
 }
 vec2 fieldUV=(p+525.)/vec2(15000.,23000.);
 vec4 field=texture2D(lightMap,fieldUV);
 float low=1.-smoothstep(0.,690.,z);
 vec3 lux=field.rgb*3.;
 vec3 exposure=mix(vec3(amb),lux,k==2.?.33:mix(.51,.94,low));
 if(z<300.){
  float shade=texture2D(lightMap,fieldUV+vec2(0.,.5)).r;
  exposure*=1.-effects.y*shade*(1.-smoothstep(15.,300.,z));
 }
 vec4 spill=texture2D(transferMap,(p+550.)/vec2(15000.,11500.));
 exposure*=1.-effects.y*spill.a*(.21*(1.-smoothstep(0.,210.,z))+.123*(1.-smoothstep(0.,47.,z)));
 float south=1.-smoothstep(500.,5300.,p.y);
 float north=smoothstep(5300.,9800.,p.y);
 float sky=effects.x*day;
 vec3 sun=sunlight.xyz;
 float side=dot(n,sun);
 float light=.74+.095*n.z+.055*n.x+.074*side*day+.055*day;
 light+=sky*(.045+south*weather.z*(.13-.22*n.y)+north*weather.w*(.10+.19*n.y));
 if(k==2.)light=1.03-.06*day;
 float tableShade=0.;
 float sunlit=directSun(world,normalize(N));
 if(k==0.&&n.z>.65&&z>190.&&z<1560.)tableShade=texture2D(lightMap,fieldUV+vec2(0.,.5)).b;
 float windowSide=mix(south,north,smoothstep(-.2,.2,sun.y));
 light-=sky*.13*(1.-sunlit)*windowSide*(1.-smoothstep(500.,1500.,z));
 if(gi.x>0.){
  vec2 q=clamp((p+N.xy*95.)/vec2(14400.,10800.),vec2(.004),vec2(.996));
  q.y*=gi.y<0. ? .25 : .125;
  float height=smoothstep(0.,2800.,z);
  vec3 daylight=bounceAt(q,height);
  vec3 fixtures=bounceAt(q+vec2(0.,abs(gi.y)),height);
  vec3 diffuse=sky*(daylight-.24)*.90+gi.z*(fixtures-.042)*1.65;
  float receiver=(1.-smoothstep(350.,1900.,z))*(k==1.||k==3.?1.:.57);
  diffuse+=receiver*(.438*spill.rgb+.088*spill.rgb*c-.062*vec3(dot(spill.rgb,vec3(.33))));
  // Reuse the local probes during motion and at rest. Down-facing surfaces
  // receive warm floor bounce, shaded sides a cooler diffuse sky component.
  float facing=clamp(.5-.5*n.z,0.,1.);
  vec3 ambient=max(daylight,vec3(0.))*sky;
  diffuse+=facing*(.20*ambient*vec3(1.,.86,.70)+.22*spill.rgb);
  diffuse+=.085*(1.-facing)*(1.-sunlit)*ambient*vec3(.76,.86,1.);
  exposure*=clamp(1.+gi.x*diffuse,.58,1.46);
 }
 vec3 rgb=c*light*(exposure-.79*max(exposure-1.,vec3(0.)));

 rgb+=c*vec3(1.,.92,.78)*max(0.,tag.x-k)*min(2.,power*.018);
 vec3 tone=mix(vec3(1.,.97,.91),vec3(1.,.64,.35),dusk);
 rgb*=mix(vec3(1.),tone,.24*dusk);
 rgb+=sky*sunlit*max(0.,side)*(.53+.49*dusk)*tone*c;
 float rim=pow(1.-clamp(dot(view,n),0.,1.),3.);
 // Grazing-angle textile sheen and a warmer, broad finish on oiled timber.
 if(!inMotion){
  float glancing=rim*(.28+.72*sunlit)*effects.z;
  if(m==8.||m==11.||m==13.||m==32.||m==38.||k==7.)
   rgb+=glancing*sqrt(max(c,vec3(0.)))*(.075*lux+.12*sky)*(.4+rough);
  if(m==2.||m==6.||m==9.||m==31.){
   vec3 r=reflect(-view,n);
   float band=smoothstep(.02,.48,r.z)*(1.-smoothstep(.55,.98,r.z));
   rgb+=(glancing+.35*effects.z*band*sky*windowSide)*(1.-rough)*vec3(.13,.112,.092)*lux;
  }
 }
 // Directional clear-coat and metal highlights follow the sun and disappear in shade.
 if(!inMotion&&sunlit>0.&&(m==31.||m==34.||m==36.||m==39.||m==40.)){
  float a=m==40.?.075:m==39.?.16:m==34.?.24:.32;
  float ndh=clamp(dot(n,normalize(view+sun)),0.,1.);
  float denom=1.+ndh*ndh*(a*a-1.);
  float lobe=min(4.,a*a/(3.14159*denom*denom));
  vec3 spec=m==39.||m==34.?c:vec3(.09+.35*rim);
  rgb+=sky*effects.z*max(side,0.)*tone*spec*lobe*sunlit;
 }
 if(!inMotion&&m==27.){
  // Glazed stone: broad window reflection and fine finish variations.
  rough=.23+.14*grainAt(uv*.036);
  float spec=pow(max(0.,dot(reflect(-view,n),sun)),52.);
  rgb+=effects.z*(vec3(.085,.10,.12)*rim*lux+sky*sunlit*spec*.38);
 }
 if(!inMotion&&m==39.){
  vec3 r=reflect(-view,n);
  rgb+=effects.z*c*lux*(.04+.23*band(r.z,.14,.56,.19)+.16*rim);
 }
 if(m==40.)rough=.11;
 if(mirrorOn>.5&&effects.z>0.){
  vec2 screen=gl_FragCoord.xy/screenSize;
  if(k==1.&&N.z>.9){
   vec2 offset=(n.xy-N.xy)*(.012+.016*rim);
   float fresnel=pow(1.-clamp(dot(n,view),0.,1.),5.);
   vec3 reflected=blurred(floorMirror,screen+offset,1.+rough*rough*(39.-16.*rim));
   // Broaden and attenuate the reflected image on satin finishes.
   float amount=effects.z*(.06+.67*fresnel)*(1.-smoothstep(.28,.76,rough));
   vec2 edge=min(screen,1.-screen);
   amount*=smoothstep(0.,.034,min(edge.x,edge.y))*(1.-effects.y*min(.74,spill.a*.72+tableShade*.35));
   rgb=mix(rgb,reflected,amount);
  }else if(m==45.&&dot(N,pianoPlane.xyz)>.98&&abs(dot(vec4(world,1.),pianoPlane))<12.){
   rgb=mix(rgb,texture2D(caseMirror,screen).rgb,min(1.,effects.z*(.93+.057*rim)));
  }else if(m==40.&&dot(N,pianoPlane.xyz)>.96&&abs(dot(vec4(world,1.),pianoPlane))<260.){
   rgb=mix(rgb,blurred(caseMirror,screen,1.5),effects.z*(.125+.38*rim));
  }
 }
 if(!inMotion&&(k==1.||m==6.||m==9.||m==31.||m==27.||m==40.||m==43.||m==44.)){
  vec3 r=reflect(-view,n);
  float gloss=(1.-rough)*(1.-rough);
  float shine=pow(max(0.,dot(r,sun)),mix(5.,75.,gloss));
  float pane=0.;
  if(gi.y>0.&&(k==1.||m==40.||m==43.||m==44.)&&r.y<-.02){
   float wallY=p.x>10939.?894.:103.;
   vec3 hit=world+r*max(0.,(wallY-p.y)/r.y);
   float blur=90.+430.*rough;
   float aperture=band(hit.x,827.,3135.,blur)+band(hit.x,4453.,10189.,blur)+band(hit.x,11547.,13267.,blur);
   pane=aperture*band(hit.z,445.,2310.,blur);
  }
  float highlight=0.;
  if(r.z>.06&&power>0.){
   // Project the reflected view onto the overhead fixtures in the selected lighting layout.
   vec2 lightHit=p+r.xy*(2670.-z)/r.z;
   vec2 shadowUV=(lightHit+525.)/vec2(15000.,23000.);
   if(abs(shadowUV.x-.5)<.5&&abs(shadowUV.y-.25)<.25)
    highlight=texture2D(lightMap,shadowUV+vec2(0.,.5)).a;
  }
  rgb+=effects.z*gloss*(.32*highlight*vec3(1.,.88,.69)*power*.01+sky*.07*rim);
  rgb+=effects.z*gloss*(sky*(vec3(.72,.83,1.)*pane*(.14+.42*rim)+.23*shine*sunlit)+.07*rim*lux);
 }
 if(m==40.){
  vec3 r=reflect(-view,n);
  float strip=band(r.z,.26,.59,.14)+.5*band(r.z,-.04,.07,.055);
  rgb+=effects.z*(.045+.16*rim)*strip*lux;
 }
 if(m==33.){
  vec3 h=normalize(view+normalize(vec3(.35,-.65,.92)));
  float pores=inMotion?0.:grainAt(uv*.32)-.5;
  float sheen=pow(max(dot(n,h),0.),mix(17.,29.+pores*12.,fine));
  vec3 r=reflect(-view,n);
  float horizon=smoothstep(-.52,.42,r.z);
  vec3 bounce=mix(gi.x*spill.rgb*vec3(1.,.78,.58),sky*vec3(.70,.85,1.),horizon);
  float strip=band(r.z,.14,.55,.22)*max(-r.y,0.)*weather.z;
  rgb+=effects.z*(.018+.088*rim)*bounce*(.35+.65*abs(r.y)+.68*strip);
  if(!inMotion){
   float window=band(r.z,.04,.62,.23)*max(0.,-r.y);
   float edge=band(r.z,.34,.54,.15)*max(0.,-r.y);
   float facingPane=band(r.x,-.65,.12,.24)*band(r.z,.08,.55,.19);
   float reflected=weather.z*max(0.,-r.y)+weather.w*max(0.,r.y);
   rgb+=effects.z*sky*reflected*facingPane*(.073+.16*rim)*vec3(.83,.91,1.);
   rgb+=effects.z*sky*(.06+.17*rim)*(window+.87*edge)*vec3(.81,.89,1.)*weather.z;
   rgb+=effects.z*sunlit*sky*pow(max(0.,dot(r,sun)),18.)*.16*tone;
   // Warm indirect light on leather facing the floor, cooler glazing above.
   float lower=1.-smoothstep(-.62,.14,r.z);
   rgb+=lower*(.08*gi.x*c*spill.rgb+.052*effects.z*rim*lux*vec3(1.,.79,.58));
   rgb*=1.+.08*fine*pores;
  }
  rgb=rgb*(1.+.064*pores*fine)+effects.z*(.096*rim+(.135+.055*pores)*sheen)*min(lux+sky*.34,vec3(1.35));
 }
 if(m==36.||m==37.||m==39.){
  vec3 halfDir=normalize(view+normalize(vec3(.35,-.72,.84)));
  float shine=pow(max(dot(n,halfDir),0.),m==39.?68.:24.);
  rgb+=effects.z*(.046*rim+(m==39.?.53:.115)*shine)*exposure;
 }
 if(m==34.){
  vec3 r=reflect(-view,n);
  float strip=band(r.z,.05,.53,.21);
  rgb=rgb*.78+effects.z*(.032+.12*strip+.16*rim)*mix(lux,vec3(.84,.9,1.)*sky,.45);
 }
 if(m==35.||m==43.)rgb+=effects.z*sky*.036*rim*vec3(.82,.91,1.);
 if(!inMotion&&m==47.){
  // Fine horizontal brushing and a broad, soft sky highlight on folded steel.
  vec3 r=reflect(-view,n);
  float brushed=grainAt(vec2(uv.x*.004,z*.41))-.5;
  float lobe=band(r.z,.09,.68,.31);
  float panel=band(r.x,-.4,.1,.22)*band(r.z,-.2,.72,.3);
  float sheen=band(r.x,.12,.17,.10)*band(r.z,-.28,.66,.32);
  rgb+=effects.z*(.055+.09*rim)*sheen*lux;
  rgb+=effects.z*.09*sky*panel*(weather.z*max(0.,-r.y)+weather.w*max(0.,r.y))*vec3(.76,.87,1.);
  rgb+=effects.z*(.05+.14*rim)*panel*vec3(.9,.94,1.)*lux;
  rgb=rgb*(1.+fine*.037*brushed)+effects.z*(.045+.15*rim+.079*lobe)*lux*vec3(.87,.92,1.);
 }
 if(m==44.){
  vec3 r=reflect(-view,n);
  float highlight=band(r.z,.08,.58,.18)*band(r.x,-.6,.14,.32);
  if(!inMotion&&r.z>.08){
   vec2 hit=(p+(2710.-z)*r.xy/r.z+525.)/vec2(15000.,23000.);
   if(abs(hit.x-.5)<.5&&abs(hit.y-.25)<.25)
    rgb+=effects.z*(.1+.24*rim)*texture2D(lightMap,hit+vec2(0.,.5)).a*lux;
  }
  float glazingLight=weather.z*max(-r.y,0.)+weather.w*max(r.y,0.);
  rgb+=effects.z*(.038+.19*rim)*highlight*mix(lux,vec3(.88,.94,1.)*sky*glazingLight,.58);
 }
 if(!inMotion&&m==43.){
  float reflectedSky=smoothstep(-.4,.95,reflect(-view,n).z);
  rgb+=effects.z*sky*(.015+.052*rim)*reflectedSky*vec3(.79,.91,1.);
  vec3 r=reflect(-view,n);
  rgb+=effects.z*lux*(.026+.085*rim)*band(r.z,.08,.66,.25);
 }
 if(m==32.||m==36.||m==38.){
  float sheen=pow(1.-max(0.,min(1.,dot(view,n))),2.);
  rgb+=effects.z*sheen*mix(vec3(1.),vec3(.82,.93,1.2),weather.x)*(.045+.12*max(0.,side)*sky)*(.48+c)*lux;
 }
 if(m==31.||m==39.||m==34.){
  float shine=max(0.,dot(n,normalize(view+sun)));
  rgb+=effects.z*sky*sunlit*tone*(m==31.?.095:.32)*pow(shine,m==31.?24.:64.);
 }
 if(m==35.)rgb+=effects.z*.04*rim;
 if(m==10.&&z>660.&&p.x>10500.&&p.y<3700.)rgb+=effects.z*vec3(.08,.1,.12)*day*smoothstep(-.8,.7,view.y);
 vec3 high=max(rgb-.78,vec3(0.));
 rgb=min(rgb,vec3(.78))+high/(1.+4.6*high);
 rgb*=1.-effects.y*tableShade;
 gl_FragColor=vec4(rgb,1.);
}`

return {vertexShader,fragmentShader,shadowGLSL,noiseGLSL}
})()

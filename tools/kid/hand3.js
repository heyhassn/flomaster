// Portrait in the reference style (thin marker, sharp zig-zag scribble, polygonal outlines).
// What the references do, and this copies: ONE marker width (~13px on a 1090px page), colouring as long
// diagonal zig-zags with SHARP turns (the pen slows there and leaves a darker spot), hair as overlapping
// zig-zag scribble whose ends shoot past the hair mass, outlines as a few straight-ish lines with corners.
window.runScene=function(){H.setSeed(window.SEED??7);
const E=window.flomaster.engine,R=H.R,rr=H.rr,g=H.gauss;
const SKIN='#fd9433',HAIR='#7a3640',DARK='#3a1e24',COAT='#aea3c8',BRN='#93402c',LIP='#ec6a4e';
const PEN=window.PENW||13,DOTS=window.DOTS??undefined;
const ou=(sigma,corr)=>{let x=0;const k=Math.sqrt(2/corr);return()=>(x+=-x/corr+sigma*k*g())};
function hand(ctrl,col,o={}){const size=o.size||PEN,S=P.resample(o.smooth?H.curve(ctrl,8):ctrl,2.5,false);if(S.length<2)return;
  const sh=o.shake??1,ox=ou(sh,8),oy=ou(sh,8),op=ou(.3,4),ov=ou(.2,25),pts=[];let t=0;
  for(let i=0;i<S.length;i++){const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],c=S[i],ax=c[0]-a[0],ay=c[1]-a[1],bx=b[0]-c[0],by=b[1]-c[1],la=Math.hypot(ax,ay)||1,lb=Math.hypot(bx,by)||1;
    const turn=i>0&&i<S.length-1?Math.max(0,1-(ax*bx+ay*by)/(la*lb)):0,endS=Math.min(1,i/3,(S.length-1-i)/3);
    const v=(o.speed||2)*(1+ov())*Math.max(.15,1-turn*.8)*(.35+.65*endS);if(i)t+=2.5/Math.max(.08,v);
    pts.push(c[0]+ox(),c[1]+oy(),Math.max(-.4,Math.min(1.4,.5+op())),t)}
  E.replay({pen:{color:col,nib:'broad',size,wear:o.wear??.25,pressure:true,dots:DOTS},pts,seed:(R()*1e6)|0})}
// colouring: one long zig-zag across the shape, sharp turns, the pen lifts now and then and starts again a little back
function zig(poly,col,o={}){const th0=o.angle??-1.0,size=o.size||PEN,d0=[Math.cos(th0),Math.sin(th0)];let tmin=1e9,tmax=-1e9;
  for(const p of poly){const t=p[0]*d0[0]+p[1]*d0[1];tmin=Math.min(tmin,t);tmax=Math.max(tmax,t)}
  const Lb=o.L||1e5;for(let tb=Lb<1e4?tmin-Lb*R()*.4:-1e6,k=0;tb<(Lb<1e4?tmax:-1e6+1);k++){const L0=Lb*rr(.75,1.25);zigBand(poly,col,o,size,th0,tb,tb+L0,k%2);tb+=L0*rr(o.adv?o.adv*.9:.72,o.adv?o.adv*1.1:.88)}}
function zigBand(poly,col,o,size,th0,w0,w1,rev){let run=[],lim=rr(o.runMin||8,o.runMax||22),side=R()<.5;
  const fl=()=>{if(run.length>1)hand(run,col,{speed:(o.speed||2.6)*rr(.85,1.2),shake:o.shake??1,size});run=[];lim=rr(o.runMin||8,o.runMax||22)};
  let th=th0+g()*.04,d=[Math.cos(th),Math.sin(th)],n=[-d[1],d[0]],qmin=1e9,qmax=-1e9;for(const p of poly){const q=p[0]*n[0]+p[1]*n[1];qmin=Math.min(qmin,q);qmax=Math.max(qmax,q)}
  const ea=ou(o.err??6,4),eb=ou(o.err??6,4),wa=ou(10,6),wb=ou(10,6),dir=rev?-1:1;
  for(let q=rev?qmax-size*.3:qmin+size*.3;rev?q>qmin:q<qmax;){const ts=H.cut(poly,n[0]*q,n[1]*q,d[0],d[1]);
    if(ts.length>=2){const jag=o.jag||0;let a=ts[0]-(o.over??3)+ea()-(jag?R()*R()*jag:0),b=ts[ts.length-1]+(o.over??3)+eb()+(jag?R()*R()*jag:0);
      const c0=d0x(th0,d,n,q);if(w0>-1e5){a=Math.max(a,w0-c0+wa());b=Math.min(b,w1-c0+wb())}
      if(b-a>size*.6){const t=side?b:a;run.push([n[0]*q+d[0]*t,n[1]*q+d[1]*t]);side=!side}else fl()}
    else fl();
    q+=dir*size*(o.pitch??.6)*rr(.7,1.3);
    if(run.length>lim){fl();q-=dir*size*rr(0,1.5);th=th0+g()*(o.fan??.07);d=[Math.cos(th),Math.sin(th)];n=[-d[1],d[0]]}}
  fl()}
// band window is measured along the base direction; convert to this row's t
function d0x(th0,d,n,q){const d0=[Math.cos(th0),Math.sin(th0)],px=n[0]*q,py=n[1]*q;return (px*d0[0]+py*d0[1])/Math.max(.3,d[0]*d0[0]+d[1]*d0[1])}
// elongated loops, like writing "llll" fast: the hair, and fuzzy beard / moustache
function curl(cx,cy,ang,len,count,step,col,o={}){const u=[Math.cos(ang+Math.PI/2),Math.sin(ang+Math.PI/2)],v=[Math.cos(ang),Math.sin(ang)],w=o.w??7,pts=[],N=12,ol=ou(.18,6);let ph=R()*6.28,f=0;const os=ou(.35,8);
  for(let i=0;i<=count*N;i++){f+=Math.max(.2,1+os())/N,l=len/2*Math.max(.35,1+ol()),sx=f*step-count*step/2;ph+=6.283/N;
    pts.push([cx+u[0]*(sx+w*Math.sin(ph))+v[0]*l*Math.cos(ph),cy+u[1]*(sx+w*Math.sin(ph))+v[1]*l*Math.cos(ph)])}
  hand(pts,col,{speed:o.speed||2.8,shake:1.2,size:o.size})}
function curlAlong(path,amp,step,col,o={}){const S=P.resample(H.curve(path,6),2,false),pts=[];let ph=R()*6.28,acc=0;
  for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1;acc+=tl;ph+=6.283*tl/step;const A=amp*rr(.85,1.15);
    pts.push([b[0]-ty/tl*A*Math.cos(ph)+tx/tl*(o.w??4)*Math.sin(ph),b[1]+tx/tl*A*Math.cos(ph)+ty/tl*(o.w??4)*Math.sin(ph)])}
  hand(pts,col,{speed:1.6,shake:.8,size:o.size})}
function scrib(path,amp,col,o={}){const S=P.resample(H.curve(path,6),o.step||5,false),passes=o.passes||2;let v=[],prev=0;
  for(let k=0;k<passes;k++){const idx=[...S.keys()];if(k%2)idx.reverse();
    for(const i of idx){const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1;
      const e=Math.min(1,.45+Math.min(i,S.length-1-i)/3);prev=(-prev*.35+(R()*2-1)*.65*(i%2?1:-1)*1.6);const off=Math.max(-1,Math.min(1,prev))*amp*e;
      v.push([S[i][0]-ty/tl*off+g()*1.5,S[i][1]+tx/tl*off+g()*1.5])}}
  hand(v,col,Object.assign({speed:2.2,shake:.6},o))}
const L=(p,c,o)=>hand(p,c,Object.assign({speed:1.6},o));

// ---- face and neck: colour first, then the orange lines over it
const face=[[380,392],[470,362],[600,356],[738,388],[766,520],[760,640],[732,742],[690,812],[620,868],[540,882],[462,852],[412,792],[372,690],[358,560]];
const neck=[[424,800],[690,806],[700,950],[690,1020],[648,1096],[482,1104],[444,1000],[428,900]];
zig(face,SKIN,{angle:-1.0,L:280,pitch:.75,fan:.18});zig(neck,SKIN,{angle:-.95,L:240,pitch:.7});
zig([[356,720],[332,716],[312,703],[299,684],[294,662],[299,640],[312,621],[332,608],[356,604]],SKIN,{angle:-1.2,runMin:20});
zig([[764,602],[791,606],[813,618],[829,637],[834,658],[829,679],[813,698],[791,710],[764,714]],SKIN,{angle:-1.2,runMin:20});
L([[372,470],[362,600],[382,720],[418,800],[486,860],[560,884]],SKIN);
L([[352,618],[300,604],[284,660],[306,712],[354,724]],SKIN);L([[766,614],[818,600],[844,652],[820,704],[774,712]],SKIN);
L([[430,810],[436,940],[478,1094]],SKIN);L([[690,818],[700,960],[660,1090]],SKIN);L([[474,1100],[560,1110],[650,1094]],SKIN);
// ---- hair: three masses of zig-zag, each with ends that shoot out unevenly, then a sparser pass across
{const C=[572,560],ri=[200,205],ro=[330,500],cl=[];
 // cover the whole mass: layers from the outside in, each a ring of clusters with jittered spacing
 for(const [f,n,len] of [[.95,11,150],[.7,12,140],[.42,13,120],[.15,12,100]]){const t0=Math.PI*1.02,t1=Math.PI*1.98;
   for(let i=0;i<n;i++){const t=t0+(t1-t0)*(i+rr(.15,.85))/n,ex=Math.cos(t),ey=Math.sin(t),L0=len*rr(.75,1.25),ff=Math.min(1,Math.max(0,f+g()*.08));
     const rx=ri[0]+L0*.3+ff*(ro[0]-ri[0]-L0*.5),ry=ri[1]+L0*.3+ff*(ro[1]-ri[1]-L0*.5);
     // the strokes swing mostly sideways and up-right, like a hand scribbling across the head, not radially
     const side=ex<-.45?Math.PI-.5:ex>.45?.5:-.6;cl.push([C[0]+ex*rx,C[1]+ey*ry,side+g()*.7,L0])}}
 for(const [x,y,a,len] of cl)curl(x,y,a,len*rr(.7,1),Math.round(rr(2,5)),rr(24,42),HAIR,{w:rr(8,22)});}
// ---- jacket: the lines first, then each side scribbled down to a ragged stop
const JL=[[440,970],[300,1040],[150,1120],[60,1230],[34,1410],[520,1410],[500,1250],[478,1120]],JR=[[706,962],[850,1030],[960,1100],[1012,1250],[1030,1410],[600,1410],[628,1250],[648,1120]];
L([[440,964],[250,1120],[470,1150]],COAT);L([[704,958],[880,1080],[680,1146]],COAT);
L([[432,960],[150,1108],[56,1240]],COAT);L([[712,958],[950,1090],[1004,1240]],COAT);
L([[478,1110],[500,1250],[524,1430]],COAT);L([[646,1112],[626,1260],[602,1430]],COAT);
zig(JL,COAT,{angle:-.95,L:420,adv:.75,pitch:1,jag:40,err:10,fan:.4});zig(JR,COAT,{angle:-1.1,L:420,adv:.75,pitch:1,jag:40,err:10,fan:.4});
L([[440,964],[250,1120],[470,1150]],COAT);L([[704,958],[880,1080],[680,1146]],COAT);L([[478,1110],[500,1250],[524,1430]],COAT);L([[646,1112],[626,1260],[602,1430]],COAT);
// ---- the face marks, in dark
const bar=(path,n,w,o={})=>{const v=[];for(let k=0;k<n;k++){const off=(k-(n-1)/2)*w+g()*2,row=path.map(p=>[p[0]+g()*2,p[1]+off]);if(k%2)row.reverse();v.push(...row)}hand(v,DARK,Object.assign({speed:1.5,shake:1.2},o))};
scrib([[392,504],[450,490],[512,494]],13,DARK);scrib([[602,490],[660,480],[718,498]],12,DARK);          // eyebrows
scrib([[400,560],[446,554],[494,560]],28,DARK,{passes:4,step:4});scrib([[604,568],[652,562],[702,570]],27,DARK,{passes:4,step:4});   // squinting eyes
L([[548,560],[536,612],[512,650],[530,666],[560,656]],BRN,{size:PEN*.85});L([[574,660],[592,646],[604,662]],BRN,{size:PEN*.8});           // nose
const zz=(path,amp,step,o)=>{const S=P.resample(H.curve(path,6),step,false),v=[];for(let i=0;i<S.length;i++){const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1,k=(i%2?1:-1)*amp*rr(.6,1.2);v.push([S[i][0]-ty/tl*k,S[i][1]+tx/tl*k])}L(v,DARK,o)};
scrib([[446,714],[502,694],[562,688],[630,692],[700,714]],17,DARK,{passes:3});   // moustache
E.replay({pen:{color:'#000',nib:'broad',size:26,wear:0,erase:true},pts:(()=>{const q=[],P0=[[500,734],[560,730],[636,728],[604,752],[560,760],[516,750],[506,738]];let t=0;for(const p of P0)q.push(p[0],p[1],.5,t+=40);return q})(),seed:1});                       // the open smile
L([[480,726],[560,720],[656,716]],BRN,{size:PEN*.8});L([[482,728],[520,760],[566,772],[620,758],[654,718]],BRN,{size:PEN*.85,smooth:true});
scrib([[546,794],[578,790],[606,795]],8,DARK);                                                                                            // under the lip
scrib([[480,842],[524,872],[568,882],[620,872],[664,838]],18,DARK,{passes:3});   // chin beard
};

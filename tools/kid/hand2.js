// A portrait drawn by a simulated HAND, not from geometry.
//  hand()     one pen stroke: the path drifts (correlated, like a wrist), speed changes with the turns,
//             pressure wanders so the line swells and thins
//  scribble() colouring-in as rows of SHORT back-and-forth strokes; the angle fans, spacing breathes,
//             rows overlap and restart, ends land roughly at the outline
//  loops()    curly hair thrown outward from the head as one looping gesture
// Nothing is mirrored: every point of the face and jacket is placed by eye, turned and tilted.
window.runScene=function(){H.setSeed(window.SEED??12);
const E=window.flomaster.engine,R=H.R,rr=H.rr,g=H.gauss;
const SKIN='#fb7a1c',HAIR='#55222b',DARK='#2e161b',COAT='#756b98',LIP='#dc4526';
const PEN=window.PENW||19,WEAR=.22,DOTS=window.DOTS||undefined;
const ou=(sigma,corr)=>{let x=0;const k=Math.sqrt(2/corr);return()=>(x+=-x/corr+sigma*k*g())};
function hand(ctrl,col,o={}){const size=o.size||PEN,S=P.resample(o.raw?ctrl:H.curve(ctrl,8),3,false);if(S.length<2)return;
  const sh=o.shake??1.4,ox=ou(sh,9),oy=ou(sh,9),op=ou(.42,3),os=ou(.3,26),ov=ou(.22,30),dA=R()*6.28,dL=rr(160,320),dAmp=o.drift??2.5,v0=o.speed||1.3,pts=[];let t=0;
  for(let i=0;i<S.length;i++){const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],c=S[i],ax=c[0]-a[0],ay=c[1]-a[1],bx=b[0]-c[0],by=b[1]-c[1],la=Math.hypot(ax,ay)||1,lb=Math.hypot(bx,by)||1;
    const turn=i>0&&i<S.length-1?Math.max(0,1-(ax*bx+ay*by)/(la*lb)):0,endS=Math.min(1,i/4,(S.length-1-i)/4);
    const v=v0*(1+ov())*Math.max(.2,1-turn*(o.turnK??.9))*(.4+.6*endS);if(i)t+=3/Math.max(.08,v);
    const d=dAmp*Math.sin(i*3/dL*6.283+dA),tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1;
    pts.push(c[0]+ox()-ty/tl*d,c[1]+oy()+tx/tl*d,Math.max(-.7,Math.min(1.7,.5+op()+os()+(o.press||0))),t)}
  E.replay({pen:{color:col,nib:'broad',size,wear:o.wear??WEAR,pressure:true,dots:DOTS},pts,seed:(R()*1e6)|0})}
function scribble(poly,col,o={}){const base=o.angle??-1.15,L=o.L||88,size=o.size||PEN;let cx=0,cy=0;for(const p of poly){cx+=p[0];cy+=p[1]}cx/=poly.length;cy/=poly.length;
  const d0=[Math.cos(base),Math.sin(base)];let tmin=1e9,tmax=-1e9;for(const p of poly){const t=p[0]*d0[0]+p[1]*d0[1];tmin=Math.min(tmin,t);tmax=Math.max(tmax,t)}
  let dirq=R()<.5?1:-1;const bowS=R()<.5?1:-1,c0=cx*d0[0]+cy*d0[1];
  for(let tb=tmin-L*R()*.3;tb<tmax;){const Lb=L*rr(.7,1.3),tm=tb+Lb/2,th=base+g()*(o.fan??.11),d=[Math.cos(th),Math.sin(th)],n=[-d[1],d[0]];
    const bc=[cx+d0[0]*(tm-c0),cy+d0[1]*(tm-c0)],tc=bc[0]*d[0]+bc[1]*d[1];let qmin=1e9,qmax=-1e9;for(const p of poly){const q=p[0]*n[0]+p[1]*n[1];qmin=Math.min(qmin,q);qmax=Math.max(qmax,q)}
    const pit=ou(.24,6),ea=ou(o.err??5,5),eb=ou(o.err??5,5),wa=ou(8,9),wb=ou(8,9);let run=[],side=R()<.5,count=0,lim=rr(o.runMin||14,o.runMax||40);
    const flush=()=>{if(run.length>2)hand(run,col,{raw:true,shake:.9,drift:0,turnK:.22,speed:(o.speed||2.3)*rr(.85,1.15),size});run=[];count=0;lim=rr(o.runMin||14,o.runMax||40)};
    for(let q=dirq>0?qmin:qmax;dirq>0?q<qmax:q>qmin;q+=dirq*size*(o.pitch??.52)*Math.max(.45,1+pit())){
      const ts=H.cut(poly,n[0]*q,n[1]*q,d[0],d[1]);if(ts.length<2){flush();continue}
      const a=Math.max(ts[0]-(o.over??2)+ea(),tc-Lb/2+wa()),b=Math.min(ts[ts.length-1]+(o.over??2)+eb(),tc+Lb/2+wb());if(b-a<size*.5){flush();continue}
      let a2=a,b2=b;if(o.rag){const k=R()<.35?R()*o.rag:R()*o.rag*.25;if(d[1]>0)b2=Math.max(a+size,b-k);else a2=Math.min(b-size,a+k)}
      const t=side?b2:a2,pt=[n[0]*q+d[0]*t,n[1]*q+d[1]*t];
      if(run.length){const l=run[run.length-1],len=Math.hypot(pt[0]-l[0],pt[1]-l[1]),bw=bowS*len*.06;run.push([(l[0]+pt[0])/2+n[0]*bw,(l[1]+pt[1])/2+n[1]*bw])}
      run.push(pt);side=!side;if(++count>lim&&R()<.3)flush()}
    flush();dirq=-dirq;tb+=Lb*rr(.78,.95)}}
function loops(cx,cy,rx,ry,t0,t1,col,o={}){const rm=(rx+ry)/2,arc=rm*Math.abs(t1-t0),sg=Math.sign(t1-t0),r0=o.r||40,pitch=o.pitch||44,ocar=ou(o.wander??12,26),N=14,pts=[];
  let ph=R()*6.28,d=0,k=0,ra=r0*rr(.6,1.4),rb=r0*rr(.5,1.6),pa=pitch*rr(.6,1.5),pb=pitch*rr(.5,1.7),sa=0,sb=0;
  while(d<arc){const f=(k%N)/N,e=f*f*(3-2*f),r=ra+(rb-ra)*e,pp=pa+(pb-pa)*e,sp=sa+(sb-sa)*e,t=t0+sg*d/rm,ex=Math.cos(t),ey=Math.sin(t),car=ocar();
    const lr=Math.cos(ph)*r*(1.3+sp*.7)+sp*r*.5,lt=Math.sin(ph)*r*(.85-sp*.6);
    pts.push([cx+ex*(rx+car+lr)-ey*lt,cy+ey*(ry+car+lr)+ex*lt]);ph+=6.283/N*(o.dir||1);d+=pp/N;k++;
    if(k%N==0){ra=rb;rb=r0*rr(.45,1.65);pa=pb;pb=pitch*rr(.5,1.8);sa=sb;sb=R()<(o.spike??.25)?rr(.5,1):0}}
  for(let i=0;i<pts.length;){const n=Math.round(N*rr(1.6,4.5)),seg=pts.slice(i,i+n);if(seg.length>4)hand(seg,col,{raw:true,shake:1.3,drift:1.5,speed:rr(1.6,2.3),size:o.size});
    i+=n+(R()<.3?Math.round(N*rr(.6,1.2)):Math.round(rr(2,5)))}}
// a fat mark gone over a few times, back and forth, never quite on the same line (eyebrow, moustache)
function mark(path,col,o={}){const S=P.resample(H.curve(path,6),6,false),n=o.n||3,w=o.w??5,v=[];
  for(let k=0;k<n;k++){const off=(k-(n-1)/2)*w+g()*3.5,i0=Math.floor(rr(0,.22)*S.length),i1=Math.ceil(rr(.8,1.04)*S.length),row=[];
    for(let i=i0;i<i1;i++){const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1;row.push([S[i][0]-ty/tl*off,S[i][1]+tx/tl*off])}
    if(k%2)row.reverse();v.push(...row)}
  hand(v,col,Object.assign({raw:true,shake:2.2,drift:2.5,speed:1.4,turnK:.5},o))}
function blob(x,y,r,col,o={}){const v=[],t0=R()*6.28;for(let i=0;i<=26;i++){const t=t0+i/26*6.283*2.2,q=r*(.25+.75*i/26)*rr(.8,1.15);v.push([x+Math.cos(t)*q*1.1,y+Math.sin(t)*q])}hand(v,col,Object.assign({raw:true,shake:.6,drift:0,speed:1,turnK:.3},o))}
// a thick fuzzy mark (eyebrow, moustache): a tight zig-zag along a path
function fuzz(path,col,amp,pitch=7,o={}){const S=P.resample(H.curve(path,6),pitch,false),oa=ou(.25,5),v=[];for(let i=0;i<S.length;i++){const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],tx=b[0]-a[0],ty=b[1]-a[1],tl=Math.hypot(tx,ty)||1,k=(i%2?1:-1)*amp*Math.max(.4,1+oa())*Math.sin(Math.min(1,.25+i/3,.25+(S.length-1-i)/3)*1.57);v.push([S[i][0]-ty/tl*k,S[i][1]+tx/tl*k])}
  hand(v,col,Object.assign({raw:true,shake:.5,drift:0,speed:1.5},o))}

// ---------------- the drawing ----------------
const faceLine=[[372,452],[356,560],[366,676],[404,786],[462,850],[548,878],[640,852],[706,776],[744,660],[758,548],[746,446]];
const face=faceLine.concat([[706,392],[620,372],[520,378],[428,398]]);
const neckP=[[432,806],[690,792],[690,900],[676,974],[652,1066],[560,1092],[470,1062],[450,1000],[436,920]];
scribble(face,SKIN,{angle:-1.16,L:118,pitch:.74,err:8,fan:.16});scribble(neckP,SKIN,{angle:-1.3,L:120,pitch:.8,err:8,fan:.16});
hand(faceLine,SKIN,{speed:1.2});
hand([[368,598],[322,588],[300,640],[318,700],[352,716],[378,696]],SKIN,{speed:1.1});            // his right ear: bigger
hand([[754,592],[792,596],[806,646],[786,694],[750,690]],SKIN,{speed:1.1});                    // the other, smaller
hand([[430,824],[434,930],[452,1006]],SKIN,{speed:1.3});hand([[692,806],[694,900],[676,962]],SKIN,{speed:1.3});
hand([[466,1058],[556,1092],[654,1064]],SKIN,{speed:1.2,size:PEN*.8});
// jacket: the structure first...
const J=(p,o)=>hand(p,COAT,Object.assign({speed:1.3},o));
J([[454,962],[326,1012],[246,1168],[404,1104],[470,1052]]);J([[692,944],[826,986],[906,1104],[768,1094],[664,1060]]);   // collars, not the same
J([[330,1010],[160,1086],[70,1230],[44,1390]]);J([[826,988],[958,1056],[1030,1196],[1052,1380]]);                   // shoulders
J([[470,1052],[498,1204],[518,1400]]);J([[664,1060],[642,1222],[612,1396]]);                                       // zip edges
// ...then each panel scribbled its own way, running out raggedly at the bottom
scribble([[440,975],[300,1030],[150,1095],[52,1250],[40,1330],[120,1392],[260,1350],[380,1400],[514,1380],[494,1200],[470,1056]],COAT,{angle:-.86,L:150,pitch:.84,fan:.2,err:12,over:4,speed:2.6,rag:70,runMin:5,runMax:16});
scribble([[694,950],[840,996],[962,1062],[1036,1200],[1050,1340],[960,1396],[850,1352],[730,1398],[616,1372],[644,1220],[664,1062]],COAT,{angle:-1.42,L:135,pitch:.78,fan:.2,err:12,over:4,speed:2.6,rag:70,runMin:5,runMax:16});
// hair: dense close to the head, then loops thrown outward, three passes
const hl=[[746,446],[706,392],[620,372],[520,378],[428,398],[372,452]],ring=[];
for(let i=0;i<=40;i++){const t=Math.PI*(.9+1.22*i/40);ring.push([556+Math.cos(t)*262,424+Math.sin(t)*230])}
scribble(ring.concat(hl),HAIR,{angle:-.95,L:110,pitch:.7,err:12,over:8,fan:.25});
loops(556,430,240,200,Math.PI*.9,Math.PI*2.12,HAIR,{r:36,pitch:50});
loops(552,420,322,270,Math.PI*2.1,Math.PI*.9,HAIR,{r:44,pitch:64,dir:-1,wander:18,spike:.35});
loops(560,416,372,312,Math.PI*1.02,Math.PI*1.98,HAIR,{r:38,pitch:96,wander:24,spike:.4});
loops(556,468,190,116,Math.PI*1.14,Math.PI*1.88,HAIR,{r:20,pitch:38,wander:6,size:PEN*.85});
// the face: a few fat dark marks, none of them level
mark([[396,516],[448,494],[508,500]],DARK,{n:3,w:6});mark([[590,490],[650,476],[706,502]],DARK,{n:2,w:7});       // eyebrows
hand([[412,582],[452,560],[500,576]],DARK,{speed:1.2,size:PEN*.7});blob(458,584,11,DARK);                             // eyes: a lid and a dot
hand([[600,570],[646,550],[698,572]],DARK,{speed:1.2,size:PEN*.7});blob(652,576,12,DARK);
hand([[562,536],[552,610],[524,656],[546,676],[586,662],[602,640]],DARK,{speed:1.1,size:PEN*.7});                      // nose
mark([[452,722],[504,696],[562,690],[630,694],[696,720]],DARK,{n:4,w:6});                                             // moustache
hand([[474,744],[530,782],[612,784],[694,734]],DARK,{speed:1.2,size:PEN*.75});                                         // the smile
mark([[520,800],[574,812],[632,796]],LIP,{n:2,w:6,size:PEN*.7});
mark([[484,856],[532,884],[600,886],[668,850]],DARK,{n:3,w:7});                                                       // chin beard
blob(578,832,7,DARK,{size:PEN*.7});
hand([[776,704],[779,708]],DARK,{size:10,speed:.3});
};

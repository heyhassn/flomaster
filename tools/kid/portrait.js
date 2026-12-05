// A portrait drawn the way a child would: the things a child notices first are drawn biggest.
// Here: a huge cloud of curly hair, a big smile with teeth, a moustache and a little beard, thick eyebrows,
// a grey zip-up jacket over a white T-shirt, and the shiny gold tiles on the wall behind.
window.runScene=function(){H.setSeed(window.SEED??8);
const R=H.R,rr=H.rr,g=H.gauss;
const BLACK='#26262a',SKIN='#d9a070',HAIR='#5a3a28',HAIR2='#2e2019',GREY='#8d8e94',DGREY='#6c6d73',GOLD='#f6c12e',ORANGE='#f9922e',RED='#ee3b3b',ROSE='#f2a08a',SILVER='#c8c9cc';
const LINE=7,FILL=18;
const jit=(p,a)=>[p[0]+g()*a,p[1]+g()*a];
const smooth=(cp,n=8)=>H.curve(cp,n);
// a child's line: the hand trembles and the pen speeds up and slows down
const shaky=(pts,a=1)=>{const d=P.resample(pts,5,false);let n1=0,n2=0;return d.map(p=>{n1=n1*.82+g()*.55*a;n2=n2*.82+g()*.55*a;return [p[0]+n1,p[1]+n2]})};
const line=(pts,col,size=LINE,o={})=>P.stroke(shaky(pts,o.shake??1),col,Object.assign({size,wobble:1.9,speed:rr(1.0,1.6),fresh:.97},o));
// a circle the way a hand draws it: egg-shaped, tilted, starting anywhere, overshooting or stopping short
const loop=(cx,cy,rx,ry,open=true,tilt=g()*.25)=>{const a0=rr(0,6.28),ex=open?rr(-.2,.6):0,n=46,p1=R()*6.28,c=Math.cos(tilt),s=Math.sin(tilt),pts=[];
  for(let i=0;i<=n;i++){const t=a0+(6.283+ex)*i/n,k=1+.07*Math.sin(t*2+p1)+.04*Math.sin(t*3+p1*2),x=Math.cos(t)*rx*k,y=Math.sin(t)*ry*k;pts.push([cx+x*c-y*s,cy+x*s+y*c])}return pts};
// colouring in: two or three patches, each scribbled in its own direction, overlapping where they meet;
// then sometimes a few more strokes across the lot
function colour(poly,col,o={}){const size=o.size||FILL;let cx=0,cy=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of poly){cx+=p[0];cy+=p[1];x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}cx/=poly.length;cy/=poly.length;
  const base=-1.05+g()*.5,hat=(extra)=>P.hatch(poly,col,Object.assign({size,fresh:.96,angle:base,spacing:size*rr(.56,.7),jitter:.5,sloppy:.6,over:rr(-2,6),inset:size*.12,back:.25,run0:5,run1:13,speed:2.6,avoid:o.avoid},extra));
  if(Math.min(x1-x0,y1-y0)<size*7){hat({});return}
  const th=rr(0,3.14),dx=Math.cos(th),dy=Math.sin(th),B=3000,half=s=>[[cx-dy*B,cy+dx*B],[cx+dy*B,cy-dx*B],[cx+dy*B+dx*B*s,cy-dx*B+dy*B*s],[cx-dy*B+dx*B*s,cy+dx*B+dy*B*s]];
  hat({clip:[half(1)]});hat({clip:[half(-1)],angle:base+rr(.4,1.0)*(R()<.5?-1:1)});
  if(R()<.6)hat({angle:base+rr(.9,1.5),spacing:size*rr(1.7,2.8),run0:2,run1:4,back:0})}
function lineBehind(pts,col,front,size=LINE){const d=P.resample(pts,4,false);let run=[];
  for(const p of d){if(front.some(q=>H.inside(q,p[0],p[1]))){if(run.length>3)line(run,col,size);run=[]}else run.push(p)}if(run.length>3)line(run,col,size)}
const blob=(x,y,r,col)=>P.spiral(x,y,r,r*rr(1,1.25),0,col,{size:Math.max(5,r*.9),pitch:.6,speed:1,fresh:1});


const X=853+g()*8,Y=420,RX=150,RY=180;
const arc=(k,a0,a1,n=40,bump=0)=>{const o=[];for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,kk=k*(1+bump*Math.sin(t*9+1));o.push([X+Math.cos(t)*RX*kk,Y-20+Math.sin(t)*RY*kk])}return o};
const head=loop(X,Y,RX,RY,false,.04);
const hairP=arc(1.62,Math.PI*.9,Math.PI*2.1,60,.07).concat(arc(.82,Math.PI*2.02,Math.PI*.98,30));
const top=Y+RY+70, body=smooth([[X-250,top+20],[X-110,top-30],[X+110,top-34],[X+270,top+10],[X+420,top+120],[X+470,970],[X-470,970],[X-410,top+130],[X-250,top+20]].map(q=>jit(q,6)),6);
const tee=[[X-52,top-40],[X+50,top-42],[X+34,975],[X-38,975]].map(q=>jit(q,4));
const front=[head,hairP,body];

// ---- the gold tiles on the wall: boxes in rows, some coloured, some forgotten ----
function tile(x,y,w,h){const q=[[x,y],[x+w,y+g()*4],[x+w+g()*4,y+h],[x+g()*4,y+h+g()*4]].map(p=>jit(p,3));
  if(R()<.85)P.hatch(q,R()<.7?GOLD:ORANGE,{size:15,angle:rr(-1.4,-.7),spacing:rr(9,12),jitter:.5,sloppy:.6,over:rr(-2,5),avoid:front,speed:2.6,fresh:.95});
  lineBehind(q.concat([q[0]]),ORANGE,front,5.5)}
for(let x=70;x<1640;x+=rr(82,98)){if(x>620&&x<1090)continue;tile(x,rr(250,275),rr(62,74),rr(170,200))}
for(let r=0;r<2;r++)for(let x=90;x<660;x+=rr(74,86))tile(x,480+r*78+g()*5,rr(54,62),rr(54,62));
for(let x=70;x<600;x+=rr(84,98))tile(x,rr(650,668),rr(62,74),rr(180,230));
P.dry();

// ---- jacket, T-shirt, neck ----
colour(body,GREY,{avoid:[tee]});
line(body.concat([body[0],body[2]]),BLACK);
for(const s of [-1,1]){ // the zip: two zig-zag rails
  const z=[];for(let y=top-30,i=0;y<975;y+=11,i++)z.push([X+s*(46-(y-top)*.03)+(i%2?5:-5),y]);line(z,DGREY,5,{shake:.3,wobble:.4});line(z.filter((_,i)=>i%2===0).map(q=>[q[0]+s*8,q[1]]),BLACK,4.5,{shake:.6})}
for(const s of [-1,1]){const c=[[X+s*48,top-44],[X+s*235,top+8],[X+s*150,top+150],[X+s*52,top+40]].map(q=>jit(q,5)); // collar flaps
  P.hatch(c,DGREY,{size:14,angle:s*.9,spacing:10,jitter:.5,sloppy:.5,speed:2.4,fresh:.96});line(c.concat([c[0]]),BLACK)}
line(smooth([[X-430,top+250],[X-200,top+215],[X-60,top+235]].map(q=>jit(q,5))),BLACK,LINE*.8);line(smooth([[X+60,top+232],[X+220,top+205],[X+440,top+240]].map(q=>jit(q,5))),BLACK,LINE*.8);
{const n=[[X-62,Y+RY-40],[X+62,Y+RY-40],[X+58,top-20],[X-58,top-22]].map(q=>jit(q,4));colour(n,SKIN,{size:15});line([n[0],n[3]],BLACK);line([n[1],n[2]],BLACK)}
P.dry();

// ---- hair: coloured in as one big cloud, then curls on top ----
colour(hairP,HAIR,{size:19});P.hatch(hairP,HAIR,{size:19,angle:.3,spacing:20,jitter:.6,sloppy:.6,over:6,speed:2.6,fresh:.96});
// ---- face ----
const mouth=smooth([[X-78,Y+78],[X-40,Y+128],[X+10,Y+138],[X+58,Y+122],[X+84,Y+72]].map(q=>jit(q,4))),mtop=smooth([[X-78,Y+78],[X,Y+88],[X+84,Y+72]].map(q=>jit(q,3)));
const mouthP=mouth.concat(mtop.slice().reverse());
for(const s of [-1,1]){const e=loop(X+s*(RX+6),Y+18,26,36,false);colour(e,SKIN,{size:12});line(e,BLACK,LINE*.85)}   // ears
colour(head,SKIN,{avoid:[mouthP]});P.hatch(head,SKIN,{size:18,angle:.25,spacing:15,jitter:.5,sloppy:.5,avoid:[mouthP],speed:2.5,fresh:.96});
line(loop(X,Y,RX,RY,true,.04),BLACK);
blob(X+RX+12,Y+50,5,BLACK);                                             // the earring
// curls: loop-the-loops all over the hair, the way a child draws "curly"
for(const [k,n] of [[1.5,15],[1.22,13],[.98,11]]){const pts=[],a0=Math.PI*(.93+R()*.04),a1=Math.PI*(2.07-R()*.04),steps=n*14,ph=R()*6.28;
  for(let i=0;i<=steps;i++){const u=i/steps,t=a0+(a1-a0)*u,w=u*n*6.283+ph,cr=rr(20,24);pts.push([X+Math.cos(t)*RX*k+Math.cos(w)*cr,Y-20+Math.sin(t)*RY*k+Math.sin(w)*cr*1.1])}
  line(pts,HAIR2,8.5,{shake:.5,speed:1.9,wobble:.8})}
{const pts=[];for(let i=0;i<=90;i++){const u=i/90,w=u*6*6.283;pts.push([X-95+u*190+Math.cos(w)*17,Y-RY*.78+Math.sin(u*3.14)*-14+Math.sin(w)*17])}line(pts,HAIR2,8.5,{shake:.5,speed:1.9})}  // a fringe of curls
// eyebrows: thick and bold
line(smooth([[X-102,Y-66],[X-62,Y-78],[X-24,Y-72]].map(q=>jit(q,3))),HAIR2,13,{shake:.4});line(smooth([[X+24,Y-72],[X+62,Y-80],[X+102,Y-66]].map(q=>jit(q,3))),HAIR2,13,{shake:.4});
// smiling eyes
for(const s of [-1,1]){blob(X+s*60+g()*3,Y-28+g()*3,9,BLACK);line(smooth([[X+s*60-24,Y-36],[X+s*60,Y-50],[X+s*60+24,Y-36]].map(q=>jit(q,2))),BLACK,LINE*.7,{shake:.4})}
blob(X-104,Y+48,17,ROSE);blob(X+106,Y+46,17,ROSE);
line(smooth([[X-22,Y+22],[X-26,Y+44],[X,Y+54],[X+26,Y+44],[X+22,Y+20]].map(q=>jit(q,3))),BLACK,LINE*.85,{shake:.5});   // nose
// the big smile, with teeth
line(mouth,BLACK,LINE*.9,{shake:.5});line(mtop,BLACK,LINE*.9,{shake:.5});
line(smooth([[X-62,Y+106],[X,Y+116],[X+68,Y+100]].map(q=>jit(q,3))),RED,7,{shake:.4});
for(let k=-2;k<=2;k++)line([jit([X+k*27+3,Y+84],2),jit([X+k*26+3,Y+108],2)],BLACK,4.2,{shake:.3,wobble:.4});
// moustache above it, and the little beard on the chin
line([[X-92,Y+70],[X-60,Y+56],[X-28,Y+64],[X,Y+58],[X+30,Y+62],[X+62,Y+54],[X+96,Y+64]].map(q=>jit(q,3)),HAIR2,10,{shake:.5,speed:1.5});
{const z=[];for(let i=0;i<=14;i++)z.push(jit([X-52+i*7.6,Y+RY-(i%2?10:44)-Math.sin(i/14*3.14)*-6],3));line(z,HAIR2,9,{shake:.5,speed:1.9})}
P.dry();
};

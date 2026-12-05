// The same portrait in four more felt-tip styles (style 1, the child's drawing, is portrait.js).
//   line   one fine black pen, nothing coloured in
//   flat   bold coloured shapes, no outlines at all
//   hatch  a single blue pen: everything shaded with hatching
//   dots   built entirely from dots of the pen tip
window.runScene=function(){H.setSeed(window.SEED??8);
const STYLE=window.STYLE||'line';
const R=H.R,rr=H.rr,g=H.gauss;
const BLACK='#26262a',SKIN='#d9a070',HAIR='#5a3a28',HAIR2='#2e2019',GREY='#8d8e94',DGREY='#6c6d73',GOLD='#f6c12e',ORANGE='#f9922e',RED='#ee3b3b',ROSE='#f2a08a',BLUE='#3f6fd8',CREAM='#f0e5cf';
const LINE=STYLE==='line'?4.2:STYLE==='hatch'?3.8:7,FILL=18;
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


const X=853,Y=420,RX=150,RY=180;
const arc=(k,a0,a1,n=40,bump=0,f=9)=>{const o=[];for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,kk=k*(1+bump*Math.sin(t*f+1));o.push([X+Math.cos(t)*RX*kk,Y-20+Math.sin(t)*RY*kk])}return o};
const head=loop(X,Y,RX,RY,false,.04);
const hairP=arc(1.62,Math.PI*.9,Math.PI*2.1,60,.07).concat(arc(.82,Math.PI*2.02,Math.PI*.98,30));
const top=Y+RY+70,body=smooth([[X-250,top+20],[X-110,top-30],[X+110,top-34],[X+270,top+10],[X+420,top+120],[X+470,970],[X-470,970],[X-410,top+130],[X-250,top+20]],6);
const tee=[[X-52,top-40],[X+50,top-42],[X+34,975],[X-38,975]];
const neck=[[X-62,Y+RY-40],[X+62,Y+RY-40],[X+58,top-20],[X-58,top-22]];
const collars=[-1,1].map(s=>[[X+s*48,top-44],[X+s*235,top+8],[X+s*150,top+150],[X+s*52,top+40]]);
const ears=[-1,1].map(s=>loop(X+s*(RX+6),Y+18,26,36,false));
const mouth=smooth([[X-78,Y+78],[X-40,Y+128],[X+10,Y+138],[X+58,Y+122],[X+84,Y+72]]),mtop=smooth([[X-78,Y+78],[X,Y+88],[X+84,Y+72]]),mouthP=mouth.concat(mtop.slice().reverse());
const browL=smooth([[X-102,Y-66],[X-62,Y-78],[X-24,Y-72]]),browR=smooth([[X+24,Y-72],[X+62,Y-80],[X+102,Y-66]]);
const nose=smooth([[X-22,Y+22],[X-26,Y+44],[X,Y+54],[X+26,Y+44],[X+22,Y+20]]);
const tash=[[X-92,Y+70],[X-60,Y+56],[X-28,Y+64],[X,Y+58],[X+30,Y+62],[X+62,Y+54],[X+96,Y+64]];
const beard=[];for(let i=0;i<=14;i++)beard.push([X-52+i*7.6,Y+RY-(i%2?10:44)]);
const front=[head,hairP,body];
const tiles=[];{let x;for(x=70;x<1640;x+=90){if(x>620&&x<1090)continue;tiles.push([x,262,68,185])}for(let r=0;r<2;r++)for(x=90;x<660;x+=80)tiles.push([x,480+r*78,58,58]);for(x=70;x<600;x+=92)tiles.push([x,658,68,205])}
const tileP=t=>[[t[0],t[1]],[t[0]+t[2],t[1]],[t[0]+t[2],t[1]+t[3]],[t[0],t[1]+t[3]]].map(q=>jit(q,3));
const curls=(col,size,rows)=>{for(const [k,n] of rows){const pts=[],a0=Math.PI*.95,a1=Math.PI*2.05,steps=n*14,ph=R()*6.28;
  for(let i=0;i<=steps;i++){const u=i/steps,t=a0+(a1-a0)*u,w=u*n*6.283+ph,cr=rr(20,24);pts.push([X+Math.cos(t)*RX*k+Math.cos(w)*cr,Y-20+Math.sin(t)*RY*k+Math.sin(w)*cr*1.1])}
  line(pts,col,size,{shake:.4,speed:1.9,wobble:.7})}};
const zip=(col,size)=>{for(const s of [-1,1]){const z=[];for(let y=top-30,i=0;y<975;y+=11,i++)z.push([X+s*(46-(y-top)*.03)+(i%2?5:-5),y]);line(z,col,size,{shake:.3,wobble:.4})}};
// the features, as lines, in one pen
function features(col,sz,o={}){
  line(browL,o.brow||col,sz*(o.browK||1.6),{shake:.3});line(browR,o.brow||col,sz*(o.browK||1.6),{shake:.3});
  for(const s of [-1,1]){blob(X+s*60,Y-28,o.eye||7,col);line(smooth([[X+s*60-24,Y-36],[X+s*60,Y-50],[X+s*60+24,Y-36]]),col,sz*.8,{shake:.3})}
  line(nose,col,sz,{shake:.4});line(mouth,col,sz,{shake:.4});line(mtop,col,sz,{shake:.4});
  for(let k=-2;k<=2;k++)line([[X+k*27+3,Y+85],[X+k*26+3,Y+108]],col,sz*.7,{shake:.2,wobble:.3});
  line(tash,o.brow||col,sz*(o.browK||1.6),{shake:.4});line(beard,o.brow||col,sz*1.2,{shake:.4,speed:1.9})}
const solid=(poly,col,o={})=>{const size=o.size||16,a=o.angle??rr(-1.3,-.8);P.hatch(poly,col,{size,fresh:1,angle:a,spacing:size*.5,jitter:.2,sloppy:.25,over:1,inset:size*.3,back:.1,speed:2,avoid:o.avoid});
  P.hatch(poly,col,{size,fresh:1,angle:a+1.2,spacing:size*.75,jitter:.3,sloppy:.25,inset:size*.3,back:0,speed:2.2,avoid:o.avoid})};
const shade=(poly,col,n,sp,o={})=>{for(let k=0;k<n;k++)P.hatch(poly,col,{size:LINE,fresh:1,angle:-1.0+k*.95+g()*.06,spacing:sp,jitter:.18,sloppy:.5,over:0,inset:2,back:0,run0:1,run1:1,speed:2,avoid:o.avoid})};
const tap=(x,y,col,size)=>FTS.surf.replay([[x,y,0,.5],[x+.4,y+.3,40,.5]],{color:col,size,ink:1,seed:(R()*1e6)|0});
function stipple(poly,cols,n,size,avoid){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of poly){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
  for(let i=0,t=0;i<n&&t<n*20;t++){const x=rr(x0,x1),y=rr(y0,y1);if(!H.inside(poly,x,y)||(avoid&&avoid.some(q=>H.inside(q,x,y))))continue;tap(x,y,cols[(R()*cols.length)|0],size*rr(.8,1.15));i++}}
const dotsAlong=(pts,col,size,gap)=>{for(const p of P.resample(pts,gap,false))tap(p[0]+g(),p[1]+g(),col,size)};

if(STYLE==='line'){
  for(const t of tiles)lineBehind(tileP(t).concat([tileP(t)[0]]),ORANGE,front,3.6);
  line(body,BLACK);for(const c of collars)line(c.concat([c[0]]),BLACK);zip(BLACK,3.2);
  line([neck[0],neck[3]],BLACK);line([neck[1],neck[2]],BLACK);
  line(arc(1.62,Math.PI*.9,Math.PI*2.1,90,.07,22),BLACK,LINE,{shake:.4});       // the hair as one scalloped cloud line
  curls(BLACK,3.4,[[1.32,12],[1.02,10]]);
  line(arc(1,Math.PI*-.08,Math.PI*1.08,50),BLACK);for(const e of ears)line(e,BLACK);blob(X+RX+12,Y+50,4,BLACK);
  features(BLACK,LINE,{browK:1,eye:5})}
else if(STYLE==='flat'){
  for(const t of tiles)solid(tileP(t),R()<.7?GOLD:ORANGE,{avoid:front,size:14});
  solid(body,GREY,{avoid:[tee],size:18});for(const c of collars)solid(c,DGREY,{size:13});zip(CREAM,6);
  solid(neck,SKIN,{size:14});solid(hairP,HAIR,{size:20});for(const e of ears)solid(e,SKIN,{size:11});
  solid(head,SKIN,{avoid:[mouthP],size:18});curls(HAIR2,10,[[1.5,14],[1.22,12],[.98,10]]);
  line(browL,HAIR2,15,{shake:.2});line(browR,HAIR2,15,{shake:.2});blob(X-60,Y-28,11,HAIR2);blob(X+60,Y-28,11,HAIR2);
  blob(X-104,Y+48,18,ROSE);blob(X+106,Y+46,18,ROSE);line(nose,HAIR,8,{shake:.3});
  line(mouth,RED,10,{shake:.3});line(tash,HAIR2,13,{shake:.3});line(beard,HAIR2,11,{shake:.3,speed:1.9});blob(X+RX+12,Y+50,6,GOLD)}
else if(STYLE==='hatch'){
  for(const t of tiles){const q=tileP(t);lineBehind(q.concat([q[0]]),BLUE,front,3);if(R()<.75)P.hatch(q,BLUE,{size:LINE,angle:1.5,spacing:rr(8,11),jitter:.2,sloppy:.4,run0:1,run1:1,avoid:front,speed:2})}
  shade(body,BLUE,2,9,{avoid:[tee]});for(const c of collars){shade(c,BLUE,3,7);line(c.concat([c[0]]),BLUE)}line(body,BLUE);zip(BLUE,3);
  shade(neck,BLUE,1,10);line([neck[0],neck[3]],BLUE);line([neck[1],neck[2]],BLUE);
  shade(hairP,BLUE,4,6);curls(BLUE,4.5,[[1.5,14],[1.22,12],[.98,10]]);
  shade(head,BLUE,1,13,{avoid:[mouthP]});line(loop(X,Y,RX,RY,true,.04),BLUE);for(const e of ears)line(e,BLUE);
  features(BLUE,LINE,{browK:2.2,eye:6})}
else if(STYLE==='dots'){
  for(const t of tiles)if(R()<.9)stipple(tileP(t),[GOLD,GOLD,ORANGE],Math.round(t[2]*t[3]/170),10,front);
  stipple(body,[GREY,GREY,DGREY],1500,11,[tee].concat(collars));for(const c of collars)stipple(c,[DGREY,BLACK],170,10);
  stipple(neck,[SKIN,ROSE],90,10);stipple(hairP,[HAIR,HAIR,HAIR2],1300,13);
  stipple(head,[SKIN,SKIN,SKIN,ROSE],1000,11,[mouthP]);for(const e of ears)stipple(e,[SKIN],50,9);
  dotsAlong(arc(1,0,6.283,60),HAIR,6,13);
  dotsAlong(browL,HAIR2,10,9);dotsAlong(browR,HAIR2,10,9);tap(X-60,Y-28,BLACK,22);tap(X+60,Y-28,BLACK,22);
  dotsAlong(nose,HAIR,6,10);dotsAlong(mouth,RED,8,9);dotsAlong(mtop,RED,7,10);dotsAlong(tash,HAIR2,10,8);dotsAlong(beard,HAIR2,8,7);
  for(const s of [-1,1])dotsAlong([[X+s*46,top-30],[X+s*38,970]],BLACK,6,14);tap(X+RX+12,Y+50,GOLD,12)}
P.dry();
};

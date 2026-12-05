// The mascot as a child would draw it with felt-tip pens: copied by eye, not traced.
// Shapes come out a bit lumpy, shifted and tilted; outlines wobble and don't quite close; colouring is a
// fast scribble that runs over the lines in places and misses in others; details are simplified.
window.runKid=function(){H.setSeed(window.SEED??21);
const INK={PALE:'#ecebe4',BE:'#eadfcd',BE2:'#d6c6ae',WB:'#5f93dc',AP:'#fbc35c',APL:'#fbc35c',AP2:'#f2a630',LB:'#6fb6f6',RO:'#f4502a',GR:'#3fbf62',BE3:'#ddd2bd',FB:'#3f8fe8',DK:'#2b2b2e'};
const KEEP_HOLES={LB:1,FB:1,BE2:1,PALE:1,WB:1};       // only leave room for things that are really drawn on top
const SKIP={EL:1,EL2:1,ROL:1};                    // highlights and stripes: a child leaves these out
const PEN=window.PEN??12,R=H.R,rr=H.rr,g=H.gauss;
const S=SHAPES.filter(s=>!SKIP[s.cls]&&s.area>90);
const cen=s=>[(s.bbox[0]+s.bbox[2])/2,(s.bbox[1]+s.bbox[3])/2];
// things that belong together (body+face+eyes, coin+rim, wallet parts) are misplaced together
const inside=(c,b)=>c[0]>b[0]&&c[0]<b[2]&&c[1]>b[1]&&c[1]<b[3];
for(const s of S){let root=s,ra=s.area;for(const o of S){if(o!==s&&o.cls!=='PALE'&&o.area>ra&&inside(cen(s),o.bbox)){root=o;ra=o.area}}s.root=root}
for(const s of S){let k=0;while(s.root.root!==s.root&&k++<8)s.root=s.root.root;if(s.root.root!==s.root)s.root=s}
for(const s of S)if(s.root===s){const c=cen(s),big=Math.min(1,Math.sqrt(s.area)/260);
  s.tf={c,rot:g()*.07*(1-.5*big),sc:1+g()*.06,dx:g()*7,dy:g()*7,sx:1+g()*.05}}
const tf=(s,p)=>{const t=s.root.tf,x=(p[0]-t.c[0])*t.sc*t.sx,y=(p[1]-t.c[1])*t.sc,k=Math.cos(t.rot),n=Math.sin(t.rot);return [t.c[0]+x*k-y*n+t.dx,t.c[1]+x*n+y*k+t.dy]};
// a hand-drawn version of an outline: fewer, rounder points, and lumps
function lumpy(pts,amp){const n=pts.length,st=Math.max(1,Math.round(n/Math.max(10,Math.min(60,n/4)))),q=[];for(let i=0;i<n;i+=st)q.push(pts[i]);
  const c=H.curve(q.concat([q[0]]),6).slice(0,-1),m=c.length,p1=R()*6.28,p2=R()*6.28,k1=2+Math.floor(R()*2),k2=5+Math.floor(R()*3);
  return c.map((p,i)=>{const a=c[(i+m-1)%m],b=c[(i+1)%m],tx=b[0]-a[0],ty=b[1]-a[1],l=Math.hypot(tx,ty)||1,th=i/m*6.283,d=amp*(Math.sin(th*k1+p1)*.6+Math.sin(th*k2+p2)*.4);return [p[0]-ty/l*d,p[1]+tx/l*d]})}
for(const s of S){
  const col=INK[s.cls],[x0,y0,x1,y1]=s.bbox,feat=Math.min(x1-x0,y1-y0);
  const rings=s.rings.slice().sort((a,b)=>b.area-a.area).filter((r,i)=>i===0||(r.area>260&&KEEP_HOLES[s.cls]))
    .map(r=>lumpy(r.pts.map(p=>tf(s,p)),Math.min(5,Math.sqrt(r.area)*.035)));
  const size=Math.max(5,Math.min(PEN,feat*.16)),dark=s.cls==='DK';
  // colouring in: a quick back-and-forth scribble, tilted the way the hand happens to sit
  const ang=(s.elong>2.6&&!dark?s.ang+g()*.25:-1.05+g()*.45), tight=dark?.6:(s.cls==='PALE'?1.05:rr(.74,.98));
  if(s.area<900&&rings.length===1){const cx=(x0+x1)/2,cy=(y0+y1)/2,c=tf(s,[cx,cy]);P.spiral(c[0],c[1],(x1-x0)/2,(y1-y0)/2,0,col,{size:Math.max(5,size*.8),pitch:.7,speed:1.6,fresh:.9})}
  else{
    P.hatch(rings[0],col,{rings,size,fresh:.92,angle:ang,spacing:size*tight,jitter:.45,sloppy:.45,over:rr(-size*.25,size*.3),inset:size*.25,back:.16,run0:6,run1:16,speed:2.5});
    if(R()<(dark?1:.4))P.hatch(rings[0],col,{rings,size,fresh:.92,angle:ang+rr(.35,.9)*(R()<.5?-1:1),spacing:size*rr(1.6,2.6),jitter:.6,sloppy:.5,inset:size*.25,run0:2,run1:5,back:0,speed:2.7});
  }
  // then round the edge once, wobbly, not quite meeting where it started
  if(s.cls!=='PALE'&&s.area>500)P.stroke(rings[0],col,{closed:true,size:Math.max(4.5,size*.8),fresh:.95,speed:1.5,wobble:1.5,aLat:.07,overlap:R()<.3?-rr(4,14):rr(6,36)});
  P.dry()}
};

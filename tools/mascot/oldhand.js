// Human-like stroke generator for the harness. Produces [x,y,t,p] records with
// tremor, uneven speed (slow at turns, fast in the middle), overshoot and flicks.
(function(){
let seed=12345;
const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rr=(a,b)=>a+(b-a)*R(), gauss=()=>(R()+R()+R()-1.5)/1.5;
function setSeed(s){seed=s}
// resample a polyline, slow near sharp vertices, add tremor
function rec(pts,o={}){
  const speed=o.speed||1.6,trem=o.tremor??.7,step=o.step||2.2,out=[];
  // corner sharpness per vertex
  const n=pts.length,sharp=new Array(n).fill(0);sharp[0]=sharp[n-1]=1;
  for(let i=1;i<n-1;i++){const ax=pts[i][0]-pts[i-1][0],ay=pts[i][1]-pts[i-1][1],bx=pts[i+1][0]-pts[i][0],by=pts[i+1][1]-pts[i][1];
    const la=Math.hypot(ax,ay)||1,lb=Math.hypot(bx,by)||1;const c=(ax*bx+ay*by)/(la*lb);sharp[i]=Math.max(0,Math.min(1,(1-c)/1.3))}
  let t=0;const ph1=R()*100,ph2=R()*100;let dist=0;
  out.push([pts[0][0],pts[0][1],0,.5]);t=o.rest0??rr(25,70);
  const slowR=o.slowR||18,flick=o.flick??0;
  for(let i=1;i<n;i++){const ax=pts[i-1][0],ay=pts[i-1][1],bx=pts[i][0],by=pts[i][1],L=Math.hypot(bx-ax,by-ay);if(L<.01)continue;
    const m=Math.max(1,Math.round(L/step));const sp=speed*rr(.8,1.2);
    for(let q=1;q<=m;q++){const f=q/m,d0=f*L,d1=L-d0;dist+=L/m;
      // speed: slow close to sharp corners / ends
      let k=1;k=Math.min(k,1-sharp[i-1]*Math.exp(-d0/slowR)*.82);k=Math.min(k,1-sharp[i]*(i===n-1?1-flick:1)*Math.exp(-d1/slowR)*.82);
      const v=sp*Math.max(.12,k);t+=(L/m)/v;
      const nx=-(by-ay)/L,ny=(bx-ax)/L;
      const w=trem*(Math.sin(dist*.07+ph1)*.6+Math.sin(dist*.19+ph2)*.4)+gauss()*trem*.25;
      out.push([ax+(bx-ax)*f+nx*w,ay+(by-ay)*f+ny*w,t,.5])}
    if(sharp[i]>.6&&i<n-1&&o.cornerRest)t+=rr(.3,1)*o.cornerRest}
  if(o.rest1)out.push([out[out.length-1][0],out[out.length-1][1],t+o.rest1,.5]);
  return out}
// smooth curve through control points (Catmull-Rom)
function curve(cp,seg=10){const o=[];const P=i=>cp[Math.max(0,Math.min(cp.length-1,i))];
  for(let i=0;i<cp.length-1;i++){const p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);
    for(let k=0;k<seg;k++){const t=k/seg,t2=t*t,t3=t2*t;
      o.push([.5*((2*p1[0])+(-p0[0]+p2[0])*t+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*t3),
              .5*((2*p1[1])+(-p0[1]+p2[1])*t+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*t3)])}}
  o.push(cp[cp.length-1].slice());return o}
function draw(pts,ink,o={}){const T=window.HT;if(T){pts=pts.map(p=>[p[0]*T.k+T.x,p[1]*T.k+T.y]);ink=Object.assign({},ink,{size:(ink.size||13)*T.k});o=Object.assign({},o,{step:2.2*Math.max(.6,T.k)})}
  const k=FTS.INKS&&FTS.INKS.find(i=>i.h.toLowerCase()===String(ink.color).toLowerCase());
  return FTS.surf.replay(rec(pts,o),Object.assign({nib:'bullet',size:13,ink:.7,flow:1,seed:(R()*1e9)|0,build:k&&k.b||1},ink))}
// intersections of an infinite line (point c, dir d) with polygon -> sorted params
function cut(poly,cx,cy,dx,dy){const ts=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];
    const ex=b[0]-a[0],ey=b[1]-a[1],den=dx*ey-dy*ex;if(Math.abs(den)<1e-9)continue;
    const t=((a[0]-cx)*ey-(a[1]-cy)*ex)/den,u=((a[0]-cx)*dy-(a[1]-cy)*dx)/den;if(u>=0&&u<1)ts.push(t)}
  return ts.sort((p,q)=>p-q)}
// scribble-fill a polygon the way a hand does: groups of back-and-forth passes; with o.len the
// passes are short and each group breaks the span at its own ragged places
function fill(poly,ink,o={}){
  const ang=o.angle??-1.1,size=ink.size||13,sp=o.spacing||size*.82,jit=o.jitter??.4,inset=o.inset??size*.35;
  const dx=Math.cos(ang),dy=Math.sin(ang),nx=-dy,ny=dx;
  let lo=1e9,hi=-1e9;for(const p of poly){const q=p[0]*nx+p[1]*ny;lo=Math.min(lo,q);hi=Math.max(hi,q)}
  const lines=[];let q=lo+inset*.6+R()*sp*.3;
  while(q<hi-inset*.4){const a=dx+nx*gauss()*.05,b=dy+ny*gauss()*.05;let ts=cut(poly,nx*q,ny*q,a,b);
    if(o.avoid&&ts.length>=2){ // leave other shapes unpainted: subtract their spans (with a small overlap so no paper shows)
      let iv=[];for(let s=0;s+1<ts.length;s+=2)iv.push([ts[s],ts[s+1]]);const g=o.avoidGap??size*.3;
      for(const av of o.avoid){const tc=cut(av,nx*q,ny*q,a,b);for(let s=0;s+1<tc.length;s+=2){const c0=tc[s]+g,c1=tc[s+1]-g;if(c1<=c0)continue;
          const nv=[];for(const [p0,p1] of iv){if(c1<=p0||c0>=p1){nv.push([p0,p1]);continue}if(c0>p0)nv.push([p0,c0+inset]);if(c1<p1)nv.push([c1-inset,p1])}iv=nv}}
      ts=[];for(const [p0,p1] of iv)if(p1-p0>size*.5)ts.push(p0,p1)}
    if(o.clip&&ts.length>=2){let iv=[];for(let s=0;s+1<ts.length;s+=2)iv.push([ts[s],ts[s+1]]);
      for(const cl of o.clip){const tc=cut(cl,nx*q,ny*q,a,b),nv=[];for(let s=0;s+1<tc.length;s+=2)for(const [p0,p1] of iv){const u0=Math.max(p0,tc[s]-inset*.6),u1=Math.min(p1,tc[s+1]+inset*.6);if(u1>u0)nv.push([u0,u1])}iv=nv}
      ts=[];for(const [p0,p1] of iv)if(p1-p0>size*.4)ts.push(p0,p1)}
    if(ts.length>=2)lines.push({q,a,b,ts});
    q+=sp*(1+gauss()*jit);if(R()<(o.back??.1))q-=sp*rr(.6,1.4)}
  let strokes=0;
  const emit=path=>{if(path.length>1){draw(path,ink,{speed:(o.speed||2.6)*rr(.85,1.15),tremor:o.tremor??.8,slowR:o.slowR||12,flick:.6,rest0:rr(15,60)});strokes++}};
  let i=0;
  while(i<lines.length){const n=Math.max(2,(o.run||rr(4,9))|0),grp=lines.slice(i,i+n);i+=n;
    let t0=1e9,t1=-1e9;for(const l of grp){t0=Math.min(t0,l.ts[0]);t1=Math.max(t1,l.ts[l.ts.length-1])}
    const cols=[];if(o.len){let t=t0-o.len*R()*.7;while(t<t1){const l=o.len*rr(.6,1.4);cols.push([t,t+l]);t+=l}if(R()<.5)cols.reverse()}else cols.push([-1e9,1e9]);
    for(const c of cols){let path=[],dir=R()<.5?1:-1;const lean=gauss()*(o.wob??0)*size; // the patch edge leans a little
      grp.forEach((l,k)=>{for(let s=0;s+1<l.ts.length;s+=2){
          let a0=Math.max(l.ts[s]+inset,c[0]-size*.35+lean*k/grp.length)+gauss()*size*.4,a1=Math.min(l.ts[s+1]-inset,c[1]+size*.35+lean*k/grp.length)+gauss()*size*.4;
          if(R()<(o.short??.12))(dir>0?(a1=a0+(a1-a0)*rr(.45,.85)):(a0=a1-(a1-a0)*rr(.45,.85)));
          if(a1-a0<size*.35)continue;
          const p0=[nx*l.q+l.a*a0,ny*l.q+l.b*a0],p1=[nx*l.q+l.a*a1,ny*l.q+l.b*a1];
          const bow=gauss()*Math.min(5,(a1-a0)*.04),mid=[(p0[0]+p1[0])/2+nx*bow,(p0[1]+p1[1])/2+ny*bow];
          if(l.ts.length>2&&s>0){emit(path);path=[]}
          if(dir>0)path.push(p0,mid,p1);else path.push(p1,mid,p0)}
        dir=-dir;if(R()<.07){emit(path);path=[]}});
      emit(path)}}
  return strokes}
// closed outline of a polygon, drawn as one or two strokes with rounded slow corners
function outline(poly,ink,o={}){const pts=[];const n=poly.length,rad=o.round??0;
  for(let i=0;i<=n;i++){const p=poly[i%n],a=poly[(i-1+n)%n],b=poly[(i+1)%n];
    if(rad>0){const la=Math.hypot(a[0]-p[0],a[1]-p[1]),lb=Math.hypot(b[0]-p[0],b[1]-p[1]),r=Math.min(rad,la*.45,lb*.45);
      const p0=[p[0]+(a[0]-p[0])/la*r,p[1]+(a[1]-p[1])/la*r],p1=[p[0]+(b[0]-p[0])/lb*r,p[1]+(b[1]-p[1])/lb*r];
      for(let k=0;k<=6;k++){const t=k/6,u=1-t;pts.push([u*u*p0[0]+2*u*t*p[0]+t*t*p1[0],u*u*p0[1]+2*u*t*p[1]+t*t*p1[1]])}}
    else pts.push([p[0]+gauss()*1.2,p[1]+gauss()*1.2])}
  if(o.over)pts.push([pts[1][0]+gauss()*2,pts[1][1]+gauss()*2]);
  return draw(pts,ink,Object.assign({speed:1.5,slowR:14,cornerRest:o.cornerRest??60},o))}
function ellipse(cx,cy,rx,ry,rot=0,a0=0,a1=Math.PI*2+.25,n=40){const o=[],c=Math.cos(rot),s=Math.sin(rot);
  for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,x=Math.cos(t)*rx,y=Math.sin(t)*ry;o.push([cx+x*c-y*s,cy+x*s+y*c])}return o}
function spiral(cx,cy,r0,r1,turns,n=90,dir=1,a0=0){const o=[];for(let i=0;i<=n;i++){const f=i/n,t=a0+dir*f*turns*Math.PI*2,r=r0+(r1-r0)*f;o.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r])}return o}
function patchFill(poly,ink,o={}){return fill(poly,ink,Object.assign({len:(ink.size||13)*5.5,wob:.5},o))}
function inside(poly,x,y){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
window.H={inside,patchFill,R,rr,gauss,setSeed,rec,curve,draw,fill,outline,ellipse,spiral,cut};
})();

// PEN: a physically-motivated hand model for the felt-tip engine.
//  - paths are real curves (arcs, fillets, U-turns), resampled at constant arc length
//  - speed follows the curvature: lateral acceleration limit  v <= sqrt(aLat / kappa), with a longitudinal acceleration limit,
//    so the pen slows in tight bends and cusps (darker, wetter ink there) and lands / lifts slowly
//  - hand errors are low-frequency (wrist and elbow drift), never pixel jitter; closed shapes never close exactly
//  - hatching is drawn the way a wrist pivots: strokes bow as arcs, turn-arounds are rounded U-turns that overshoot a little
(function(){
const R=H.R,rr=H.rr,gauss=H.gauss;
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

function resample(pts,ds,closed){
  const P=closed?pts.concat([pts[0]]):pts.slice(),out=[[P[0][0],P[0][1]]];let acc=0;
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=D(a,b);if(L<1e-6)continue;let pos=ds-acc;
    while(pos<=L){const f=pos/L;out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);pos+=ds}
    acc=L-(pos-ds)}
  const last=P[P.length-1];if(!closed&&D(out[out.length-1],last)>ds*.3)out.push([last[0],last[1]]);
  if(closed&&out.length>2&&D(out[out.length-1],out[0])<ds*.5)out.pop();
  return out}

// round the sharp vertices of a polyline with tangent arcs (quadratic béziers)
function fillet(pts,rad,closed){
  const n=pts.length,out=[],at=i=>pts[(i+n)%n],lo=closed?0:1,hi=closed?n:n-1;
  if(!closed)out.push(pts[0]);
  for(let i=lo;i<hi;i++){const p=at(i),a=at(i-1),b=at(i+1),la=D(p,a),lb=D(p,b);if(la<1e-6||lb<1e-6)continue;
    const ux=(a[0]-p[0])/la,uy=(a[1]-p[1])/la,vx=(b[0]-p[0])/lb,vy=(b[1]-p[1])/lb,cos=ux*vx+uy*vy,r=Math.min(rad,la*.5,lb*.5);
    if(cos<-.985||r<.8){out.push(p);continue}
    const p0=[p[0]+ux*r,p[1]+uy*r],p1=[p[0]+vx*r,p[1]+vy*r],m=Math.max(4,Math.ceil(r/1.2));
    for(let k=0;k<=m;k++){const t=k/m,u=1-t;out.push([u*u*p0[0]+2*u*t*p[0]+t*t*p1[0],u*u*p0[1]+2*u*t*p[1]+t*t*p1[1]])}}
  if(!closed)out.push(pts[n-1]);return out}

function normals(S){const n=S.length,N=[];for(let i=0;i<n;i++){const a=S[Math.max(0,i-2)],b=S[Math.min(n-1,i+2)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;N.push([-dy/l,dx/l])}return N}
// low-frequency hand drift (wrist/elbow), a bow for open strokes
function drift(S,amp,o){
  if(!(amp>0)&&!o.bow)return S;const n=S.length,N=normals(S),ds=2,L=n*ds;
  const l1=rr(90,220),l2=rr(35,80),p1=R()*6.28,p2=R()*6.28,a2=amp*.35,bow=o.bow??0,out=[];
  for(let i=0;i<n;i++){const s=i*ds,u=i/(n-1);let off=amp*Math.sin(6.283*s/l1+p1)+a2*Math.sin(6.283*s/l2+p2)+bow*4*u*(1-u);
    out.push([S[i][0]+N[i][0]*off,S[i][1]+N[i][1]*off])}
  return out}

function timing(S,o){
  const n=S.length,ds=2,k=3,vmax=o.speed??1.3,aLat=o.aLat??.045,aLong=o.aLong??.012,vmin=o.vmin??.13,kap=new Float32Array(n);
  for(let i=0;i<n;i++){const a=S[Math.max(0,i-k)],p=S[i],b=S[Math.min(n-1,i+k)],ax=p[0]-a[0],ay=p[1]-a[1],bx=b[0]-p[0],by=b[1]-p[1],la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);
    if(la<1e-6||lb<1e-6){kap[i]=0;continue}
    kap[i]=Math.atan2(Math.abs(ax*by-ay*bx),ax*bx+ay*by)/((la+lb)*.5)}
  const ks=new Float32Array(n);for(let i=0;i<n;i++){let s=0,c=0;for(let j=-2;j<=2;j++){const q=i+j;if(q>=0&&q<n){s+=kap[q];c++}}ks[i]=s/c}
  const v=new Float32Array(n);for(let i=0;i<n;i++)v[i]=Math.max(vmin,Math.min(vmax,Math.sqrt(aLat/Math.max(ks[i],1e-3))));
  v[0]=Math.min(v[0],vmax*.2);v[n-1]=Math.min(v[n-1],vmax*(o.endSlow??.35));
  for(let i=1;i<n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]*v[i-1]+2*aLong*ds));
  for(let i=n-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]*v[i+1]+2*aLong*ds));
  const ph=R()*6.28,rec=[[S[0][0],S[0][1],0,.5]];let t=o.rest0??rr(35,80);
  for(let i=1;i<n;i++){const vm=(v[i]+v[i-1])*.5*(1+.07*Math.sin(i*ds/130+ph));t+=ds/vm;rec.push([S[i][0],S[i][1],t,.5])}
  if(o.rest1)rec.push([S[n-1][0],S[n-1][1],t+o.rest1,.5]);
  return rec}

function emit(rec,col,o){
  const T=window.HT;let r=rec,size=o.size||12;
  if(T){r=rec.map(q=>[q[0]*T.k+T.x,q[1]*T.k+T.y,q[2]*T.k,q[3]]);size*=T.k}
  const k=FTS.INKS.find(i=>i.h.toLowerCase()===String(col).toLowerCase());
  const cf=P.cfg||{};return FTS.surf.replay(r,{color:col,nib:o.nib||'bullet',size,ink:o.fresh??.8,flow:o.flow??1,seed:(R()*1e9)|0,gap:o.gap??140,build:o.build??cf.build??(k&&k.b)??1,solid:o.solid??cf.solid??0})}

// a dense polyline -> one pen stroke
function core(pts,col,o={}){
  let S=o.pre?pts:resample(pts,2,false);if(S.length<3)return;
  S=drift(S,o.wobble??.8,o);emit(timing(S,o),col,o)}

// open or closed stroke along any curve
function stroke(pts,col,o={}){
  let P=pts;if(o.corner)P=fillet(pts,o.corner,!!o.closed);
  if(!o.closed)return core(P,col,o);
  const S=resample(P,2,true),N=S.length,ov=Math.round((o.overlap??rr(16,40))/2),T=[];
  for(let i=0;i<N+ov;i++)T.push(S[i%N]);
  core(T,col,Object.assign({},o,{pre:true}))}

// outline of a shape; stops where another shape sits on top (o.avoid)
function outline(poly,col,o){
  const av=o.avoid&&o.avoid.map(q=>grow(q,(o.size||12)*.55)),cl=o.clip,size=o.size||12,d=[];
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],n=Math.max(1,Math.round(D(a,b)/4));for(let k=0;k<n;k++)d.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}
  const ok=p=>!(av&&av.some(q=>H.inside(q,p[0],p[1])))&&!(cl&&!cl.every(q=>H.inside(q,p[0],p[1])));
  const oo=Object.assign({size:size*.85,speed:1.15,fresh:o.fresh,corner:o.corner,wobble:o.wobble??.9},o.ostroke||{});
  const s=d.findIndex(p=>!ok(p));
  if(s<0)return stroke(d,col,Object.assign(oo,{closed:true}));
  let run=[];for(let k=1;k<=d.length;k++){const p=d[(s+k)%d.length];if(ok(p))run.push(p);else{if(run.length>4)stroke(run,col,oo);run=[]}}
  if(run.length>4)stroke(run,col,oo)}

function cutR(rings,cx,cy,dx,dy){let ts=[];for(const r of rings)ts=ts.concat(H.cut(r,cx,cy,dx,dy));return ts.sort((a,b)=>a-b)}
// the parts of a hatch line that lie inside the shape and outside the shapes it must go around
function spansFor(poly,q,nx,ny,a,b,o,size,inset){
  const ts=o.rings?cutR(o.rings,nx*q,ny*q,a,b):H.cut(poly,nx*q,ny*q,a,b);let iv=[];
  for(let s=0;s+1<ts.length;s+=2)if(ts[s+1]-ts[s]>inset*2)iv.push([ts[s]+inset,ts[s+1]-inset]);
  const g=o.avoidGap??-size*.5;   // the pen centre stops a nib radius short of the shape it goes around
  if(o.avoid)for(const av of o.avoid){const tc=H.cut(av,nx*q,ny*q,a,b);for(let s=0;s+1<tc.length;s+=2){const c0=tc[s]+g,c1=tc[s+1]-g;if(c1<=c0)continue;const nv=[];
    for(const [p0,p1] of iv){if(c1<=p0||c0>=p1){nv.push([p0,p1]);continue}if(c0>p0)nv.push([p0,c0]);if(c1<p1)nv.push([c1,p1])}iv=nv}}
  if(o.clip)for(const cl of o.clip){const tc=H.cut(cl,nx*q,ny*q,a,b),nv=[];for(let s=0;s+1<tc.length;s+=2)for(const [p0,p1] of iv){const u0=Math.max(p0,tc[s]+inset*.4),u1=Math.min(p1,tc[s+1]-inset*.4);if(u1>u0)nv.push([u0,u1])}iv=nv}
  return iv.filter(v=>v[1]-v[0]>size*.45)}

// colouring-in: zig-zag hatching in runs, drawn as arcs about a wrist pivot with rounded U-turns
function hatch(poly,col,o){
  const size=o.size||12,sp=o.spacing||size*.62,jit=o.jitter??.3,inset=o.inset??size*.42,ang=o.angle??-1.1;
  const dx=Math.cos(ang),dy=Math.sin(ang),nx=-dy,ny=dx;let lo=1e9,hi=-1e9;
  for(const p of poly){const q=p[0]*nx+p[1]*ny;lo=Math.min(lo,q);hi=Math.max(hi,q)}
  const lines=[];let q=lo+inset*.4+R()*sp*.4;
  while(q<hi-inset*.2){const a=dx+nx*gauss()*.025,b=dy+ny*gauss()*.025,s=spansFor(poly,q,nx,ny,a,b,o,size,inset);if(s.length)lines.push({q,a,b,s});
    q+=sp*(1+gauss()*jit);if(R()<(o.back??.08))q-=sp*rr(.6,1.2)}
  const run0=o.run0??5,run1=o.run1??11,speed=o.speed??2.1;
  let li=0;
  while(li<lines.length){
    const n=Math.max(2,Math.round(rr(run0,run1))),grp=lines.slice(li,li+n);li+=n;
    const bowSign=R()<.5?-1:1,Rp=rr(420,900),chains=[];
    for(const ln of grp)for(const [t0,t1] of ln.s){
      const A=[nx*ln.q+ln.a*t0,ny*ln.q+ln.b*t0],B=[nx*ln.q+ln.a*t1,ny*ln.q+ln.b*t1];
      let best=null,bd=sp*3.4,flip=false;
      for(const c of chains){const dA=D(c.pen,A),dB=D(c.pen,B);if(dA<bd){bd=dA;best=c;flip=false}if(dB<bd){bd=dB;best=c;flip=true}}
      if(best){best.segs.push(flip?{P:B,Q:A}:{P:A,Q:B});best.pen=flip?A:B}else chains.push({segs:[{P:A,Q:B}],pen:B})}
    for(const c of chains){
      const pts=[];let prev=null;
      for(const sg of c.segs){const L=D(sg.P,sg.Q);if(L<2)continue;const ux=(sg.Q[0]-sg.P[0])/L,uy=(sg.Q[1]-sg.P[1])/L,nx2=-uy*bowSign,ny2=ux*bowSign;
        const sl=o.sloppy??.07,e0=gauss()*size*sl+(o.over||0),e1=gauss()*size*sl+(o.over||0),P=[sg.P[0]-ux*e0,sg.P[1]-uy*e0],Q=[sg.Q[0]+ux*e1,sg.Q[1]+uy*e1],LL=L+e0+e1;
        const sag=LL*LL/(8*Rp),k=Math.max(2,Math.ceil(LL/3));
        if(prev){const w=D(prev.Q,P),perp=Math.abs((P[0]-prev.Q[0])*(-prev.u[1])+(P[1]-prev.Q[1])*prev.u[0]),kk=Math.max(1.2,perp*.5);
          if(w>1.5){const c1=[prev.Q[0]+prev.u[0]*kk,prev.Q[1]+prev.u[1]*kk],c2=[P[0]+prev.u[0]*kk,P[1]+prev.u[1]*kk];
            for(let j=1;j<10;j++){const t=j/10,u=1-t;pts.push([u*u*u*prev.Q[0]+3*u*u*t*c1[0]+3*u*t*t*c2[0]+t*t*t*P[0],u*u*u*prev.Q[1]+3*u*u*t*c1[1]+3*u*t*t*c2[1]+t*t*t*P[1]])}}}
        for(let j=0;j<=k;j++){const t=j/k,b=sag*4*t*(1-t);pts.push([P[0]+(Q[0]-P[0])*t+nx2*b,P[1]+(Q[1]-P[1])*t+ny2*b])}
        prev={Q,u:[ux,uy]}}
      if(pts.length>3)core(pts,col,{size,fresh:o.fresh,speed:speed*rr(.85,1.12),aLat:o.aLat??.085,aLong:.02,wobble:.35,rest0:rr(15,60),endSlow:.5,gap:o.gap??90})}}
}

// concentric colouring-in of round shapes: one continuous spiral that slows toward the centre
function spiral(cx,cy,rx,ry,rot,col,o={}){
  const size=o.size||12,m=Math.min(rx,ry),pitch=size*(o.pitch??.42),r0=Math.max(.2,1-size*.42/m),rEnd=Math.max(.02,size*.25/m),turns=Math.max(1.2,(r0-rEnd)*m/pitch),dir=o.dir??(R()<.5?1:-1),a0=R()*6.28,n=Math.ceil(turns*Math.max(40,m*.5)),pts=[];
  const cr=Math.cos(rot),sr=Math.sin(rot),ph=R()*6.28,ph2=R()*6.28;
  for(let i=0;i<=n;i++){const u=i/n,th=a0+dir*6.283*turns*u,sc=r0+(rEnd-r0)*u,eps=.012*Math.sin(th*1.0+ph)+.008*Math.sin(th*2.3+ph2),px=Math.cos(th)*rx*sc*(1+eps),py=Math.sin(th)*ry*sc*(1+eps);
    pts.push([cx+px*cr-py*sr,cy+px*sr+py*cr])}
  core(pts,col,{size,fresh:o.fresh,speed:o.speed??1.5,aLat:.07,wobble:.6,rest0:rr(40,90),rest1:o.rest1??160,gap:120,pre:false})}

function grow(poly,d){let cx=0,cy=0;for(const q of poly){cx+=q[0];cy+=q[1]}cx/=poly.length;cy/=poly.length;return poly.map(q=>{const dx=q[0]-cx,dy=q[1]-cy,l=Math.hypot(dx,dy)||1;return [q[0]+dx/l*d,q[1]+dy/l*d]})}
// outline of one traced ring: only the runs this shape is responsible for (flag=1) are drawn
function outlineRing(pts,flag,col,o){
  const n=pts.length,oo={size:o.size||6,speed:o.speed??1.1,fresh:o.fresh,wobble:o.wobble??.7,aLat:o.aLat??.05,solid:o.solid};
  if(flag.every(f=>f)){return stroke(pts,col,Object.assign(oo,{closed:true,overlap:o.overlap}))}
  let s=flag.findIndex(f=>!f);let run=[];
  for(let k=1;k<=n;k++){const i=(s+k)%n;if(flag[i])run.push(pts[i]);else{if(run.length>5)stroke(run,col,oo);run=[]}}
  if(run.length>5)stroke(run,col,oo)}
function dry(){FTS.surf.rclock+=5000}
window.P={cfg:{},resample,fillet,stroke,core,outline,outlineRing,hatch,spiral,dry,emit,D};
})();

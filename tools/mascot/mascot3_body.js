// Mascot drawn from the traced outlines of the user's illustration, by the pen model. 1706 x 956 css px.
window.runMascot3=function(){H.setSeed(7);
const INK={PALE:'#F5F4EF',BE:'#F1EBDF',BE2:'#E2D6C5',WB:'#6FA8E8',AP:'#FFCF7B',AP2:'#F5B442',LB:'#7DC4FF',RO:'#FF5310',GR:'#44C67F',BE3:'#E8E0D0',FB:'#4DAFFF',APL:'#FFDB9C',EL:'#ACD4F8',EL2:'#90CCFC',ROL:'#FF6C34',DK:'#343433'};
const PEN=window.PEN??7.5,SP=window.SP??.8;
P.cfg={solid:window.SOLID??.55,build:window.BUILD??.5};
const per=r=>{let L=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];L+=Math.hypot(a[0]-b[0],a[1]-b[1])}return L};
for(const s of SHAPES){
  const col=INK[s.cls],rings=s.rings.slice().sort((a,b)=>b.area-a.area),outer=rings[0].pts,allp=rings.map(r=>r.pts);
  const [x0,y0,x1,y1]=s.bbox,bw=x1-x0,bh=y1-y0,feat=Math.min(bw,bh),area=s.area;
  const size=s.cls==='DK'?Math.max(4.6,Math.min(PEN,feat*.2)):Math.max(3.2,Math.min(PEN,feat*.075)),osz=Math.max(2.8,Math.min(size*.75,PEN*.7)),fresh=s.cls==='DK'?1:(window.FRESH??.95);
  const circ=4*Math.PI*rings[0].area/Math.pow(per(outer),2),small=area<4200&&circ>.86&&s.elong<1.4&&rings.length===1;
  const inShape=(x,y)=>{let c=0;for(const q of allp)if(H.inside(q,x,y))c++;return c%2===1};
  const side=r=>{const q=r.pts,n=q.length,k=n>>1,t=[q[(k+1)%n][0]-q[(k+n-1)%n][0],q[(k+1)%n][1]-q[(k+n-1)%n][1]],l=Math.hypot(t[0],t[1])||1;return inShape(q[k][0]-t[1]/l*2,q[k][1]+t[0]/l*2)?1:-1};
  const shifted=(r,d0,d1)=>{const q=r.pts,n=q.length,sg=side(r);return q.map((p,i)=>{const a=q[(i+n-1)%n],b=q[(i+1)%n],tx=b[0]-a[0],ty=b[1]-a[1],ll=Math.hypot(tx,ty)||1,d=(r.flag[i]?d0:d1)*sg;return [p[0]-ty/ll*d,p[1]+tx/ll*d]})};
  // colouring in first; near a shape that will be drawn on top the pen stops a little early so no ink spills onto it
  const cut=rings.map(r=>shifted(r,size*.18,size*.5));
  if(small){const cx=(x0+x1)/2,cy=(y0+y1)/2;P.spiral(cx,cy,bw/2-osz*.2,bh/2-osz*.2,0,col,{size:Math.max(3.2,Math.min(size,feat*.14)),pitch:.5,speed:1.0,fresh})}
  else{
    const ang=s.elong>2.3?s.ang:(-1.1+H.gauss()*.2),sp=s.cls==='DK'?.55:SP;
    P.hatch(cut[0],col,{rings:cut,size,fresh,angle:ang,spacing:size*sp,speed:1.6,run0:4,run1:9});
    if(area>3000||s.cls==='DK')P.hatch(cut[0],col,{rings:cut,size,fresh,angle:ang+.5,spacing:size*2.6,jitter:.6,run0:2,run1:3,back:0});
  }
  // then the outline, half a pen-width inside the edge so the silhouette stays exact
  if(area>450)rings.forEach((r,ri)=>P.outlineRing(shifted(r,osz*.5,osz*.5),r.flag,col,{size:osz,fresh,speed:1.2,wobble:.45}));
  P.dry()}
};

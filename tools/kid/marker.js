// Portrait in the "three fat markers" style: no black, no separate outlines, everything coloured with one
// fast zig-zag that overshoots the shape, a dark dot at every turn, hair as a bigger wilder zig-zag.
window.runScene=function(){H.setSeed(window.SEED??4);
const R=H.R,rr=H.rr,g=H.gauss;
const HAIR=window.C_HAIR||'#8c2a3c',SKIN=window.C_SKIN||'#fb7a1c',COAT=window.C_COAT||'#8a3fd0';
const PEN=window.PENW||21;
const jit=(p,a)=>[p[0]+g()*a,p[1]+g()*a],smooth=(cp,n=8)=>H.curve(cp,n);
const line=(pts,col,o={})=>P.stroke(pts,col,Object.assign({size:PEN,wobble:1.1,speed:rr(1.2,1.7),fresh:1},o));
// the zig-zag: straight strokes from one side of the shape to the other, turning sharply, never quite the same
function zig(poly,col,o={}){const ang=o.angle??-1.15,step=o.step??PEN*1.0,over=o.over??[-6,16],dx=Math.cos(ang),dy=Math.sin(ang),nx=-dy,ny=dx;
  let lo=1e9,hi=-1e9;for(const p of poly){const q=p[0]*nx+p[1]*ny;lo=Math.min(lo,q);hi=Math.max(hi,q)}
  const pt=(q,t)=>[nx*q+dx*t,ny*q+dy*t];let run=[],side=R()<.5,left=rr(o.run0??7,o.run1??16)|0;
  const flush=()=>{if(run.length>1)line(run,col,{wobble:.5,speed:rr(2.2,3),aLat:.05,size:o.size||PEN});run=[];left=rr(o.run0??7,o.run1??16)|0};
  for(let q=lo+step*.4;q<hi;q+=step*(1+g()*.35)){const ts=H.cut(poly,nx*q,ny*q,dx,dy);if(ts.length<2)continue;
    let spans=[[ts[0],ts[ts.length-1]]];
    for(const av of o.avoid||[]){const tc=H.cut(av,nx*q,ny*q,dx,dy);if(tc.length<2)continue;const c0=tc[0]-PEN*.4,c1=tc[tc.length-1]+PEN*.4,nv=[];
      for(const [a,b] of spans){if(c1<=a||c0>=b){nv.push([a,b]);continue}if(c0>a)nv.push([a,c0]);if(c1<b)nv.push([c1,b])}spans=nv}
    if(!spans.length)continue;
    if(spans.length>1){flush();for(const [a,b] of spans)if(b-a>PEN)line([pt(q,a-rr(0,8)),pt(q,b+rr(0,8))],col,{wobble:.4,speed:2.4,size:o.size||PEN});continue}
    const [a,b]=spans[0];if(b-a<PEN*.6)continue;
    const e=side?pt(q,b+rr(over[0],over[1])):pt(q,a-rr(over[0],over[1]));
    if(run.length){const l=run[run.length-1],m=[(l[0]+e[0])/2+nx*rr(-5,9),(l[1]+e[1])/2+ny*rr(-5,9)];run.push(m)}run.push(e);side=!side;
    if(--left<=0){flush();if(R()<.5)side=!side}}
  flush()}
const X=545,Y=650,RX=178,RY=245;
const egg=(k=1,n=48)=>{const o=[];for(let i=0;i<n;i++){const t=i/n*6.283,c=Math.cos(t),s=Math.sin(t),w=s>0?1-.22*s:1;o.push([X+c*RX*k*w,Y+s*RY*k])}return o};   // narrower at the chin
const face=egg();
const mouthP=smooth([[X-74,Y+92],[X-36,Y+146],[X+12,Y+154],[X+58,Y+138],[X+82,Y+84],[X,Y+98],[X-74,Y+92]],6);
const neck=[[X-92,Y+RY-70],[X+96,Y+RY-74],[X+104,Y+RY+120],[X-88,Y+RY+124]];
// ---- skin: the whole face and neck in one go, then round the edge with the same pen ----
zig(face.concat(),SKIN,{angle:-1.18,avoid:[mouthP],step:PEN*.95});
zig(neck,SKIN,{angle:-1.18,step:PEN*1.0});
line(smooth([[X-RX+4,Y-90],[X-RX+8,Y+60],[X-120,Y+190],[X-40,Y+RY+2],[X+30,Y+RY],[X+124,Y+180],[X+RX-8,Y+50],[X+RX-2,Y-100]].map(q=>jit(q,5))),SKIN);
for(const s of [-1,1])line(smooth([[X+s*(RX-4),Y-40],[X+s*(RX+52),Y-52],[X+s*(RX+60),Y+30],[X+s*(RX+16),Y+62],[X+s*(RX-8),Y+30]].map(q=>jit(q,4))),SKIN);   // ears
line([[X-90,Y+RY-60],[X-86,Y+RY+110]].map(q=>jit(q,4)),SKIN);line([[X+96,Y+RY-64],[X+104,Y+RY+104]].map(q=>jit(q,4)),SKIN);
P.dry();
// ---- jacket: outline, collar, zip; coloured with an upright zig-zag ----
const T=Y+RY+96;
const coatL=[[X-64,T-10],[X-250,T+50],[X-420,T+190],[X-470,1420],[X-40,1420]],coatR=[[X+70,T-14],[X+262,T+44],[X+430,T+180],[X+480,1420],[X+48,1420]];
zig(coatL,COAT,{angle:-1.12,step:PEN*1.15,over:[-4,22],run0:5,run1:11});zig(coatR,COAT,{angle:-1.2,step:PEN*1.15,over:[-4,22],run0:5,run1:11});
line(smooth([[X-470,1400],[X-420,T+190],[X-250,T+50],[X-64,T-10]].map(q=>jit(q,6))),COAT);line(smooth([[X+70,T-14],[X+262,T+44],[X+430,T+180],[X+480,1400]].map(q=>jit(q,6))),COAT);
for(const s of [-1,1])line([[X+s*62,T-12],[X+s*250,T+60],[X+s*150,T+230],[X+s*48,T+90]].map(q=>jit(q,6)),COAT);                       // collar flaps
line([[X-44,T+80],[X-40,1410]].map(q=>jit(q,5)),COAT);line([[X+50,T+84],[X+46,1410]].map(q=>jit(q,5)),COAT);                         // zip
line(smooth([[X-58,T+6],[X,T+34],[X+64,T+2]].map(q=>jit(q,4))),COAT,{size:PEN*.8});                                                 // T-shirt neck
P.dry();
// ---- hair: long wild zig-zags, twice, spilling far past the head ----
const hair=[];for(let i=0;i<=40;i++){const t=Math.PI*(.9+1.2*i/40),k=1.62+.16*Math.sin(i*1.7)+.1*Math.sin(i*.6);hair.push([X+Math.cos(t)*RX*k*1.12,Y-90+Math.sin(t)*RY*k*.86])}
for(let i=20;i>=0;i--){const t=Math.PI*(1.0+1.0*i/20);hair.push([X+Math.cos(t)*RX*.9,Y-120+Math.sin(t)*RY*.42])}
zig(hair,HAIR,{angle:-1.0,step:PEN*1.2,over:[-10,40],run0:5,run1:11});
zig(hair,HAIR,{angle:-.6,step:PEN*1.7,over:[-10,46],run0:4,run1:9});
zig(hair,HAIR,{angle:-1.35,step:PEN*2.0,over:[-10,36],run0:3,run1:7});
// ---- the face, in the dark pen: a few fat marks ----
const zz=(x0,x1,y,h,n)=>{const o=[];for(let i=0;i<=n;i++)o.push(jit([x0+(x1-x0)*i/n,y+(i%2?h:-h)+Math.sin(i/n*3.14)*-10],2.5));return o};
line(smooth([[X-128,Y-96],[X-80,Y-116],[X-30,Y-102]].map(q=>jit(q,4))),HAIR);line(smooth([[X+32,Y-104],[X+84,Y-118],[X+130,Y-94]].map(q=>jit(q,4))),HAIR);   // eyebrows
for(const s of [-1,1]){line(smooth([[X+s*80-34,Y-44],[X+s*80,Y-66],[X+s*80+34,Y-46]].map(q=>jit(q,3))),HAIR,{size:PEN*.8});P.spiral(X+s*80+g()*3,Y-34,9,10,0,HAIR,{size:9,pitch:.6,speed:1,fresh:1})}   // smiling eyes
line([[X+6,Y-30],[X-22,Y+34],[X+26,Y+38]].map(q=>jit(q,4)),HAIR,{size:PEN*.85});                                                    // nose
line(zz(X-104,X+108,Y+72,9,15),HAIR,{wobble:.4,speed:2});                                                                           // moustache
line(smooth([[X-74,Y+92],[X-36,Y+146],[X+12,Y+154],[X+58,Y+138],[X+82,Y+84]].map(q=>jit(q,3))),HAIR,{size:PEN*.85});                // the smile...
line(smooth([[X-70,Y+96],[X,Y+104],[X+78,Y+88]].map(q=>jit(q,3))),SKIN,{size:PEN*.7});
for(let k=-2;k<=2;k++)line([jit([X+k*27+4,Y+104],2),jit([X+k*26+4,Y+128],2)],HAIR,{size:PEN*.42,wobble:.3});                         // ...with teeth
line(zz(X-56,X+60,Y+RY-34,13,11),HAIR,{wobble:.4,speed:2});                                                                         // chin beard
P.spiral(X+RX+44,Y+56,6,6,0,HAIR,{size:8,pitch:.6,speed:1,fresh:1});                                                                // earring
P.dry();
};

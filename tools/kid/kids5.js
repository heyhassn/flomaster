// The same portrait as drawn by five different children, from about four years old to about eleven.
// Same pens, same subject; what changes is the hand: how shaky the line is, how the colouring is done,
// what the child knows how to draw, and which details they think of.
window.runScene=function(){const KID=window.KID??2;H.setSeed(31+KID*17);
const C=[
 {age:4, LINE:9.5,FILL:22,SH:2.3,SP0:1.1,SP1:1.6,OV0:4,OV1:22,SL:1.1,CROSS:0,  RX:185,RY:178,Y:330,body:'stick'},
 {age:6, LINE:8,  FILL:20,SH:1.6,SP0:.8, SP1:1.05,OV0:0,OV1:14,SL:.9,CROSS:.3, RX:168,RY:180,Y:370,body:'trap'},
 {age:7, LINE:7,  FILL:18,SH:1.0,SP0:.56,SP1:.7, OV0:-2,OV1:6, SL:.6,CROSS:.6, RX:150,RY:180,Y:420,body:'jacket'},
 {age:9, LINE:5.6,FILL:15,SH:.7, SP0:.5, SP1:.58,OV0:-3,OV1:2, SL:.35,CROSS:.8,RX:132,RY:165,Y:400,body:'jacket'},
 {age:11,LINE:4.6,FILL:13,SH:.5, SP0:.46,SP1:.54,OV0:-3,OV1:0, SL:.25,CROSS:1, RX:122,RY:158,Y:385,body:'jacket'}][KID];
const {LINE,FILL,SH,SP0,SP1,OV0,OV1,SL,CROSS,RX,RY,Y}=C,age=C.age;
const R=H.R,rr=H.rr,g=H.gauss;
const BLACK='#26262a',SKIN='#d9a070',SKIN2='#c2824f',HAIR='#5a3a28',HAIR2='#2e2019',GREY='#8d8e94',DGREY='#6c6d73',GOLD='#f6c12e',ORANGE='#f9922e',RED='#ee3b3b',ROSE='#f2a08a',LIGHT='#fbe9a8';
const jit=(p,a)=>[p[0]+g()*a,p[1]+g()*a];
const smooth=(cp,n=8)=>H.curve(cp,n);
// a child's line: the hand trembles and the pen speeds up and slows down
const shaky=(pts,a=1)=>{const d=P.resample(pts,5,false);let n1=0,n2=0;return d.map(p=>{n1=n1*.82+g()*.55*a;n2=n2*.82+g()*.55*a;return [p[0]+n1,p[1]+n2]})};
const line=(pts,col,size=LINE,o={})=>P.stroke(shaky(pts,(o.shake??1)*SH),col,Object.assign({size,wobble:1.9,speed:rr(1.0,1.6),fresh:.97},o));
// a circle the way a hand draws it: egg-shaped, tilted, starting anywhere, overshooting or stopping short
const loop=(cx,cy,rx,ry,open=true,tilt=g()*.25)=>{const a0=rr(0,6.28),ex=open?rr(-.2,.6):0,n=46,p1=R()*6.28,c=Math.cos(tilt),s=Math.sin(tilt),pts=[];
  for(let i=0;i<=n;i++){const t=a0+(6.283+ex)*i/n,k=1+.07*Math.sin(t*2+p1)+.04*Math.sin(t*3+p1*2),x=Math.cos(t)*rx*k,y=Math.sin(t)*ry*k;pts.push([cx+x*c-y*s,cy+x*s+y*c])}return pts};
// colouring in: two or three patches, each scribbled in its own direction, overlapping where they meet;
// then sometimes a few more strokes across the lot
function colour(poly,col,o={}){const size=o.size||FILL;let cx=0,cy=0,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of poly){cx+=p[0];cy+=p[1];x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}cx/=poly.length;cy/=poly.length;
  const base=-1.05+g()*.5,hat=(extra)=>P.hatch(poly,col,Object.assign({size,fresh:.96,angle:base,spacing:size*rr(SP0,SP1),jitter:.5,sloppy:SL,over:rr(OV0,OV1),inset:size*.12,back:.25,run0:5,run1:13,speed:2.6,avoid:o.avoid},extra));
  if(Math.min(x1-x0,y1-y0)<size*7){hat({});return}
  const th=rr(0,3.14),dx=Math.cos(th),dy=Math.sin(th),B=3000,half=s=>[[cx-dy*B,cy+dx*B],[cx+dy*B,cy-dx*B],[cx+dy*B+dx*B*s,cy-dx*B+dy*B*s],[cx-dy*B+dx*B*s,cy+dx*B+dy*B*s]];
  hat({clip:[half(1)]});hat({clip:[half(-1)],angle:base+rr(.4,1.0)*(R()<.5?-1:1)});
  if(R()<CROSS)hat({angle:base+rr(.9,1.5),spacing:size*rr(1.7,2.8),run0:2,run1:4,back:0})}
function lineBehind(pts,col,front,size=LINE){const d=P.resample(pts,4,false);let run=[];
  for(const p of d){if(front.some(q=>H.inside(q,p[0],p[1]))){if(run.length>3)line(run,col,size);run=[]}else run.push(p)}if(run.length>3)line(run,col,size)}
const blob=(x,y,r,col)=>P.spiral(x,y,r,r*rr(1,1.25),0,col,{size:Math.max(5,r*.9),pitch:.6,speed:1,fresh:1});


const X=853+g()*14,u=RX/150,v=RY/180,J=q=>jit(q,3*SH);
const arc=(k,a0,a1,n=40,bump=0)=>{const o=[];for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,kk=k*(1+bump*Math.sin(t*9+1));o.push([X+Math.cos(t)*RX*kk,Y-20*v+Math.sin(t)*RY*kk])}return o};
const tilt=g()*.05*SH,head=loop(X,Y,RX,RY,false,tilt);
const hairK=age<6?1.5:1.62,hairP=arc(hairK,Math.PI*.9,Math.PI*2.1,60,.07).concat(arc(.82,Math.PI*2.02,Math.PI*.98,30));
const top=Y+RY+(age>=9?85:70);
let body,tee=null,arms=[];
if(C.body==='stick'){body=loop(X+g()*10,Y+RY+95,95,112,false);}
else if(C.body==='trap'){body=smooth([[X-120,top-20],[X+120,top-24],[X+230,970],[X-240,970],[X-120,top-20]].map(J),5);tee=[[X-34,top-20],[X+34,top-22],[X+30,975],[X-30,975]].map(J)}
else{const w=age>=9?1.12:1;body=smooth([[X-250*w,top+20],[X-110,top-30],[X+110,top-34],[X+270*w,top+10],[X+420*w,top+120],[X+470*w,970],[X-470*w,970],[X-410*w,top+130],[X-250*w,top+20]].map(J),6);tee=[[X-52,top-40],[X+50,top-42],[X+34,975],[X-38,975]].map(J)}
const front=[head,hairP,body];
// ---- gold tiles: each child remembers them differently ----
function tile(x,y,w,h,p){const q=[[x,y],[x+w,y+g()*4*SH],[x+w+g()*4*SH,y+h],[x+g()*4*SH,y+h+g()*4*SH]].map(J);
  if(R()<p)P.hatch(q,R()<.7?GOLD:ORANGE,{size:FILL*.8,angle:rr(-1.4,-.7),spacing:FILL*.8*rr(SP0,SP1),jitter:.5,sloppy:SL,over:rr(OV0,OV1),avoid:front,speed:2.6,fresh:.95});
  lineBehind(q.concat([q[0]]),age>=9?BLACK:ORANGE,front,age>=9?LINE*.8:5.5);
  if(age>=11)lineBehind([[x+w*.25,y+h*.12],[x+w*.25,y+h*.8]],LIGHT,front,5)}
if(age<=4){for(let k=0;k<5;k++)tile(110+k*rr(120,150)+(k>1?560:0),rr(160,330),rr(70,100),rr(90,150),1)}
else if(age<=6){for(let x=90;x<1640;x+=rr(120,150)){if(x>560&&x<1150)continue;tile(x,rr(240,300),rr(70,90),rr(140,190),.8)}}
else{const p=age>=9?1:.85,sp=age>=9?[80,86]:[82,98];
  for(let x=70;x<1640;x+=rr(sp[0],sp[1])){if(x>620&&x<1090)continue;tile(x,rr(250,275),rr(62,74),rr(170,200),p)}
  for(let r=0;r<(age>=9?3:2);r++)for(let x=90;x<660;x+=rr(74,86))tile(x,480+r*78+g()*5,rr(54,62),rr(54,62),p);
  if(age<9)for(let x=70;x<600;x+=rr(84,98))tile(x,rr(650,668),rr(62,74),rr(180,230),p);
  else for(let x=70;x<600;x+=rr(80,86))tile(x,rr(726,736),rr(62,70),rr(180,210),p)}
P.dry();
// ---- body ----
if(C.body==='stick'){colour(body,GREY);line(loop(X,Y+RY+95,95,112,true),BLACK);
  for(const s of [-1,1]){const sh=[X+s*88,Y+RY+70],hd=J([X+s*rr(230,280),Y+RY+rr(10,90)]);line([sh,hd],BLACK);for(let k=-1;k<=1;k++)line([hd,[hd[0]+s*30,hd[1]+k*26]],BLACK,LINE*.8);   // stick arms with finger rays
    const hp=[X+s*40,Y+RY+200],ft=J([X+s*rr(50,80),935]);line([hp,ft],BLACK);line([ft,[ft[0]+s*55,ft[1]+g()*6]],BLACK)}
  line([[X-6,Y+RY+rr(0,20)],[X+g()*8,Y+RY+200]],BLACK,LINE*.8)}                                                                        // the zip: one line down the front
else{colour(body,GREY,{avoid:tee?[tee]:null});line(body.concat([body[0],body[2]]),BLACK);
  if(C.body==='trap'){for(const s of [-1,1]){const a=smooth([[X+s*130,top+20],[X+s*250,top+90],[X+s*330,top+60]].map(J));line(a,GREY,26,{shake:.5});const hd=a[a.length-1];colour(loop(hd[0]+s*18,hd[1],26,24,false),SKIN,{size:12});line(loop(hd[0]+s*18,hd[1],26,24),BLACK,LINE*.85)}
    line([[X-34,top-10],[X-30,970]].map(J),BLACK);line([[X+34,top-12],[X+30,970]].map(J),BLACK)}
  else{for(const s of [-1,1]){const z=[];for(let y=top-30,i=0;y<975;y+=11,i++)z.push([X+s*(46-(y-top)*.03)+(i%2?5:-5),y]);line(z,DGREY,age>=9?4:5,{shake:.3,wobble:.4});line(z.filter((_,i)=>i%2===0).map(q=>[q[0]+s*8,q[1]]),BLACK,LINE*.7,{shake:.6})}
    for(const s of [-1,1]){const c=[[X+s*48,top-44],[X+s*235,top+8],[X+s*150,top+150],[X+s*52,top+40]].map(J);P.hatch(c,DGREY,{size:FILL*.75,angle:s*.9,spacing:FILL*.75*SP1,jitter:.5,sloppy:SL,speed:2.4,fresh:.96});line(c.concat([c[0]]),BLACK)}
    line(smooth([[X-430,top+250],[X-200,top+215],[X-60,top+235]].map(J)),BLACK,LINE*.8);line(smooth([[X+60,top+232],[X+220,top+205],[X+440,top+240]].map(J)),BLACK,LINE*.8);
    if(age>=9){const pk=[[X+150,top+270],[X+290,top+262],[X+286,top+360],[X+154,top+366]].map(J);line(pk.concat([pk[0]]),BLACK,LINE*.8);for(const s of [-1,1])blob(X+s*30,top+60,5,BLACK)}
    if(age>=11)for(const s of [-1,1])for(let k=0;k<3;k++)line(smooth([[X+s*(300+k*45),top+150+k*30],[X+s*(330+k*45),top+260+k*40],[X+s*(310+k*50),top+380+k*40]].map(J)),DGREY,LINE*.9,{shake:.5})}}
if(C.body!=='stick'){const nw=age>=9?52:62,n=[[X-nw,Y+RY-40],[X+nw,Y+RY-40],[X+nw-4,top-20],[X-nw+4,top-22]].map(J);colour(n,SKIN,{size:FILL*.8});line([n[0],n[3]],BLACK);line([n[1],n[2]],BLACK)}
P.dry();
// ---- hair ----
if(age>=6){colour(hairP,HAIR,{size:FILL+1});if(age>=7)P.hatch(hairP,HAIR,{size:FILL+1,angle:.3,spacing:20,jitter:.6,sloppy:SL,over:6,speed:2.6,fresh:.96})}
// ---- face ----
const e=RX*.4,eyeY=Y-28*v;
const mouth=smooth([[X-78*u,Y+78*v],[X-40*u,Y+128*v],[X+10*u,Y+138*v],[X+58*u,Y+122*v],[X+84*u,Y+72*v]].map(J)),mtop=smooth([[X-78*u,Y+78*v],[X,Y+88*v],[X+84*u,Y+72*v]].map(J)),mouthP=mouth.concat(mtop.slice().reverse());
if(age>=6)for(const s of [-1,1]){const er=loop(X+s*(RX+6),Y+18,26*u,36*v,false);colour(er,SKIN,{size:12});line(er,BLACK,LINE*.85)}
if(age>=6){colour(head,SKIN,{avoid:age>=6?[mouthP]:null});if(age>=7)P.hatch(head,SKIN,{size:FILL,angle:.25,spacing:15,jitter:.5,sloppy:SL,avoid:[mouthP],speed:2.5,fresh:.96})}
else P.hatch(head,SKIN,{size:FILL,angle:rr(-1.2,-.6),spacing:FILL*1.5,jitter:.6,sloppy:SL,over:10,run0:6,run1:14,speed:2.8,fresh:.95});
if(age>=11)P.hatch(head,SKIN2,{size:11,angle:1.2,spacing:9,jitter:.4,sloppy:.3,clip:[[[X+RX*.45,Y-RY*1.2],[X+RX*1.3,Y-RY*1.2],[X+RX*1.3,Y+RY*1.2],[X+RX*.62,Y+RY*1.2]]],avoid:[mouthP],speed:2.2,fresh:.9});   // an attempt at a shadow down one side
line(loop(X,Y,RX,RY,true,tilt),BLACK);
if(age>=7)blob(X+RX+12,Y+50*v,5,BLACK);
// curls
const coil=(k,n,size,col)=>{const pts=[],a0=Math.PI*(.93+R()*.04),a1=Math.PI*(2.07-R()*.04),steps=n*14,ph=R()*6.28;
  for(let i=0;i<=steps;i++){const q=i/steps,t=a0+(a1-a0)*q,w=q*n*6.283+ph,cr=rr(20,24)*(age<6?1.6:1)*u;pts.push([X+Math.cos(t)*RX*k+Math.cos(w)*cr,Y-20*v+Math.sin(t)*RY*k+Math.sin(w)*cr*1.1])}
  line(pts,col,size,{shake:.5,speed:1.9,wobble:.8})};
if(age<=4){coil(1.22,8,11,HAIR);coil(1.5,7,11,HAIR2)}
else if(age<=6){coil(1.4,10,10,HAIR2);coil(1.1,9,10,HAIR2)}
else if(age<11){for(const [k,n] of (age>=9?[[1.52,17],[1.32,15],[1.12,14],[.96,12]]:[[1.5,15],[1.22,13],[.98,11]]))coil(k,n,age>=9?6.5:8.5,HAIR2)}
else{for(let i=0;i<95;i++){const t=Math.PI*rr(.92,2.08),k=rr(.9,1.58),cx=X+Math.cos(t)*RX*k,cy=Y-20*v+Math.sin(t)*RY*k;if(H.inside(head,cx,cy)&&cy>Y-RY*.62)continue;P.stroke(H.spiral(cx,cy,2,rr(11,16),rr(1.6,2.3),26,R()<.5?1:-1,R()*6.28),HAIR2,{size:4.6,wobble:.3,speed:1.6,fresh:1})}}
if(age>=7){const pts=[];for(let i=0;i<=90;i++){const q=i/90,w=q*6*6.283;pts.push([X-95*u+q*190*u+Math.cos(w)*17*u,Y-RY*.78+Math.sin(q*3.14)*-14+Math.sin(w)*17*u])}line(pts,HAIR2,age>=9?6:8.5,{shake:.5,speed:1.9})}
// eyebrows
const bw=age<6?LINE*1.2:13*u;line(smooth([[X-102*u,Y-66*v],[X-62*u,Y-78*v],[X-24*u,Y-72*v]].map(J)),HAIR2,bw,{shake:.4});line(smooth([[X+24*u,Y-72*v],[X+62*u,Y-80*v],[X+102*u,Y-66*v]].map(J)),HAIR2,bw,{shake:.4});
// eyes
for(const s of [-1,1]){const ex=X+s*e+g()*3*SH,ey=eyeY+g()*3*SH;
  if(age<=4){line(loop(ex,ey,rr(22,30),rr(24,32)),BLACK);blob(ex+g()*5,ey+g()*5,8,BLACK)}
  else if(age>=11){const al=smooth([[ex-26,ey],[ex,ey-15],[ex+26,ey]]),bl=smooth([[ex-26,ey],[ex,ey+11],[ex+26,ey]]);line(al,BLACK,LINE*.8,{shake:.3});line(bl,BLACK,LINE*.8,{shake:.3});blob(ex,ey-1,8,HAIR);blob(ex,ey-1,3.5,BLACK)}
  else{blob(ex,ey,age>=9?7:9,BLACK);line(smooth([[ex-24*u,ey-8],[ex,ey-22],[ex+24*u,ey-8]].map(q=>jit(q,2))),BLACK,LINE*.7,{shake:.4});if(age>=9)for(let k=-1;k<=1;k++)line([[ex+k*14,ey-20+Math.abs(k)*5],[ex+k*20,ey-32+Math.abs(k)*5]],BLACK,LINE*.5,{shake:.2})}}
if(age>=6){blob(X-104*u,Y+48*v,17*u,ROSE);blob(X+106*u,Y+46*v,17*u,ROSE)}
// nose
if(age<=4)line(loop(X+g()*6,Y+22*v,11,13),BLACK,LINE*.8);
else{line(smooth([[X-22*u,Y+22*v],[X-26*u,Y+44*v],[X,Y+54*v],[X+26*u,Y+44*v],[X+22*u,Y+20*v]].map(J)),BLACK,LINE*.85,{shake:.5});if(age>=9){blob(X-11*u,Y+42*v,3,BLACK);blob(X+11*u,Y+42*v,3,BLACK)}}
// mouth
if(age<=4){line(smooth([[X-110*u,Y+60*v],[X-50*u,Y+125*v],[X+40*u,Y+128*v],[X+112*u,Y+56*v]].map(J)),RED,LINE*1.1,{shake:.6})}
else{line(mouth,BLACK,LINE*.9,{shake:.5});line(mtop,BLACK,LINE*.9,{shake:.5});
  if(age<=6){const z=[];for(let i=0;i<=8;i++)z.push([X-66*u+i*18.5*u,Y+(i%2?112:86)*v]);line(z,BLACK,LINE*.7,{shake:.4})}                     // teeth as a zig-zag
  else{line(smooth([[X-62*u,Y+106*v],[X,Y+116*v],[X+68*u,Y+100*v]].map(J)),RED,age>=9?5:7,{shake:.4});const n=age>=9?3:2;for(let k=-n;k<=n;k++)line([jit([X+k*(age>=9?19:27)*u+3,Y+84*v],2),jit([X+k*(age>=9?18:26)*u+3,Y+108*v],2)],BLACK,LINE*.6,{shake:.3,wobble:.4})}}
// moustache and beard
if(age<=4){line([[X-70*u,Y+44*v],[X+g()*10,Y+52*v],[X+74*u,Y+42*v]].map(J),HAIR2,LINE*1.1,{shake:.6});for(let k=0;k<6;k++)blob(X+rr(-50,50)*u,Y+RY-rr(8,40),5,HAIR2)}
else{line([[X-92*u,Y+70*v],[X-60*u,Y+56*v],[X-28*u,Y+64*v],[X,Y+58*v],[X+30*u,Y+62*v],[X+62*u,Y+54*v],[X+96*u,Y+64*v]].map(q=>jit(q,3)),HAIR2,age>=9?8:10,{shake:.5,speed:1.5});
  if(age>=11){for(let k=0;k<26;k++){const bx=X+rr(-56,56)*u,by=Y+RY-rr(6,46);line([[bx,by],[bx+g()*3,by+rr(8,14)]],HAIR2,4,{shake:.2,wobble:.2})}}
  else{const z=[];for(let i=0;i<=14;i++)z.push(jit([X-52*u+i*7.6*u,Y+RY-(i%2?10:44)],3));line(z,HAIR2,age>=9?7:9,{shake:.5,speed:1.9})}}
P.dry();
};

// A group photo of seven friends, drawn the way a child would draw it from looking at the picture.
// Nothing is traced. What makes it a child's hand rather than a computer's:
//  - one fat pen for the lines, shaky, pressed hard, never quite closing a shape
//  - colouring in dense patches that change direction, go over themselves and spill past the lines
//  - every person a different size and tilt; faces the simplest marks that still say "this one has glasses"
window.runScene=function(){H.setSeed(window.SEED??5);
const R=H.R,rr=H.rr,g=H.gauss;
const BLACK='#26262a',SKIN='#f6c39c',BROWN='#9a5a34',LBROWN='#cf8f48',DARK='#4a3024',GREY='#9a9ba0',PINK='#f886b4',YEL='#fbe53c',SKY='#62b4f2',GREEN='#3fbf62',LIME='#b5dc3a',SILVER='#c8c9cc',RED='#ee3b3b',ROSE='#f9a3c4';
const LINE=6.5,FILL=17;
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

// ---------------- who is in the picture ----------------
const front=[
 {x:240,y:492,r:86,shirt:null,hair:'short',hc:DARK,beard:true,mouth:'open'},
 {x:645,y:520,r:76,shirt:PINK,hair:'spiky',hc:SILVER,hc2:BROWN,tash:true,nose:true},
 {x:1045,y:500,r:82,shirt:null,hair:'short',hc:BLACK,nose:true},
 {x:1460,y:492,r:78,shirt:BLACK,hair:'thin',hc:LBROWN,glasses:true,word:true}];
const back=[
 {x:465,y:205,r:74,shirt:GREY,hair:'short',hc:BROWN,necklace:true,nose:true},
 {x:885,y:300,r:64,shirt:YEL,hair:'long',hc:LBROWN,mouth:'open',cheeks:true},
 {x:1180,y:238,r:70,shirt:SKY,hair:'long',hc:DARK,cheeks:true}];
for(const p of front.concat(back)){p.x+=g()*12;p.y+=g()*14;p.r*=1+g()*.1;p.ry=p.r*rr(1.0,1.2);p.tilt=g()*.2}
const bodyOf=(p,bot)=>{const w=p.r*rr(2.0,2.45),top=p.y+p.ry*.8,l=rr(.6,.8),r2=rr(.6,.8),sl=g()*14;
  return smooth([[p.x-w*l,top+sl],[p.x,top-8],[p.x+w*r2,top-sl],[p.x+w*rr(.95,1.08),top+p.r*rr(.8,1.2)],[p.x+w*rr(.9,1.02),bot],[p.x-w*rr(.9,1.02),bot],[p.x-w*rr(.95,1.08),top+p.r*rr(.8,1.2)],[p.x-w*l,top+sl]].map(q=>jit(q,6)),6)};
for(const p of front){p.body=bodyOf(p,970);p.head=loop(p.x,p.y,p.r,p.ry,false,p.tilt)}
for(const p of back){p.body=bodyOf(p,p.y+p.r*4.3);p.head=loop(p.x,p.y,p.r,p.ry,false,p.tilt)}
const inFront=front.flatMap(p=>[p.body,p.head]);

// ---------------- the window with the garden outside ----------------
{const w=[[1490,36],[1688,50],[1680,318],[1500,306]].map(q=>jit(q,6));
 colour(w,GREEN,{size:18});P.hatch(w,LIME,{size:16,angle:.4,spacing:34,jitter:.6,sloppy:.6,run0:2,run1:5,speed:2.6,fresh:.95});
 line(w.concat([w[0],jit(w[1],8)]),BLACK);line([jit([1592,40],5),jit([1590,314],5)],BLACK);line([jit([1494,176],5),jit([1686,186],5)],BLACK);P.dry()}

function face(p){const {x,y,r}=p,e=r*rr(.32,.4);
  blob(x-e+g()*4,y-r*.15+g()*5,rr(5,7.5),BLACK);blob(x+e+g()*4,y-r*.15+g()*5,rr(5,7.5),BLACK);
  if(p.cheeks){blob(x-r*.58,y+r*.22,r*.14,ROSE);blob(x+r*.58,y+r*.2,r*.14,ROSE)}
  if(p.nose)line([[x+g()*3,y-r*.02],[x-r*.08,y+r*.2],[x+r*.08,y+r*.22]].map(q=>jit(q,2)),BLACK,LINE*.8,{shake:.5});
  const m=smooth([[x-r*.42,y+r*.34],[x-r*.16,y+r*.6],[x+r*.2,y+r*.6],[x+r*.45,y+r*.3]].map(q=>jit(q,4)));
  if(p.mouth==='open'){const top=[[x-r*.42,y+r*.34],[x+r*.45,y+r*.3]].map(q=>jit(q,3));P.hatch(m.concat(top.slice().reverse()),RED,{size:7,angle:-.2,spacing:5,sloppy:.4,speed:2});line(m,BLACK,LINE*.85,{shake:.6});line(top,BLACK,LINE*.85,{shake:.6})}
  else line(m,R()<.5?RED:BLACK,LINE*.9,{shake:.6});
  if(p.glasses){line(loop(x-e,y-r*.15,r*.3,r*.28),BLACK,LINE*.75,{shake:.5});line(loop(x+e,y-r*.15,r*.3,r*.28),BLACK,LINE*.75,{shake:.5});line([[x-e+r*.3,y-r*.16],[x+e-r*.3,y-r*.17]],BLACK,LINE*.75)}
  if(p.tash)line([[x-r*.34,y+r*.22],[x-r*.16,y+r*.1],[x,y+r*.22],[x+r*.16,y+r*.1],[x+r*.36,y+r*.22]].map(q=>jit(q,3)),BROWN,9,{shake:.5});
  if(p.beard){const c=[];for(let i=0;i<=16;i++){const t=.1+2.95*i/16;c.push(jit([x+Math.cos(t)*r*(i%2?1.02:.6),y+Math.sin(t)*p.ry*(i%2?1.06:.66)],4))}line(c,p.hc,10,{speed:1.9,shake:.6})}}
function hair(p){const {x,y,r}=p,c=p.hc,ry=p.ry;
  const arc=(k,a0,a1,n=10)=>{const o=[];for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n;o.push([x+Math.cos(t)*r*k,y+Math.sin(t)*ry*k])}return o};
  if(p.hair==='long'){ // coloured down both sides and over the top
    for(const s of [-1,1]){const strip=[[x+s*r*.5,y-ry*1.05],[x+s*r*1.25,y-ry*.5],[x+s*r*(1.3+R()*.2),y+ry*(1.5+R()*.5)],[x+s*r*.92,y+ry*(1.4+R()*.4)],[x+s*r*.86,y-ry*.2]].map(q=>jit(q,5));
      P.hatch(strip,c,{size:11,angle:1.45+g()*.15,spacing:8,jitter:.5,sloppy:.6,over:rr(0,8),run0:4,run1:9,speed:2.4,fresh:.96})}
    P.hatch(arc(1.14,Math.PI*1.03,Math.PI*1.97).concat(arc(.74,Math.PI*1.9,Math.PI*1.1)),c,{size:11,angle:g()*.3,spacing:8,jitter:.5,sloppy:.5,speed:2.2,fresh:.96});
    line(arc(1.12,Math.PI*1.05,Math.PI*1.95),c,10,{shake:.7})}
  else if(p.hair==='thin'){for(let i=0;i<5;i++){const t=Math.PI*(1.2+i*.15);line([[x+Math.cos(t)*r*.9,y+Math.sin(t)*ry*.9],jit([x+Math.cos(t)*r*1.22,y+Math.sin(t)*ry*1.22],4)],c,8,{shake:.4})}}
  else{ if(p.hair==='short')P.hatch(arc(1.16,Math.PI*1.02,Math.PI*1.98).concat(arc(.7,Math.PI*1.92,Math.PI*1.08)),c,{size:11,angle:rr(-1.3,-.6),spacing:8,jitter:.5,sloppy:.6,over:rr(0,6),speed:2.3,fresh:.96});
    const z=[],n=11,a0=Math.PI*1.06,a1=Math.PI*1.94;for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,k=i%2?(p.hair==='spiky'?1.55:1.28):.78;z.push(jit([x+Math.cos(t)*r*k,y+Math.sin(t)*ry*k],5))}
    line(z,c,10,{speed:1.9,shake:.6});if(p.hc2)line(z.map((q,i)=>jit([q[0]+r*.1,q[1]+(i%2?r*.14:-r*.04)],4)),p.hc2,10,{speed:1.9,shake:.6})}}
function person(p,behind){
  if(behind)lineBehind(p.body.concat([p.body[0]]),BLACK,behind);else line(p.body.concat([p.body[0],p.body[2]]),BLACK);
  if(p.shirt){const word=p.word?[[p.x-p.r*1.6,p.y+p.r*2.3],[p.x+p.r*1.2,p.y+p.r*2.2],[p.x+p.r*1.25,p.y+p.r*3.3],[p.x-p.r*1.55,p.y+p.r*3.4]].map(q=>jit(q,5)):null;
    colour(p.body,p.shirt,{avoid:(behind||[]).concat(word?[word]:[])});
    if(word){ // the word on the jumper, copied letter by letter and not very straight
      const L={P:[[[0,1],[0,0],[.5,.05],[.55,.3],[0,.5]]],o:[[[.5,.5],[.25,.4],[.05,.7],[.3,1],[.55,.7],[.45,.42]]],p:[[[0,1.4],[0,.4],[.45,.42],[.5,.75],[0,.95]]],c:[[[.5,.5],[.2,.42],[.05,.72],[.25,1],[.5,.92]]],r:[[[0,1],[0,.45]],[[0,.6],[.25,.42],[.45,.5]]],n:[[[0,1],[0,.45]],[[0,.6],[.3,.42],[.5,.6],[.5,1]]]};
      let cx=p.x-p.r*1.25,cy=p.y+p.r*2.62;const h=p.r*.52;
      for(const ch of 'Popcorn'){const hh=h*rr(.85,1.2);for(const s of L[ch])line(smooth(s.map(q=>[cx+q[0]*hh*.8,cy+q[1]*hh+(ch==='P'?-hh*.3:0)]),5),BLACK,4.6,{shake:.35,wobble:.6});cx+=hh*.66+g()*3;cy+=g()*4}}
  }else{line(smooth([[p.x-p.r*.5,p.y+p.ry*.95],[p.x,p.y+p.ry*1.35],[p.x+p.r*.5,p.y+p.ry*.95]].map(q=>jit(q,4))),BLACK);
    for(const s of [-1,1])line([jit([p.x+s*p.r*1.45,p.y+p.r*2.1],6),jit([p.x+s*p.r*2.0,p.y+p.r*2.9],6)],BLACK)}
  if(p.necklace){line(smooth([[p.x-p.r*.4,p.y+p.ry*.95],[p.x+g()*5,p.y+p.r*2],[p.x+p.r*.4,p.y+p.ry*.95]].map(q=>jit(q,3))),BLACK,LINE*.7);blob(p.x,p.y+p.r*2.05,7,BROWN)}
  colour(p.head,SKIN,{size:15});
  line(loop(p.x,p.y,p.r,p.ry,true,p.tilt),BLACK);
  hair(p);face(p);P.dry()}
for(const p of back)person(p,inFront);
// an arm round a friend: a sleeve and a round hand
{const a=back[0],b=front[1],h=[b.x-b.r*1.55,b.y+b.r*1.15];line(smooth([[a.x+a.r*1.1,a.y+a.r*3.1],[(a.x+a.r*1.1+h[0])/2-10,(a.y+a.r*3.1+h[1])/2],h].map(q=>jit(q,4))),GREY,16,{shake:.6});front[1].hand=h}
for(const p of front)person(p,null);
for(const p of front)if(p.hand){colour(loop(p.hand[0],p.hand[1],22,19,false),SKIN,{size:11});line(loop(p.hand[0],p.hand[1],22,19),BLACK,LINE*.85)}
};

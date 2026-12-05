// A group photo of seven friends, drawn the way a child would draw it from looking at the picture:
// big round heads, dot eyes, big smiles, hair as scribbles, bodies as coloured blobs. Nothing is traced.
window.runScene=function(){H.setSeed(window.SEED??5);
const R=H.R,rr=H.rr,g=H.gauss;
const BLACK='#26262a',SKIN='#f4c9a6',BROWN='#9a5a34',LBROWN='#c98a4a',DARK='#3a2a22',GREY='#9a9ba0',PINK='#f886b4',YEL='#fbe53c',SKY='#62b4f2',GREEN='#3fbf62',LIME='#b5dc3a',SILVER='#c8c9cc',RED='#ee3b3b';
const LINE=4.6,FILL=13;
const jit=(p,a)=>[p[0]+g()*a,p[1]+g()*a];
const line=(pts,col,size=LINE,o={})=>P.stroke(pts,col,Object.assign({size,wobble:1.3,speed:1.3,fresh:.95},o));
const smooth=(cp,n=8)=>H.curve(cp,n);
// a circle the way a hand draws it: a bit egg-shaped, starting anywhere, overshooting or stopping short
const loop=(cx,cy,rx,ry,open=true)=>{const a0=rr(0,6.28),ex=open?rr(-.18,.5):0,n=46,p1=R()*6.28,pts=[];
  for(let i=0;i<=n;i++){const t=a0+(6.283+ex)*i/n,k=1+.05*Math.sin(t*2+p1)+.03*Math.sin(t*3+p1*2);pts.push([cx+Math.cos(t)*rx*k,cy+Math.sin(t)*ry*k])}return pts};
const colour=(poly,col,o={})=>P.hatch(poly,col,Object.assign({size:FILL,fresh:.92,angle:-1.05+g()*.4,spacing:FILL*rr(.78,1),jitter:.45,sloppy:.5,over:rr(-3,4),inset:FILL*.2,back:.15,run0:6,run1:16,speed:2.5},o));
// draw a line but lift the pen where something else is in front
function lineBehind(pts,col,front,size=LINE){const d=P.resample(pts,4,false);let run=[];
  for(const p of d){if(front.some(q=>H.inside(q,p[0],p[1]))){if(run.length>3)line(run,col,size);run=[]}else run.push(p)}if(run.length>3)line(run,col,size)}
const dot=(x,y,r=4.5)=>P.spiral(x,y,r,r*1.15,0,BLACK,{size:5,pitch:.6,speed:1,fresh:1});

// ---------------- who is in the picture ----------------
const front=[
 {x:245,y:478,r:80,shirt:null,hair:'short',hc:DARK,beard:true},
 {x:640,y:500,r:78,shirt:PINK,hair:'spiky',hc:SILVER,hc2:BROWN,tash:true},
 {x:1040,y:492,r:78,shirt:null,hair:'short',hc:BLACK},
 {x:1455,y:486,r:80,shirt:BLACK,hair:'thin',hc:LBROWN,glasses:true,word:true}];
const back=[
 {x:465,y:215,r:72,shirt:GREY,hair:'short',hc:BROWN,necklace:true},
 {x:890,y:300,r:66,shirt:YEL,hair:'long',hc:LBROWN},
 {x:1185,y:245,r:68,shirt:SKY,hair:'long',hc:DARK}];
for(const p of front.concat(back)){p.x+=g()*8;p.y+=g()*8;p.r*=1+g()*.05}
const bodyOf=(p,bot)=>{const w=p.r*2.25,top=p.y+p.r*.82;return smooth([[p.x-w*.7,top],[p.x,top-6],[p.x+w*.7,top],[p.x+w,top+p.r],[p.x+w*.97,bot],[p.x-w*.97,bot],[p.x-w,top+p.r],[p.x-w*.7,top]].map(q=>jit(q,5)),6)};
for(const p of front){p.body=bodyOf(p,960);p.head=loop(p.x,p.y,p.r,p.r*1.08,false)}
for(const p of back){p.body=bodyOf(p,p.y+p.r*4.2);p.head=loop(p.x,p.y,p.r,p.r*1.08,false)}
const inFront=front.flatMap(p=>[p.body,p.head]);

// ---------------- the room: a window with the garden outside ----------------
{const w=[[1500,40],[1690,48],[1684,330],[1506,322]].map(q=>jit(q,4));
 colour(w,GREEN,{spacing:FILL*1.15,angle:-.9});colour(w,LIME,{spacing:FILL*2.2,angle:.3,run0:2,run1:5});
 line(w.concat([w[0],jit(w[1],6)]),BLACK);line([jit([1595,44],4),jit([1596,326],4)],BLACK);P.dry()}

function face(p){const {x,y,r}=p,e=r*.36;
  dot(x-e+g()*3,y-r*.12+g()*3);dot(x+e+g()*3,y-r*.14+g()*3);
  line(smooth([[x-r*.42,y+r*.3],[x-r*.15,y+r*.56],[x+r*.2,y+r*.55],[x+r*.45,y+r*.26]].map(q=>jit(q,3))),p.shirt===PINK||R()<.4?RED:BLACK,LINE,{speed:1.1});
  if(p.glasses){line(loop(x-e,y-r*.12,r*.27,r*.25),BLACK,3.6);line(loop(x+e,y-r*.14,r*.27,r*.25),BLACK,3.6);line([[x-e+r*.27,y-r*.14],[x+e-r*.27,y-r*.15]],BLACK,3.6)}
  if(p.tash)line([[x-r*.3,y+r*.2],[x-r*.15,y+r*.1],[x,y+r*.2],[x+r*.15,y+r*.1],[x+r*.32,y+r*.2]].map(q=>jit(q,2)),BROWN,6);
  if(p.beard){const c=[];for(let i=0;i<=14;i++){const t=.15+2.85*i/14;c.push([x+Math.cos(t)*r*(i%2?.98:.66),y+Math.sin(t)*r*(i%2?1.05:.7)])}line(c,p.hc,7,{speed:1.8,wobble:.8})}}
function hair(p){const {x,y,r}=p,c=p.hc;
  if(p.hair==='long'){ // down both sides, then over the top
    for(const s of [-1,1])for(let k=0;k<3;k++)line(smooth([[x+s*r*(.55+k*.2),y-r*.75],[x+s*r*(1.0+k*.12),y-r*.1],[x+s*r*(1.05+k*.14),y+r*(1.1+k*.25+R()*.3)]].map(q=>jit(q,4))),c,9,{speed:1.9});
    line(smooth([[x-r*.95,y-r*.4],[x-r*.5,y-r*1.05],[x,y-r*1.15],[x+r*.5,y-r*1.05],[x+r*.95,y-r*.4]].map(q=>jit(q,4))),c,10,{speed:1.6});
    line(smooth([[x-r*.7,y-r*.6],[x,y-r*.95],[x+r*.7,y-r*.6]].map(q=>jit(q,4))),c,10,{speed:1.6})}
  else{const z=[],n=p.hair==='thin'?7:11,a0=Math.PI*1.08,a1=Math.PI*1.92; // a zig-zag scribble across the top of the head
    for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,k=i%2?(p.hair==='spiky'?1.5:1.22):(p.hair==='thin'?.92:.7);z.push(jit([x+Math.cos(t)*r*k,y+Math.sin(t)*r*k*1.05],4))}
    line(z,c,p.hair==='thin'?6:9,{speed:1.8,wobble:.7});
    if(p.hair!=='thin')line(z.map((q,i)=>jit([q[0]+r*.08,q[1]+(i%2?r*.12:-r*.05)],3)),p.hc2||c,9,{speed:1.9,wobble:.7})}}
function person(p,behind){
  // the outline first, in black; then colour it in
  if(behind){lineBehind(p.body.concat([p.body[0]]),BLACK,behind)}else line(p.body.concat([p.body[0],p.body[2]]),BLACK);
  if(p.shirt){const word=p.word?[[p.x-p.r*1.55,p.y+p.r*2.3],[p.x+p.r*1.15,p.y+p.r*2.25],[p.x+p.r*1.17,p.y+p.r*3.3],[p.x-p.r*1.52,p.y+p.r*3.35]]:null;
    colour(p.body,p.shirt,{avoid:(behind||[]).concat(word?[word]:[]),spacing:FILL*(p.shirt===BLACK?.7:rr(.8,1))});
    if(p.shirt===BLACK)colour(p.body,p.shirt,{avoid:[word],angle:.5,spacing:FILL*1.5,run0:2,run1:5});
    if(word){ // the word on the jumper, copied letter by letter
      const L={P:[[[0,1],[0,0],[.5,.05],[.55,.3],[0,.5]]],o:[[[.5,.5],[.25,.4],[.05,.7],[.3,1],[.55,.7],[.45,.42]]],p:[[[0,1.4],[0,.4],[.45,.42],[.5,.75],[0,.95]]],c:[[[.5,.5],[.2,.42],[.05,.72],[.25,1],[.5,.92]]],r:[[[0,1],[0,.45]],[[0,.6],[.25,.42],[.45,.5]]],n:[[[0,1],[0,.45]],[[0,.6],[.3,.42],[.5,.6],[.5,1]]]};
      let cx=p.x-p.r*1.2;const cy=p.y+p.r*2.62,h=p.r*.5;
      for(const ch of 'Popcorn'){for(const s of L[ch])line(smooth(s.map(q=>jit([cx+q[0]*h*.75,cy+q[1]*h+(ch==='P'?-h*.3:0)],1.2)),5),BLACK,3.6,{wobble:.5});cx+=h*.62+g()*2}}
  }else{ // a white T-shirt: just the neck and two sleeve lines
    line(smooth([[p.x-p.r*.5,p.y+p.r*.95],[p.x,p.y+p.r*1.3],[p.x+p.r*.5,p.y+p.r*.95]].map(q=>jit(q,3))),BLACK);
    for(const s of [-1,1])line([jit([p.x+s*p.r*1.5,p.y+p.r*2.2],4),jit([p.x+s*p.r*2.1,p.y+p.r*2.9],4)],BLACK)}
  if(p.necklace){line(smooth([[p.x-p.r*.4,p.y+p.r*.95],[p.x,p.y+p.r*2],[p.x+p.r*.4,p.y+p.r*.95]].map(q=>jit(q,3))),BLACK,3.4);dot(p.x,p.y+p.r*2.05,5)}
  line(loop(p.x,p.y,p.r,p.r*1.08),BLACK);
  colour(p.head,SKIN,{spacing:FILL*1.05,inset:FILL*.35,over:-2});
  hair(p);face(p);P.dry()}
for(const p of back)person(p,inFront);
for(const p of front)person(p,null);
};

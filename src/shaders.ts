// GLSL for the Flomaster ink engine (WebGL2).
//
// Buffers (all RGBA16F, device pixels, row 0 = top of the page):
//   INK    rgb = absorbance of the dried ink on the paper (Beer-Lambert), a = unused
//   STROKE the stroke being drawn:  r = T   total density of this stroke at the pixel (all passes)
//                                   g = acc density banked from earlier passes of the same stroke
//                                   b = s   arc length (in nib radii) when the pixel was last inked
//                                   a = pool  extra ink where the nib rested
//   PREV   scratch copy of STROKE so a batch of segments can read what earlier batches laid down.
//
// Inside one pass of the pen the ink does not build on itself (max), so the body of a stroke is flat.
// When the pen comes back over its own line later (arc length gap), the earlier pass is banked and the
// new pass adds on top: that is what gives felt-tip drawings their hard-edged darker overlap bands.

export const COMMON = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

const NOISE = `
float hash1(float n){ return fract(sin(n*127.1)*43758.5453123); }
float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
float vnoise1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(hash1(i),hash1(i+1.),f); }
float vnoise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
`;

// How a density D of ink k lands on paper that already holds absorbance A.
// The same dye saturates (a second coat darkens, a third barely), a different dye still takes fully.
const INK_FN = `
uniform vec3 uK;        // absorbance of one coat of the pen's ink
uniform float uTau;     // how quickly coats of the same ink saturate (a 2nd pass adds ~1/5, a 3rd almost nothing)
uniform float uPoolK;   // strength of the dots where the nib paused
uniform float uCover;   // how much a different ink on top hides what is under it
uniform float uErase;
float coats(float n){ return (1.-exp(-n/uTau))/(1.-exp(-1./uTau)); }
// Washable fibre-tip ink: coats of the same colour saturate quickly; a different colour LAYERS over what is
// there (it partly hides it) instead of multiplying with it, weighted by how strong the two inks are:
// dark over light dominates, light over dark hardly registers, and nothing collapses to black.
vec3 layInk(vec3 A, vec4 st){
  float D=st.r, P=st.a;
  if(D<=0. && P<=0.) return A;
  if(uErase>.5) return A*(1.-clamp((D+P)*1.4,0.,1.));
  float kk=dot(uK,uK)+1e-6, aa=dot(A,A)+1e-6;
  float c=dot(A,uK)/sqrt(kk*aa);
  float same=smoothstep(.985,.999,c);
  float m=max(0.,dot(A,uK)/kk)*same;                    // coats of this same ink already down
  float sn=(uK.r+uK.g+uK.b)/3., so=(A.r+A.g+A.b)/3.;
  float t=smoothstep(.25,.75, sn/(sn+so+1e-4));          // 0: weak ink over strong .. 1: strong over weak
  float diff=(1.-same)*smoothstep(.02,.25,so);
  float rho=uCover*t*diff;
  float addf=mix(1., mix(.3,1.,t), diff);
  return A*(1.-rho*min(D,1.)) + uK*((coats(m+D)-coats(m))*addf + P*uPoolK);
}
`;

export const VS_SEG = COMMON + `
layout(location=0) in vec2 aCorner;      // quad corner in [-1,1]
layout(location=1) in vec4 aP0;          // x,y,r,s  (device px, s in nib radii)
layout(location=2) in vec4 aP1;
layout(location=3) in vec2 aW;           // wetness at both ends
uniform vec2 uRes;
uniform float uPad;
out vec4 vP0; out vec4 vP1; out vec2 vW;
void main(){
  vP0=aP0; vP1=aP1; vW=aW;
  vec2 d=aP1.xy-aP0.xy; float L=length(d); vec2 t=L>1e-5? d/L : vec2(1,0); vec2 n=vec2(-t.y,t.x);
  float R=max(aP0.z,aP1.z)*1.25+uPad;
  vec2 c=(aP0.xy+aP1.xy)*.5;
  vec2 p=c + t*aCorner.x*(L*.5+R) + n*aCorner.y*R;
  gl_Position=vec4(p/uRes*2.-1.,0,1);
}`;

export const FS_SEG = COMMON + NOISE + `
in vec4 vP0; in vec4 vP1; in vec2 vW;
uniform sampler2D uPrev;     // STROKE as it was before this batch
uniform sampler2D uPaper;
uniform float uPaperScale;
uniform float uSeed;
uniform float uGap;          // arc-length gap (nib radii) after which a re-pass counts as a new coat
uniform float uDry;          // 0 new pen .. 1 dried-out pen
uniform float uEdgeFine, uAA, uRim, uRimW, uLaneFreq, uLaneAmp, uSpot, uCap, uGrain;
uniform float uPx;           // device px per css px
out vec4 o;
void main(){
  vec2 f=gl_FragCoord.xy;
  vec2 pa=f-vP0.xy, ba=vP1.xy-vP0.xy; float bb=dot(ba,ba);
  float hr=bb>1e-6? dot(pa,ba)/bb : 0.; float h=clamp(hr,0.,1.);
  vec2 q=pa-ba*h; float d=length(q);
  float r=mix(vP0.z,vP1.z,h), s=mix(vP0.w,vP1.w,h), w=mix(vW.x,vW.y,h);
  // position across the nib. Measured sideways from the path (also inside the round joints), so the
  // nib's fibre lanes run unbroken along the whole stroke
  float len=sqrt(bb);
  float lat = len>1e-3 ? (ba.x*pa.y-ba.y*pa.x)/len : (pa.x+pa.y)*.7071;
  float u = lat/max(r,.5);
  // blunt ends: a felt tip is a stubby cone, not a ball. The leading end of every segment and the very
  // start of the stroke are flattened; joints stay closed because the next segment's rounded back covers them
  if(len>1e-3 && (hr>1. || (hr<0. && vP0.w<=1e-4))){
    float ax=(hr>1.? hr-1. : -hr)*len;
    float k=uCap*(.85+.3*hash1(uSeed+step(1.,hr)*3.1));
    d=sqrt(ax*ax/(k*k)+lat*lat);
  }

  vec4 pap=texture(uPaper,f*uPaperScale);
  // a clean edge: the line wobbles with the hand, the ink itself does not fray
  float e=(r-d) + (pap.g-.5)*uEdgeFine*uPx;
  float cov=clamp(e/(uAA*uPx)+.5,0.,1.);
  if(cov<=0.002) discard;

  // the felt tip is a bundle of fibres: some carry more ink than others, so every stroke has lighter and
  // darker lanes along its length. They drift only slowly, and widen into pale skips as the pen dries or flies
  float dryness=clamp(uDry + (1.-w)*1.1,0.,1.);
  float a1=vnoise2(vec2(u*uLaneFreq+uSeed*13.7, s*.012+uSeed));
  float a2=vnoise1(u*uLaneFreq*2.7+uSeed*5.1);
  float lane=a1*.65+a2*.35;
  float streak=uLaneAmp*(1.+2.4*dryness)*(lane-.5)*2.;
  float skip=smoothstep(.76-.28*dryness,.83-.28*dryness, lane+(pap.g-.5)*.08)*(.30+.65*dryness);
  // ink collects along the two sides of a wide stroke
  float rim=uRim*(1.-smoothstep(0.,uRimW*r,e))*step(0.,hr)*step(hr,1.);
  // the ink soaks into the paper unevenly: a fine mottle, different for every stroke (so where two strokes
  // cross the texture doubles up), plus a coarser blotch tied to the paper itself
  vec2 gp=f/uPx;
  float gr=vnoise2(gp*.38+uSeed*37.1)*.45+vnoise2(gp*.9+uSeed*11.3)*.35+vnoise2(gp*2.1+uSeed*5.7)*.2+(pap.g-.5)*.3;
  float grain=1.-uGrain*(gr-.5)*3.;
  float dens=w*(1.+rim)*(1.-streak)*(1.-skip)*grain;
  float nc=cov*max(dens,0.);
  // where the nib all but stops (corners, hesitations) it leaves a darker spot
  float spot=cov*smoothstep(1.+uSpot*.25,1.+uSpot*.8,w)*uSpot*.4;

  vec4 P=texelFetch(uPrev,ivec2(f),0);
  bool again = P.r>0.004 && (s-P.b)>uGap;
  float pc=P.r-P.g;
  o = again ? vec4(P.r+nc, P.r, s, spot) : vec4(P.g+max(pc,nc), P.g, s, spot);
}`;

export const VS_POOL = COMMON + `
layout(location=0) in vec2 aCorner;
uniform vec2 uRes; uniform vec3 uC;   // x,y,R
out vec2 vL;
void main(){ vL=aCorner*1.3; vec2 p=uC.xy+aCorner*uC.z*1.3+aCorner*3.; gl_Position=vec4(p/uRes*2.-1.,0,1); }`;

export const FS_POOL = COMMON + `
in vec2 vL; uniform sampler2D uPaper; uniform float uPaperScale; uniform float uAmt; uniform vec3 uC; uniform float uPx;
out vec4 o;
void main(){
  vec2 f=gl_FragCoord.xy; float d=length(f-uC.xy);
  vec4 pap=texture(uPaper,f*uPaperScale);
  float e=uC.z-d+(pap.g-.5)*.5*uPx;
  float c=clamp(e/(1.2*uPx)+.5,0.,1.);
  // a pool is darkest toward its rim, where the ink dries last
  float ring=.8+.35*smoothstep(uC.z*.2,uC.z*.95,d);
  o=vec4(0.,0.,0.,c*uAmt*ring);
}`;

export const VS_FULL = COMMON + `
layout(location=0) in vec2 aCorner;
void main(){ gl_Position=vec4(aCorner,0,1); }`;

// bake the finished stroke into the paper
export const FS_COMMIT = COMMON + INK_FN + `
uniform sampler2D uInk; uniform sampler2D uStroke;
out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 I=texelFetch(uInk,p,0); o=vec4(layInk(I.rgb, texelFetch(uStroke,p,0)), 1.); }`;

export const FS_COPY = COMMON + `
uniform sampler2D uTex; uniform ivec2 uOff; out vec4 o;
void main(){ o=texelFetch(uTex,ivec2(gl_FragCoord.xy)-uOff,0); }`;

// what you see: paper, dried ink, and the wet stroke under the nib
export const FS_SHOW = COMMON + INK_FN + `
uniform sampler2D uInk; uniform sampler2D uStroke; uniform sampler2D uPaper;
uniform float uPaperScale; uniform float uLive; uniform float uH; uniform vec3 uPaperCol; uniform float uAlphaOut;
out vec4 o;
void main(){
  vec2 f=vec2(gl_FragCoord.x, uH-gl_FragCoord.y);
  ivec2 p=ivec2(f);
  vec3 A=texelFetch(uInk,p,0).rgb;
  if(uLive>.5) A=layInk(A, texelFetch(uStroke,p,0));
  vec4 pap=texture(uPaper,f*uPaperScale);
  A=3.3*(1.-exp(-A/3.3));
  vec3 T=exp(-A);
  if(uAlphaOut>.5){ float m=min(T.r,min(T.g,T.b)), a=1.-m; o = a<.004? vec4(0.) : vec4((T-m)/a*a, a); return; }
  float shade=1.-.012*(pap.b-.5)-.010*(pap.g-.5);
  o=vec4(uPaperCol*shade*T,1.);
}`;

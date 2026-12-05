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
uniform float uTau;     // how quickly coats of the same ink saturate
uniform float uPoolK;   // strength of resting pools
uniform float uErase;
float coats(float n){ return (1.-exp(-n/uTau))/(1.-exp(-1./uTau)); }
vec3 layInk(vec3 A, vec4 st){
  float D = st.r + st.a*uPoolK;
  if(D<=0.) return A;
  if(uErase>.5) return A*(1.-clamp(D*1.4,0.,1.));
  float kk = dot(uK,uK)+1e-6, aa = dot(A,A)+1e-6;
  float c = dot(A,uK)/sqrt(kk*aa);            // how alike is the ink already there
  float m = max(0., dot(A,uK)/kk) * c*c;      // coats of this same ink already on the paper
  return A + uK*(coats(m+D)-coats(m));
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
uniform sampler2D uPaper;    // r fibres, g grain, b mottle, a mid noise (tiles)
uniform float uPaperScale;   // paper texels per device px
uniform float uSeed;
uniform float uGap;          // arc-length gap (nib radii) after which a re-pass counts as a new coat
uniform float uDry;          // 0 fresh pen .. 1 worn pen
uniform float uEdgeFib, uEdgeFine, uAA, uWick, uRim, uRimW, uMot, uLaneFreq, uTooth;
uniform float uPx;           // device px per css px
out vec4 o;
void main(){
  vec2 f=gl_FragCoord.xy;
  vec2 pa=f-vP0.xy, ba=vP1.xy-vP0.xy; float bb=dot(ba,ba);
  float hr=bb>1e-6? dot(pa,ba)/bb : 0.; float h=clamp(hr,0.,1.);
  vec2 q=pa-ba*h; float d=length(q);
  float r=mix(vP0.z,vP1.z,h), s=mix(vP0.w,vP1.w,h), w=mix(vW.x,vW.y,h);
  float side = (ba.x*pa.y-ba.y*pa.x)<0.? -1.:1.;
  float u = side*d/max(r,.5);

  vec4 pap=texture(uPaper,f*uPaperScale);
  vec4 pap2=texture(uPaper,f*uPaperScale*.37+vec2(.31,.73));
  // the edge follows the paper fibres: crisp, with tiny hairs where a fibre wicks ink outwards
  float e=(r-d) + (pap.r-.5)*uEdgeFib*uPx + (pap.g-.5)*uEdgeFine*uPx + (pap2.a-.5)*uEdgeFib*.6*uPx;
  float cov=clamp(e/(uAA*uPx)+.5,0.,1.);
  float wick=smoothstep(.86,.97,pap.r)*clamp(1.+e/(uWick*uPx),0.,1.)*.32;
  cov=max(cov,wick*step(e,0.));
  if(cov<=0.002) discard;

  // body: flat, slightly richer along the edge where ink collects
  float rim=uRim*(1.-smoothstep(0.,uRimW*uPx,e))*step(0.,hr)*step(hr,1.);
  // dry lanes from the felt fibres (only as the pen wears, or on fast strokes)
  float dryness=clamp(uDry + (1.-w)*1.6,0.,1.);
  float lane=vnoise1(u*uLaneFreq+uSeed*13.7 + .15*vnoise1(s*.11+uSeed));
  float lanemask=smoothstep(.80-.22*dryness,.86-.22*dryness,lane);
  float dash=smoothstep(.42,.56,vnoise2(vec2(s*.085, floor(u*uLaneFreq+uSeed*13.7)*7.31+uSeed)));
  float streak=lanemask*dash*smoothstep(.12,.5,dryness)*(1.-smoothstep(.82,1.,abs(u)));
  // paper tooth the nib skips over when it is dry
  float tooth=smoothstep(.93-.3*dryness,1.-.3*dryness, pap.g*.55+pap.r*.45)*uTooth*smoothstep(.05,.5,dryness);
  float dens=w*(1.+rim)*(1.-.9*streak)*(1.-.85*tooth)*(1.+(pap.b-.5)*uMot);
  float nc=cov*max(dens,0.);

  vec4 P=texelFetch(uPrev,ivec2(f),0);
  bool again = P.r>0.004 && (s-P.b)>uGap;
  float pc=P.r-P.g;
  o = again ? vec4(P.r+nc, P.r, s, 0.) : vec4(P.g+max(pc,nc), P.g, s, 0.);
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
  float e=uC.z-d+(pap.r-.5)*1.6*uPx+(pap.g-.5)*.8*uPx;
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
  vec3 T=exp(-A);
  if(uAlphaOut>.5){ float m=min(T.r,min(T.g,T.b)), a=1.-m; o = a<.004? vec4(0.) : vec4((T-m)/a*a, a); return; }
  float shade=1.-.012*(pap.b-.5)-.010*(pap.g-.5);
  o=vec4(uPaperCol*shade*T,1.);
}`;

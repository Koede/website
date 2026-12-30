import*as a from"three";import{FullScreenQuad as ce}from"three/addons/postprocessing/Pass.js";import{GTAOPass as L}from"three/addons/postprocessing/GTAOPass.js";import{UnrealBloomPass as ve}from"three/addons/postprocessing/UnrealBloomPass.js";import{ROOM as se,WIN as fe}from"./room.js";import{VOLUME_PARS as me,volumeUniforms as de,applyVolume as pe}from"./volumetric.js";const he=`
  #include <common>
  uniform sampler2D tColor;
  uniform highp sampler2D tDepth;
  uniform vec2 uRes;
  uniform float uTime, uVignette, uGrain, uSharp, uCA, uGrade;
  // light in the air (volumetric.js)
  uniform mat4 uInvProj, uCamWorld;
  ${me}
  varying vec2 vUv;

  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  // display-space grade: a soft filmic S-curve, warm highlights and cool shadows, a touch more colour
  vec3 grade(vec3 c, float k) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    vec3 s = c * c * (3.0 - 2.0 * c);                          // S-curve
    vec3 g = mix(c, s, 0.22);
    vec3 tint = mix(vec3(0.985, 0.995, 1.03), vec3(1.03, 1.0, 0.965), smoothstep(0.15, 0.75, l));
    g *= tint;
    float lg = dot(g, vec3(0.2126, 0.7152, 0.0722));
    g = mix(vec3(lg), g, 1.07);
    return mix(c, clamp(g, 0.0, 1.0), k);
  }
  void main() {
    vec2 px = 1.0 / uRes;
    vec3 col = texture2D(tColor, vUv).rgb;
    // contrast-adaptive sharpening: recovers texture detail the resolve and AA soften,
    // clamped to the neighbourhood so edges never ring
    if (uSharp > 0.0) {
      vec3 a = texture2D(tColor, vUv + vec2(px.x, 0.0)).rgb, b = texture2D(tColor, vUv - vec2(px.x, 0.0)).rgb;
      vec3 c2 = texture2D(tColor, vUv + vec2(0.0, px.y)).rgb, d = texture2D(tColor, vUv - vec2(0.0, px.y)).rgb;
      vec3 mn = min(col, min(min(a, b), min(c2, d))), mx = max(col, max(max(a, b), max(c2, d)));
      vec3 amp = clamp(min(mn, 2.0 - mx) / max(mx, 1e-4), 0.0, 1.0);   // less where contrast is already high
      vec3 sh = col + (col - 0.25 * (a + b + c2 + d)) * uSharp * sqrt(amp);
      col = clamp(sh, mn, mx);
    }
    // a whisper of lateral chromatic aberration toward the corners, like a real lens
    if (uCA > 0.0) {
      vec2 o = (vUv - 0.5) * uCA;
      col.r = mix(col.r, texture2D(tColor, vUv + o).r, 0.85);
      col.b = mix(col.b, texture2D(tColor, vUv - o).b, 0.85);
    }

    #ifdef USE_SHAFTS
    if (uShaft > 0.001 || uGlow > 0.001) {
      float depth = texture2D(tDepth, vUv).x;
      vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
      vp /= vp.w;
      vec3 ro = uCamWorld[3].xyz;
      vec3 wp = (uCamWorld * vec4(vp.xyz, 1.0)).xyz;
      float tmax = length(wp - ro);
      col += airLight(ro, (wp - ro) / tmax, tmax, ign(gl_FragCoord.xy + fract(uTime) * 61.0));
    }
    #endif

    vec2 q = vUv - 0.5;
    q.x *= uRes.x / uRes.y * 0.82;
    col *= 1.0 - uVignette * smoothstep(0.25, 1.05, length(q));

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = grade(clamp(gl_FragColor.rgb, 0.0, 1.0), uGrade);
    // a breath of film grain, then dither so smooth gradients never band
    float n = ign(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0);
    float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    gl_FragColor.rgb += (n - 0.5) * (uGrain * (1.0 - lum * 0.6) + 1.0 / 255.0);
  }`,q="varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",$=`
  uniform sampler2D tScene;
  uniform highp sampler2D tDepth;
  uniform sampler2D tAO;
  uniform highp sampler2D tAODepth;
  uniform vec2 uAOSize, uNearFar;
  uniform float uAO;
  const vec3 EPS = vec3(0.04);

  // depth buffer value -> distance in front of the camera, in metres
  float viewDist(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }

  float occlusion(vec2 uv, float zc) {
    vec2 p = uv * uAOSize - 0.5;
    ivec2 i0 = ivec2(floor(p)), mx = ivec2(uAOSize) - 1;
    vec2 f = p - floor(p);
    float tol = 0.01 * zc + 0.004, sum = 0.0, wsum = 0.0, best = 0.0;
    for (int k = 0; k < 4; k++) {
      ivec2 o = ivec2(k & 1, k >> 1);
      ivec2 q = clamp(i0 + o, ivec2(0), mx);
      float dz = (viewDist(texelFetch(tAODepth, q, 0).x) - zc) / tol;
      float m = exp(-dz * dz);
      float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) * (m + 1e-4);
      sum += w * texelFetch(tAO, q, 0).r; wsum += w; best = max(best, m);
    }
    // nothing nearby lies on this surface (a wire, a leaf edge): leave it unshaded
    return mix(1.0, sum / max(wsum, 1e-8), smoothstep(0.0, 0.05, best));
  }
  vec3 shade(vec3 c, vec2 uv, float d, float zc) {
    #ifdef USE_AO
    if (uAO > 0.0 && d < 0.999999) c *= mix(1.0, occlusion(uv, zc), uAO);
    #endif
    return c;
  }`,xe=`
  ${$}
  uniform highp sampler2D tRatio;      // smoothed traced / live, with view distance in alpha
  uniform vec2 uPTSize, uRes;
  uniform float uFade, uFrozen;
  uniform int uDebug;
  uniform mat4 uInvProj, uCamWorld, uScreenInv;
  uniform vec2 uScreenHalf;
  varying vec2 vUv;

  vec3 ratio(vec2 uv, float zc) {
    vec2 p = uv * uPTSize - 0.5;
    ivec2 i0 = ivec2(floor(p)), mx = ivec2(uPTSize) - 1;
    vec2 f = p - floor(p);
    // depth tolerance: a flat surface seen at a slant changes depth across one traced texel,
    // and a fixed tolerance then snaps each pixel to its own texel, which shows as a grid
    float slope = min(fwidth(zc) * max(uRes.x / uPTSize.x, uRes.y / uPTSize.y), 0.04 * zc); // capped: a silhouette is not a slant
    float tol = 0.01 * zc + 0.004 + 1.5 * slope, wsum = 0.0;
    vec3 sum = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      ivec2 o = ivec2(k & 1, k >> 1);
      vec4 t = texelFetch(tRatio, clamp(i0 + o, ivec2(0), mx), 0);
      float dz = (t.a - zc) / tol;
      float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) * (mix(exp(-dz * dz), 1.0, uFrozen) + 1e-4);
      sum += w * t.rgb; wsum += w;
    }
    return sum / max(wsum, 1e-8);
  }

  void main() {
    float d = texture2D(tDepth, vUv).x;
    float zc = viewDist(d);
    vec3 c = shade(texture2D(tScene, vUv).rgb, vUv, d, zc);
    if (uFade > 0.0) {
      vec3 rho = ratio(vUv, zc);
      // the monitor keeps playing: a traced still must never be laid over it
      vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      vec3 lp = (uScreenInv * (uCamWorld * vec4(vp.xyz / vp.w, 1.0))).xyz;
      if (abs(lp.x) < uScreenHalf.x && abs(lp.y) < uScreenHalf.y && abs(lp.z) < 0.008) rho = vec3(1.0);
      c = mix(c, max((c + EPS) * rho - EPS, vec3(0.0)), uFade);
      if (uDebug == 1) c = rho * 0.25;                              // the smoothed ratio
      if (uDebug == 2) c = texelFetch(tRatio, ivec2(vUv * uPTSize), 0).rgb * 0.25;
    }
    #ifdef USE_AO
    if (uDebug == 3) c = vec3(occlusion(vUv, zc)) * 0.5;            // ambient occlusion alone
    #endif
    gl_FragColor = vec4(c, 1.0);
  }`,ge=`
  ${$}
  uniform highp sampler2D tPT;         // premultiplied; alpha 0 where a ray left through the window
  uniform vec2 uPTSize;
  uniform float uRhoMax;
  varying vec2 vUv;
  void main() {
    vec4 P = texelFetch(tPT, ivec2(gl_FragCoord.xy), 0);
    if (any(isnan(P)) || any(isinf(P))) P = vec4(0.0);
    P.rgb = clamp(P.rgb, 0.0, 48.0); P.a = clamp(P.a, 0.0, 1.0);
    float d = texture2D(tDepth, vUv).x;
    float zc = viewDist(d);
    // the live frame averaged over this traced pixel
    vec2 o = 0.25 / uPTSize;
    vec3 B = 0.25 * (texture2D(tScene, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tScene, vUv + vec2(o.x, -o.y)).rgb
      + texture2D(tScene, vUv + vec2(-o.x, o.y)).rgb + texture2D(tScene, vUv + o).rgb);
    B = shade(B, vUv, d, zc);
    vec3 T = P.rgb + (1.0 - P.a) * B;   // where rays escaped, the live sky stays
    gl_FragColor = vec4(clamp((T + EPS) / (B + EPS), 0.0, uRhoMax), zc);
  }`,Se=`
  uniform highp sampler2D tIn;         // ratio rgb, view distance a
  uniform sampler2D tNormal;           // view-space normals of the occlusion pass
  uniform vec2 uStep;
  uniform vec4 uProj;                  // 1/P00, 1/P11, P02/P00, P12/P11
  varying vec2 vUv;
  vec3 viewPos(vec2 uv, float dist) {
    vec2 n = uv * 2.0 - 1.0;
    return vec3((n.x * uProj.x + uProj.z) * dist, (n.y * uProj.y + uProj.w) * dist, -dist);
  }
  void main() {
    vec4 c = texture2D(tIn, vUv);
    vec3 nc = normalize(texture2D(tNormal, vUv).xyz * 2.0 - 1.0);
    vec3 pc = viewPos(vUv, c.a);
    float tol = 0.012 * c.a + 0.006, wsum = 1.0;
    vec3 sum = c.rgb;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      int ai = i < 0 ? -i : i;
      float g = ai == 1 ? 0.801 : (ai == 2 ? 0.411 : 0.135);
      vec2 uv = vUv + uStep * float(i);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
      vec4 t = texture2D(tIn, uv);
      vec3 n = normalize(texture2D(tNormal, uv).xyz * 2.0 - 1.0);
      float pd = dot(nc, viewPos(uv, t.a) - pc) / tol;
      float nd = max(dot(nc, n), 0.0); nd *= nd; nd *= nd; nd *= nd; nd *= nd;
      float w = g * exp(-pd * pd) * nd;
      sum += t.rgb * w; wsum += w;
    }
    gl_FragColor = vec4(sum / wsum, c.a);
  }`;function De(u,W,v,F={}){const{msaa:Q=4,ao:U=.5,bloom:J=!0,shafts:T=12,bloomScale:G=1}=F,K=F.aoPrepare||(()=>{}),X=F.aoRestore||(()=>{}),m=new a.Vector2(2,2),R=new a.Vector2(2,2),w=new a.DepthTexture(2,2),y=new a.WebGLRenderTarget(2,2,{type:a.HalfFloatType,samples:Q,depthTexture:w});y.texture.name="scene";const p=new a.WebGLRenderTarget(2,2,{type:a.HalfFloatType,depthBuffer:!1}),k=new ce,P=new a.DataTexture(new Uint8Array([255,255,255,255]),1,1);P.needsUpdate=!0;const C=(e,t,r={})=>new a.ShaderMaterial({uniforms:t,defines:r,vertexShader:q,fragmentShader:e,depthTest:!1,depthWrite:!1,toneMapped:!1,blending:a.NoBlending}),b=(e,t)=>{k.material=e,u.setRenderTarget(t),k.render(u)};let l=null;U>0&&(l=new L(W,v,2,2),l.output=L.OUTPUT.Off,l.normalMaterial.side=a.DoubleSide,l.updateGtaoMaterial({radius:.34,distanceExponent:1.3,thickness:1.2,scale:1,samples:U>=1?16:12,distanceFallOff:1,screenSpaceRadius:!1}),l.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,radiusExponent:1.4,rings:2,samples:12}));let x=null;if(J){x=new ve(new a.Vector2(2,2),.075,.62,1.15);const e=x.materialHighPassFilter;e.fragmentShader=e.fragmentShader.replace("gl_FragColor = mix( outputColor, texel, alpha );","gl_FragColor = mix( outputColor, vec4( min( texel.rgb, vec3( 2.2 ) ), texel.a ), alpha );")}const M={tScene:{value:y.texture},tDepth:{value:w},tAO:{value:l?l.pdRenderTarget.texture:P},tAODepth:{value:l?l.normalRenderTarget.depthTexture:w},uAOSize:{value:R},uNearFar:{value:new a.Vector2(.1,100)},uAO:{value:0}},N=l?{USE_AO:1}:{},O=new a.Vector2(2,2),h={...M,tRatio:{value:P},uPTSize:{value:O},uRes:{value:m},uFade:{value:0},uFrozen:{value:0},uDebug:{value:0},uInvProj:{value:new a.Matrix4},uCamWorld:{value:new a.Matrix4},uScreenInv:{value:new a.Matrix4},uScreenHalf:{value:new a.Vector2(0,0)}},Y=C(xe,h,N),_={...M,tPT:{value:P},uPTSize:{value:O},uRhoMax:{value:4}},Z=C(ge,_,N),S={tIn:{value:null},tNormal:{value:l?l.normalRenderTarget.texture:P},uStep:{value:new a.Vector2},uProj:{value:new a.Vector4}},H=C(Se,S);let s=null,d=null;function ee(e,t){if(s){if(s[0].width!==e||s[0].height!==t){for(const r of s)r.setSize(e,t);d=null}}else{const r=()=>new a.WebGLRenderTarget(e,t,{type:a.HalfFloatType,depthBuffer:!1,minFilter:a.NearestFilter,magFilter:a.NearestFilter});s=[r(),r(),r()]}O.set(e,t)}const g={tColor:{value:null},tDepth:{value:w},uRes:{value:m},uTime:{value:0},uVignette:{value:.26},uGrain:{value:.012},uSharp:{value:.45},uCA:{value:.0022},uGrade:{value:1},uInvProj:{value:new a.Matrix4},uCamWorld:{value:new a.Matrix4},...de(se,fe)},I={SHAFT_STEPS:Math.max(0,T|0)};T>=0&&(I.USE_SHAFTS=1),T>0&&(I.GLOW_STEPS=Math.max(4,Math.round(T/2)));const te=new a.ShaderMaterial({uniforms:g,defines:I,vertexShader:q,fragmentShader:he,depthTest:!1,depthWrite:!1,toneMapped:!0,blending:a.NoBlending});function ae(e,t){e=Math.max(2,Math.floor(e)),t=Math.max(2,Math.floor(t)),m.set(e,t),y.setSize(e,t),p.setSize(e,t),R.set(Math.max(2,Math.round(e*Math.min(1,U))),Math.max(2,Math.round(t*Math.min(1,U)))),l&&l.setSize(R.x,R.y),x&&x.setSize(Math.max(2,Math.round(e*G)),Math.max(2,Math.round(t*G)))}const f={aoStrength:.85,aoOn:!0,bloomOn:!0,traced:null,aoDirty:!0,screen:null,overlay:F.overlay||null,debug:0,blur:!0},A=new Float64Array(32);let E=!1,V=0;const oe=13;function re(e){ee(e.width,e.height),_.tPT.value=e.texture,_.uRhoMax.value=e.rhoMax||24,b(Z,s[0]);let t=s[0],r=s[1],n=s[2];const o=v.projectionMatrix.elements;S.uProj.value.set(1/o[0],1/o[5],o[8]/o[0],o[9]/o[5]);const z=f.blur?e.sigma/oe:0;for(const D of[1,2,4,8]){const i=D*z;i*3<.5||(S.tIn.value=t.texture,S.uStep.value.set(i/e.width,0),b(H,r),S.tIn.value=r.texture,S.uStep.value.set(0,i/e.height),b(H,n),t=n,n=n===s[2]?s[0]:s[2])}d=t}function le(e,t,r){u.setRenderTarget(y),u.render(W,v);const n=l&&f.aoOn;if(n){const i=v.projectionMatrix.elements,B=v.matrixWorld.elements;let j=f.aoDirty||!E||V!==m.x*4096+m.y;for(let c=0;c<16&&!j;c++)(A[c]!==B[c]||A[16+c]!==i[c])&&(j=!0);if(j){K();try{l.render(u,null,null)}finally{X()}for(let c=0;c<16;c++)A[c]=B[c],A[16+c]=i[c];E=!0,V=m.x*4096+m.y,f.aoDirty=!1}}else E=!1;M.uAO.value=n?f.aoStrength:0,M.uNearFar.value.set(v.near,v.far);const o=f.traced;let z=0;if(o&&o.fade>.001&&l&&(!o.frozen&&(o.changed||!d)&&re(o),d&&d.width===o.width&&(z=o.fade)),h.uFade.value=z,h.uDebug.value=f.debug,z>0){h.tRatio.value=d.texture,h.uFrozen.value=o.frozen?1:0,h.uInvProj.value.copy(v.projectionMatrixInverse),h.uCamWorld.value.copy(v.matrixWorld);const i=f.screen;i&&(h.uScreenInv.value.copy(i.matrixWorld).invert(),h.uScreenHalf.value.set(i.w/2,i.h/2))}b(Y,p);const D=f.overlay;if(D&&D.children.some(i=>i.visible)){const i=u.autoClear;u.autoClear=!1,u.setRenderTarget(p),u.render(D,v),u.autoClear=i}x&&f.bloomOn&&x.render(u,null,p,e,!1),g.tColor.value=p.texture,g.uTime.value=t,g.uInvProj.value.copy(v.projectionMatrixInverse),g.uCamWorld.value.copy(v.matrixWorld),pe(g,r),b(te,null)}function ne(){if(!d)return null;const e=d.width,t=d.height,r=new Uint16Array(e*t*4),n=new Float32Array(e*t*4);u.readRenderTargetPixels(d,0,0,e,t,r);for(let o=0;o<r.length;o++)n[o]=a.DataUtils.fromHalfFloat(r[o]);return{w:e,h:t,data:n}}function ie(e,t){const r=new Uint16Array(4);return u.readRenderTargetPixels(p,Math.floor(e*m.x),Math.floor(t*m.y),1,1,r),[0,1,2].map(n=>a.DataUtils.fromHalfFloat(r[n]))}function ue(){const e=p.width,t=p.height,r=new Uint16Array(e*t*4),n=new Float32Array(e*t*4);u.readRenderTargetPixels(p,0,0,e,t,r);for(let o=0;o<r.length;o++)n[o]=a.DataUtils.fromHalfFloat(r[o]);return{w:e,h:t,data:n}}return{setSize:ae,render:le,sceneRT:y,depthTexture:w,uniforms:g,state:f,gtao:l,bloom:x,size:m,readRatio:ne,readPixel:ie,readFrame:ue}}export{De as createPost};

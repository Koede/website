import*as a from"three";let d=null;function G(){if(d)return d;const t=32,o=new Uint8Array(t*t*t);let r=11;const u=()=>(r=r*16807%2147483647,r/2147483647),s=i=>{const e=new Float32Array(i*i*i);for(let n=0;n<e.length;n++)e[n]=u();return e},b=s(8),W=s(16),c=i=>i*i*(3-2*i),v=(i,e,n,l,f)=>{const w=Math.floor(n),m=Math.floor(l),g=Math.floor(f),z=c(n-w),D=c(l-m),p=c(f-g),y=(h,x,T)=>i[(h%e+e)%e+(x%e+e)%e*e+(T%e+e)%e*e*e],A=(h,x)=>y(w,h,x)+(y(w+1,h,x)-y(w,h,x))*z,C=h=>A(m,h)+(A(m+1,h)-A(m,h))*D;return C(g)+(C(g+1)-C(g))*p};for(let i=0;i<t;i++)for(let e=0;e<t;e++)for(let n=0;n<t;n++){const l=.65*v(b,8,n*8/t,e*8/t,i*8/t)+.35*v(W,16,n*16/t,e*16/t,i*16/t);o[n+e*t+i*t*t]=Math.round(Math.min(1,Math.max(0,(l-.5)*1.6+.5))*255)}return d=new a.Data3DTexture(o,t,t,t),d.format=a.RedFormat,d.minFilter=d.magFilter=a.LinearFilter,d.wrapS=d.wrapT=d.wrapR=a.RepeatWrapping,d.unpackAlignment=1,d.needsUpdate=!0,d}const k=`
  uniform vec3 uSunDir, uShaftCol, uRoom, uGlowCol, uWind;
  uniform vec4 uWin;
  uniform float uWinZ, uShaft, uSigma, uNoiseAmt, uGlow, uAniso;
  uniform highp sampler3D tVolNoise;
  #if SHAFT_STEPS > 0
    uniform highp sampler2DShadow tSunShadow;
    uniform mat4 uSunMatrix;
    uniform float uShadowOn;
  #endif

  // Narrows [ta, tb] to where lo <= a + t * b <= hi.
  void slab(float a, float b, float lo, float hi, inout float ta, inout float tb) {
    if (abs(b) < 1e-6) { if (a < lo || a > hi) tb = -1.0; return; }
    float t0 = (lo - a) / b, t1 = (hi - a) / b;
    ta = max(ta, min(t0, t1)); tb = min(tb, max(t0, t1));
  }
  // Henyey-Greenstein, scaled so that isotropic scattering is 1.
  float hg(float mu, float g) { float d = 1.0 + g * g - 2.0 * g * mu; return (1.0 - g * g) / (d * sqrt(d)); }
  // Dust scatters mostly forward, so the beam blazes when you look toward the window,
  // but a little light comes back too, so it never vanishes when you look away.
  float dustPhase(float mu) { float p = mix(hg(mu, -0.25), hg(mu, uAniso), 0.82); return min(p, 1.0) + max(p - 1.0, 0.0) * 0.35; }
  // How much dust is in the air at p: around 1 on average. Most of the variation is
  // stretched along the sun, so the beam breaks into the long parallel streaks real
  // sunbeams have; the rest is slow puffs drifting on the room's draught.
  float dustDensity(vec3 p) {
    vec3 e1 = normalize(cross(uSunDir, vec3(1.0, 0.0, 0.0))), e2 = cross(uSunDir, e1);
    vec3 w = uWind * uTime;
    vec3 sp = vec3(dot(p, e1) * 2.2, dot(p, e2) * 2.2, dot(p, uSunDir) * 0.12) + vec3(w.x, w.z, 0.0) * 1.4;
    float streak = texture(tVolNoise, sp).r;
    float puff = texture(tVolNoise, p * 0.55 + w + vec3(0.37, 0.11, 0.73)).r;
    float n = streak * 0.7 + puff * 0.3;
    return mix(1.0, smoothstep(0.3, 0.75, n) * 2.0, uNoiseAmt);
  }
  float hazeDensity(vec3 p) {
    return mix(1.0, smoothstep(0.2, 0.8, texture(tVolNoise, p * 0.4 + uWind * uTime).r) * 2.0, uNoiseAmt * 0.6);
  }
  // Skylight from the window held in the air close to it: roughly the solid angle the
  // window fills, seen from p.
  float windowGlow(vec3 p) {
    vec2 c = vec2(0.5 * (uWin.x + uWin.y), 0.5 * (uWin.z + uWin.w));
    float A = (uWin.y - uWin.x) * (uWin.w - uWin.z);
    vec3 d = p - vec3(c, uWinZ);
    float r2 = dot(d, d), cosT = max(d.z, 0.0) * inversesqrt(r2 + 1e-4);
    return A * cosT / (3.14159 * r2 + A);
  }

  // The light the air adds along the view ray ro + rd * t, t in [0, tmax]. j in [0, 1) jitters
  // the steps; the grain pass and temporal noise hide the rest.
  vec3 airLight(vec3 ro, vec3 rd, float tmax, float j) {
    vec3 sum = vec3(0.0);
    float mu = dot(rd, uSunDir);

    // sunbeams: the window swept along the sun
    if (uShaft > 0.001 && uSunDir.z < -0.05) {
      vec2 k = uSunDir.xy / uSunDir.z;
      float ta = 0.0, tb = tmax;
      slab(ro.x + (uWinZ - ro.z) * k.x, rd.x - rd.z * k.x, uWin.x, uWin.y, ta, tb);
      slab(ro.y + (uWinZ - ro.z) * k.y, rd.y - rd.z * k.y, uWin.z, uWin.w, ta, tb);
      slab(ro.z, rd.z, uWinZ, uRoom.z, ta, tb);
      slab(ro.x, rd.x, -uRoom.x, uRoom.x, ta, tb);
      slab(ro.y, rd.y, 0.0, uRoom.y, ta, tb);
      if (tb > ta) {
        float len = tb - ta, acc = 0.0;
        #if SHAFT_STEPS > 0
          float dt = len / float(SHAFT_STEPS), tau = 0.0;
          for (int i = 0; i < SHAFT_STEPS; i++) {
            vec3 p = ro + rd * (ta + dt * (float(i) + j));
            float vis = 1.0;
            if (uShadowOn > 0.5) {
              vec4 sc = uSunMatrix * vec4(p, 1.0);
              sc.xyz /= sc.w;
              vis = texture(tSunShadow, vec3(sc.xy, sc.z - 0.0015));
            }
            float s = uSigma * dustDensity(p) * dt;
            // light scattered here, dimmed by the dusty air between here and the eye
            acc += vis * s * exp(-tau);
            tau += s;
          }
        #else
          acc = 1.0 - exp(-len * uSigma);
        #endif
        sum += uShaftCol * (uShaft * acc * dustPhase(mu));
      }
    }

    // skylight glow by the window: a short march through the front of the room only
    #ifdef GLOW_STEPS
    if (uGlow > 0.001) {
      float ta = 0.0, tb = tmax;
      slab(ro.z, rd.z, uWinZ, uWinZ + 2.2, ta, tb);
      slab(ro.x, rd.x, -uRoom.x, uRoom.x, ta, tb);
      slab(ro.y, rd.y, 0.0, uRoom.y, ta, tb);
      if (tb > ta) {
        float dt = (tb - ta) / float(GLOW_STEPS), acc = 0.0;
        for (int i = 0; i < GLOW_STEPS; i++) {
          vec3 p = ro + rd * (ta + dt * (float(i) + j));
          acc += windowGlow(p) * hazeDensity(p);
        }
        sum += uGlowCol * (uGlow * uSigma * acc * dt);
      }
    }
    #endif
    return sum;
  }
`;function M(t,o){return{uSunDir:{value:new a.Vector3(0,1,0)},uShaftCol:{value:new a.Color(1,1,1)},uRoom:{value:new a.Vector3(t.W/2,t.H,t.D/2)},uWin:{value:new a.Vector4(o.x0+.03,o.x1-.03,o.y0+.03,o.y1-.03)},uWinZ:{value:-t.D/2},uShaft:{value:0},uSigma:{value:.55},uNoiseAmt:{value:.7},uAniso:{value:.5},uGlow:{value:0},uGlowCol:{value:new a.Color(1,1,1)},uWind:{value:new a.Vector3(.012,.004,.02)},tVolNoise:{value:G()},tSunShadow:{value:null},uSunMatrix:{value:new a.Matrix4},uShadowOn:{value:0}}}const S={sigma:.55,noise:.75,glow:0,aniso:.5,glowColor:new a.Color,wind:new a.Vector3};function P(t){const o=t.cur,r=t.light,u=Math.max(o.rain,o.storm);S.sigma=.5+.55*o.fog+.3*u+.15*o.snow,S.noise=.75-.4*o.fog-.25*u,S.aniso=.5-.2*o.fog-.1*u,S.glow=(.35+.9*o.fog+.5*u+.6*o.snow+.4*r.cover)*(.15+.85*r.dayF),S.glowColor.copy(r.portalColor);const s=1+1.5*o.storm;return S.wind.set(.01*s,.005,.018*s),S}function V(t,o){if(!o){t.uShaft.value=0,t.uGlow.value=0;return}t.uSunDir.value.copy(o.dir),t.uShaftCol.value.copy(o.color),t.uShaft.value=o.strength;const r=o.air;r?(t.uSigma.value=r.sigma,t.uNoiseAmt.value=r.noise,t.uAniso.value=r.aniso,t.uGlow.value=r.glow*(o.glowGain??1),t.uGlowCol.value.copy(r.glowColor),t.uWind.value.copy(r.wind)):t.uGlow.value=0;const u=o.light&&o.light.shadow,s=!!(u&&u.map&&u.map.depthTexture);t.uShadowOn.value=s?1:0,s&&(t.tSunShadow.value=u.map.depthTexture,t.uSunMatrix.value.copy(u.matrix))}function F({WIN:t,winZ:o,count:r=700,box:u=[-1.9,2.4,.12,2.5,-2.35,1.4]}){const s=r,b=new Float32Array(s*3),W=new Float32Array(s);let c=5;const v=()=>(c=c*16807%2147483647,c/2147483647);for(let l=0;l<s;l++){const f=Math.pow(v(),1.6);b.set([u[0]+v()*(u[1]-u[0]),u[2]+v()*(u[3]-u[2]),u[4]+f*(u[5]-u[4])],l*3),W[l]=v()}const i=new a.BufferGeometry;i.setAttribute("position",new a.BufferAttribute(b,3)),i.setAttribute("aSeed",new a.BufferAttribute(W,1));const e={uTime:{value:0},uSunDir:{value:new a.Vector3(0,1,-1)},uCol:{value:new a.Color},uAmt:{value:0},uPx:{value:1},uGlowCol:{value:new a.Color},uGlow:{value:0},uWind:{value:new a.Vector3},uAniso:{value:.6},tDepth:{value:null},uRes:{value:new a.Vector2(1,1)},uWin:{value:new a.Vector4(t.x0+.04,t.x1-.04,t.y0+.04,t.y1-.04)},uWinZ:{value:o},tSunShadow:{value:null},uSunMatrix:{value:new a.Matrix4},uShadowOn:{value:0}},n=new a.Points(i,new a.ShaderMaterial({uniforms:e,transparent:!0,depthTest:!1,depthWrite:!1,blending:a.AdditiveBlending,toneMapped:!1,vertexShader:`
      attribute float aSeed;
      uniform float uTime, uWinZ, uPx, uAniso, uGlow, uShadowOn;
      uniform vec3 uSunDir, uWind; uniform vec4 uWin;
      uniform highp sampler2DShadow tSunShadow; uniform mat4 uSunMatrix;
      varying float vSun, vSky, vSize;
      float hg(float mu, float g) { float d = 1.0 + g * g - 2.0 * g * mu; return (1.0 - g * g) / (d * sqrt(d)); }
      void main() {
        vec3 p = position;
        // brownian wander, a slow fall, and the room's draught
        float t = uTime * (0.05 + aSeed * 0.05);
        p += vec3(sin(t * 3.1 + aSeed * 40.0) * 0.09, sin(t * 2.3 + aSeed * 17.0) * 0.07 - fract(t * 0.2 + aSeed) * 0.12, cos(t * 2.7 + aSeed * 29.0) * 0.09);
        p += uWind * 6.0 * sin(uTime * 0.07 + aSeed * 6.2831);
        // in the sunlit volume? the window rectangle, then the shadow map for frames and curtains
        vec2 k = uSunDir.xy / min(uSunDir.z, -0.05);
        vec2 q = p.xy + (uWinZ - p.z) * k;
        float lit = smoothstep(0.0, 0.05, q.x - uWin.x) * smoothstep(0.0, 0.05, uWin.y - q.x) * smoothstep(0.0, 0.05, q.y - uWin.z) * smoothstep(0.0, 0.05, uWin.w - q.y);
        if (uShadowOn > 0.5 && lit > 0.0) {
          vec4 sc = uSunMatrix * vec4(p, 1.0); sc.xyz /= sc.w;
          lit *= texture(tSunShadow, vec3(sc.xy, sc.z - 0.002));
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 toCam = normalize(cameraPosition - p);
        float mu = dot(-toCam, uSunDir);
        float phase = min(mix(hg(mu, -0.25), hg(mu, uAniso), 0.8), 4.0);
        // flakes tumble: they flash as a face turns to the light
        float tumble = 0.3 + 0.7 * pow(abs(sin(uTime * (0.5 + aSeed * 1.3) + aSeed * 90.0)), 3.0);
        float near = smoothstep(0.25, 0.9, -mv.z);
        vSun = lit * phase * tumble * near;
        // skylight by the window, so motes still show faintly on a grey day
        vec3 d = p - vec3(0.5 * (uWin.x + uWin.y), 0.5 * (uWin.z + uWin.w), uWinZ);
        vSky = uGlow * near * (0.5 + 0.5 * tumble) * 0.35 / (1.0 + dot(d, d) * 1.6);
        gl_Position = projectionMatrix * mv;
        vSize = uPx * (1.1 + aSeed * 1.7) * clamp(1.6 / -mv.z, 0.5, 2.4);
        gl_PointSize = vSize;
      }`,fragmentShader:`
      uniform vec3 uCol, uGlowCol; uniform float uAmt; uniform highp sampler2D tDepth; uniform vec2 uRes;
      varying float vSun, vSky, vSize;
      void main() {
        if (vSun + vSky < 0.002) discard;
        // drawn without a depth buffer: test against the room's depth by hand
        if (gl_FragCoord.z > texture(tDepth, gl_FragCoord.xy / uRes).x) discard;
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4((uCol * (uAmt * vSun) + uGlowCol * vSky) * a, 1.0);
      }`}));return n.frustumCulled=!1,n.renderOrder=950,n.userData.noAO=!0,{points:n,uniforms:e,setDepth(l,f){e.tDepth.value=l,e.uRes.value=f},setPixelScale(l){e.uPx.value=l},update(l,f,w,m,g,z,D){e.uTime.value=l,e.uSunDir.value.copy(f.sunDir),e.uCol.value.copy(f.sunColor),e.uAmt.value=f.shaft*g,e.uGlow.value=m?m.glow*z:0,m&&(e.uGlowCol.value.copy(m.glowColor),e.uWind.value.copy(m.wind),e.uAniso.value=m.aniso);const p=w&&w.shadow,y=!!(p&&p.map&&p.map.depthTexture);e.uShadowOn.value=y?1:0,y&&(e.tSunShadow.value=p.map.depthTexture,e.uSunMatrix.value.copy(p.matrix)),n.visible=!!D&&(f.shaft>.02||e.uGlow.value>.004)}}}export{k as VOLUME_PARS,P as airFromSky,V as applyVolume,F as createDust,G as volumeNoise,M as volumeUniforms};

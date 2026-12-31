import*as u from"three";const P=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`,j=`
  uniform sampler2D map; uniform float k, opacity;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a * opacity < 0.35) discard;
    vec3 c = min(t.rgb, vec3(0.97));
    gl_FragColor = vec4(c / (1.0 - c) / k, t.a * opacity);
  }
`;async function S(n,m,l){const a=new u.Group;a.name=l,a.position.fromArray(n.cam.pos),a.quaternion.fromArray(n.cam.quat);const v=new u.TextureLoader,f=[],c=Math.tan(n.cam.fov*Math.PI/360);return await Promise.all(n.layers.map(async t=>{const s=await v.loadAsync(m+t.file);s.colorSpace=u.SRGBColorSpace,s.generateMipmaps=!0,s.anisotropy=4;const e=t.dist*c,i=e*n.cam.aspect,[d,o,r,g]=t.crop,h=-i+d*2*i,y=-i+r*2*i,w=e-o*2*e,M=e-g*2*e,x=new u.ShaderMaterial({uniforms:{map:{value:s},k:{value:n.k},opacity:{value:1}},vertexShader:P,fragmentShader:j,transparent:!0,depthWrite:!0,alphaTest:.35}),p=new u.Mesh(new u.PlaneGeometry(y-h,w-M),x);p.position.set((h+y)/2,(w+M)/2,-t.dist),p.renderOrder=-Math.round(t.dist*10),p.userData.noAO=!0,p.userData.impostor=!0,p.castShadow=p.receiveShadow=!1,a.add(p),f.push(x)})),{group:a,mats:f}}async function k({parent:n,base:m="./impostor/",time:l="day"}){const a=o=>fetch(m+o).then(r=>r.ok?r.json():Promise.reject(new Error(o))),[v,f]=await Promise.all([a("door-day.json"),a(`intro-${l}.json`).catch(()=>a("intro-day.json"))]),[c,t]=await Promise.all([S(v,m,"impostorDoor"),S(f,m,"impostorIntro")]);n.add(c.group,t.group);let s=1,e=!1,i=0;const d=[...c.mats,...t.mats];return{door:c.group,intro:t.group,gone:!1,update(o){if(!this.gone){if(e){const r=performance.now();s=Math.max(0,s-(r-i)/450),i=r;for(const g of d)g.uniforms.opacity.value=s;if(s<=0){this.dispose();return}}t.group.visible=o,c.group.visible=!o}},done(){e||(e=!0,i=performance.now())},dispose(){for(const o of[c,t])o.group.removeFromParent(),o.group.traverse(r=>{r.isMesh&&r.geometry.dispose()});for(const o of d)o.uniforms.map.value.dispose(),o.dispose();d.length=0,e=!1,this.gone=!0}}}export{k as createBackImpostors};

import*as c from"three";function p(i){const n=[];i.traverse(t=>{t.isLight&&t.parent&&t.parent!==i&&n.push(t)});for(const t of n){const r=t.parent;r.remove(t),i.add(t);const a=()=>{for(let e=r;e;e=e.parent){if(!e.visible)return!1;if(e===i)return!0}return!1};let o=t.intensity;Object.defineProperty(t,"intensity",{configurable:!0,get(){return a()?o:0},set(e){o=e}}),Object.defineProperty(t,"rawIntensity",{configurable:!0,get(){return o}});const l=e=>{e.updateMatrix(),r.updateWorldMatrix(!0,!1),e.matrixWorld.multiplyMatrices(r.matrixWorld,e.matrix)};t.updateMatrixWorld=function(){l(this);for(const e of this.children)e.updateMatrixWorld(!0);this.matrixWorldNeedsUpdate=!1},t.updateWorldMatrix=function(e,s){if(l(this),s)for(const f of this.children)f.updateWorldMatrix(!1,!0)},t.userData.pinnedTo=r}return n.length}function h(){const i=c.ShaderChunk,n=i.lights_fragment_begin,t=`	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
`,r=`	#pragma unroll_loop_end
`,a=n.indexOf(t);if(a<0)return!1;const o=n.indexOf(r,a);if(o<0)return!1;const l=n.slice(a+t.length,o),e=l.lastIndexOf("}");if(e<0)return!1;const s=l.slice(0,e),f=s.indexOf("		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX");if(f<0)return!1;const u=s.indexOf(`		#endif
`,f);if(u<0)return!1;const d=s.slice(0,f)+s.slice(u+9);return/UNROLLED_LOOP_INDEX|\{|\}/.test(d)?!1:(i.lights_fragment_begin=n.slice(0,a)+`	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
`+s+`	}
`+r+`	for ( int i = NUM_POINT_LIGHT_SHADOWS; i < NUM_POINT_LIGHTS + int( min( pointLights[ 0 ].decay, 0.0 ) ); i ++ ) {
`+d+`	}
`+n.slice(o+r.length),!0)}export{h as loopPointLights,p as pinLights};

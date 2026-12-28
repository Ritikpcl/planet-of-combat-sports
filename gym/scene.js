// The gym, the fighter, the movement and the camera. No page code in here.
import * as THREE from 'three';
import { Reflector } from './lib/Reflector.js';
import { MeshoptDecoder } from './lib/meshopt_decoder.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const ENV = .62, RED = new THREE.Color('#c20f18');

export async function createScene({ canvas, load, high = true, still = false, onProgress = () => {} }) {
  await MeshoptDecoder.ready;
  // a big soft lamp: shadows are sharp where things touch and spread with distance
  if (!THREE.ShaderChunk.shadowmap_pars_fragment.includes('softLamp')) THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('float getShadow(', `
    float softLamp( sampler2D map, vec2 size, float bias, vec4 c ){ c.xyz /= c.w; c.z += bias; if( c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1. ) return 1.;
      float a = 6.2832 * fract( 52.9829 * fract( dot( gl_FragCoord.xy, vec2( .06711, .00584 ) ) ) ), n = 0., sum = 0., N = float( TAPS ), zr = 1. / ( 8. - c.z * 7. );
      for( int i = 0; i < 14; i++ ){ float k = ( float( i ) + .5 ) / 14., t = float( i ) * 2.39996; float d = unpackRGBAToDepth( texture2D( map, c.xy + vec2( cos( t ), sin( t ) ) * sqrt( k ) * .014 ) ); if( d < c.z - .0012 ){ sum += 1. / ( 8. - d * 7. ); n += 1.; } }
      float w = n < .5 ? .005 : clamp( ( zr * n - sum ) / sum * .12, .0045, .015 ), l = 0.;
      for( int i = 0; i < TAPS; i++ ){ float k = ( float( i ) + .5 ) / N, t = a + float( i ) * 2.39996; l += step( c.z - w * .3, unpackRGBAToDepth( texture2D( map, c.xy + vec2( cos( t ), sin( t ) ) * sqrt( k ) * w ) ) ); }
      return l / N; }
    float getShadowOld(`.replace(/TAPS/g, high ? 22 : 12)) .replace(/#endif\s*$/, `float getShadow( sampler2D map, vec2 size, float intensity, float bias, float radius, vec4 c ){ return mix( 1., softLamp( map, size, bias, c ), intensity ); }\n#endif`);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x060607); scene.fog = new THREE.Fog(0x0b0c0f, 7, 21);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  const aniso = Math.min(high ? 8 : 4, renderer.capabilities.getMaxAnisotropy());
  const tex = async (n, srgb = true, wrap = false) => { const t = await load.texture(n); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t; };

  // ---- packed meshes
  async function meshes(name) {
    const [man, buf] = await Promise.all([load.json(name + '.json'), load.bytes(name + '.bin')]), src = new Uint8Array(buf), out = {};
    for (const [k, o] of Object.entries(man)) {
      const g = new THREE.BufferGeometry(), at = a => { const t = new Uint8Array(o.nv * a.st); MeshoptDecoder.decodeVertexBuffer(t, o.nv, a.st, src.subarray(a.o, a.o + a.l)); return t; };
      const q = new Uint16Array(at(o.a.p).buffer), p = new Float32Array(o.nv * 3); for (let i = 0; i < o.nv; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] = q[i * 4 + c] / 65535 * o.ext + o.min[c];
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      if (o.a.n) g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(at(o.a.n).buffer), 4, true));
      if (o.a.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(at(o.a.uv).buffer), 2, true));
      if (o.a.bi) { g.setAttribute('bi', new THREE.BufferAttribute(at(o.a.bi), 4)); g.setAttribute('bw', new THREE.BufferAttribute(at(o.a.bw), 4, true)); }
      if (o.a.c) g.setAttribute('tone', new THREE.BufferAttribute(at(o.a.c), 4, true));
      const ix = new Uint32Array(o.ni); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(ix.buffer), o.ni, 4, src.subarray(o.i.o, o.i.o + o.i.l)); g.setIndex(new THREE.BufferAttribute(ix, 1));
      out[k] = { g, mat: o.mat };
    }
    return out;
  }
  const [gym, core, rig, movesBuf, envBuf, roomT, bagT, floorT, glowT, logoT, skinC, skinN, skinR, headC, headN, headR, grain, words] = await Promise.all([
    meshes('gym'), meshes('fighter'), load.json('rig.json'), load.bytes('moves.bin'), load.bytes('env.bin'), tex('room.webp'), tex('bags.webp'), tex('floor.webp'), tex('glow.webp'), tex('logo.jpg'),
    tex(high ? 'skin_c.webp' : 'skin_c_s.webp'), tex(high ? 'skin_n.webp' : 'skin_n_s.webp', false), tex(high ? 'skin_r.webp' : 'skin_r_s.webp', false), tex(high ? 'head_c.webp' : 'head_c_s.webp'), tex(high ? 'head_n.webp' : 'head_n_s.webp', false), tex(high ? 'head_r.webp' : 'head_r_s.webp', false), tex('grain.webp', false, true), meshes('words')]);
  onProgress(.9);

  // ---- light from a picture of this same room
  const eb = new Uint8Array(envBuf), ew = 256, eh = 128, ef = new Float32Array(ew * eh * 4);
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) { const s = ((eh - 1 - y) * ew + (x + ew / 4) % ew) * 4, d = (y * ew + x) * 4, m = 2 ** (eb[s + 3] - 128) / 255; for (let c = 0; c < 3; c++) ef[d + c] = eb[s + c] * m; ef[d + 3] = 1; }
  const eq = new THREE.DataTexture(ef, ew, eh, THREE.RGBAFormat, THREE.FloatType); eq.mapping = THREE.EquirectangularReflectionMapping; eq.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(eq).texture; scene.environmentIntensity = ENV; pm.dispose(); eq.dispose();

  // ---- the room: its light was worked out ahead of time
  const baked = (t, k = 1) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });
  const LIT = 2.5, FLOOR = 4.4, wall = new THREE.Mesh(gym.room.g, baked(roomT, LIT)); scene.add(wall);
  // concrete up close: grain, pores and panel joints are drawn at screen sharpness, over the soft baked light
  wall.material.onBeforeCompile = s => { s.uniforms.grain = { value: grain }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform sampler2D grain;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 n = abs( normalize( cross( dFdx( vP ), dFdy( vP ) ) ) ); vec2 p = n.x > .7 ? vP.zy : n.y > .7 ? vP.xz : vP.xy; vec3 c = diffuseColor.rgb; float grey = 1. - smoothstep( .15, .4, ( max( c.r, max( c.g, c.b ) ) - min( c.r, min( c.g, c.b ) ) ) / ( max( c.r, max( c.g, c.b ) ) + .004 ) );
        float a = texture2D( grain, p * .21 ).b, b = texture2D( grain, p * .83 + .37 ).b, d = texture2D( grain, p * 3.1 ).b, hole = smoothstep( .80, .90, texture2D( grain, p * 1.35 + .61 ).b * .6 + texture2D( grain, p * 5.3 ).b * .4 );
        float k = ( .72 + .56 * a ) * ( .80 + .40 * b ) * ( .86 + .28 * d ) * ( 1. - .45 * hole ); diffuseColor.rgb *= mix( 1. , k, .25 + .75 * grey ); }`); };
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 9.4), fog: false }); 
  { const p = gym.led.g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const red = Math.abs(p.getX(i)) > 7; const k = p.getY(i) < 3.7 && !red ? .055 : 1; c[i * 3] = k; c[i * 3 + 1] = red ? .03 : k; c[i * 3 + 2] = red ? .03 : k; } gym.led.g.setAttribute('color', new THREE.BufferAttribute(c, 3)); ledMat.vertexColors = true; }
  const led = new THREE.Mesh(gym.led.g, ledMat); scene.add(led);
  scene.add(new THREE.Mesh(gym.wire.g, new THREE.MeshBasicMaterial({ color: new THREE.Color(.075, .076, .08), side: THREE.DoubleSide })));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.2), new THREE.MeshBasicMaterial({ map: glowT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .8, fog: false })); glow.rotation.x = Math.PI / 2; glow.position.set(0, 3.93, 0); scene.add(glow);
  // the academy's logo, a board on the back wall: beside the fighter in the first view, over him in the later ones
  const screen = {};
  const sign = new THREE.Group(), SIGN = { x: 0, y: 2.98, s: 1 }, signHome = { ...SIGN }, SIGN_OUT = { x: -2.2, y: 2.98, s: 1 }, SIGN_LOW = { x: 0, y: 1.45, s: .9 }; {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.556), new THREE.MeshBasicMaterial({ map: logoT, color: new THREE.Color(1.5, 1.5, 1.5), fog: false })), frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.636, .09), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: .45, metalness: .4 }));
    logo.position.z = .001; frame.position.z = -.046; sign.add(frame, logo); sign.position.z = -6.05; scene.add(sign);
    // the board is a screen too: it can play a short film between showings of the logo
    let film = null, pic = null, card = null, st = 'logo', t = 0, hold = 5, auto = false, turn = 0, since = 0; const c0 = 1.5;
    const back = () => { turn++; st = 'in'; t = 0; if (pic) pic.visible = false; if (card) card.visible = false; logo.visible = true; };
    // some browsers refuse to start a film until a tap; then the logo stays and the page is told
    const run = () => { const me = ++turn; st = 'wait'; t = 0; film.currentTime = 0; film.play().then(() => { if (me !== turn) return; st = 'film'; t = 0; logo.visible = false; pic.visible = true; screen.playing?.(); }).catch(() => { if (me !== turn) return; back(); auto = false; screen.blocked?.(); }); };
    screen.load = v => { film = v; const T = new THREE.VideoTexture(v); T.colorSpace = THREE.SRGBColorSpace; pic = new THREE.Mesh(logo.geometry, new THREE.MeshBasicMaterial({ map: T, toneMapped: false, fog: false, color: new THREE.Color(.92, .92, .92) })); pic.position.z = .002; pic.visible = false; sign.add(pic); v.addEventListener('ended', () => { if (st !== 'film') return; if (!card) return back(); st = 'card'; t = 0; since = performance.now(); card.material.opacity = 0; card.visible = true; screen.slide?.(true); }); };
    // a last slide after the film, drawn by the page; it stays while someone is on its link
    screen.card = canvas => { const T = new THREE.CanvasTexture(canvas); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = aniso; card = new THREE.Mesh(logo.geometry, new THREE.MeshBasicMaterial({ map: T, toneMapped: false, fog: false, transparent: true })); card.position.z = .004; card.visible = false; sign.add(card); };
    // off: the logo stays. on: the film plays between showings of the logo, straight away when a visitor asks
    screen.auto = (on, now) => { auto = on; if (!on) { film?.pause(); if (st === 'card') screen.slide?.(false); if (st !== 'logo' && st !== 'in') back(); } else if (now) { if (film) run(); else hold = 0; } };
    screen.pause = () => { if (st === 'film') film.pause(); };
    screen.tick = dt => { t += dt;
      if (st === 'logo') { if (auto && film && t > hold) { st = 'out'; t = 0; } }
      else if (st === 'out') { logo.material.color.setScalar(c0 * Math.max(0, 1 - t / .35)); if (t > .4) run(); }
      else if (st === 'film') { if (film.paused && !film.ended) { t = 0; film.play().catch(() => {}); } else if (t > 40) back(); }
      else if (st === 'card') { const on = (performance.now() - since) / 1000; card.material.opacity = Math.min(1, on / .15); if (on > .15) pic.visible = false; if (on > 2 && (on > 12 || !screen.stay?.())) { screen.slide?.(false); back(); } }
      else if (st === 'in') { logo.material.color.setScalar(c0 * Math.min(1, t / .4)); if (t > .4) { st = 'logo'; t = 0; hold = 6; } } };
    // where the screen is in the picture, from 0 to 1, or nothing when it's behind the camera
    const corner = new THREE.Vector3();
    screen.rect = () => { let l = 9, r = -9, top = 9, b = -9; sign.updateWorldMatrix(true, false); for (const [x, y] of [[-1, -.82], [1, -.82], [-1, .82], [1, .82]]) { corner.set(x, y, 0).applyMatrix4(sign.matrixWorld).project(camera); if (corner.z > 1) return null; l = Math.min(l, corner.x); r = Math.max(r, corner.x); top = Math.min(top, -corner.y); b = Math.max(b, -corner.y); } return { l: l / 2 + .5, r: r / 2 + .5, t: top / 2 + .5, b: b / 2 + .5 }; }; }
  // heavy bags hang and sway a little
  const time = { value: 0 }, BAGS = [[-3, -2.9], [-1.45, -4], [1.5, -4], [3.15, -3.1], [4.7, -1.7], [-4.2, 0]];
  { const g = gym.bags.g, p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { let b = 0, bd = 9; BAGS.forEach(([x, z], k) => { const d = Math.hypot(p.getX(i) - x, p.getZ(i) - z); if (d < bd) { bd = d; b = k; } }); a.set([BAGS[b][0], BAGS[b][1], b], i * 3); } g.setAttribute('pivot', new THREE.BufferAttribute(a, 3));
    const m = baked(bagT, LIT); m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pivot; uniform float uT;').replace('#include <begin_vertex>', `vec3 transformed = position; { float a = sin( uT * 1.25 + pivot.z * 1.7 ) * .012, b = cos( uT * 1.05 + pivot.z * 2.3 ) * .010, h = 4.14 - position.y; transformed.x += a * h; transformed.z += b * h; }`); };
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o); }

  // ---- polished floor: baked light, live reflection, live shadow
  const floor = new Reflector(new THREE.PlaneGeometry(14.4, 12.4), { textureWidth: 512, textureHeight: 512, clipBias: .002, multisample: high ? 4 : 0, shader: {
    name: 'floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, map: { value: null }, grain: { value: null }, uPx: { value: new THREE.Vector2(1 / 512, 1 / 512) }, uLit: { value: FLOOR } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vR; varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vR = textureMatrix * vec4( position, 1. ); vW = ( modelMatrix * vec4( position, 1. ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
    fragmentShader: `uniform sampler2D tDiffuse, map, grain; uniform vec2 uPx; uniform float uLit; varying vec4 vR; varying vec2 vUv; varying vec3 vW;
      void main(){ vec3 base = texture2D( map, vUv ).rgb * uLit; vec3 g = texture2D( grain, vW.xz * 1.7 ).rgb, g2 = texture2D( grain, vW.xz * .31 ).rgb; base *= .82 + .36 * g.b;
        vec3 V = normalize( cameraPosition - vW ); float fr = .055 + .75 * pow( 1. - max( V.y, 0. ), 4. ); vec2 uv = vR.xy / vR.w; uv += ( g.rg - .5 ) * .006;
        float d = clamp( length( cameraPosition - vW ) * .22, .4, 1.6 ); vec3 r = vec3( 0. ); float w = 0.;
        for( int i = -3; i <= 3; i++ ) for( int j = -1; j <= 1; j++ ){ float k = exp( - float( i * i ) * .16 - float( j * j ) * .5 ); r += min( texture2D( tDiffuse, uv + vec2( float( j ) * 1.6, float( i ) * 3.2 ) * uPx * d ).rgb, vec3( 6. ) ) * k; w += k; }
        gl_FragColor = vec4( base + r / w * fr * ( .55 + .6 * g2.b ), 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` } });
  floor.rotation.x = -Math.PI / 2; floor.material.uniforms.map.value = floorT; floor.material.uniforms.grain.value = grain; scene.add(floor);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: .62 })); shade.rotation.x = -Math.PI / 2; shade.position.y = .003; shade.receiveShadow = true; scene.add(shade);
  const blobT = (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n - 31.5, (i / n | 0) - 31.5) / 32; d[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 2; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const blobs = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, opacity: .8 })); b.rotation.x = -Math.PI / 2; b.position.y = .005; scene.add(b); return b; });

  // ---- lamps for the fighter
  const spot = (x, y, z, c, i, ang, sh) => { const s = new THREE.SpotLight(c, i, 0, ang, .7, 2); s.position.set(x, y, z); s.target.position.set(0, 1.0, 0); if (sh) { s.castShadow = true; s.shadow.mapSize.set(high ? 1536 : 768, high ? 1536 : 768); s.shadow.camera.near = 1; s.shadow.camera.far = 8; s.shadow.bias = -.0006; s.shadow.normalBias = .012; s.shadow.radius = 5; } scene.add(s, s.target); return s; };
  const key = spot(1.5, 3.9, 2.4, 0xfff4e8, 78, .5, true), rimL = spot(-3.0, 2.5, -2.6, 0xe9f1ff, 95, .5), rimR = spot(3.0, 2.3, -2.4, 0xff2b22, 46, .5), fill = spot(-2.4, 1.5, 3.6, 0xdfe8ff, 9, .5), lamps = [key, rimL, rimR, fill], power = lamps.map(l => l.intensity);

  // ---- the fighter
  const nb = rig.bones.length, uQ = { value: Array.from({ length: nb }, () => new THREE.Vector4(0, 0, 0, 1)) }, uD = { value: Array.from({ length: nb }, () => new THREE.Vector4()) };
  const SKIN = `
    attribute vec4 bi; attribute vec4 bw; attribute vec4 tone; uniform vec4 uQ[${nb}]; uniform vec4 uD[${nb}]; varying vec3 vRest; varying vec4 vTone; vec4 sQ, sD;
    void bend(){ ivec4 b = ivec4( bi + .5 ); vec4 q0 = uQ[ b.x ]; sQ = q0 * bw.x; sD = uD[ b.x ] * bw.x;
      #define ONE( K ) { vec4 q = uQ[ b.K ]; float s = dot( q, q0 ) < 0. ? - bw.K : bw.K; sQ += q * s; sD += uD[ b.K ] * s; }
      ONE( y ) ONE( z ) ONE( w ) float l = 1. / length( sQ ); sQ *= l; sD *= l; }
    vec3 turn( vec3 v ){ return v + 2. * cross( sQ.xyz, cross( sQ.xyz, v ) + sQ.w * v ); }
    vec3 place( vec3 v ){ return turn( v ) + 2. * ( sQ.w * sD.xyz - sD.w * sQ.xyz + cross( sQ.xyz, sD.xyz ) ); }`;
  const patchV = s => { s.uniforms.uQ = uQ; s.uniforms.uD = uD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <beginnormal_vertex>', 'bend(); vRest = position; vTone = tone; vec3 objectNormal = turn( normal );').replace('#include <begin_vertex>', (/beginnormal/.test(s.vertexShader) ? '' : 'bend();') + 'vec3 transformed = place( position );'); };
  const depthM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depthM.onBeforeCompile = s => { s.uniforms.uQ = uQ; s.uniforms.uD = uD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <begin_vertex>', 'bend(); vec3 transformed = place( position );'); };
  const HEADF = 'varying vec3 vRest; varying vec4 vTone; uniform sampler2D grain;\nvec3 tri( vec3 p, vec3 n ){ vec3 w = pow( abs( n ), vec3( 4. ) ); w /= w.x + w.y + w.z; return texture2D( grain, p.zy ).rgb * w.x + texture2D( grain, p.xz ).rgb * w.y + texture2D( grain, p.xy ).rgb * w.z; }\nvec3 bumpBy( vec3 N, float h, float k ){ vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), a = cross( sy, N ), b = cross( N, sx ); float det = dot( sx, a ); vec3 g = sign( det ) * ( dFdx( h ) * a + dFdy( h ) * b ); return normalize( abs( det ) * N - k * g ); }';
  const cloth = (kind, o) => { const m = new THREE.MeshPhysicalMaterial(o); m.onBeforeCompile = s => { patchV(s); s.uniforms.grain = { value: grain }; let col = '', nor = '', rough = '';
      if (kind === 'leather') { col = `float w = smoothstep( .75, .76, vTone.x ), k = smoothstep( .25, .26, vTone.x ) - w; diffuseColor.rgb = vec3( ${RED.r.toFixed(4)}, ${RED.g.toFixed(4)}, ${RED.b.toFixed(4)} ) * ( 1. - w - k ) + vec3( .014 ) * k + vec3( .62, .61, .59 ) * w; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ${RED.r.toFixed(4)}, ${RED.g.toFixed(4)}, ${RED.b.toFixed(4)} ), smoothstep( .4, .6, vTone.y ) );`; nor = 'float gh = tri( vRest * 11., normalize( vRest * 0. + normal ) ).r; normal = bumpBy( normal, gh, .00028 );'; rough = 'roughnessFactor *= .82 + .5 * tri( vRest * 3., normalize( vNormal ) ).b;'; }
      if (kind === 'cloth') { col = `float t = vTone.x; float r = max( 1. - smoothstep( .118, .121, t ), smoothstep( .955, .958, t ) ); r = max( r, smoothstep( .48, .52, vTone.y ) * step( .12, t ) ); float ln = smoothstep( .118, .121, t ) * ( 1. - smoothstep( .130, .133, t ) ); diffuseColor.rgb = mix( mix( vec3( .013, .013, .015 ), vec3( ${RED.r.toFixed(4)}, ${RED.g.toFixed(4)}, ${RED.b.toFixed(4)} ) * .9, r ), vec3( .6 ), ln );`; col += ' vec3 wv = tri( vRest * 22., normalize( cross( dFdx( vRest ), dFdy( vRest ) ) ) ); diffuseColor.rgb *= .72 + .56 * wv.g;'; }
      if (kind === 'wrap') nor = 'float gh = tri( vRest * 30., normal ).g; normal = bumpBy( normal, gh, .001 );';
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEADF).replace('#include <map_fragment>', col).replace('#include <normal_fragment_maps>', nor).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough); }; m.customProgramCacheKey = () => kind; return m; };
  // light spreads a little under the skin, so edges of shadow turn warm
  const UNDER = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color; { float w = dot( geometryNormal, directLight.direction ); reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( .22, .075, .042 ) * .318 * smoothstep( -.42, .12, w ) * ( 1. - smoothstep( .08, .6, w ) ); }');
  const skin = (kind, o) => { const m = new THREE.MeshPhysicalMaterial({ roughness: 1, ...o }), head = kind === 'head';
    m.onBeforeCompile = s => { patchV(s); s.uniforms.grain = { value: grain }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEADF).replace('#include <lights_physical_pars_fragment>', UNDER);
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 rn = normalize( cross( dFdx( vRest ), dFdy( vRest ) ) ), big = tri( vRest * 2.3, rn ), mid = tri( vRest * 7.5, rn ), pore = tri( vRest * 19., rn ); float bodyK = ${head ? '0.' : '1.'};
        float red = ( big.b - .5 ) * .7 + ( mid.b - .5 ) * .8; diffuseColor.rgb *= mix( vec3( 1. ), vec3( 1. + red * .20, 1. - red * .22, 1. - red * .26 ) * ( .92 + .16 * mid.b ) * ( .91 + .13 * pore.r ), bodyK );`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix( roughnessFactor, clamp( roughnessFactor * 1.08 + ( .6 - pore.r ) * .22 + ( mid.b - .5 ) * .26, .30, .8 ), bodyK );`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = bumpBy( normal, pore.r, ${head ? '.00018' : '.00042'} );`);
      if (head) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a = vTone.x;'); }; m.customProgramCacheKey = () => kind; return m; };
  const skinM = skin('skin', { map: skinC, normalMap: skinN, roughnessMap: skinR, normalScale: new THREE.Vector2(.95, .95), specularIntensity: .62 });
  const headM = skin('head', { map: headC, normalMap: headN, roughnessMap: headR, normalScale: new THREE.Vector2(1, 1), specularIntensity: .6, transparent: true });
  const mats = { skin: skinM, leather: cloth('leather', { roughness: .40, clearcoat: .5, clearcoatRoughness: .26 }), cloth: cloth('cloth', { roughness: .88, specularIntensity: .3, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color(.10, .10, .11), side: THREE.DoubleSide }), wrap: cloth('wrap', { color: 0xb9b4aa, roughness: .9 }), head: headM };
  const man = new THREE.Group(); man.position.y = -rig.floor; scene.add(man);
  const bits = {}, addParts = P => { for (const [k, o] of Object.entries(P)) { const n = o.g.attributes.position.count; if (!o.g.attributes.tone) o.g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); const m = new THREE.Mesh(o.g, mats[o.mat]); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depthM; m.renderOrder = o.mat === 'head' ? 1 : 0; man.add(m); bits[k] = m; } };
  addParts(core);
  const KITS = { box: ['glove'], mma: ['fist', 'mma'], silat: ['open', 'wrap'] }; let kit = 'box', extras = null;
  const showKit = () => { for (const [k, l] of Object.entries(KITS)) for (const n of l) for (const s of 'LR') if (bits[n + s]) bits[n + s].visible = k === kit; };
  const more = () => extras ||= meshes('extras').then(P => { addParts(P); showKit(); });
  showKit();

  // ---- movement
  const mv = new Int16Array(movesBuf), qv = Array.from({ length: nb }, () => new THREE.Quaternion()), R = qv.map(() => new THREE.Quaternion()), P = qv.map(() => new THREE.Vector3()), H = rig.head.map(h => new THREE.Vector3(...h));
  const a = new THREE.Quaternion(), b = new THREE.Quaternion(), v = new THREE.Vector3(), root = new THREE.Vector3(), r2 = new THREE.Vector3(), ax = new THREE.Vector3();
  const B = Object.fromEntries(rig.bones.map((n, i) => [n, i]));
  const read = (c, t, i, out) => { const f = t * 30, n = c.n, i0 = c.loop ? Math.floor(f) % n : Math.min(n - 1, Math.floor(f)), i1 = c.loop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1), o = c.q + i * 4; out.set(mv[o + i0 * nb * 4 + 1], mv[o + i0 * nb * 4 + 2], mv[o + i0 * nb * 4 + 3], mv[o + i0 * nb * 4]).normalize(); b.set(mv[o + i1 * nb * 4 + 1], mv[o + i1 * nb * 4 + 2], mv[o + i1 * nb * 4 + 3], mv[o + i1 * nb * 4]).normalize(); return out.slerp(b, f - Math.floor(f)); };
  const readR = (c, t, out) => { const f = t * 30, n = c.n, i0 = c.loop ? Math.floor(f) % n : Math.min(n - 1, Math.floor(f)), i1 = c.loop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1), k = f - Math.floor(f), o = c.r; return out.set(mix(mv[o + i0 * 3], mv[o + i1 * 3], k), mix(mv[o + i0 * 3 + 1], mv[o + i1 * 3 + 1], k), mix(mv[o + i0 * 3 + 2], mv[o + i1 * 3 + 2], k)).multiplyScalar(1 / 20000); };
  const len = c => (c.loop ? c.n : c.n - 1) / 30;
  let cur = { c: rig.clips.idle, t: 0, n: 'idle' }, old = null, fade = 1, fadeT = .3, base = 'idle', wait = 2.4; const qa = new THREE.Quaternion(), look = { x: 0, y: 0, tx: 0, ty: 0 };
  function play(n, f = .22) { if (!rig.clips[n]) return; old = cur; cur = { c: rig.clips[n], t: 0, n }; fade = 0; fadeT = f; }
  const UP = new THREE.Vector3(0, 1, 0), RT = new THREE.Vector3(1, 0, 0);
  function pose(dt) {
    cur.t += dt; if (old) old.t += dt; fade = Math.min(1, fade + dt / fadeT); if (fade >= 1) old = null;
    if (!cur.c.loop && cur.t > len(cur.c) - .12) play(base, .24);
    const k = smooth(fade); readR(cur.c, cur.t, root); if (old) root.lerp(readR(old.c, old.t, r2), 1 - k);
    look.x = damp(look.x, look.tx, 5, dt); look.y = damp(look.y, look.ty, 5, dt); const br = Math.sin(time.value * 1.9) * .016;
    for (let i = 0; i < nb; i++) {
      read(cur.c, cur.t, i, qv[i]); if (old) { read(old.c, old.t, i, qa); qa.slerp(qv[i], k); qv[i].copy(qa); }
      const p = rig.parent[i]; if (p < 0) { R[i].copy(qv[i]); P[i].copy(root); } else { R[i].copy(R[p]).multiply(qv[i]); P[i].copy(H[i]).sub(H[p]).applyQuaternion(R[p]).add(P[p]); }
      if (i === B.spine02) R[i].multiply(a.setFromAxisAngle(RT, -br));
      if (i === B.neck02 || i === B.head) R[i].premultiply(a.setFromAxisAngle(UP, look.x * .5)).premultiply(a.setFromAxisAngle(RT, look.y * .5));
    }
    for (let i = 0; i < nb; i++) { const q = R[i]; v.copy(H[i]).applyQuaternion(q); v.subVectors(P[i], v); uQ.value[i].set(q.x, q.y, q.z, q.w); const { x, y, z } = v; uD.value[i].set(.5 * (x * q.w + y * q.z - z * q.y), .5 * (y * q.w + z * q.x - x * q.z), .5 * (z * q.w + x * q.y - y * q.x), -.5 * (x * q.x + y * q.y + z * q.z)); }
    ['foot.L', 'foot.R'].forEach((f, i) => { const p = P[B[f]], y = p.y - rig.floor; blobs[i].position.x = p.x; blobs[i].position.z = p.z + .06; blobs[i].material.opacity = .85 * clamp(1.35 - y * 5, 0, 1); });
  }

  // ---- the name, standing in the gym as cut letters
  const sign3 = new THREE.Group(), face = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }); face.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = ( modelMatrix * vec4( position, 1. ) ).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3( 1., .97, .95 ) * ( .05 + .62 * smoothstep( .5, -3.0, vL.x ) ) * mix( .45, 1., smoothstep( .7, 2.2, vL.y ) );'); }; const edge = new THREE.MeshStandardMaterial({ color: 0xa30d15, emissive: 0x6a0509, emissiveIntensity: .8, roughness: .35, metalness: .2 });
  const wl = {}; for (const [k, o] of Object.entries(words)) { const n = k.replace('_s', ''), g = o.g; const m = new THREE.Mesh(g, k.endsWith('_s') ? edge : face); (wl[n] ||= new THREE.Group()).add(m); }
  { const f = wl.SPORTS.children.find(m => m.material === face), c = new THREE.Mesh(f.geometry, face); c.position.set(.004, -.002, -.0007); wl.SPORTS.add(c); }  // hides hairline gaps where strokes meet
  Object.values(wl).forEach(g => sign3.add(g)); scene.add(sign3);

  // ---- camera: one path through the gym, steered by the scroll
  let W = 1, Hh = 1, tall = false, flash = 0, prog = 0, want = 0, yaw = 0, yawT = 0, pit = 0, pitT = 0, view = 'home', px = 0, py = 0, nameX = 0;
  // [azimuth, height, distance, look x, look y, look z, lens]
  const WIDE = { home: [.10, .78, 4.0, -.66, 1.10, 0, 30], schedule: [-.62, 1.25, 4.5, .92, 1.06, 0, 30], fees: [.22, .85, 5.0, -.98, .98, 0, 30], join: [.95, 1.75, 5.6, 1.35, 1.05, 0, 30], contact: [0, 1.15, 5.5, 0, 1.75, -1.2, 38] };
  const TALL = { home: [.08, .80, 4.7, .19, .92, 0, 34], schedule: [-.55, 1.15, 5.6, 0, .55, 0, 34], fees: [.02, .85, 6.0, .04, .50, 0, 34], join: [.8, 1.6, 6.2, 0, .5, 0, 34], contact: [0, 1.1, 5.7, 0, 1.45, -1.2, 42] };
  const ORDER = ['home', 'schedule', 'fees', 'join', 'contact'], K = new Array(7).fill(0);
  function moveCam(dt) {
    prog = still ? want : damp(prog, want, 5.5, dt); yaw = damp(yaw, yawT, 7, dt); pit = damp(pit, pitT, 7, dt); px = damp(px, look.tx, 3, dt); py = damp(py, look.ty, 3, dt);
    const T = tall ? TALL : WIDE, i = clamp(Math.floor(prog), 0, ORDER.length - 2), t = smooth(prog - i), A = T[ORDER[i]], C = T[ORDER[i + 1]]; for (let j = 0; j < 7; j++) K[j] = mix(A[j], C[j], t);
    const wide = tall ? 1 : clamp(1.62 / (W / Hh), 1, 1.35), az = K[0] + yaw + px * .05 + (still ? 0 : Math.sin(time.value * .22) * .025), d = K[2] * wide, y = K[1] + pit + py * .06;
    // the look point stays beside the fighter as the camera goes round him
    const c = Math.cos(az), s = Math.sin(az), lx = K[3] * c + K[5] * s, lz = -K[3] * s + K[5] * c;
    camera.position.set(s * d + lx * .35, clamp(y, .28, 3.1), c * d + lz * .35); camera.lookAt(lx, K[4], lz); if (camera.fov !== K[6]) { camera.fov = K[6]; camera.updateProjectionMatrix(); }
    // on a phone the name fills the width, so it drifts along with the view instead of out of it
    if (tall) sign3.position.x = nameX - 1.35 * Math.sin(clamp(az - K[0], -.14, .14)) * (1 - Math.min(1, prog));
    sign3.visible = prog < .97; const SP = tall ? [signHome, signHome, signHome, SIGN, SIGN] : [signHome, SIGN_OUT, SIGN, SIGN_LOW, SIGN], S0 = SP[i], S1 = SP[i + 1]; sign.position.x = mix(S0.x, S1.x, t); sign.position.y = mix(S0.y, S1.y, t); sign.scale.setScalar(mix(S0.s, S1.s, t));
  }
  // Stand the letters where the page leaves room for them, with the fighter beside or below, never in front.
  let room = { top: .1, bottom: .6 }; const ray = new THREE.Vector3(), SPAN = 2.775, CAP = .46;
  const atPlane = (nx, ny, z) => { ray.set(nx, ny, .5).unproject(camera).sub(camera.position); const t = (z - camera.position.z) / ray.z; return ray.multiplyScalar(t).add(camera.position); };
  function aim() { const q = [prog, want, yaw, pit, px, py]; prog = want = yaw = pit = px = py = 0; const t = time.value; time.value = 0; moveCam(0); [prog, want, yaw, pit, px, py] = q; time.value = t; camera.updateMatrixWorld(); }
  function layout() {
    const C = wl.COMBAT, O = wl.SPORTS, N = wl.PLANET, Z = tall ? -1.35 : -1.55, T = TALL.home, asp = W / Hh, lines = 2.62; WIDE.home[3] = -.66; T[4] = .92; T[2] = 4.7;
    if (!tall) { const half = Math.tan(Math.PI / 12) * WIDE.home[2] * clamp(1.62 / asp, 1, 1.35) * asp; WIDE.home[3] = -.52 * half; }
    else if (asp > .62) T[2] = 5.3;
    sign3.rotation.y = tall ? .02 : .09; aim();
    const yTop = 1 - 2 * room.top;
    const place = () => {
      const l = atPlane(tall ? -.92 : Math.max(room.left ?? -.915, -1.8 / asp), yTop, Z), x0 = l.x, y0 = l.y, x1 = atPlane(tall ? .92 : .235, yTop, Z).x, y1 = atPlane(0, 1 - 2 * room.bottom, Z).y;
      let s = (x1 - x0) / SPAN; if (!tall) s = Math.min(s, (y0 - y1) / (CAP * lines)); const w = s * SPAN;
      nameX = x0 + w / 2 + (tall ? (x1 - x0 - w) / 2 : 0); sign3.position.set(nameX, y0 - CAP * lines * s, Z);
      [C, O, N].forEach(g => g.scale.setScalar(s)); N.scale.setScalar(s * .38); O.position.set(0, 0, 0); C.position.set(0, CAP * 1.09 * s, 0); N.position.set(tall ? 0 : -w / 2 + .38 * s * 7.77 * CAP / 2, CAP * 2.20 * s, 0); return s; };
    place();
    if (tall) for (let i = 0; i < 6; i++) { // lower him until his head clears the last line
      const foot = ray.set(sign3.position.x, sign3.position.y, Z).project(camera).y, head = ray.set(-.1, 1.70, .1).project(camera).y; T[4] = clamp(T[4] + (head - foot + .012) * T[2] * Math.tan(T[6] * Math.PI / 360), .8, 1.3); aim(); place(); }
    // the logo goes in the clear wall beside his head, under the header or the name
    const at = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [v.x, v.y]; };
    const x0 = tall ? at(.41, 1.3, .2)[0] : at(.10, 1.7, .1)[0] + .02, x1 = tall ? (asp > .5 ? .88 : .96) : .95, y1 = tall ? at(sign3.position.x, sign3.position.y, Z)[1] - .035 : 1 - 2 * room.top, y0 = tall ? -1 : at(.36, 1.5, .3)[1];
    const w = Math.min((x1 - x0) * W, (y1 - y0) * Hh * 1.222) / 2, h = w / 1.222, l = atPlane(-1, 0, -6.05).x, m = atPlane(1, 0, -6.05).x; signHome.s = w / W * (m - l) / 2.0;
    const c = atPlane((x0 + x1) / 2, y1 - h / Hh, -6.05); signHome.x = c.x; signHome.y = c.y; moveCam(0);
  }
  function resize(w, h, dpr, r) { if (r) room = r; W = w; Hh = h; tall = w / h < .95; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); const rw = Math.round(w * dpr * (high ? .6 : .4)), rh = Math.round(h * dpr * (high ? .6 : .4)); floor.getRenderTarget().setSize(rw, rh); floor.material.uniforms.uPx.value.set(1 / rw, 1 / rh * 1); floor.material.uniforms.uPx.value.multiplyScalar(rh / 480); layout(); }

  // fine dust in the light
  const dust = (() => { const n = high ? 260 : 110, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(Math.random() - .5) * 7, Math.random() * 3.4, (Math.random() - .6) * 6], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.PointsMaterial({ map: blobT.clone(), color: 0xffffff, size: .014, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending }); m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + vec3( sin( uT * .16 + position.y * 5. ) * .22, mod( uT * .018 + position.y, 3.4 ) - position.y, cos( uT * .13 + position.x * 4. ) * .22 );'); s.fragmentShader = s.fragmentShader.replace('#include <map_particle_fragment>', 'diffuseColor.a *= texture2D( map, gl_PointCoord ).a;'); }; const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); return o; })();

  let next = null;
  function update(dt) {
    screen.tick(dt); dt = Math.min(dt, .08); time.value += dt;
    // when he changes sport the lights cut out for a moment
    if (flash > 0) { flash -= dt; if (next && flash < .24) { kit = next.kit; showKit(); base = next.base; play(next.clip, .001); if (next.at) cur.t = next.at; next = null; wait = next?.wait || 3.2; } }
    const f = flash > 0 ? (flash > .24 ? smooth((flash - .24) / .16) * .0 + .04 : (Math.sin(flash * 90) > 0 ? .9 : .35)) : 1; lamps.forEach((l, i) => { l.intensity = power[i] * f; }); scene.environmentIntensity = ENV * mix(.25, 1, f); ledMat.color.setRGB(9 * f, 9 * f, 9.4 * f); glow.material.opacity = .8 * f; const w = LIT * mix(.3, 1, f); wall.material.color.setRGB(w, w, w); floor.material.uniforms.uLit.value = w * FLOOR / LIT;
    if (cur.n === 'idle' && !still && !flash.toFixed) wait -= dt; else if (cur.n === 'idle' && !still) { wait -= dt; if (wait <= 0) { play(Math.random() < .68 ? 'combo' : 'kick', .16); wait = 3 + Math.random() * 2.5; } }
    pose(still ? 0 : dt); moveCam(dt);
  }
  const render = () => renderer.render(scene, camera);
  const STYLE = { Kickboxing: { kit: 'box', base: 'idle', clip: 'kick' }, MMA: { kit: 'mma', base: 'mma', clip: 'mma' }, 'Pencak Silat': { kit: 'silat', base: 'silat', clip: 'silat' }, Boxing: { kit: 'box', base: 'idle', clip: 'combo' } }; let style = 'Kickboxing';
  async function setStyle(n) { if (n === style || !STYLE[n]) return; style = n; if (STYLE[n].kit !== 'box') await more(); if (style !== n) return; if (still) { kit = STYLE[n].kit; showKit(); base = STYLE[n].base; cur = { c: rig.clips[STYLE[n].clip], t: n === 'Kickboxing' ? .66 : 0, n: 'pose' }; old = null; pose(0); return; } next = STYLE[n]; flash = .4; }
  pose(0); onProgress(1);
  const again = () => { if (still || flash > 0) return; if (kit === 'box') { play(STYLE[style].clip, .12); wait = 3.5; } else { play(base, .25); } };
  return { again, screen, renderer, scene, camera, update, render, resize, more, setStyle, play, get style() { return style; }, scroll(p) { want = p; }, jump(p) { want = prog = p; }, orbit(dx, dy) { yawT = clamp(yawT - dx * .0062, -2.4, 2.4); pitT = clamp(pitT + dy * .0035, -.6, 1.7); }, settle() { yawT = 0; pitT = 0; }, point(x, y) { look.tx = x * .38; look.ty = -y * .16; }, freeze(n, t) { cur = { c: rig.clips[n], t, n: 'pose' }; old = null; pose(0); }, info: () => renderer.info.render };
}

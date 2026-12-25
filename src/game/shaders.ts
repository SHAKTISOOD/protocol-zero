/** Procedural materials. Everything is computed from world position, so nothing needs a texture file. */
import * as THREE from 'three';

export const uTime = { value: 0 };

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 7.1; a *= .5; } return s; }
`;

/** Rooftops, towers and crates: wet panelled decks on top, lit windows on the sides. */
export function structureMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.85, roughness: 0.42, envMapIntensity: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aData;\nflat varying vec4 vData;\nvarying vec3 vW;\nvarying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvData = aData; vNo = normal; vW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
flat varying vec4 vData; varying vec3 vW; varying vec3 vNo;
${NOISE}
vec3 pzEmit; float pzRough;
float gridLine(vec2 p, float w){ vec2 g = abs(fract(p - .5) - .5) / max(fwidth(p), vec2(1e-4)); return 1. - smoothstep(0., w, min(g.x, g.y)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
pzEmit = vec3(0.); pzRough = .42;
if (vNo.y > .5) {
  vec2 q = vec2(vW.x - vData.w, vW.z);
  vec2 cell = floor(q / vec2(2.2, 3.));
  float tone = h21(cell + vData.y);
  float line = gridLine(q / vec2(2.2, 3.), 1.6);
  float wet = smoothstep(.38, .62, fbm(vW.xz * .33));
  float grit = vnoise(vW.xz * 9.);
  diffuseColor.rgb *= .75 + .5 * tone + .12 * grit;
  diffuseColor.rgb *= 1. - .75 * line;
  pzRough = mix(.42 + .12 * grit, .18, wet);
  // Neon mirrored in the wet deck: vertical streaks at fixed headings, broken up by ripples.
  vec3 V = normalize(vW - cameraPosition);
  float az = V.x / max(.15, abs(V.z)) + (vnoise(vW.xz * vec2(5., 1.4)) - .5) * .09;
  float fres = pow(1. - abs(V.y), 3.);
  vec3 s = vec3(.12,.55,1.) * exp(-az*az*260.) * 1.1;
  s += vec3(1.,.02,.42) * (exp(-pow(az-.26,2.)*320.) + .8*exp(-pow(az+.34,2.)*200.));
  s += vec3(1.,.55,.08) * .5 * exp(-pow(az+.17,2.)*500.);
  s += vec3(0.,.8,1.) * .5 * exp(-pow(az-.5,2.)*160.);
  pzEmit += s * fres * (.12 + .5 * wet) * (1. - line) * step(.5, V.z < 0. ? 1. : 0.);
} else if (abs(vNo.y) < .5 && vData.x < 1.5) {
  float u = abs(vNo.x) > .5 ? vW.z : vW.x;
  vec2 q = vec2(u / 1.15, vW.y / 1.5);
  vec2 cell = floor(q); vec2 f = fract(q);
  float px = max(fwidth(q.x), fwidth(q.y));
  float win = step(.12, f.x) * step(f.x, .88) * step(.36, f.y) * step(f.y, .7);
  float r = h21(cell + floor(vData.y * 91.));
  float row = h21(vec2(floor(q.y / 3.), vData.y * 17.));
  float bay = step(.45, h21(floor(vec2(u / 6.9, vW.y / 9.)) + floor(vData.y * 53.)));
  float lit = step(.95 - .5 * step(.8, row) * bay, r) * mix(.35, 1., bay);
  vec3 wc = r > .992 ? vec3(1.,.1,.5) : fract(r * 57.) > .45 ? vec3(1.,.72,.38) : vec3(.35,.75,1.);
  float fade = 1. - smoothstep(.35, 1., px);
  float seam = gridLine(vec2(u / 6., vW.y / 5.7), 1.5);
  diffuseColor.rgb *= (.7 + .7 * h21(floor(vec2(u / 6., vW.y / 5.7)) + vData.y)) * (1. - .6 * seam);
  float depth = smoothstep(-60., 6., vW.y);
  pzEmit += wc * mix(.03, win * lit, fade) * (.35 + .5 * fract(r * 91.)) * (.25 + .75 * depth);
  pzRough = mix(.5, .18, win * fade);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pzRough;')
      // The rim lights sit low behind the cast; keep their mirror glare off the decks.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= vNo.y > .5 ? .07 : .5;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += pzEmit;');
  };
  return mat;
}

const INST_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vCol; varying vec3 vWp; varying vec3 vSc;
void main(){ vUv = uv; vCol = vec3(1.);
#ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
#endif
  vSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec4 w = modelMatrix * instanceMatrix * vec4(position,1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const additive = {
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
} as const;

/** Cyan arrows painted on decks and jump pads. */
export const chevronMaterial = () => new THREE.ShaderMaterial({
  ...additive, uniforms: { uTime }, vertexShader: INST_VERT,
  polygonOffset: true, polygonOffsetFactor: -2,
  fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec3 vCol; varying vec3 vWp;
  void main(){ float x = abs(vUv.x - .5) * 2.; float v = vUv.y * 2.4 + x * .9 - .75; float i = floor(v); float f = fract(v);
    float a = step(.0, v) * step(v, 1.999) * smoothstep(.0,.04,f) * (1.-smoothstep(.5,.54,f)) * step(x,.94);
    float pulse = .65 + .55 * sin(uTime * 5. - i * 1.3);
    float d = distance(vWp, cameraPosition);
    gl_FragColor = vec4(vCol * a * pulse * 1.7 * exp(-d * .008), 1.); }`,
});

/** Runnable neon walls: a lit frame, sliding diagonal hatch and a scan pulse. */
export const wallMaterial = () => new THREE.ShaderMaterial({
  transparent: true, toneMapped: false, side: THREE.DoubleSide, uniforms: { uTime }, vertexShader: INST_VERT,
  fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec3 vCol; varying vec3 vWp; varying vec3 vSc;
  void main(){ vec2 m = vec2(vWp.z, vUv.y * vSc.y);
    vec2 e = vec2(min(vUv.x, 1.-vUv.x) * vSc.x, min(vUv.y, 1.-vUv.y) * vSc.y);
    float edge = smoothstep(.2, .1, min(e.x, e.y));
    float hatch = smoothstep(.42,.5, abs(fract((m.x + m.y) * .28 + uTime * .5) - .5) );
    float lane = smoothstep(.09,.02, abs(m.y - vSc.y * .5)) + smoothstep(.05,.02, abs(m.y - vSc.y * .28)) * .7;
    float grid = smoothstep(.46,.5, abs(fract(m.x * .5) - .5)) * .3;
    float scan = pow(1. - fract(m.x * .035 - uTime * .55), 40.);
    vec3 c = vCol * (.035 + hatch * .13 + grid * .2 + scan * .5) + vCol * (edge * 1.9 + lane * 1.4);
    gl_FragColor = vec4(c + vec3(.006,.01,.025), .95); }`,
});

/** Laser fence curtain between the beams. */
export const curtainMaterial = () => new THREE.ShaderMaterial({
  ...additive, uniforms: { uTime }, vertexShader: INST_VERT,
  fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec3 vCol; varying vec3 vSc;
  void main(){ float y = vUv.y * vSc.y; float l = sin(y * 40. - uTime * 12.) * .5 + .5;
    float e = pow(abs(vUv.y - .5) * 2., 4.);
    gl_FragColor = vec4(vCol * (.05 + .06 * l + .16 * e) * (.85 + .15 * sin(uTime * 37.)), 1.); }`,
});

export const holoMaterial = (map: THREE.Texture, brightness: number) => new THREE.ShaderMaterial({
  toneMapped: false, side: THREE.DoubleSide, uniforms: { uTime, map: { value: map }, uB: { value: brightness } }, vertexShader: INST_VERT,
  fragmentShader: /* glsl */ `uniform float uTime, uB; uniform sampler2D map; varying vec2 vUv; varying vec3 vWp;
  void main(){ vec2 u = vUv; float band = step(.985, fract(u.y * 1.3 + uTime * .11)); u.x += band * .02;
    if(!gl_FrontFacing) u.x = 1. - u.x;
    vec3 c = texture2D(map, u).rgb;
    c *= .88 + .12 * sin(u.y * 700.); c *= 1. + band * .6;
    vec2 e = min(u, 1. - u); float edge = smoothstep(.012, .004, min(e.x, e.y * 1.4));
    c = mix(c, vec3(.1,.75,1.) * 1.8, edge);
    float d = distance(vWp, cameraPosition);
    gl_FragColor = vec4(mix(vec3(.02,.03,.07), c * uB, exp(-d * .0035)), 1.); }`,
});

/* ---------- backdrop ---------- */

export const SKY_WRAP = 1000;

/** Distant city. Buildings wrap around the player in the vertex shader, so the instances never update. */
export const skylineMaterial = () => new THREE.ShaderMaterial({
  toneMapped: false,
  vertexShader: /* glsl */ `attribute float aSeed; varying vec3 vP; varying vec3 vN2; flat varying float vSeed; varying float vH;
  void main(){ vec4 w = instanceMatrix * vec4(position,1.); float oz = instanceMatrix[3].z;
    float R = ${SKY_WRAP}.; float nz = cameraPosition.z + mod(oz - cameraPosition.z + R * .88, R) - R * .88;
    w.z += nz - oz; vP = vec3(w.x, w.y, w.z - nz); vN2 = normal; vSeed = aSeed; vH = position.y + .5;
    gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `varying vec3 vP; varying vec3 vN2; flat varying float vSeed; varying float vH;
  ${NOISE}
  void main(){ float dist = gl_FragCoord.z / gl_FragCoord.w;
    float u = abs(vN2.x) > .5 ? vP.z : vP.x; vec2 q = vec2(u / 2.6, vP.y / 3.4); vec2 c = floor(q), f = fract(q);
    float r = h21(c + vSeed * 77.); float band = h21(vec2(floor(q.y / 5.), vSeed * 31.));
    float lit = step(.8 - .25 * step(.8, band), r) * step(.2,f.x) * step(f.x,.8) * step(.3,f.y) * step(f.y,.75);
    float px = max(fwidth(q.x), fwidth(q.y)); lit = mix(lit, .1, smoothstep(.35, 1.1, px));
    vec3 wc = fract(r * 43.) > .55 ? vec3(1.,.68,.4) : vec3(.4,.7,1.);
    vec3 col = vec3(.012,.017,.04) * (vN2.z > .5 ? 1.5 : vN2.x > .5 ? 2.1 : .8);
    col += wc * lit * .55 * step(abs(vN2.y), .5);
    float strip = step(.86, vSeed) * smoothstep(.62, .5, abs(u)) * step(abs(vN2.y), .5);
    col += (vSeed > .93 ? vec3(1.,.02,.45) : vec3(0.,.7,1.)) * strip * 1.6;
    float haze = 1. - exp(-pow(dist * .0021, 1.35));
    float low = exp(-max(vP.y + 30., 0.) * .016);
    vec3 hz = mix(vec3(.028,.045,.11), vec3(.17,.10,.34), low);
    gl_FragColor = vec4(mix(col, hz, clamp(haze + low * .5 * haze, 0., .97)), 1.); }`,
});

export const spireMaterial = () => new THREE.ShaderMaterial({
  toneMapped: false,
  vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN2; void main(){ vP = position; vN2 = normalize(normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: /* glsl */ `varying vec3 vP; varying vec3 vN2; ${NOISE}
  void main(){ float a = atan(vN2.x, vN2.z); vec2 q = vec2((abs(vN2.x) > .7 ? vP.z : vP.x) / 3.2, vP.y / 5.); vec2 c = floor(q), f = fract(q);
    float r = h21(c); float lit = step(.72, r) * step(.25,f.x) * step(f.x,.75) * step(.2,f.y) * step(f.y,.8);
    float rib = smoothstep(.12, .0, abs(fract(vP.x / 9.) - .5));
    vec3 col = vec3(.03,.05,.13) * (1.2 + .9 * sin(a * 3.)) + mix(vec3(.25,.6,1.), vec3(1.,.6,.4), step(.93, r)) * lit * .85;
    col += vec3(.1,.5,1.) * rib * .6;
    float cxl = exp(-abs(vP.x) * .045); col += vec3(.07,.24,.7) * cxl;
    float low = exp(-max(vP.y, 0.) * .013);
    gl_FragColor = vec4(mix(col, vec3(.2,.12,.42), low * .85 + .1), 1.); }`,
});

export const beamMaterial = () => new THREE.ShaderMaterial({
  ...additive, uniforms: { uTime },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; void main(){ float x = abs(vUv.x - .5) * 2.;
    float core = exp(-x * 60.), glow = exp(-x * 9.) * .35 + exp(-x * 3.5) * .1;
    float f = smoothstep(1., .55, vUv.y) * smoothstep(0., .12, vUv.y); float p = .9 + .1 * sin(vUv.y * 60. - uTime * 9.);
    vec3 c = mix(vec3(.25,.4,1.), vec3(.6,.35,1.), vUv.y) * glow + vec3(.8,.93,1.) * core * 2.4;
    gl_FragColor = vec4(c * f * p * (1. - smoothstep(.8, 1., x)), 1.); }`,
});

export const moonMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: /* glsl */ `varying vec2 vUv; ${NOISE}
  void main(){ vec2 p = (vUv - .5) * 4.; float r = length(p); float halo = exp(-max(r - 1., 0.) * 3.2) * .22 * smoothstep(2., 1.2, r);
    float z = sqrt(max(0., 1. - r * r)); vec2 s = p / (1. + z * .6);
    float maria = smoothstep(.42, .68, fbm(s * 2.4 + 3.)); float cr = 0.;
    for(int i=0;i<3;i++){ vec2 g = s * (3. + float(i) * 3.4) + float(i) * 9.; vec2 id = floor(g); vec2 o = vec2(h21(id), h21(id + 7.)) * .5 + .25;
      float d = length(fract(g) - o); float rad = .1 + .16 * h21(id + 3.); cr += (smoothstep(rad, rad * .8, d) * -.16 + smoothstep(.06, 0., abs(d - rad)) * .16) / (1. + float(i) * .5); }
    float disc = smoothstep(1., .985, r);
    vec3 m = vec3(.74,.77,.86) * (.92 - maria * .42 + cr + (fbm(s * 9.) - .5) * .22) * (.45 + .6 * clamp(dot(normalize(vec3(p, z)), normalize(vec3(.35,.4,.8))), 0., 1.));
    gl_FragColor = vec4(mix(vec3(.45,.55,.9), m, disc), max(disc, halo)); }`,
});

/** Night sky, rendered once into an equirect target and then just sampled. */
export function bakeSky(gl: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false });
  target.texture.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; ${NOISE}
    void main(){ float ph = (vUv.x - .5) * 6.2831853, th = (vUv.y - .5) * 3.1415927;
      vec3 d = vec3(cos(th) * sin(ph), sin(th), -cos(th) * cos(ph));
      float y = d.y; vec3 c = mix(vec3(.085,.075,.2), vec3(.012,.02,.055), smoothstep(-.02, .42, y));
      c += vec3(.16,.05,.24) * exp(-abs(y) * 9.) + vec3(.03,.08,.22) * exp(-pow(d.x * 2.2, 2.)) * exp(-abs(y) * 2.6);
      vec2 q = d.xz / max(y + .16, .05) * .9;
      float n = fbm(q * 1.2 + 4.); float n2 = fbm(q * 2.6 + vec2(n * 2.4, 1.));
      float cl = smoothstep(.42, .82, n * .62 + n2 * .5) * smoothstep(-.02, .12, y);
      c = mix(c, mix(vec3(.05,.06,.13), vec3(.24,.26,.42), n2), cl * .8);
      vec2 sg = vec2(vUv.x * 420., vUv.y * 210.); vec2 id = floor(sg); float s = h21(id);
      float st = step(.988, s) * smoothstep(.34, .0, length(fract(sg) - .5)) * (1. - cl) * smoothstep(.05, .3, y);
      c += st * vec3(.7,.8,1.) * fract(s * 531.);
      gl_FragColor = vec4(c, 1.); }`,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  const prev = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.render(scene, new THREE.Camera());
  gl.setRenderTarget(prev);
  quad.geometry.dispose();
  mat.dispose();
  return target;
}

export const skyMaterial = (map: THREE.Texture) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { map: { value: map } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: /* glsl */ `uniform sampler2D map; varying vec3 vD; void main(){ vec3 d = normalize(vD);
    vec2 u = vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y,-1.,1.)) / 3.1415927 + .5);
    gl_FragColor = vec4(textureLod(map, u, 0.).rgb, 1.); }`,
});

/** Glowing cloud deck far below the rooftops. */
export const mistMaterial = (density: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime, uD: { value: density } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `uniform float uTime, uD; varying vec3 vW; ${NOISE}
  void main(){ vec2 p = vW.xz * .014; float n = fbm(p + uTime * vec2(.02,.012)); float n2 = fbm(p * 2.6 - uTime * .03 + n * 1.6);
    float d = length(vW.xz - cameraPosition.xz); float a = smoothstep(.22, .8, n * .6 + n2 * .6) * uD;
    a *= 1. - smoothstep(520., 900., d);
    vec3 c = mix(vec3(.05,.06,.17), vec3(.34,.24,.62), n2 * n2 * 1.5); c += vec3(.0,.18,.32) * smoothstep(.55,.9,n);
    gl_FragColor = vec4(c, a); }`,
});

export const speedLineMaterial = () => {
  const uTravel = { value: 0 };
  const uAmt = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    ...additive, depthTest: false, uniforms: { uTravel, uAmt },
    vertexShader: /* glsl */ `uniform float uTravel, uAmt; varying float vA; varying vec3 vCol;
    void main(){ vec3 o = instanceMatrix[3].xyz; float z = mod(o.z + uTravel, 40.) - 40.;
      vec3 p = position; p.xy *= .012; p.z *= mix(1., 7., uAmt); vCol = instanceColor;
      vA = uAmt * smoothstep(-40., -26., z) * smoothstep(-1., -5., z);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(o.xy + p.xy, z + p.z, 1.); }`,
    fragmentShader: 'varying float vA; varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol * vA * .9, 1.); }',
  });
  return { mat, uTravel, uAmt };
};

export const edgeMaterial = () => new THREE.ShaderMaterial({
  ...additive,
  vertexShader: /* glsl */ `attribute vec3 iPos; attribute vec3 iScale; attribute vec3 iColor; varying vec3 vC; varying float vD;
  void main(){ vC = iColor; vec4 v = viewMatrix * vec4(position * iScale + iPos, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }`,
  fragmentShader: 'varying vec3 vC; varying float vD; void main(){ gl_FragColor = vec4(vC * exp(-vD * .012), 1.); }',
});

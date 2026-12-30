import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

export const $ = s => document.querySelector(s);
const TILT = 9*Math.PI/180, ZS = .27, PHI = 25*Math.PI/180;
const PI = Math.PI, V3 = THREE.Vector3;
const small = Math.min(innerWidth, innerHeight) < 700;

const renderer = new THREE.WebGLRenderer({canvas:$('#c'), antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, small?1.5:1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .98;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b1020');
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .28;
const camera = new THREE.PerspectiveCamera(40, 1, .05, 120);
camera.up.set(0,0,1);

scene.add(new THREE.HemisphereLight('#8fa6ff', '#2a1a14', .55));
const key = new THREE.DirectionalLight('#ffd9a6', 2.1);
key.position.set(-2.6,-3.6,6.6); key.castShadow = true;
key.shadow.mapSize.setScalar(small?1024:2048);
Object.assign(key.shadow.camera, {left:-4,right:4,top:4,bottom:-4,near:1,far:16});
key.shadow.bias = -.0006; key.shadow.normalBias = .012;
scene.add(key);
const fill = new THREE.DirectionalLight('#ffc48a', .55); fill.position.set(4.5,-5,3.2); scene.add(fill);
const lamps = [0,1,2].map(()=>{ const l = new THREE.PointLight('#ffb45e', 0, 3.2, 1.6); scene.add(l); return l; });

const tl = new THREE.TextureLoader();
const tex = n => { const t = tl.load(`tex/${n}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const maps = {uPageL:{value:tex('page_l')}, uPageR:{value:tex('page_r')}, uOut:{value:tex('outside')}};

// shared animation state, fed to every material
const S = {k:PI, shift:-1.05, curtain:0, time:0};
const shared = {uK:{value:PI}, uC:{value:new V3(0,0,1)}, uShift:{value:-1.05}, uCurtain:{value:0}, uTime:{value:0}};

const vertexHead = `
attribute vec4 aColA; attribute vec4 aColB; attribute vec4 aFlag;
uniform float uK, uShift, uCurtain, uRise, uBook, uTime, uWater; uniform vec3 uC;
varying vec4 vColA; varying vec4 vColB; varying vec3 vW; varying vec3 vObj; varying vec2 vUv2;
vec3 bookPos(vec3 p){
  float wt = floor(aFlag.x*255.+.5), tilt = floor(aFlag.y*255.+.5), cur = floor(aFlag.z*255.+.5);
  vec3 L = vec3(-cos(uK),0.,sin(uK));
  if(wt == 1.){
    float z = p.z*uRise + .004*(1.-uRise); float y = p.y + p.z*(1.-uRise)*.8;
    vec3 ex = p.x < 0. ? -p.x*L : vec3(p.x,0.,0.);
    p = vec3(0.,0.,${ZS}) + ex + vec3(0.,y,0.) + z*uC;
  } else if(wt == 2.){
    vec3 NL = vec3(sin(uK),0.,cos(uK));
    p = vec3(0.,0.,${ZS}) + (-p.x)*L + vec3(0.,p.y,0.) + (p.z-${ZS})*NL;
  }
  if(cur > 0.){ float sg = sign(p.x); float s = mix(2.35,1.,uCurtain); p.x = sg*(8.3 - (8.3-abs(p.x))*s); p.y -= (1.-uCurtain)*.03*abs(sin(p.x*3.)); }
  if(uBook > 0.) p.x += uShift;
  if(uWater > 0.) p.z += uWater*sin(length(p.xy)*9. - uTime*6.)*.035;
  if(tilt > 0.){ float c = cos(${TILT}), s = sin(${TILT}); p.yz = vec2(c*p.y - s*p.z, s*p.y + c*p.z); }
  return p;
}`;
const fragmentHead = `
uniform vec3 uWashC; uniform float uWashR, uGlowR, uTime; uniform vec3 uGlowC; uniform float uUseGlow;
uniform sampler2D uPageL, uPageR, uOut;
varying vec4 vColA; varying vec4 vColB; varying vec3 vW; varying vec3 vObj; varying vec2 vUv2;
float h31(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }`;

function material({wash=false, book=false}={}){
  const u = {uRise:{value:1}, uBook:{value:book?1:0}, uWater:{value:0}, uWashC:{value:new V3()}, uWashR:{value:wash?0:99},
             uGlowR:{value:99}, uGlowC:{value:new V3()}, uUseGlow:{value:0}};
  const m = new THREE.MeshStandardMaterial({side:THREE.DoubleSide, flatShading:true, roughness:.85});
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, maps, u);
    sh.vertexShader = vertexHead + '\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `vec3 transformed = bookPos(position); vObj = position; vColA = aColA; vColB = aColB; vUv2 = uv;
       vW = (modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = fragmentHead + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `
        float edge = (noise(vW*5.)-.5)*.22 + (noise(vW*17.)-.5)*.06;
        float d = distance(vW, uWashC) + edge - uWashR;
        vec4 col = d < 0. ? vColB : vColA;
        float kind = floor(col.a*255.+.5);
        if(kind == 255.) discard;
        vec3 base = lin(col.rgb);
        float grain = noise(vObj*90.)*.6 + noise(vObj*14.)*.4;
        if(kind == 7.) base = lin(texture2D(uPageL, vUv2).rgb);
        else if(kind == 8.) base = lin(texture2D(uPageR, vUv2).rgb);
        else if(kind == 4.) base *= .55 + .9*noise(vObj*7.)*noise(vObj*42.) + .25;
        else if(kind == 5.) base *= .6 + .8*noise(vObj*vec3(3.,28.,28.));
        else if(kind == 6.) base *= .6 + .8*noise(vObj*2.5);
        else if(kind == 0.) base *= .82 + .36*grain;
        diffuseColor.rgb = base;`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if(!(dot(gl_FragColor.rgb, vec3(1.)) < 1e4)) gl_FragColor = vec4(0.,0.,0.,1.);')
      .replace('#include <normal_fragment_begin>', `vec3 fn = cross(dFdx(vViewPosition), dFdy(vViewPosition));
        vec3 normal = dot(fn,fn) > 1e-20 ? normalize(fn) : vec3(0.,0.,1.); vec3 nonPerturbedNormal = normal;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = kind==1. ? .34 : kind==4. ? .5 : kind==3. ? .97 : kind==5. ? .4 : .86;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = kind==1. ? .92 : 0.;`)
      .replace('#include <emissivemap_fragment>', `
        if(kind == 2.){ float on = uUseGlow > 0. ? smoothstep(.12,-.12, distance(vW,uGlowC)-uGlowR) : 1.;
          totalEmissiveRadiance = base * mix(.04, 2.6 + .25*sin(uTime*7.+vW.x*9.), on); diffuseColor.rgb *= .2; }
        if(kind == 9.){ totalEmissiveRadiance = lin(texture2D(uOut, vUv2).rgb)*1.1; diffuseColor.rgb = vec3(0.); }
        if(kind == 3.) totalEmissiveRadiance += base * pow(1.-abs(dot(normalize(vViewPosition), normal)),3.)*1.4;
        if(uWashR > 0. && uWashR < 6.) totalEmissiveRadiance += vec3(1.,.66,.26)*(exp(-pow(d/.022,2.))*1.6);`);
  };
  m.customProgramCacheKey = () => 'book';
  const depth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking, side:THREE.DoubleSide});
  depth.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, u);
    sh.vertexShader = vertexHead + '\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = bookPos(position); vColA=aColA; vColB=aColB; vUv2=uv; vObj=position; vW=transformed;`);
  };
  depth.customProgramCacheKey = () => 'bookdepth';
  m.userData = {u, depth};
  return m;
}

const meta = await (await fetch('data/meta.json')).json();
let loaded = 0; const names = ['room','book','butterfly'];
async function load(name){
  const res = await fetch(`data/${name}.bin.gz`);
  if(!res.ok) throw new Error(name);
  let buf = await res.arrayBuffer();
  const b = new Uint8Array(buf, 0, 2);
  if(b[0]===0x1f && b[1]===0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const {n, t} = meta.meta[name]; let o = 0;
  const take = (Type, len) => { const a = new Type(buf, o, len); o += Math.ceil(a.byteLength/4)*4; return a; };
  const p16 = take(Int16Array, n*3), ca = take(Uint8Array, n*4), cb = take(Uint8Array, n*4), fl = take(Uint8Array, n*4), uv = take(Uint16Array, n*2), idx = take(Uint32Array, t*3);
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n*3); for(let i=0;i<n*3;i++) pos[i] = p16[i]/1000;
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('aColA', new THREE.BufferAttribute(ca,4,true));
  g.setAttribute('aColB', new THREE.BufferAttribute(cb,4,true));
  g.setAttribute('aFlag', new THREE.BufferAttribute(fl,4,true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv,2,true));
  g.setIndex(new THREE.BufferAttribute(idx,1));
  $('#load-text').textContent = `الكتاب بيصحى… ${Math.round(++loaded/names.length*100)}٪`;
  return g;
}
const geo = Object.fromEntries(await Promise.all(names.map(async n => [n, await load(n)])));
function mesh(name, opts, parent=scene){
  const m = material(opts); const o = new THREE.Mesh(geo[name], m);
  o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = m.userData.depth;
  o.userData.u = m.userData.u; parent.add(o); return o;
}
const world = new THREE.Group(); scene.add(world);
const room = mesh('room', {}, world); room.castShadow = false;
const book = mesh('book', {book:true}, world);
const B = (x,y,z) => new V3(x, y, z).applyAxisAngle(new V3(1,0,0), TILT);

// the golden butterfly
const fly = new THREE.Group(); world.add(fly);
const flyMesh = mesh('butterfly', {}, fly);
flyMesh.material.userData.u.uBook.value = 0;
let flap = 1;
flyMesh.material.onBeforeCompile = (orig => sh => {
  orig(sh); sh.uniforms.uFlap = flyMesh.material.userData.flap;
  sh.vertexShader = 'uniform float uFlap;\n' + sh.vertexShader.replace('vec3 transformed = bookPos(position);',
    'vec3 q = position; float a = uFlap*smoothstep(.008,.03,abs(q.x)); q.z = q.z + abs(q.x)*sin(a); q.x *= cos(a); vec3 transformed = bookPos(q);');
})(flyMesh.material.onBeforeCompile);
flyMesh.material.userData.flap = {value:.6};
flyMesh.material.customProgramCacheKey = () => 'fly';

// spine leather strip, follows the opening angle
const spine = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({color:'#4a2616', roughness:.55, side:THREE.DoubleSide}));
spine.frustumCulled = false; world.add(spine);
function updateSpine(){
  const k = S.k, L = [-Math.cos(k), Math.sin(k)], N = [Math.sin(k), Math.cos(k)];
  const rigid = (x,z) => [(-x)*L[0] + (z-ZS)*N[0], ZS + (-x)*L[1] + (z-ZS)*N[1]];
  const e = rigid(-.02,0), f = rigid(-.08,0);
  const curve = new THREE.CatmullRomCurve3([[.05,0],[0,-.004],[e[0]*.5, Math.min(-.004,e[1]*.35)],[e[0],e[1]],[f[0],f[1]]].map(a=>new V3(a[0]+S.shift,0,a[1])));
  const pts = curve.getPoints(20), v = [], idx = [];
  for(const y of [-1.42,1.42]) for(const p of pts){ const w = B(p.x,y,p.z); v.push(w.x,w.y,w.z); }
  for(let i=0;i<20;i++) idx.push(i,i+1,i+22, i,i+22,i+21);
  spine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v,3));
  spine.geometry.setIndex(idx); spine.geometry.computeVertexNormals();
}

// falling snow behind the windows, and gold dust
function points(n, fn, size, color, opacity){
  const a = new Float32Array(n*3); for(let i=0;i<n;i++) a.set(fn(i), i*3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a,3));
  const c = document.createElement('canvas'); c.width=c.height=32; const x=c.getContext('2d');
  const gr = x.createRadialGradient(16,16,0,16,16,16); gr.addColorStop(0,'#fff'); gr.addColorStop(1,'#fff0'); x.fillStyle=gr; x.fillRect(0,0,32,32);
  const p = new THREE.Points(g, new THREE.PointsMaterial({size, color, map:new THREE.CanvasTexture(c), transparent:true, opacity, depthWrite:false, blending:THREE.AdditiveBlending}));
  p.frustumCulled = false; return p;
}
const R = Math.random;
const snow = points(small?350:700, ()=>[R()*18-9, 9.6+R()*3.5, R()*12-4], .11, '#dde6ff', .9); world.add(snow);
const dust = points(90, ()=>[(R()-.5)*.9, (R()-.5)*.9, R()*.9], .035, '#ffcf7a', .9); scene.add(dust);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256,256), .26, .4, .98);
composer.addPass(bloom); composer.addPass(new OutputPass());
export {THREE, scene, world, renderer, composer, camera, shared, S, B, TILT, fly, flyMesh, book, snow, dust, updateSpine, maps, key};

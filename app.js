import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const $ = s => document.querySelector(s);
const TILT = 9*Math.PI/180, ZS = .27, PHI = 25*Math.PI/180;
const PI = Math.PI, V3 = THREE.Vector3;
const small = Math.min(innerWidth, innerHeight) < 700;

const renderer = new THREE.WebGLRenderer({canvas:$('#c'), antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, small?1.5:1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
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
let loaded = 0; const names = Object.keys(meta.meta);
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
const c1 = mesh('c1', {wash:true, book:true}, world);
const ferry = mesh('ferry', {wash:true, book:true}, world);
const c2 = mesh('c2', {wash:true, book:true}, world);
const water = mesh('water', {}); water.visible = false;

// book-space point (fully open book) to world
const B = (x,y,z) => new V3(x, y, z).applyAxisAngle(new V3(1,0,0), TILT);
const P = (x,y,z) => B(x, y, z+ZS);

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

// pearl and drop
const pearl = new THREE.Mesh(new THREE.SphereGeometry(.21,48,32), new THREE.MeshPhysicalMaterial({color:'#f6ebdd', roughness:.16, clearcoat:1, sheen:.5, sheenColor:'#e9a9c0', emissive:'#ffe6be', emissiveIntensity:.3}));
pearl.position.set(0,0,-.98); pearl.visible = false; scene.add(pearl);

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

// a released lantern
const sky = new THREE.Group(); scene.add(sky); sky.visible = false;
{
  const paper = new THREE.MeshStandardMaterial({color:'#f1d9a2', emissive:'#ffb45e', emissiveIntensity:1.5, side:THREE.DoubleSide, flatShading:true});
  const gold = new THREE.MeshStandardMaterial({color:'#d9a94f', metalness:.9, roughness:.35});
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(.085,.07,.17,6,1,true), paper); drum.rotation.x = PI/2;
  const rimA = new THREE.Mesh(new THREE.TorusGeometry(.085,.007,6,6), gold); rimA.position.z = .085;
  const rimB = new THREE.Mesh(new THREE.TorusGeometry(.07,.007,6,6), gold); rimB.position.z = -.085;
  sky.add(drum, rimA, rimB);
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256,256), .42, .5, .95);
composer.addPass(bloom); composer.addPass(new OutputPass());

// ---------- camera: poses come from the approved stills (lens in mm on a 36mm frame)
const pose = (pos, tgt, lens, narrow=.62, roll=0) => ({pos, tgt, lens, narrow, roll});
const SHOTS = {
  dark:  pose(new V3(0,-14,3.6), new V3(0,1.5,1.1), 35, .6),
  hall:  pose(new V3(0,-11.6,3.3), new V3(0,1.5,.75), 35, .5),
  cover: pose(B(-.7,-2.75,4.6), B(.07,-.02,.45), 50, .72, -.12),
  open:  pose(B(1.3,-6.5,3.0), B(-.12,.05,.82), 45, .72),
  four:  pose(B(.35,-6.3,3.1), B(0,.05,.78), 46, .84),
  five:  pose(B(.85,-4.3,2.1), B(-.04,.0,.93), 42, .9),
  six:   pose(B(.95,-4.6,1.35), B(.3,-.2,.68), 40, .84),
  seven: pose(new V3(0,-2.7,5.0), new V3(0,.48,-.35), 40, .56),
  eight: pose(B(-.05,-4.9,2.2), B(-.12,0,.72), 46, .64),
};
const cam = {pos:SHOTS.dark.pos.clone(), tgt:SHOTS.dark.tgt.clone(), lens:35, narrow:.6, roll:0};
const look = new THREE.Vector2();
function placeCamera(){
  const a = innerWidth/innerHeight;
  const narrow = a >= 16/9 ? 1 : THREE.MathUtils.lerp(cam.narrow, 1, Math.max(0,(a-.5)/(16/9-.5)));
  const tanH = 18/cam.lens*narrow;
  let tanV = tanH/a, back = 1;
  const max = Math.tan(27*PI/180);
  if(tanV > max){ back = tanV/max; tanV = max; }
  camera.fov = 2*Math.atan(tanV)*180/PI; camera.aspect = a; camera.updateProjectionMatrix();
  camera.position.copy(cam.pos).sub(cam.tgt).multiplyScalar(back).add(cam.tgt);
  camera.position.x += look.x*.25; camera.position.z += look.y*.14;
  camera.lookAt(cam.tgt); camera.rotateZ(cam.roll);
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight*(a<1?.035:.055), innerWidth, innerHeight);
}

// ---------- tweens
const tweens = new Set();
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function tween(sec, fn, e=ease){ return new Promise(done => tweens.add({t:0, sec:still?Math.min(sec,.3):sec, fn, e, done})); }
const wait = s => tween(s, ()=>{});
function moveTo(name, sec=2.4){
  const to = SHOTS[name], from = {pos:cam.pos.clone(), tgt:cam.tgt.clone(), lens:cam.lens, narrow:cam.narrow, roll:cam.roll};
  return tween(sec, t => { cam.pos.lerpVectors(from.pos,to.pos,t); cam.tgt.lerpVectors(from.tgt,to.tgt,t);
    for(const k of ['lens','narrow','roll']) cam[k] = THREE.MathUtils.lerp(from[k], to[k], t); });
}
const fade = async (on, color='#0b1020') => { const f=$('#fade'); if(on) f.style.background=color; f.style.opacity=on?1:0; await wait(.95); };

// ---------- the story
const u = o => o.userData.u;
const lampAt = (i) => { const f=[.17,.322,.474,.626,.778,.93][i]; return P(-.80+1.82*f, .12-.54*f, 1.29-.43*f-1.2*f*(1-f)-.19); };
const LAMP = lampAt(2), HARBOUR = P(.05,-.20,.86);
let target = null, action = null, busy = true, swipe = false, auto = false, autoTimer = 0;
const caption = t => { $('#caption').textContent = t; };
function ask(label, point, fn, needSwipe=false){
  busy = false; target = point; action = fn; swipe = needSwipe;
  const h = $('#hint'); h.textContent = label; h.hidden = false;
  clearTimeout(autoTimer); if(auto) autoTimer = setTimeout(go, 4200);
}
async function go(){
  if(busy || !action) return;
  busy = true; clearTimeout(autoTimer); $('#hint').hidden = true; const fn = action; action = null; target = null; await fn();
}
const rise = (o, to, sec=2) => { const uu = u(o), from = uu.uRise.value; if(to>0) o.visible = true;
  return tween(sec, t => { uu.uRise.value = from+(to-from)*t; }).then(()=>{ if(to===0) o.visible=false; }); };
const wash = (objs, centre, sec=3.2) => { for(const o of objs) u(o).uWashC.value.copy(centre);
  return tween(sec, t => { for(const o of objs) u(o).uWashR.value = t*7; }, t=>t*t).then(()=>objs.forEach(o=>u(o).uWashR.value=99)); };
function setLamps(list){ lamps.forEach((l,i)=>{ const d = list[i]; l.userData.to = d ? d[1] : 0; if(d){ l.position.copy(d[0]); } }); }

function reset(){
  Object.assign(S, {k:PI, shift:-1.05, curtain:0});
  for(const o of [c1,ferry,c2]){ o.visible=false; u(o).uRise.value=0; u(o).uWashR.value=0; }
  u(ferry).uUseGlow.value = 1; u(ferry).uGlowR.value = 0; u(ferry).uGlowC.value.copy(LAMP);
  Object.assign(cam, {pos:SHOTS.dark.pos.clone(), tgt:SHOTS.dark.tgt.clone(), lens:35, narrow:.6, roll:0});
  world.visible = true; water.visible = pearl.visible = sky.visible = false; u(water).uWater.value = 0;
  fly.visible = false; setLamps([]);
}
function start(){
  reset(); caption('');
  ask('المسي عشان تبدأي', null, async () => {
    $('#auto').hidden = false;
    moveTo('hall', 4.5);
    await tween(3.6, t => { S.curtain = t; });
    ask('المسي الكتاب', new V3(.0,0,.8), toCover);
  });
}
async function toCover(){
  moveTo('cover', 3); await wait(1.6);
  fly.visible = true;
  const land = new V3(.62,-.98,.57), from = new V3(2.6,.9,2.2);
  await tween(2.6, t => { const p = from.clone().lerp(land,t); p.z += Math.sin(t*PI)*.5; fly.position.copy(B(p.x,p.y,p.z)); fly.rotation.set(TILT,0,-.5 - (1-t)*1.4); });
  ask('المسي الفراشة', B(.62,-.98,.6), openBook);
}
async function openBook(){
  const from = fly.position.clone();
  tween(2.4, t => { fly.position.copy(from).add(new V3(t*2.2, t*1.2, t*t*2.4)); }).then(()=>fly.visible=false);
  c1.visible = true; u(c1).uRise.value = 1;
  moveTo('open', 3.2);
  await tween(3.4, t => { S.k = PI + (37*PI/180-PI)*t; S.shift = -1.05*(1-t); });
  await wait(.5);
  moveTo('four', 2.6);
  setLamps([[P(-1,.30,1.05),1.6],[P(.75,.55,.45),.7]]);
  await tween(2.2, t => { S.k = 37*PI/180*(1-t); });
  await wait(1.2);
  ferry.visible = true; rise(ferry, 1, 2.6); await moveTo('five', 2.8);
  caption('وفي ليلة شتوية، بدأت الحكاية...');
  ask('المسي أول فانوس', LAMP, firstLantern);
}
async function firstLantern(){
  setLamps([[P(-1,.30,1.05),2],[P(.75,.55,.45),1],[LAMP,1.4]]);
  tween(1.2, t => { u(ferry).uGlowR.value = t*.2; });
  await wash([c1,ferry], LAMP, 4.2);
  await wait(.6); caption('');
  moveTo('six', 3);
  await tween(2.8, t => { u(ferry).uGlowR.value = .2 + t*2; }, t=>t);
  ask('اسحبي لفوق وأطلقي الفانوس', lampAt(4), release, true);
}
async function release(){
  sky.visible = true; const from = lampAt(4).clone();
  const flight = tween(5.2, t => { sky.position.copy(from).add(new V3(Math.sin(t*7)*.08 - t*.2, t*.25, t*2.3)); sky.rotation.z = t*1.6; lamps[2].position.copy(sky.position); }, t=>t*t*(3-2*t));
  await wait(.4);
  const tgt = cam.tgt.clone();
  await tween(4, t => { cam.tgt.lerpVectors(tgt, sky.position, t*.85); });
  await flight;
  await fade(true);
  world.visible = false; sky.visible = false; spineOn(false); water.visible = pearl.visible = true;
  setLamps([[new V3(0,1.6,.7),3],[new V3(0,0,-.5),1.2]]);
  Object.assign(cam, {pos:SHOTS.seven.pos.clone().add(new V3(0,-.3,1)), tgt:SHOTS.seven.tgt.clone(), lens:40, narrow:.56, roll:0});
  moveTo('seven', 3.5); await fade(false);
  ask('المسي المية', new V3(0,0,-.4), ripple);
}
async function ripple(){
  const uw = u(water);
  await tween(3.4, t => { uw.uWater.value = Math.sin(t*PI); pearl.material.emissiveIntensity = .3 + t*.7; }, t=>t);
  uw.uWater.value = 0;
  moveTo('seven', 0);
  const from = cam.pos.clone();
  await tween(2.2, t => { cam.pos.lerpVectors(from, new V3(0,-.35,.1), t); cam.tgt.set(0, .48*(1-t), -.35-.63*t); pearl.material.emissiveIntensity = 1 + t*5; });
  await fade(true, '#f6ead6');
  water.visible = pearl.visible = false; pearl.material.emissiveIntensity = .3; world.visible = true; spineOn(true);
  setLamps([]);
  Object.assign(cam, {pos:SHOTS.four.pos.clone(), tgt:SHOTS.four.tgt.clone(), lens:46, narrow:.7, roll:0});
  await fade(false);
  await turnPage();
  moveTo('eight', 2.4);
  c2.visible = true; await rise(c2, 1, 3);
  setLamps([[HARBOUR,.9]]);
  ask('المسي فانوس المينا', HARBOUR, harbour);
}
const spineOn = v => { spine.visible = v; };
// chapter one folds flat, a leaf turns over, chapter two is underneath
async function turnPage(){
  await Promise.all([rise(c1,0,1.8), rise(ferry,0,1.8)]);
  const g = new THREE.PlaneGeometry(2.1, 2.7, 30, 1); g.translate(1.05,0,0);
  const base = g.attributes.position.array.slice();
  const leaf = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map:maps.uPageR.value, side:THREE.DoubleSide, roughness:.9}));
  leaf.castShadow = true; leaf.rotation.x = TILT; world.add(leaf);
  await tween(2.4, t => { const a = t*PI, p = g.attributes.position;
    for(let i=0;i<p.count;i++){ const x = base[i*3], bend = Math.sin(t*PI)*.55*(x/2.1), th = a - bend;
      p.setXYZ(i, x*Math.cos(th), base[i*3+1], ZS+.02 + x*Math.sin(th)); }
    p.needsUpdate = true; g.computeVertexNormals(); });
  world.remove(leaf); g.dispose(); leaf.material.dispose();
}
async function harbour(){
  setLamps([[HARBOUR,2.4],[P(-.6,.95,.6),.6]]);
  await wash([c2], HARBOUR, 4.2);
  caption('الصفحة اللي بعدها لسه بتتكتب...');
  ask('من الأول', null, async () => { await fade(true); start(); await fade(false); });
  if(auto){ clearTimeout(autoTimer); }
}

// ---------- input
let down = null;
addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
addEventListener('pointerup', e => {
  if(!down || e.target.closest('button')) return;
  const dy = down[1]-e.clientY, moved = Math.hypot(e.clientX-down[0], dy); down = null;
  if(swipe){ if(dy > 45) go(); return; }
  if(moved > 14) return;
  if(!target) return go();
  const p = target.clone().project(camera);
  const dist = Math.hypot((p.x+1)/2*innerWidth - e.clientX, (1-p.y)/2*innerHeight - e.clientY);
  if(dist < Math.max(90, Math.min(innerWidth,innerHeight)*.22)) go();
});
addEventListener('pointermove', e => { if(e.pointerType==='mouse' && !still) look.set(e.clientX/innerWidth*2-1, 1-e.clientY/innerHeight*2); });
$('#hint').addEventListener('click', go);
$('#auto').addEventListener('click', e => { auto = !auto; e.currentTarget.setAttribute('aria-pressed', auto); clearTimeout(autoTimer); if(auto && !busy) autoTimer = setTimeout(go, 1500); });

function resize(){
  renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

// ?speed=N runs the animations faster (for testing)
const speed = +new URLSearchParams(location.search).get('speed') || 1;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const real = Math.min(clock.getDelta(), .1), dt = real*speed;
  S.time += real;
  for(const w of [...tweens]){ w.t += dt; const x = Math.min(1, w.t/w.sec); w.fn(w.e(x)); if(x>=1){ tweens.delete(w); w.done(); } }
  shared.uK.value = S.k; shared.uShift.value = S.shift; shared.uCurtain.value = S.curtain; shared.uTime.value = S.time;
  const gL = new V3(-Math.cos(S.k)*Math.cos(PHI), Math.sin(PHI), Math.sin(S.k)*Math.cos(PHI));
  const c = new V3(Math.cos(PHI), Math.sin(PHI), 0).cross(gL).normalize(); if(c.z<0) c.negate();
  shared.uC.value.copy(c);
  updateSpine();
  flyMesh.material.userData.flap.value = .65 + .35*Math.sin(S.time*3.2);
  const sp = snow.geometry.attributes.position;
  for(let i=0;i<sp.count;i++){ let z = sp.getZ(i) - real*(.35 + (i%5)*.05); if(z<-4) z += 12; sp.setZ(i,z); }
  sp.needsUpdate = true;
  dust.visible = fly.visible || pearl.visible;
  dust.position.copy(fly.visible ? fly.position : new V3(0,0,-1.1)); dust.rotation.z = S.time*.25;
  lamps.forEach(l => { l.intensity += ((l.userData.to||0)*(1+.06*Math.sin(S.time*9+l.position.x*7)) - l.intensity)*Math.min(1,real*3); });
  placeCamera();
  composer.render();
});
window.book = {go, get ready(){ return !busy; }, get label(){ return $('#hint').textContent; }};
$('#loading').hidden = true; $('#fade').style.opacity = 0; start();

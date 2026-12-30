import {$, THREE, scene, world, renderer, composer, camera, shared, S, B, TILT, fly, flyMesh, book, snow, dust, updateSpine, maps} from './engine.js?v=7';
import {cast, wash, mat, add, ball, turned} from './actors.js?v=7';
import {builders, lantern, star, butterflyBird} from './sets.js?v=7';
import {chapters, letter, scenes} from './story.js?v=7';
import * as sfx from './sfx.js?v=7';
const fx = sfx.play;

const PI = Math.PI, V3 = THREE.Vector3, R = Math.random;
const params = new URLSearchParams(location.search);
const speed = +params.get('speed') || 1;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- the stage: everything that stands on the open book
const stage = new THREE.Group(); stage.rotation.x = TILT; world.add(stage);
const toWorld = (x,y,z) => B(x,y,z);
const front = new THREE.DirectionalLight('#fff0dc', .3); front.position.set(.5,-6,3); scene.add(front);
const lamps = [0,1].map(() => { const l = new THREE.PointLight('#ffc070', 0, 3.2, 1.5); scene.add(l); return l; });
const lamp = (i, x,y,z, v, color='#ffc070') => { const l = lamps[i]; l.position.copy(toWorld(x,y,z)); l.userData.to = v*.55; l.color.set(color); };

let actors = [], sets = [], props = [];
function actor(kind, x, y, pose='idle', z=.33){ const a = cast[kind](); a.position.set(x,y,z); a.userData.P.pose = pose; stage.add(a); actors.push(a); return a; }
const act = (a, pose) => a.userData.P.pose = pose;
function prop(o, x, y, z, tick){ o.position.set(x,y,z); stage.add(o); if(tick) o.userData.tick = tick; props.push(o); return o; }
const remove = o => { stage.remove(o); actors = actors.filter(a => a !== o); props = props.filter(a => a !== o); };
function makeSet(name, ...args){ const s = builders[name](...args); s.open(0); stage.add(s.group); sets.push(s); return s; }

// ---------- time: everything can be hurried by a tap and abandoned by jumping to a chapter
let run = 0; const tweens = new Set(); let paused = false, hurry = null, touchWait = null;
const Stale = Symbol('stale');
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
function tween(sec, fn, e=ease){ const id = run; return new Promise((ok, no) => tweens.add({t:0, sec:Math.max(.01, still ? Math.min(sec,.4) : sec), fn, e, id, done:() => id===run ? ok() : no(Stale), drop:() => no(Stale)})); }
function wait(sec, skippable=true){ const id = run; return new Promise((ok, no) => {
  const w = {t:0, sec, fn:()=>{}, e:x=>x, id, done:() => { if(hurry===w) hurry=null; id===run ? ok() : no(Stale); }, drop:() => no(Stale)};
  if(skippable) hurry = w; tweens.add(w); }); }
function kill(){ run++; for(const w of [...tweens]){ tweens.delete(w); w.drop(); } hurry = null; if(touchWait){ touchWait.drop(); touchWait = null; } }

// ---------- words
function say(text, sec){ if(!text){ console.error('missing line', new Error().stack.split('\n')[2]); return Promise.resolve(); } const c = $('#caption'); c.textContent = text; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
  return wait(sec ?? Math.max(2, text.length*.055)); }
async function tell(n, part='a'){ for(const line of scenes[n][part]) await say(line); }
const hush = () => $('#caption').textContent = '';
function touch(label, auto=5){ const id = run; const h = $('#hint'); h.textContent = label; h.hidden = false;
  return new Promise((ok, no) => { const w = {t:0, sec:auto, fn:()=>{}, e:x=>x, id, done:() => { h.hidden = true; fx.tap(); touchWait = null; id===run ? ok() : no(Stale); }, drop:() => { h.hidden = true; no(Stale); }};
    tweens.add(w); touchWait = {go:() => { tweens.delete(w); w.done(); }, drop:() => { h.hidden = true; no(Stale); }}; }); }
function card(c){ const e = $('#card'); if(!c){ e.classList.remove('in'); return; }
  e.querySelector('small').textContent = c.num; e.querySelector('h2').textContent = c.name; e.querySelector('h3').textContent = c.title;
  e.querySelector('p').textContent = c.about[0]; e.querySelector('em').textContent = c.gift; e.classList.add('in'); }

// ---------- camera: a shot says what must be in frame; the viewer can still look around it
const cam = {tgt:new V3(0,1,1), w:4, h:2.6, az:0, el:.3, roll:0, low:.1};
const user = {az:0, el:0, zoom:1};
const shot = (x,y,z, w,h, az=0, el=.27, low=.06) => ({tgt:toWorld(x,y,z), w,h,az,el,low,roll:0});
function look(to, sec=1.6){ const f = {...cam, tgt:cam.tgt.clone()}; user.az *= .3; user.el *= .3;
  return tween(sec, t => { cam.tgt.lerpVectors(f.tgt, to.tgt, t); for(const k of ['w','h','az','el','low','roll']) cam[k] = f[k] + (to[k]-f[k])*t; }); }
const snap = to => Object.assign(cam, {...to, tgt:to.tgt.clone()});
function placeCamera(){
  const a = innerWidth/innerHeight, tanV = Math.tan(19*PI/180), tanH = tanV*a;
  camera.fov = 38; camera.aspect = a; camera.updateProjectionMatrix();
  const d = Math.max(cam.w/2/tanH, cam.h/2/(tanV*.74))*user.zoom;
  const az = cam.az + user.az, el = Math.min(1.35, Math.max(.04, cam.el + user.el));
  camera.position.set(Math.sin(az)*Math.cos(el), -Math.cos(az)*Math.cos(el), Math.sin(el)).multiplyScalar(d).add(cam.tgt);
  camera.lookAt(cam.tgt); camera.rotateZ(cam.roll);
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight*cam.low, innerWidth, innerHeight);
}
const HALL = {tgt:new V3(0,.6,.9), w:6.0, h:4.2, az:0, el:.19, low:.02, roll:0};
const SPREAD = shot(0,.1,.95, 3.2,2.4, 0,.33, .03);
const MID = shot(0,0,.9, 2.2,2.1, 0,.24, .03);

// ---------- page turn between chapters: the old scene folds, a leaf turns, the next one rises
const folds = (s, to, sec) => { const from = s.amount; return tween(sec, t => s.open(from + (to-from)*t), x=>x); };
async function leaf(){
  const g = new THREE.PlaneGeometry(2.1, 2.72, 28, 1); g.translate(1.05,0,0); const base = g.attributes.position.array.slice();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map:maps.uPageR.value, side:THREE.DoubleSide, roughness:.9}));
  m.castShadow = true; stage.add(m); fx.page();
  try{ await tween(1.25, t => { const a = t*PI, p = g.attributes.position;
      for(let i=0;i<p.count;i++){ const x = base[i*3], th = a - Math.sin(t*PI)*.55*(x/2.1); p.setXYZ(i, x*Math.cos(th), base[i*3+1], .29 + x*Math.sin(th)); }
      p.needsUpdate = true; g.computeVertexNormals(); }); }
  finally{ stage.remove(m); g.dispose(); m.material.dispose(); }
}
async function turn(next, view=SPREAD, {page=true, sec=1.7}={}){
  hush(); card(null); lamps.forEach(l => l.userData.to = 0); sfx.endLoop();
  const old = sets.slice();
  const gone = [...actors, ...props];
  await tween(.45, t => { for(const o of gone) o.scale.setScalar(Math.max(.001, (o.userData.size ?? (o.userData.size = o.scale.x))*(1-t))); });
  gone.forEach(remove);
  if(old.length) fx.fold();
  await Promise.all(old.map(s => folds(s, 0, .8)));
  old.forEach(s => stage.remove(s.group)); sets = sets.filter(s => !old.includes(s));
  const set = next(); wash.uWR.value = 99;
  look(view, 2.0);
  if(page) await leaf();
  fx.pop(); await folds(set, 1, sec);
  return set;
}
function silhouettes(){ wash.uWR.value = 0; wash.uWC.value.copy(toWorld(0,-.3,.9)); }
function colourIn(x=0,y=-.3,z=.9, sec=2.2){ fx.shimmer(); wash.uWC.value.copy(toWorld(x,y,z)); return tween(sec, t => wash.uWR.value = t*4.5, t=>t*t).then(() => wash.uWR.value = 99); }
const walk = (a, x, y, sec, after='idle') => { const f = a.position.clone(); act(a,'walk'); a.rotation.z = Math.atan2(x-f.x, -(y-f.y))*.75;
  let n = 0; return tween(sec, t => { a.position.x = f.x+(x-f.x)*t; a.position.y = f.y+(y-f.y)*t; const k = Math.floor(t*sec/.35); if(k > n && t < 1){ n = k; fx.step(); } }, t=>t).then(() => { a.rotation.z = 0; act(a, after); }); };
const fadeTo = (on, color='#0b1020', sec=.5) => { const f = $('#fade'); if(on) f.style.background = color; f.style.transitionDuration = sec+'s'; f.style.opacity = on?1:0; return wait(sec, false); };
function sparkle(n, x,y,z, rx, rz, color='#ffd97a', rise=.12){ const g = new THREE.Group(); const items = [...Array(n)].map(() => { const s = star(.018+R()*.022, color); s.userData.p = [R()*2-1, R()*2-1, R()]; g.add(s); return s; });
  return prop(g, x,y,z, t => items.forEach((s,i) => { const [a,b,c] = s.userData.p; s.position.set(a*rx + Math.sin(t+i)*.05, b*.35, ((c + t*rise) % 1)*rz); s.rotation.y = t*2+i; s.scale.setScalar(.6+.4*Math.sin(t*4+i)); })); }

// ---------- chapter introduction page
async function intro(i){
  const c = chapters[i];
  await turn(() => makeSet('intro', c.color, c.accent), shot(0,-.3,.9, 1.75,2.1, 0,.14,.17), {sec:1.1, page:true});
  const a = actor(['rapunzel','mermaid','beauty','cinderella','sahar'][i], 0,-.35,'wave', .36); a.scale.setScalar(.01);
  if(i === 2){ a.position.x = -.3; const b = actor('beast', .38,-.12,'idle', .33); b.scale.setScalar(1.12); b.rotation.z = -.25; }
  await tween(.5, t => a.scale.setScalar(.01+ .99*t*(1+.12*Math.sin(t*PI))));
  card(c); lamp(0, 0,-1,1.5, 1.2);
  const p = $('#card p');
  for(const [j,line] of c.about.entries()){ p.textContent = line;
    act(a, j===0 ? 'wave' : j===1 ? (i===4 ? 'cast' : i===1 ? 'sing' : 'up') : 'idle');
    tween(2.2, t => a.rotation.z = Math.sin(t*PI*2)*.5).catch(() => {});
    await wait(Math.max(2.6, line.length*.055)); }
  card(null);
}

// ================= the story =================
async function prologue(){
  resetWorld(); S.k = PI; S.shift = -1.05; S.curtain = 0;
  snap({tgt:new V3(0,1.5,1.1), w:6.5, h:4.6, az:0, el:.19, low:.0, roll:0});
  hush();
  await touch('المسي عشان تبدأي', 9e9);
  $('#bar').hidden = false;
  fx.curtain(); sfx.loop('wind');
  look(HALL, 3); tween(2.6, t => S.curtain = t).catch(() => {});
  await tell(1); S.curtain = 1;
  look({tgt:B(-.0,-.1,.5), w:2.7, h:3.0, az:0, el:.95, low:.06, roll:-.1}, 2.2);
  await tell(2);
  fx.flutter(); fly.visible = true; const from = new V3(2.4,.6,2.3), land = new V3(.62,-.98,.57);
  await tween(1.6, t => { const p = from.clone().lerp(land,t); p.z += Math.sin(t*PI)*.45; fly.position.copy(B(p.x,p.y,p.z)); fly.rotation.set(TILT,0,-.5-(1-t)*1.4); });
  await touch('المسي الفراشة', 7);
  await tell(2,'b');
  hush(); const f0 = fly.position.clone();
  tween(1.8, t => fly.position.copy(f0).add(new V3(t*2, t*1.1, t*t*2.4))).then(() => fly.visible = false, () => {});
  look(SPREAD, 2.6);
  fx.book(); await tween(2.4, t => { S.k = PI*(1-t); S.shift = -1.05*(1-t); });
  await tell(3);
}

async function chapter1(){
  await intro(0);
  const set = await turn(() => { silhouettes(); return makeSet('lanterns'); });
  silhouettes();
  const nour = actor('rapunzel', -1.3,.12,'idle', 1.4); nour.scale.setScalar(.6);
  lamp(0, -1.3,-.3,1.7, 1.3); lamp(1, .1,-.9,1.3, 1.0);
  // her braid hangs from the window to the snow
  const goldM = mat('#f2b83c'), rope = new THREE.Group();
  for(let i=0;i<26;i++) ball(rope, .05, goldM, (i%2?.013:-.013)+Math.sin(i*.25)*.03, -Math.sin(i/25*PI)*.05, -i*.047, 1,1,1.15, true);
  const braid = prop(rope, -1.12,.0,1.42); braid.scale.z = .01;
  look(shot(-.95,0,1.25, 1.7,1.9, .1,.1), 1.6);
  await say(scenes[4].a[0]); await say(scenes[4].a[1]);
  const l = prop(lantern(1.3), -1.12,-.03,1.3); act(nour,'reach');
  tween(2.4, t => { braid.scale.z = .01+.99*t; l.position.z = 1.3-.72*t; }).catch(() => {});
  await say(scenes[4].a[2]);
  look(shot(-.55,-.2,.95, 2.4,2.1, 0,.18), 1.5);
  await tell(5);
  await touch('المسي الفانوس');
  await colourIn(-1.12,-.03,.6);
  await tell(5,'b');
  const saher = actor('lostPrince', 1.75,-.6);
  look(MID, 1.3);
  const come = walk(saher, .4,-.6, 2.4, 'wave');
  const lines = scenes[6].a;
  await say(lines[0]); await come;
  act(nour,'idle');
  await tween(1.5, t => { nour.position.set(-1.3+.98*t, .12-.72*t, 1.4+(.33-1.4)*t); nour.scale.setScalar(.6+.4*t); l.position.set(-1.12+1.16*t, -.03-.8*t, .58+.12*t); });
  act(nour,'hold'); act(saher,'hold'); nour.rotation.z = .45; saher.rotation.z = -.45;
  look(shot(.04,-.6,.85, 1.6,1.6, 0,.17), 1.3);
  for(const line of lines.slice(1)) await say(line);
  await touch('أطلقي الفانوس لفوق');
  act(nour,'up'); act(saher,'up'); look(shot(0,.1,1.35, 3.0,2.5, -.18,.12), 2.4);
  const sky = [...Array(28)].map(() => prop(lantern(.55+R()*.6), -1.7+R()*3.4, .1+R()*.85, .3));
  const rise = t => { l.position.set(.08 - t*.25, -.88 + t*.6, .7+t*1.45); sky.forEach((o,i) => { const k = Math.max(0, t*1.6 - i*.02); o.position.z = .3 + k*(.55+(i%7)*.16); o.visible = k > 0; }); };
  fx.rise(); rise(0); const up = tween(5, rise, t=>t);
  await tell(6,'b'); await up;
  act(nour,'cheer'); act(saher,'wave');
  look(shot(.05,-.9,.6, 1.5,1.3, 0,.55), 1.6);
  const l0 = l.position.clone(); tween(1.8, t => l.position.lerpVectors(l0, new V3(.05,-1.05,.45), t)).catch(() => {});
  await tell(7);
  await touch('المسي المية');
  const drop = prop(ball(new THREE.Group(), .035, mat('#bff6ff',{glow:1.4}), 0,0,0, .8,.8,1.6), .05,-1.05,1.6);
  await tween(.7, t => drop.position.z = 1.6-1.25*t, t=>t*t); remove(drop); fx.drop();
  const rings = [...Array(3)].map(() => prop(new THREE.Mesh(new THREE.TorusGeometry(.14,.01,8,64), mat('#bff6ff',{glow:.8, opacity:.6})), .05,-1.05,.36));
  rings.forEach((r,i) => r.userData.tick = t => { const k = (t*.8 + i/3) % 1; r.scale.setScalar(.3+k*3.2); });
  const pearl = prop(ball(new THREE.Group(), .08, mat('#fbf1e6',{glow:1.3}), 0,0,0), .05,-1.05,.4); pearl.scale.setScalar(.01);
  await tween(1.4, t => { l.scale.setScalar(1.5*(1-t)+.01); pearl.scale.setScalar(.01+t); });
  await tell(7,'b');
}

async function chapter2(){
  await fadeTo(true, '#06303c', .5); await fadeTo(false, '#06303c', .6);
  await intro(1);
  await turn(() => { const s = makeSet('harbour'); silhouettes(); return s; }); silhouettes();
  const dorra = actor('mermaid', -.45,-.4,'sing', .56);
  const rk = new THREE.Group(); ball(rk, .3, mat('#5d6f8c'), 0,0,0, 1.15,.8,.6, true); ball(rk, .17, mat('#6f83a3'), .26,.02,-.04, 1,.9,.6, true); const rock = prop(rk, -.45,-.3,.4);
  lamp(0, -1.38,.45,1.3, 1.2); lamp(1, 0,-.8,1.4, .9);
  act(dorra,'sing'); sfx.loop('sea'); sfx.violin();
  const notes = sparkle(14, -.45,-.55,1.0, .45, .8, '#ffe39a', .25);
  look(shot(-.45,-.45,.85, 1.9,1.7, 0,.2), 1.4);
  await say(scenes[8].a[0]);
  await touch('المسي عروسة البحر');
  await colourIn(-.45,-.4,.9);
  for(const line of scenes[8].a.slice(1)) await say(line);
  remove(notes);
  const rain = [...Array(130)].map(() => { const d = add(new THREE.Group(), new THREE.BoxGeometry(.005,.005,.09), mat('#bfe4ff',{glow:.9, opacity:.6})).parent; d.userData.p = [R()*3.6-1.8, R()*1.8-1, R()*2]; return d; });
  const rg = new THREE.Group(); rain.forEach(d => rg.add(d)); prop(rg, 0,0,.3, t => rain.forEach(d => { const [x,y,z] = d.userData.p; d.position.set(x,y, ((z - t*1.9) % 2 + 2) % 2); }));
  sfx.loop('rain');
  const younis = actor('seaPrince', 1.75,-.4,'idle', .35);
  const bag = new THREE.Group(); ball(bag, .085, mat('#e2b45a',{metal:true}), 0,0,0, 1,.35,1, true); ball(bag, .066, mat('#f6ead0',{glow:.4}), 0,-.02,0, 1,.3,1); add(bag, new THREE.BoxGeometry(.014,.01,.09), mat('#c0334d',{glow:.5}), 0,-.045,0).rotation.y = .6; add(bag, new THREE.TorusGeometry(.024,.007,6,18).rotateX(PI/2), mat('#e2b45a',{metal:true}), 0,0,.105);
  const bg = prop(bag, 0,0,0); let carried = true; bg.userData.tick = () => { if(carried) bg.position.set(younis.position.x+.17, younis.position.y-.16, younis.position.z+.5); };
  act(dorra,'idle'); look(MID, 1.4);
  const come = walk(younis, .12,-.42, 2.4);
  await tell(9); await come;
  const umb = new THREE.Group(); add(umb, turned([[.62,0],[.45,.16],[.22,.25],[0,.28]], 10), mat('#c0334d',{side:THREE.DoubleSide}), 0,0,.45, true); add(umb, new THREE.CylinderGeometry(.01,.01,.75,6).rotateX(PI/2), mat('#e2b45a',{metal:true}), 0,0,.1);
  const u = prop(umb, -.16,-.4,1.16); u.scale.setScalar(.05); act(younis,'reach'); younis.rotation.z = -.5; dorra.rotation.z = .5;
  fx.umbrella(); await tween(.7, t => u.scale.setScalar(.05+.95*t*(1+.15*Math.sin(t*PI))));
  act(dorra,'hold'); look(shot(-.16,-.4,.95, 1.7,1.75, 0,.15,.14), 1.6);
  await wait(2.2);
  look(shot(.3,-.4,.8, 2.2,1.8, 0,.3), 1.2);
  fx.whoosh(); carried = false; const b0 = bg.position.clone(); act(younis,'up');
  await tween(1.0, t => { bg.position.lerpVectors(b0, new V3(1.3,-.9,.25), t); bg.position.z += Math.sin(t*PI)*.6; bg.rotation.y = t*5; }, t=>t);
  await say(scenes[10].a[0]);
  await touch('انزلي ورا البوصلة');
  remove(u); const d0 = dorra.position.clone();
  act(dorra,'swim'); dorra.rotation.z = 1.2;
  await say(scenes[10].a[1], 1.6);
  await tween(1.0, t => { dorra.position.lerpVectors(d0, new V3(1.3,-.9,-.2), t); dorra.position.z += Math.sin(t*PI)*.9; });
  fx.splash(); await fadeTo(true, '#0a5a6e', .5);
  const reef = turn(() => makeSet('seabed'), SPREAD, {page:false, sec:1.2});
  await fadeTo(false, '#0a5a6e', .8); await reef;
  sfx.loop('deep'); sfx.loop('bubbles');
  const diver = actor('mermaid', -1.6,.0,'swim', 1.35);
  const bag2 = prop(bag.clone(), -.95,-.3,.4); bag2.userData.tick = () => {};
  const chest = new THREE.Group(); add(chest, new THREE.BoxGeometry(.6,.36,.26), mat('#8a4a2a'), 0,0,.13, true); for(const x of [-.2,.2]) add(chest, new THREE.BoxGeometry(.05,.37,.27), mat('#e2b45a',{metal:true}), x,0,.13);
  const lid = new THREE.Group(); lid.position.set(0,.18,.26); add(lid, new THREE.CylinderGeometry(.18,.18,.6,24,1,false,0,PI).rotateZ(PI/2), mat('#a35a32'), 0,-.18,0, true); chest.add(lid);
  prop(chest, .5,-.45,.29);
  lamp(0, .5,-.6,.9, 1.4, '#ffe0a0'); lamp(1, -.5,-1,1.6, .8, '#9fdcff');
  const swim = tween(3, t => { diver.position.set(-1.6+1.55*t, -.45*t, 1.35-.75*t); diver.rotation.z = .9; });
  for(const line of scenes[10].a.slice(2)) await say(line);
  await swim; act(diver,'idle'); diver.rotation.z = .5; diver.position.z = .42;
  look(shot(.2,-.4,.85, 1.8,1.6, .1,.24), 1.5);
  await tell(11);
  await touch('افتحي الصندوق');
  act(diver,'reach');
  fx.creak(); await tween(.9, t => lid.rotation.x = -t*1.9);
  const neck = new THREE.Group(); for(let i=0;i<22;i++){ const a = i/22*PI*2; ball(neck, i===16?.045:.028, mat('#fbf1e6',{glow:i===16?1.6:.45}), Math.cos(a)*.17, 0, Math.sin(a)*.2); }
  const n = prop(neck, .5,-.45,.4); await tween(1.4, t => n.position.set(.5-.4*t, -.45-.1*t, .4+.75*t)); act(diver,'up');
  n.userData.tick = t => n.rotation.z = Math.sin(t*1.5)*.5;
  await tell(11,'b');
  look(shot(.1,-.55,1.15, .55,.6, 0,.05,.1), 1.3); await wait(1.3, false);
  await fadeTo(true, '#fff6e6', .7);
  const room = turn(() => makeSet('chamber'), SPREAD, {page:false, sec:1.0});
  await fadeTo(false, '#fff6e6', .9); await room;
  const bride = actor('bride', -.1,-.4,'hold');
  const pearls = new THREE.Group(); for(let i=0;i<13;i++){ const a = PI*(i/12); ball(pearls, .016, mat('#fffaf0',{glow:.8}), Math.cos(a)*.08, -.02*Math.sin(a), -.085*Math.sin(a)); } bride.userData.head.parent.add(pearls); pearls.position.set(0,-.1,.02);
  lamp(0, 0,-1.1,1.6, 1.0, '#fff0d8'); sparkle(26, -.1,-.4,.3, .7, 1.5, '#ffffff', .1);
  look(shot(-.1,-.4,.92, 1.6,1.55, 0,.12,.14), 1.8);
  tween(3.2, t => bride.rotation.z = t*PI*2).catch(() => {}); act(bride,'dance');
  await say(scenes[12].a[0]); act(bride,'hold'); bride.rotation.z = 0;
  for(const line of scenes[12].a.slice(1)) await say(line);
  const rose = makeRose(); const r0 = prop(rose, .82,.5,.75); r0.scale.setScalar(.01); look(shot(.55,.1,.95, 1.7,1.6, -.2,.14), 1.4);
  tween(1.4, t => r0.scale.setScalar(.01+t)).catch(() => {}); bride.rotation.z = 2.4; act(bride,'idle');
  await tell(13);
}
function makeRose(){ const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(.012,.012,.36,6).rotateX(PI/2), mat('#2c6b4c'), 0,0,.18); for(let i=0;i<3;i++) ball(g, .075-i*.018, mat(['#a5182f','#c8324b','#e0566a'][i],{glow:.35}), 0,0,.37+i*.035, 1,1,.8, true); return g; }

async function chapter3(){
  await intro(2);
  await turn(() => { const s = makeSet('library'); silhouettes(); return s; }); silhouettes();
  const ward = actor('beauty', -1.4,-.4);
  prop(add(new THREE.Group(), turned([[0,0],[.16,0],[.05,.05],[.04,.32],[.2,.36],[0,.37]]), mat('#6b4224')).parent, .35,-.45,.29);
  prop(makeRose(), .35,-.45,.64);
  const dome = prop(add(new THREE.Group(), turned([[.2,0],[.2,.34],[.15,.46],[0,.5]]), mat('#cfefff',{opacity:.25, side:THREE.DoubleSide})).parent, .35,-.45,.65);
  lamp(0, -.2,-.9,1.4, 1.1); lamp(1, .35,-.8,1.1, .9, '#ff8a8a');
  const come = walk(ward, -.15,-.45, 2.6);
  await tell(14); await come;
  const notes = sparkle(12, 1.3,-.2,.9, .3, .8, '#ffe39a', .2);
  look(shot(.15,-.45,.9, 1.5,1.5, -.12,.2), 1.4);
  await tell(15);
  await touch('المسي الوردة');
  colourIn(.35,-.45,.9, 2.6).catch(() => {}); act(ward,'reach'); ward.rotation.z = .9;
  await tween(1.2, t => dome.position.set(.35+.55*t, -.45, .65+.35*t));
  const petal = prop(ball(new THREE.Group(), .05, mat('#d9243f',{glow:.6}), 0,0,0, 1,.6,.25), .35,-.45,1.05);
  await tween(2.2, t => petal.position.set(.35+Math.sin(t*9)*.18*(1-t*.3), -.45-t*.3, 1.05-.74*t), x=>x);
  const rings = [...Array(3)].map(() => prop(new THREE.Mesh(new THREE.TorusGeometry(.2,.01,8,64), mat('#ffd97a',{glow:.9})), .35,-.75,.36));
  fx.shimmer(); await tween(1.2, t => rings.forEach((r,i) => r.scale.setScalar(.1 + t*(3+i*1.6))));
  await tell(15,'b'); remove(notes);
  const zein = actor('beast', 1.75,-.35);
  look(MID, 1.4); act(ward,'idle'); ward.rotation.z = .6;
  const z = walk(zein, .3,-.38, 2.4); 
  await tell(16); await z; zein.rotation.z = -.5;
  await touch('حطّي إيدك في إيده');
  zein.userData.oud.visible = false; act(zein,'reach'); act(ward,'reach');
  look(shot(.05,-.4,.85, 1.4,1.5, 0,.14,.12), 1.2);
  await wait(2);
  await touch('ارسمي دايرة وابدئي الرقصة');
  await turn(() => makeSet('ballroom'), SPREAD, {page:false, sec:1.3});
  let w2 = actor('beauty', -.34,-.36), z2 = actor('beast', .34,-.36); z2.userData.oud.visible = false;
  lamp(0, 0,-.2,1.75, 1.6); lamp(1, 0,-1.2,1.3, .8);
  act(z2,'dance'); act(w2,'dance'); sfx.violin();
  let spinning = true, ang = 0;
  const driver = prop(new THREE.Group(), 0,0,0, (t,dt) => { ang += dt*1.4; w2.position.set(-Math.cos(ang)*.4, -.36 - Math.sin(ang)*.36, .29); z2.position.set(Math.cos(ang)*.4, -.36+Math.sin(ang)*.36, .29); w2.rotation.z = Math.sin(ang)*.8; z2.rotation.z = -Math.sin(ang)*.8; });
  look(shot(0,-.3,1.0, 2.1,2.0, .5,.2), 3);
  await say(scenes[17].b[0]);
  fx.shimmer();
  // on the first turn the apron becomes a golden dress
  const gown = actor('beautyGown', w2.position.x, w2.position.y, 'dance'); remove(w2); w2 = gown;
  sparkle(30, 0,-.35,.35, 1.2, 1.7, '#e0566a', -.11); sparkle(24, 0,-.35,.35, .8, 1.4, '#ffd97a', .25);
  await say(scenes[17].b[1]);
  look(shot(0,-.3,.7, 2.3,2.2, -.4,.75), 4);
  for(const line of scenes[17].b.slice(2)) await say(line);
  look(shot(0,-.36,.4, 1.6,1.6, 0,1.32,.06), 1.8);
  const s18 = scenes[18].a;
  await say(s18[0]);
  const dial = new THREE.Group(); add(dial, new THREE.TorusGeometry(.66,.02,8,80), mat('#e2b45a',{metal:true})); for(let i=0;i<12;i++){ const a = i*PI/6; ball(dial, i%3 ? .025 : .045, mat('#e0566a',{glow:.6}), Math.cos(a)*.66, Math.sin(a)*.66, 0); }
  const d = prop(dial, 0,-.36,.33); await tween(1.2, t => d.scale.setScalar(.2+.8*t));
  await say(s18[1]);
}

async function chapter4(){
  await intro(3);
  const set = await turn(() => makeSet('palace'), SPREAD);
  lamp(0, .55,.3,1.0, 1.3); lamp(1, -.3,-1,1.4, .7, '#bcd8ff');
  const hana = actor('cinderella', -.85,-.45);
  const c = set.carriage; c.userData.moving = true; sfx.loop('hooves');
  tween(5, t => c.position.x = -1.75*t, x=>x).then(() => { c.userData.moving = false; sfx.endLoop('hooves'); }, () => {});
  await tell(19);
  const birds = [0,1].map(i => prop(butterflyBird(i ? '#6fb4ff' : '#3f87e0'), 2,0,1.8));
  const tickBirds = birds.map(b => b.userData.tick);
  const ribbon = prop(new THREE.Mesh(new THREE.BufferGeometry(), mat('#5f9be8',{glow:.5, side:THREE.DoubleSide})), 0,0,0);
  const drawRibbon = () => { const a = birds[0].position, b = birds[1].position, mid = a.clone().lerp(b,.5); mid.z -= .18; mid.y -= .08; ribbon.geometry.dispose(); ribbon.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a.clone(), mid, b.clone()]), 24, .014, 6); };
  birds.forEach((b,i) => b.userData.tick = t => { tickBirds[i](t); const a = t*2 + i*PI*.7; b.position.set(hana.position.x + Math.cos(a)*.5, hana.position.y + Math.sin(a)*.3, 1.45 + Math.sin(t*3+i)*.1); b.rotation.z = a + PI; drawRibbon(); });
  fx.chirp(); fx.flutter(); act(hana,'up'); look(shot(-.85,-.45,1.05, 1.5,1.7, .12,.14,.14), 1.5);
  await tell(20);
  await turn(() => makeSet('clock'), SPREAD, {page:false, sec:1.3});
  const s = sets.at(-1), clock = s.clock;
  const runner = actor('cinderella', -.95,.2,'idle', .72);
  lamp(0, 0,0,1.4, 1.3, '#ffe7b0'); lamp(1, -.8,-1,1.3, .7, '#bcd8ff');
  clock.userData.a = -PI/6*.5; clock.userData.running = true; sfx.loop('tick');
  look(shot(0,.2,1.0, 2.6,2.2, 0,.2), 1.2);
  await say(scenes[21].a[0]);
  act(runner,'walk'); tween(.9, t => runner.position.set(-.95+.35*t, .2-.45*t, .72-.43*t), x=>x).catch(() => {});
  const run1 = walk(runner, .05,-.5, 1.9, 'up');
  look(shot(-.55,-.6,.5, 1.2,1.0, .15,.3), 1.2); await say(scenes[21].a[1]); await run1; look(shot(0,.2,1.0, 2.6,2.2, 0,.2), 1.2);
  await say(scenes[21].a[2]);
  const two = [0,1].map(i => prop(butterflyBird(i ? '#6fb4ff' : '#3f87e0'), i?1.8:-1.8,0,2));
  const hub = new V3(0,.8,1.29);
  const rib = prop(new THREE.Mesh(new THREE.BufferGeometry(), mat('#5f9be8',{glow:.6})), 0,0,0);
  await touch('المسي العصافير');
  fx.chirp(); fx.flutter();
  const f = two.map(b => b.position.clone());
  await tween(2.6, t => { two.forEach((b,i) => { const a = i*PI + t*PI*3; const to = new V3(hub.x+Math.cos(a)*.3, hub.y-.12, hub.z+Math.sin(a)*.3); b.position.lerpVectors(f[i], to, Math.min(1,t*1.8)); });
    const pts = []; for(let k=0;k<=40;k++){ const q = k/40*t, a = q*PI*5; pts.push(new V3(Math.cos(a)*.16*(1-q*.4), .76 - q*.05, hub.z - Math.sin(a)*.16*(1-q*.4) - .05)); }
    rib.geometry.dispose(); rib.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .02, 6); }, x=>x);
  clock.userData.running = false; sfx.endLoop('tick'); fx.stopclock();
  act(runner,'cheer'); sparkle(34, 0,.1,.4, 1.3, 1.6, '#dff0ff', .02);
  await say(scenes[22].a[0]); await say(scenes[22].a[1]);
  look(shot(.05,-.45,.95, 1.5,1.5, -.1,.14,.14), 1.4); act(runner,'wave');
  await say(scenes[22].a[2], 5);
  await touch('سيبي الشريط', 8);
  look(shot(0,.2,1.0, 2.2,2.0, 0,.18), 1.2);
  const hat = new THREE.Group(); add(hat, turned([[0,0],[.3,0],[.3,.03],[.18,.04],[.17,.36],[0,.37]]), mat('#17101f'), 0,0,0, true); add(hat, new THREE.TorusGeometry(.18,.025,8,32), mat('#e455b8',{glow:.6}), 0,0,.07);
  const h = prop(hat, .75,-.55,.29); h.scale.setScalar(.01); await tween(.8, t => h.scale.setScalar(.01+t));
  fx.spell(); rib.material = mat('#9b5fe8',{glow:.8}); sparkle(30, .4,-.2,.5, .6, 1.3, '#d79bff', .3);
  const r0 = rib.position.clone();
  tween(3, t => { rib.scale.setScalar(1-t*.95); rib.position.set(.75*t, -.55*t - .76*0*t, hub.z*.95*t + (.4-hub.z)*t*t + r0.z); rib.rotation.y = t*9; }).then(() => rib.visible = false, () => {});
  await tell(23);
}

async function chapter5(){
  await intro(4);
  await turn(() => { const s = makeSet('theatre'); silhouettes(); return s; }); silhouettes();
  const sahar = actor('sahar', 0,-.35,'bow');
  lamp(0, 0,-.9,1.7, 1.3, '#e3c0ff'); lamp(1, 0,.3,1.6, 1.2, '#ff8fe0');
  await say(scenes[24].a[0]);
  await touch('المسي الساحرة'); await colourIn(0,-.35,.9);
  act(sahar,'wave');
  for(const line of scenes[24].a.slice(1)) await say(line);
  const cards = [...Array(10)].map((_,i) => { const g = new THREE.Group(); add(g, new THREE.BoxGeometry(.14,.008,.21), mat('#fbf5e6',{glow:.4}), 0,0,0, true); const s = star(.04, i%2?'#e455b8':'#7a3bd0'); s.position.y = -.01; g.add(s); return prop(g, 0,0,-1); });
  cards.forEach(c => c.visible = false);
  const P = sahar.userData.P; act(sahar,'cast');
  look(shot(0,-.35,.95, 1.8,1.8, .5,.18,.14), 2);
  const s25 = scenes[25].a;
  await say(s25[0]);
  fx.whoosh(); await tween(1.0, t => P.flare = t); sparkle(44, 0,-.35,.3, .75, 1.7, '#e7a6ff', .3);
  await say(s25[1]); await say(s25[2], 1.4);
  cards.forEach((c,i) => { c.visible = true; c.userData.tick = t => { const a = t*2.2 + i*PI/5; c.position.set(Math.cos(a)*.62, -.35+Math.sin(a)*.36, .95 + Math.sin(a*2+i)*.3); c.rotation.z = a; }; });
  fx.spell(); tween(3, t => sahar.rotation.z = t*PI*4).then(() => sahar.rotation.z = 0, () => {});
  await say(s25[3]); await say(s25[4], 1.8);
  cards.forEach(remove); P.flare = .15; look(shot(0,-.3,1.0, 2.6,2.3, 0,.42), 1.8);
  // the five gifts come back
  const pearls = new THREE.Group(); for(let i=0;i<18;i++){ const a = i*PI/9; ball(pearls, .03, mat('#fbf1e6',{glow:.7}), Math.cos(a)*.14, 0, Math.sin(a)*.14); }
  const bow = new THREE.Group(); [-1,1].forEach(s => add(bow, new THREE.TorusGeometry(.085,.028,8,24).rotateX(PI/2), mat('#5f9be8',{glow:.6}), s*.09,0,0).scale.set(1.2,1,.75)); ball(bow, .045, mat('#5f9be8',{glow:.6}), 0,0,0);
  const clk = new THREE.Group(); ball(clk, .15, mat('#f6ead0',{glow:.6}), 0,0,0, 1,.25,1, true); add(clk, new THREE.TorusGeometry(.15,.018,8,40).rotateX(PI/2), mat('#e2b45a',{metal:true})); add(clk, new THREE.BoxGeometry(.012,.01,.11), mat('#2a2140'), 0,-.045,.05); add(clk, new THREE.BoxGeometry(.08,.01,.014), mat('#2a2140'), .035,-.045,0);
  const rs = makeRose(); rs.children.forEach(o => o.position.z -= .3);
  const gifts = [lantern(1.6), pearls, rs, bow, clk].map(o => { const q = prop(o, 0,0,-1); q.visible = false; return q; });
  let gr = .95, gz = 1.75, sp = 0;
  gifts.forEach((g,i) => g.userData.tick = t => { if(!g.userData.on) return; const a = PI*1.5 + (i-2)*.9 + sp*t; g.position.set(Math.cos(a)*gr, -.3 + Math.sin(a)*gr*.55, gz + Math.sin(t*2+i)*.05); });
  act(sahar,'up');
  const s26 = scenes[26].a;
  await say(s26[0]);
  for(let i=0;i<5;i++){ const g = gifts[i]; g.visible = true; g.userData.on = true; g.scale.setScalar(.01); const k = i===0?1.6:1; tween(.5, t => g.scale.setScalar(.01+k*t)).catch(() => {}); fx.shimmer(); await say(s26[i+1], 2.4); }
  await say(s26[6]);
  act(sahar,'cast');
  await tell(27);
  await touch('ارسمي نجمة بالعصاية');
  const pts = [...Array(11)].map((_,i) => { const a = PI/2 + i*PI*4/5; return new V3(Math.cos(a)*.42, 0, Math.sin(a)*.42); }).slice(0,6);
  const path = new THREE.CurvePath(); for(let i=0;i<5;i++) path.add(new THREE.LineCurve3(pts[i], pts[i+1]));
  const line = prop(new THREE.Mesh(new THREE.BufferGeometry(), mat('#fff3b0',{glow:2})), 0,-.75,1.5);
  fx.spell(); await tween(1.6, t => { const q = [...Array(60)].map((_,i) => path.getPoint(i/59*Math.max(.02,t)*.999)); line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, false, 'catmullrom', 0), 160, .016, 6); }, x=>x);
  await tween(2.0, t => { sp = t*2.4; gr = .95*(1-t)+.01; gz = 1.75; }, x=>x*x);
  for(const l of scenes[27].b) await say(l);
  fx.rise(); const boom = prop(star(.3, '#fff3c4'), 0,-.3,1.75); await tween(.9, t => { boom.scale.setScalar(1+t*14); boom.rotation.y = t*3; });
  await fadeTo(true, '#fff3d6', .5);
}

async function finale(){
  loadSong();
  const s = turn(() => makeSet('birthday'), shot(0,0,.95, 3.1,2.4, 0,.34), {page:false, sec:2});
  await fadeTo(false, '#fff3d6', 1.1); const set = await s;
  lamp(0, .2,-.15,1.35, 1.5, '#ffd08a'); lamp(1, -1.0,.3,1.2, .9);
  const all = [['rapunzel',-1.62,-.45,'cheer'],['mermaid',-.98,-.35,'wave'],['beast',.75,.35,'wave'],['beauty',1.12,.1,'cheer'],['cinderella',1.62,-.1,'wave'],['sahar',.92,-.5,'cheer']].map(a => actor(...a));
  sparkle(60, 0,-.2,.35, 1.8, 2.0, '#ffd97a', -.08);
  const s28 = scenes[28].a;
  await say(s28[0]); await say(s28[1]);
  look(shot(-.55,-.7,.6, 1.1,1.1, .2,.3), 1.6);
  await say(s28[2]);
  look(shot(.2,-.15,.85, 1.7,1.8, 0,.2), 2);
  await touch('افتحي الرسالة', 5);
  fx.page(); sfx.violin(); hush(); const L = $('#letter'); L.querySelector('h2').textContent = letter.title; const p = L.querySelector('p'); p.textContent = '';
  L.querySelector('.sign').textContent = letter.sign; L.querySelector('.sign').classList.remove('in'); L.classList.add('in');
  for(const line of letter.body.split('\n')){ const sp = document.createElement('span'); sp.textContent = line || ' '; p.appendChild(sp); await wait(line ? .9 : .2, false); }
  await wait(.8, false); L.querySelector('.sign').classList.add('in');
  await touch('اقلبي الصفحة', 20);
  L.classList.remove('in');
  all.forEach(a => act(a,'idle'));
  look(shot(.2,-.15,1.05, 1.2,1.5, 0,.12), 2);
  await tell(31);
  await touch('المسي الشمعة', 12);
  fx.puff(); set.flame.visible = false; lamps[0].userData.to = .15;
  const smoke = [...Array(10)].map(() => prop(ball(new THREE.Group(), .03, mat('#dfe6f4',{opacity:.35, glow:.4}), 0,0,0), .2,-.15,1.2));
  const puff = tween(1.8, t => smoke.forEach((o,i) => { const k = Math.max(0, t*1.4 - i*.04); o.position.set(.2+Math.sin(k*9+i)*.06*k, -.15, 1.2+k*.6); o.scale.setScalar(1+k*2); }), x=>x);
  await say(scenes[31].b[0]); await puff;
  smoke.forEach(remove);
  fly.visible = true; const a = toWorld(.2,-.15,1.8);
  await tween(2.4, t => { fly.position.copy(a).add(new V3(Math.sin(t*6)*.3, -t*.3, t*.7)); fly.rotation.set(1.1,0,Math.sin(t*4)*.4); });
  await say(scenes[31].b[1]);
}

// ---------- the song: up to the end of the title line; from the encrypted clip, else YouTube's own player
const SONG = {ids:['TPujSyd1EUk','BUoDZMvueMw','IOFJN8-1cDc'], start:0, length:101};
const song = {player:null, ready:null, playing:false, wanted:false, i:0};
const own = {audio:null, ok:false, ended:null};
const secret = new URLSearchParams(location.hash.slice(1)).get('k');
if(secret) (async () => {
  const raw = Uint8Array.from(atob(secret.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const b = await (await fetch('audio/song.bin?v=6')).arrayBuffer();
  const mp3 = await crypto.subtle.decrypt({name:'AES-GCM', iv:b.slice(0,12)}, key, b.slice(12));
  own.audio = new Audio(URL.createObjectURL(new Blob([mp3], {type:'audio/mpeg'}))); own.audio.preload = 'auto'; own.ok = true;
})().catch(e => console.warn('song', e.name));
// phones only allow sound that a touch has started once
addEventListener('pointerup', () => { sfx.unlock(); const a = own.audio; if(a && !a.dataset.go && a.paused){ a.dataset.go = 1; a.muted = true; a.play().then(() => { if(!song.wanted){ a.pause(); a.currentTime = 0; } a.muted = false; }, () => { a.muted = false; delete a.dataset.go; }); } }, true);
function loadSong(){
  if(own.ok) return Promise.resolve(true);
  return song.ready ??= new Promise(ok => {
    const fail = setTimeout(() => ok(false), 12000);
    window.onYouTubeIframeAPIReady = () => { song.player = new YT.Player('yt', {width:'100%', height:'100%', host:'https://www.youtube-nocookie.com', videoId:SONG.ids[0],
      playerVars:{start:SONG.start, playsinline:1, rel:0, controls:1},
      events:{ onReady:() => { clearTimeout(fail); ok(true); }, onStateChange:e => { song.playing = e.data === 1; },
        onError:() => { if(++song.i < SONG.ids.length && song.wanted) song.player.loadVideoById(SONG.ids[song.i], SONG.start); } }}); };
    const j = document.createElement('script'); j.src = 'https://www.youtube.com/iframe_api'; j.onerror = () => { clearTimeout(fail); ok(false); }; document.head.append(j); });
}
function stopSong(){ song.wanted = false; if(own.audio && !own.audio.paused) own.audio.pause(); $('#song').classList.remove('in'); try{ song.player?.pauseVideo?.(); }catch{} }
function snowfall(n=420){
  const a = new Float32Array(n*3); for(let i=0;i<n;i++) a.set([R()*4.4-2.2, R()*3-1.7, R()*2.6], i*3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a,3)); const m = snow.material.clone(); m.size = .045;
  const p = new THREE.Points(g, m); p.frustumCulled = false; const box = new THREE.Group(); box.add(p);
  const fl = mat('#f4faff',{glow:.8}), big = [...Array(16)].map(() => { const f = new THREE.Group(); for(let k=0;k<3;k++) add(f, new THREE.BoxGeometry(.075,.004,.008), fl).rotation.y = k*PI/3; f.userData.p = [R()*3.6-1.8, R()*2-1.4, R()*2.4]; box.add(f); return f; });
  return prop(box, 0,0,.3, (t,dt) => { const q = g.attributes.position; for(let i=0;i<n;i++){ let z = q.getZ(i) - Math.min(dt,.1)*(.16+(i%6)*.03); if(z < 0) z += 2.6; q.setZ(i,z); q.setX(i, q.getX(i)+Math.sin(t*.8+i)*.0006); } q.needsUpdate = true;
    big.forEach((f,i) => { const [x,y,z] = f.userData.p; f.position.set(x+Math.sin(t*.7+i)*.12, y, ((z-t*.13)%2.4+2.4)%2.4); f.rotation.y = t*.5+i; }); });
}
async function concert(){
  fly.visible = false; loadSong();
  const wide = shot(0,.1,1.0, 2.9,2.5, 0,.2, -.03);
  await turn(() => makeSet('lebanon'), wide, {sec:2});
  snowfall();
  lamp(0, 0,-.1,1.7, 1.6, '#fff0d0'); lamp(1, 0,-1.2,1.3, 1.0, '#ffc890');
  const singer = actor('singer', -.42,.36,'idle', .455);
  const mic = new THREE.Group(); add(mic, new THREE.CylinderGeometry(.007,.007,.78,6).rotateX(PI/2), mat('#c9ced8',{metal:true}), 0,0,.39); ball(mic, .026, mat('#22242e'), 0,.02,.8); add(mic, new THREE.CylinderGeometry(.07,.08,.015,20).rotateX(PI/2), mat('#22242e'), 0,0,.01); prop(mic, -.29,.12,.45);
  const reem = actor('reem', -1.5,-.62), amr = actor('amr', 1.5,-.62);
  const a = walk(amr, .55,-.62, 2.2), b = walk(reem, .07,-.62, 2.2); await a; await b;
  reem.rotation.z = 1; amr.rotation.z = -1;
  act(amr,'bow'); await wait(1.2); act(amr,'reach');
  await touch('شغّلي الأغنية', 9e9);
  act(singer,'sing'); act(amr,'lead'); act(reem,'follow');
  song.wanted = true; sfx.endLoop(); sfx.music(false);
  const id = run; let over = null;
  if(own.ok){ const a = own.audio; a.muted = !sound; a.currentTime = 0; over = new Promise(ok => a.onended = ok);
    await a.play().then(() => song.playing = true, () => over = null); if(id !== run) throw Stale; }
  if(!over){ $('#song').classList.add('in');
    own.ok = false; loadSong().then(ok => { if(id !== run || !song.wanted) return; if(!ok){ $('#song').classList.remove('in'); return; } song.player.setVolume(sound ? 100 : 0); song.player.loadVideoById(SONG.ids[song.i], SONG.start); }); }
  // they turn slowly around each other
  let clockT = 0; const r = .235;
  prop(new THREE.Group(), 0,0,0, (t,dt) => { clockT += dt; const q = Math.sin(clockT*.42)*.62, x = Math.cos(q)*r, y = Math.sin(q)*r, cx = .3 + Math.sin(clockT*.2)*.07;
    reem.position.set(cx-x, -.62-y, .33); amr.position.set(cx+x, -.62+y, .33); reem.rotation.z = 1.08 + q*.8; amr.rotation.z = -1.08 + q*.8; });
  // wait for the sound itself, so the minute is a minute of music
  for(let i=0; i<24 && !song.playing && $('#song').classList.contains('in'); i++) await wait(.5, false);
  const minute = wait(SONG.length, false);
  const drift = (async () => {
    await look(shot(.1,-.45,1.0, 2.1,2.1, -.2,.16, -.06), 9);
    await look(shot(-.15,.1,1.15, 1.9,2.0, .15,.12, -.06), 10);
    await look(shot(.3,-.62,.98, 1.35,1.6, .12,.15, -.08), 11);
    await look(shot(.05,-.4,.95, 2.2,2.1, -.28,.4, -.05), 13);
    await look(wide, 13);
    await look(shot(.3,-.62,.98, 1.45,1.7, -.18,.14, -.08), 14);
    await look(shot(-.1,-.2,1.05, 1.9,2.0, .22,.2, -.05), 14);
    await look(wide, 14); })();
  drift.catch(() => {});
  if(over){ minute.catch(() => {}); await Promise.race([over, minute.then(() => over)]); if(id !== run) throw Stale; } else await minute;
  if(!over && song.player?.setVolume) await tween(2.5, t => { try{ song.player.setVolume(100*(1-t)); }catch{} }, x=>x);
  stopSong(); sfx.music(true); fx.cheer(); act(singer,'bow'); act(amr,'idle'); act(reem,'idle');
  await wait(1.6);
}

async function ending(){
  fly.visible = true; fly.position.copy(toWorld(0,-.3,2.1)); fly.rotation.set(1.1,0,0);
  sfx.endLoop(); fx.fold(); sfx.violin();
  // everything folds back into the pages
  const gone = [...actors, ...props];
  await tween(.6, t => gone.forEach(o => o.scale.setScalar(Math.max(.001, (o.userData.size ?? (o.userData.size = o.scale.x))*(1-t))))); gone.forEach(remove);
  const s32 = scenes[32].a;
  const fold = Promise.all(sets.map(s => folds(s, 0, 2.2))); await say(s32[0]); await fold; sets.forEach(s => stage.remove(s.group)); sets = [];
  lamps.forEach(l => l.userData.to = 0);
  look({tgt:B(-.2,-.1,.5), w:3.2, h:3.2, az:0, el:.85, low:.06, roll:-.08}, 2.6);
  fx.book(); await tween(2.6, t => { S.k = PI*t; S.shift = -1.05*t; });
  const b0 = fly.position.clone(); await tween(1.8, t => { fly.position.lerpVectors(b0, B(.62,-.98,.57), t); fly.rotation.set(TILT,0,-.5*t); });
  await say(s32[1]); await say(s32[2]);
  look(HALL, 2.6); await wait(1.2, false);
  fx.curtain(); await tween(2.6, t => S.curtain = 1-t);
  await say(s32[3], 5);
  await touch('من الأول', 9e9);
}

const parts = [prologue, chapter1, chapter2, chapter3, chapter4, chapter5, finale, concert, ending];
function clearAll(){ stopSong(); sfx.endLoop(); sfx.music(true); [...actors, ...props].forEach(remove); sets.forEach(s => stage.remove(s.group)); sets = []; lamps.forEach(l => { l.userData.to = 0; l.intensity = 0; });
  wash.uWR.value = 99; card(null); $('#letter').classList.remove('in'); $('#hint').hidden = true; hush(); }
function resetWorld(){ clearAll(); fly.visible = false; $('#bar').hidden = true; }
async function play(from=0){
  kill(); const id = run; clearAll(); setPaused(false);
  if(from > 0){ S.k = 0; S.shift = 0; S.curtain = 1; fly.visible = false; snap(SPREAD); $('#bar').hidden = false; $('#fade').style.opacity = 0; }
  try{ for(let i=from; i<parts.length; i++){ document.querySelectorAll('#dots button').forEach((b,j) => b.classList.toggle('on', j === i)); await parts[i](); if(id !== run) return; } play(0); }
  catch(e){ if(e !== Stale) console.error(e); }
}

// ---------- input: tap to hurry or touch, drag to look around, pinch or wheel to zoom
const pointers = new Map(); let moved = 0, pinch = 0;
const el = renderer.domElement;
el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX,e.clientY]); if(pointers.size === 1) moved = 0; pinch = 0; });
el.addEventListener('pointermove', e => { const p = pointers.get(e.pointerId); if(!p) return; const dx = e.clientX-p[0], dy = e.clientY-p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx)+Math.abs(dy);
  if(pointers.size === 1){ user.az = Math.max(-1, Math.min(1, user.az - dx*.006)); user.el = Math.max(-.3, Math.min(.9, user.el + dy*.004)); }
  else { const [a,b] = [...pointers.values()], d = Math.hypot(a[0]-b[0], a[1]-b[1]); if(pinch) user.zoom = Math.max(.55, Math.min(1.6, user.zoom*pinch/d)); pinch = d; moved = 99; } });
const up = e => { if(!pointers.delete(e.pointerId)) return; pinch = 0; if(!pointers.size && moved < 12 && e.type === 'pointerup') tap(); };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', e => { e.preventDefault(); user.zoom = Math.max(.55, Math.min(1.6, user.zoom*(1+e.deltaY*.001))); }, {passive:false});
function tap(){ if(paused) return setPaused(false); if(touchWait) touchWait.go(); else if(hurry){ hurry.t = hurry.sec; } }
function setPaused(v){ paused = v; sfx.hold(v); if(song.wanted && own.ok){ v ? own.audio.pause() : own.audio.play(); } else if(song.wanted && song.player?.playVideo) v ? song.player.pauseVideo() : song.player.playVideo(); $('#pause').textContent = v ? 'كمّلي' : 'استني'; }
$('#hint').addEventListener('click', () => touchWait && touchWait.go());
$('#pause').addEventListener('click', () => setPaused(!paused));
let sound = true;
$('#sound').addEventListener('click', e => { sound = !sound; sfx.mute(!sound); if(own.audio) own.audio.muted = !sound; song.player?.setVolume?.(sound ? 100 : 0); e.currentTarget.textContent = sound ? 'اكتمي' : 'الصوت'; });
$('#letter').addEventListener('click', () => touchWait && touchWait.go());
document.querySelectorAll('#dots button').forEach((b,i) => b.addEventListener('click', () => play(i)));

function resize(){ renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize); resize();

const clock = new THREE.Clock(); let time = 0;
renderer.setAnimationLoop(() => {
  const real = Math.min(clock.getDelta(), .1), dt = paused ? 0 : real*speed;
  time += paused ? 0 : real;
  for(const w of [...tweens]){ if(!tweens.has(w)) continue; w.t += dt; const x = Math.min(1, w.t/w.sec); w.fn(w.e(x)); if(x >= 1){ tweens.delete(w); w.done(); } }
  for(const a of actors) a.userData.tick(time, real*(paused?0:1));
  for(const p of props) if(p.userData.tick) p.userData.tick(time, dt);
  for(const s of sets) s.tick(time, paused?0:real);
  shared.uK.value = S.k; shared.uShift.value = S.shift; shared.uCurtain.value = S.curtain; shared.uTime.value = time;
  const phi = 25*PI/180, gL = new V3(-Math.cos(S.k)*Math.cos(phi), Math.sin(phi), Math.sin(S.k)*Math.cos(phi));
  const c = new V3(Math.cos(phi), Math.sin(phi), 0).cross(gL).normalize(); if(c.z<0) c.negate(); shared.uC.value.copy(c);
  updateSpine();
  flyMesh.material.userData.flap.value = .65 + .35*Math.sin(time*(fly.visible?6:3));
  const sp = snow.geometry.attributes.position;
  for(let i=0;i<sp.count;i++){ let z = sp.getZ(i) - (paused?0:real)*(.35 + (i%5)*.05); if(z<-4) z += 12; sp.setZ(i,z); }
  sp.needsUpdate = true;
  dust.visible = fly.visible; dust.position.copy(fly.position); dust.rotation.z = time*.25;
  lamps.forEach(l => l.intensity += ((l.userData.to||0) - l.intensity)*Math.min(1, real*3));
  placeCamera();
  composer.render();
});
window.book = {get chapter(){ return [...document.querySelectorAll('#dots button')].findIndex(b => b.classList.contains('on')); }, play, tap, get label(){ return touchWait ? $('#hint').textContent : $('#caption').textContent; }, get waiting(){ return !!touchWait; }, stage, cam};
$('#loading').hidden = true; $('#fade').style.opacity = 0;
play(+params.get('ch') || 0);

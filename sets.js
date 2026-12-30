import * as THREE from 'three';
import {mat, add, ball, turned} from './actors.js?v=9';
const PI = Math.PI, R = Math.random;
const S = a => { const s = new THREE.Shape(); s.moveTo(...a[0]); for(const p of a.slice(1)) s.lineTo(...p); s.closePath(); return s; };
const gold = () => mat('#e2b45a', {metal:true});
const lineM = new THREE.LineBasicMaterial({color:'#f0cd84'});

// a standing paper cutout: shape drawn in (width, height), feet on the page
function cut(shape, color, {depth=.014, glow=0, edge=true}={}){
  const g = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled:false, curveSegments:24});
  g.rotateX(PI/2);
  const m = new THREE.Mesh(g, mat(color, {glow})); m.castShadow = m.receiveShadow = true;
  if(edge) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 35), lineM));
  return m;
}
const disc = (r, color, o) => { const s = new THREE.Shape(); s.absarc(0,0,r,0,PI*2); return cut(s, color, o); };
function starShape(r, n=5, k=.45){ const p=[]; for(let i=0;i<n*2;i++){ const a = PI/2 + i*PI/n, q = i%2 ? r*k : r; p.push([Math.cos(a)*q, Math.sin(a)*q]); } return S(p); }
export const star = (r, color='#ffd97a') => cut(starShape(r), color, {glow:1.1, edge:false});
function cloudHill(w, h, bumps, color){ const s = new THREE.Shape(); s.moveTo(-w/2, 0);
  for(let i=0;i<bumps;i++){ const x0 = -w/2 + w*i/bumps, x1 = x0 + w/bumps, mid = (x0+x1)/2, hh = h*(.55 + .45*Math.sin((i+.5)/bumps*PI));
    s.lineTo(x0, hh*.72); s.quadraticCurveTo(mid, hh*1.18, x1, hh*.72); }
  s.lineTo(w/2, 0); s.closePath(); return cut(s, color); }
function peaks(w, h, color){ return cut(S([[-w/2,0],[-w*.34,h*.72],[-w*.22,h*.45],[-w*.04,h],[w*.14,h*.5],[w*.29,h*.82],[w/2,0]]), color); }
function house(w, h, wall, roof){ const g = new THREE.Group();
  g.add(cut(S([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]]), wall)); const r = cut(S([[-w*.66,h],[0,h+w*.75],[w*.66,h]]), roof, {depth:.02}); r.position.y = -.004; g.add(r);
  const win = mat('#ffc963', {glow:1.3}); for(const x of [-.22,.22]) add(g, new THREE.BoxGeometry(w*.17,.01,h*.22), win, x*w, -.02, h*.55);
  return g; }
function fir(h, color='#1f5a4a'){ return cut(S([[-.03,0],[.03,0],[.03,h*.14],[h*.3,h*.14],[h*.1,h*.45],[h*.23,h*.45],[h*.07,h*.72],[h*.15,h*.72],[0,h],[-h*.15,h*.72],[-h*.07,h*.72],[-h*.23,h*.45],[-h*.1,h*.45],[-h*.3,h*.14],[-.03,h*.14]]), color); }
function bloom(r, color){ const g = new THREE.Group(), m = mat(color, {glow:.3});
  for(let i=0;i<5;i++){ const a = i*PI*.4; ball(g, r*.55, m, Math.cos(a)*r*.55, 0, Math.sin(a)*r*.55, 1,.4,1); }
  ball(g, r*.3, mat('#ffd76a', {glow:.8}), 0,-r*.25,0); return g; }
function bush(color){ const g = new THREE.Group(), leaf = mat('#2c6b4c');
  for(let i=0;i<5;i++){ ball(g, .09, leaf, -.2+i*.1, 0, .05+R()*.04, 1,.7,1); const f = bloom(.035+R()*.02, color); f.position.set(-.2+i*.1+R()*.04, -.075, .09+R()*.08); g.add(f); }
  return g; }
export function lantern(s=1){ const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(.075,.06,.14,6,1,true).rotateX(PI/2), mat('#ffd58a', {glow:1.25, side:THREE.DoubleSide}));
  for(const z of [.07,-.07]) add(g, new THREE.TorusGeometry(z>0?.075:.06,.008,6,6).rotateZ(PI/2), gold(), 0,0,z);
  add(g, turned([[.085,0],[0,.06]], 6), gold(), 0,0,.07); g.scale.setScalar(s); return g; }
export function butterflyBird(color){ const g = new THREE.Group(), m = mat(color, {glow:.35, side:THREE.DoubleSide});
  ball(g, .055, m, 0,0,0, .85,1.3,.85, true); ball(g, .042, m, 0,-.065,.035, 1,1,1, true);
  const beak = add(g, new THREE.ConeGeometry(.016,.045,8).rotateX(PI), mat('#f2a93c'), 0,-.11,.03); beak.rotation.x = 0;
  [-1,1].forEach(s => ball(g, .008, mat('#101020'), s*.022,-.096,.052));
  const wings = [-1,1].map(s => { const j = new THREE.Group(); g.add(j); const w = new THREE.ShapeGeometry(S([[0,.04],[s*.19,.07],[s*.13,-.0],[s*.16,-.04],[0,-.05]])); add(j, w, m); return [j,s]; });
  g.userData.tick = t => wings.forEach(([j,s]) => j.rotation.y = s*Math.sin(t*13)*.8);
  return g; }

/* A set is a list of pop-up pieces. Each piece hinges up from the page. */
export function popSet(){
  const group = new THREE.Group(), pieces = [], ticks = [];
  const put = (obj, x, y, z=0, delay=null) => { const h = new THREE.Group(); h.position.set(x,y,.285); obj.position.z += z; h.add(obj); group.add(h);
    pieces.push({h, delay:delay ?? Math.min(.55, Math.max(0, (1.2-y)*.2))}); return obj; };
  const set = {group, put, ticks, amount:0,
    open(a){ set.amount = a; for(const p of pieces){ const x = Math.min(1, Math.max(0, (a - p.delay)/(1-.55))); const e = x<1 ? 1 - Math.pow(1-x,3) + Math.sin(x*PI)*.08 : 1;
        p.h.rotation.x = -(1-e)*PI/2; p.h.visible = x > 0; } group.visible = a > 0; },
    tick(t, dt){ for(const f of ticks) f(t, dt); }};
  return set;
}
function sky(set, color, moon=true){
  const b = cloudHill(3.7, 1.95, 7, color); set.put(b, 0, 1.12);
  if(moon){ const m = disc(.2, '#fff0c2', {glow:1.0}); set.put(m, .95, 1.07, 1.45); }
  const st = []; for(let i=0;i<16;i++){ const s = star(.022+R()*.02, '#fff2c8'); set.put(s, -1.6+R()*3.2, 1.08, .75+R()*.85); st.push(s); }
  set.ticks.push(t => st.forEach((s,i) => s.scale.setScalar(.75 + .35*Math.sin(t*3+i*2))));
}
function flowers(set, color){ for(const [x,y,s] of [[-1.78,-.95,1],[-1.4,-1.18,.7],[1.72,-1.0,1],[1.35,-1.2,.65],[-1.9,.2,.8],[1.9,.15,.8]]){ const b = bush(color); b.scale.setScalar(s); set.put(b, x, y); } }
function floor(set, color, rx=1.25, ry=.62){ const s = new THREE.Shape(); s.absellipse(0,0,rx,ry,0,PI*2); const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 48), mat(color)); m.receiveShadow = true; m.position.set(0,-.3,.335); set.group.add(m);
  const e = new THREE.Line(new THREE.BufferGeometry().setFromPoints(s.getPoints(64).map(p => new THREE.Vector3(p.x,p.y,.005))), lineM); m.add(e); }
function water(set, colors, y0=.55){ const ws = colors.map((c,i) => { const s = new THREE.Shape(); s.moveTo(-1.95,0); for(let k=0;k<13;k++){ const x = -1.95+k*.3; s.quadraticCurveTo(x+.15, .2+i*.0, x+.3, .09); } s.lineTo(1.95,0); s.closePath();
    const w = cut(s, c); set.put(w, 0, y0 - i*.2, -i*.02); return w; });
  set.ticks.push(t => ws.forEach((w,i) => { w.position.x = Math.sin(t*1.4+i*2.1)*.07; w.position.z = -i*.02 + Math.sin(t*2+i)*.018; })); }

export const builders = {
  intro(color, accent){ const set = popSet();
    set.put(cloudHill(2.5, 1.7, 5, color), 0, .55);
    const halo = new THREE.Group(); add(halo, new THREE.TorusGeometry(.66,.018,8,80).rotateX(PI/2), gold()); add(halo, new THREE.TorusGeometry(.73,.007,8,80).rotateX(PI/2), gold());
    for(let i=0;i<12;i++){ const s = star(.035, accent); const a = i*PI/6; s.position.set(Math.cos(a)*.66, -.02, Math.sin(a)*.66); halo.add(s); }
    set.put(halo, 0, .45, .72); set.ticks.push(t => halo.rotation.y = t*.25);
    const stand = add(new THREE.Group(), turned([[0,0],[.42,0],[.42,.05],[.36,.08],[0,.08]]), mat(accent)); set.put(stand.parent, 0, -.35, 0, 0);
    flowers(set, accent); return set; },

  lanterns(){ const set = popSet(); sky(set, '#4b3a7a');
    set.put(peaks(2.6, 1.15, '#7563a8'), -.5, .9); set.put(peaks(1.9, .85, '#8a78bd'), 1.0, .84);
    for(const [x,w,h] of [[.55,.24,.34],[.86,.3,.5],[1.18,.22,.3],[1.45,.26,.4]]) set.put(house(w,h,'#f0dcc0','#b04a5c'), x, .66);
    // the lamplighter's tower
    const tw = new THREE.Group(); add(tw, turned([[0,0],[.27,0],[.21,1.05],[0,1.05]], 8), mat('#e8d9bd'), 0,0,0, true);
    add(tw, turned([[0,1.05],[.31,1.05],[.31,1.1],[0,1.1]], 8), gold()); add(tw, turned([[.18,1.1],[.18,1.36],[0,1.36]], 8), mat('#ffd37a', {glow:1}));
    add(tw, turned([[.3,1.34],[.04,1.66],[0,1.66]], 8), mat('#2f7a68'), 0,0,0, true); const s = star(.07); s.position.z = 1.76; tw.add(s);
    for(const z of [.2,.5,.8]) add(tw, new THREE.BoxGeometry(.09,.03,.14), mat('#ffc963', {glow:1.3}), 0,-.25+z*.05,z);
    set.put(tw, -1.3, .48);
    water(set, ['#3f5f9e','#2f4a86'], .5);
    for(const [x,h] of [[-1.75,.62],[1.75,.7],[1.55,.45]]) set.put(fir(h), x, .2);
    flowers(set, '#f08fb0'); return set; },

  harbour(){ const set = popSet(); sky(set, '#1f6b73');
    const lh = new THREE.Group(); add(lh, turned([[0,0],[.19,0],[.12,.9],[0,.9]], 24), mat('#f3ead8'), 0,0,0, true);
    for(const z of [.22,.55]) add(lh, turned([[.176-z*.07,z],[.163-z*.07,z+.14]], 24), mat('#c94b3f'));
    add(lh, turned([[.1,.9],[.1,1.1],[0,1.1]], 12), mat('#ffe08a', {glow:1.4})); add(lh, turned([[.16,1.08],[0,1.3]], 12), mat('#c94b3f'), 0,0,0, true);
    const beam = add(lh, new THREE.ConeGeometry(.22,1.3,24,1,true).translate(0,-.65,0).rotateZ(PI/2), mat('#ffe9a8', {glow:1.2, opacity:.16, side:THREE.DoubleSide}), 0,0,1.0);
    set.put(lh, -1.38, .62); set.ticks.push(t => beam.rotation.z = Math.sin(t*.8)*1.1);
    const ship = new THREE.Group(); ship.add(cut(S([[-.34,.16],[.34,.16],[.22,0],[-.22,0]]), '#8a4a2a')); ship.add(cut(S([[.02,.2],[.02,.82],[.32,.24]]), '#f6ead2')); ship.add(cut(S([[-.02,.2],[-.02,.66],[-.28,.24]]), '#e9b9a0'));
    set.put(ship, 1.18, .72, .12); set.ticks.push(t => { ship.position.x = Math.sin(t*.5)*.14; ship.rotation.y = Math.sin(t*1.6)*.06; });
    water(set, ['#2f8f93','#1f7a86','#195f74'], .72);
    const pier = new THREE.Group(); add(pier, new THREE.BoxGeometry(2.3,.62,.06), mat('#a86a3c'), 0,0,.03, true); for(let i=0;i<9;i++) add(pier, new THREE.BoxGeometry(.008,.62,.062), mat('#6b3f22'), -1.0+i*.25,0,.032);
    set.put(pier, 0, -.32, 0, 0); flowers(set, '#f5a15f'); return set; },

  seabed(){ const set = popSet(); set.put(cloudHill(3.7, 2.0, 6, '#0f4f66'), 0, 1.12);
    for(const [x,y,h,c] of [[-1.5,.8,1.3,'#1f8f7a'],[-1.15,.65,.8,'#2aa883'],[1.45,.8,1.2,'#1f8f7a'],[1.1,.6,.7,'#2aa883'],[.3,.95,1.0,'#177060']]){
      const s = new THREE.Shape(); s.moveTo(-.07,0); s.bezierCurveTo(-.3,h*.4,.15,h*.6,-.02,h); s.bezierCurveTo(.3,h*.7,-.05,h*.4,.09,0); const w = cut(s,c); set.put(w,x,y);
      set.ticks.push(t => w.rotation.y = Math.sin(t*1.3+x*3)*.1); }
    for(const [x,y,c] of [[-1.7,.1,'#e8615a'],[1.75,0,'#f08a5d'],[-.85,.55,'#d9548a']]){ const k = new THREE.Group(), m = mat(c, {glow:.3});
      for(let i=0;i<7;i++){ const a = -1.1+i*.37; const b = add(k, new THREE.CapsuleGeometry(.025,.3+R()*.2,4,8).rotateX(PI/2).translate(0,0,.2), m); b.rotation.y = a; } set.put(k,x,y); }
    const fish = [...Array(9)].map((_,i) => { const f = new THREE.Group(); const s = new THREE.Shape(); s.absellipse(0,0,.08,.045,0,PI*2); f.add(cut(s, ['#ffcf5c','#ff8f6b','#9fe3ff'][i%3], {glow:.4})); f.add(cut(S([[-.07,0],[-.14,.045],[-.14,-.045]]), '#fff2c8'));
      set.group.add(f); return f; });
    const bub = [...Array(34)].map(() => ball(set.group, .012+R()*.024, mat('#cdf6ff', {glow:.6, opacity:.55}), -1.8+R()*3.6, -.6+R()*1.5, R()*2));
    set.ticks.push((t,dt) => { fish.forEach((f,i) => { const d = i%2?1:-1, x = ((t*.35*d + i*.47) % 3.8 + 3.8) % 3.8 - 1.9; f.position.set(x, .2+(i%4)*.18, .55+(i%5)*.22+Math.sin(t*2+i)*.05); f.scale.x = d; });
      for(const b of bub){ b.position.z += dt*.3; if(b.position.z > 2.1) b.position.z = .3; } });
    return set; },

  chamber(){ const set = popSet(); set.put(cloudHill(3.4, 1.9, 1, '#3d5f86'), 0, 1.05);
    const win = new THREE.Group(); const a = new THREE.Shape(); a.moveTo(-.32,0); a.lineTo(-.32,.75); a.absarc(0,.75,.32,PI,0,true); a.lineTo(.32,0); a.closePath(); win.add(cut(a,'#16335c',{glow:.5}));
    for(let i=0;i<22;i++){ const d = add(win, new THREE.BoxGeometry(.006,.004,.07), mat('#bfe4ff', {glow:.9}), -.28+R()*.56, -.03, R()*.95); d.userData.z = R()*.95; }
    set.put(win, -.95, 1.0, .35); set.ticks.push(t => win.children.forEach(d => { if('z' in d.userData) d.position.z = ((d.userData.z - t*.7) % .9 + .9) % .9 + .05; }));
    const mir = new THREE.Group(); const o = new THREE.Shape(); o.absellipse(0,0,.34,.52,0,PI*2); const gl = cut(o, '#bfe6ee', {glow:.45}); gl.position.z = .72; mir.add(gl);
    add(mir, new THREE.TorusGeometry(.43,.045,12,60).rotateX(PI/2), gold(), 0,-.01,.72).scale.set(.82,1,1.25); add(mir, new THREE.BoxGeometry(.06,.05,.25), gold(), 0,0,.1);
    set.put(mir, .82, .62); floor(set, '#24406e'); flowers(set, '#f7f2ea'); return set; },

  library(){ const set = popSet(); set.put(cloudHill(3.7, 1.9, 1, '#6e2038'), 0, 1.15);
    for(const x of [-1.45,-.8,.8,1.45]){ const sh = new THREE.Group(); add(sh, new THREE.BoxGeometry(.56,.14,1.5), mat('#4a2a18'), 0,0,.75, true);
      for(let r=0;r<4;r++){ let bx = -.24; while(bx < .2){ const w = .03+R()*.04, h = .2+R()*.09; add(sh, new THREE.BoxGeometry(w,.04,h), mat(['#c9a35a','#28468c','#8a2740','#24483f','#f4e5c5'][(R()*5)|0]), bx+w/2, -.075, .08+r*.35+h/2); bx += w+.006; } }
      set.put(sh, x, .82); }
    for(const x of [-.34,.34]){ const c = new THREE.Group(); add(c, turned([[0,0],[.08,0],[.02,.05],[.015,.45],[.05,.48],[0,.48]]), gold()); add(c, turned([[.022,.48],[.022,.62],[0,.62]]), mat('#f7ecd2')); const f = ball(c, .022, mat('#ffcf6a', {glow:1.8}), 0,0,.67, 1,1,1.7); set.ticks.push(t => f.scale.z = 1.6+Math.sin(t*11+x*9)*.35); set.put(c, x, .6); }
    for(const s of [-1,1]) for(const [x,y] of [[.62,.45],[1.12,.3],[1.72,.55]]){ const g = new THREE.Group(); add(g, turned([[0,0],[.07,0],[.1,.14],[0,.14]], 16), mat('#b5603a'), 0,0,0, true);
      const leaf = mat('#3d8a5a'); for(let i=0;i<9;i++){ const a = i*2.4; ball(g, .06, leaf, Math.cos(a)*.08, Math.sin(a)*.05, .2+(i%4)*.06, 1,.45,1.4); } const f = bloom(.04, ['#f7d9e0','#ffd27a','#c8324b'][(x*10|0)%3]); f.position.set(0,-.1,.34); g.add(f); set.put(g, s*x, y, 0, .45); }
    for(const x of [-1.9,-.65,.65,1.9]){ add(set.put(new THREE.Group(), x, 1.0, 0, .2), new THREE.BoxGeometry(.035,.03,1.9), mat('#cfe8ee',{glow:.5}), 0,0,.95); }
    floor(set, '#7a2a3e'); flowers(set, '#c8324b'); return set; },

  ballroom(){ const set = popSet(); set.put(cloudHill(3.7, 2.0, 1, '#1f3568'), 0, 1.15);
    for(const x of [-.95,0,.95]){ const a = new THREE.Shape(); a.moveTo(-.25,0); a.lineTo(-.25,.9); a.absarc(0,.9,.25,PI,0,true); a.lineTo(.25,0); a.closePath(); const w = cut(a,'#10224a',{glow:.6}); set.put(w, x, 1.1, .15);
      for(let i=0;i<8;i++){ const s = ball(set.group, .012, mat('#ffffff',{glow:1}), x-.2+R()*.4, 1.06, .5+R()*.8); set.ticks.push((t,dt) => { s.position.z -= dt*.18; if(s.position.z < .45) s.position.z = 1.35; }); } }
    for(const x of [-1.6,-.48,.48,1.6]){ const c = new THREE.Group(); add(c, turned([[0,0],[.13,0],[.08,.08],[.065,1.35],[.11,1.45],[0,1.45]], 16), mat('#e9c987',{glow:.2}), 0,0,0, true); set.put(c, x, .85); }
    const ch = new THREE.Group(); add(ch, new THREE.TorusGeometry(.34,.016,8,40), gold()); add(ch, new THREE.TorusGeometry(.18,.012,8,32), gold(), 0,0,.12);
    for(let i=0;i<10;i++){ const a = i*PI/5; ball(ch, .026, mat('#fff0bd',{glow:1.7}), Math.cos(a)*.34, Math.sin(a)*.34, .06); ball(ch, .016, mat('#dff4ff',{glow:.8}), Math.cos(a)*.34, Math.sin(a)*.34, -.07, 1,1,2); }
    add(ch, new THREE.CylinderGeometry(.006,.006,.7,6).rotateX(PI/2), gold(), 0,0,.46); set.put(ch, 0, .25, 1.62, .5); set.ticks.push(t => ch.rotation.z = t*.3);
    floor(set, '#c9a35a', 1.5, .75); floor(set, '#f4e5c5', 1.0, .5); set.group.children.at(-1).position.z = .34; flowers(set, '#c8324b'); return set; },

  palace(){ const set = popSet(); sky(set, '#27457a');
    const castle = new THREE.Group(); castle.add(cut(S([[-.6,0],[.6,0],[.6,.55],[-.6,.55]]), '#cfe0f4'));
    const gate = new THREE.Shape(); gate.moveTo(-.13,0); gate.lineTo(-.13,.2); gate.absarc(0,.2,.13,PI,0,true); gate.lineTo(.13,0); gate.closePath(); const g = cut(gate,'#ffca6b',{glow:1}); g.position.y = -.025; castle.add(g);
    for(const [x,w,h] of [[-.6,.2,1.05],[.6,.2,1.05],[-.3,.17,.85],[.3,.17,.85],[0,.26,1.25]]){ const t = new THREE.Group(); t.add(cut(S([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]]), '#e8f1fc'));
      t.add(cut(S([[-w*.7,h],[0,h+w*1.5],[w*.7,h]]), '#4f7fc4')); add(t, new THREE.BoxGeometry(w*.24,.012,w*.5), mat('#ffc963',{glow:1.3}), 0,-.022,h*.82); t.position.set(x, -.03, 0); castle.add(t); }
    set.put(castle, .55, .9);
    for(const [x,h] of [[-1.75,.75],[-1.45,.5],[1.75,.65]]) set.put(fir(h, '#35607a'), x, .45);
    const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
    ball(body, .2, mat('#e2b45a',{glow:.25}), 0,0,.3, 1,.75,.92, true); ball(body, .09, mat('#ffd88a',{glow:1.1}), 0,-.13,.31, 1,.35,1.15);
    add(body, turned([[.09,0],[0,.09]]), gold(), 0,0,.47); for(let i=0;i<8;i++) add(body, new THREE.TorusGeometry(.2,.007,6,40).rotateX(PI/2), gold(), 0,0,.3).rotation.z = i*PI/8;
    const wheels = [-.17,.19].map((x,i) => { const w = new THREE.Group(); add(w, new THREE.TorusGeometry(i?.13:.1,.016,8,32).rotateX(PI/2), gold()); for(let k=0;k<4;k++) add(w, new THREE.BoxGeometry(i?.25:.19,.008,.008), gold()).rotation.y = k*PI/4; w.position.set(x,-.17,i?.14:.11); car.add(w); return w; });
    const horse = new THREE.Group(), wm = mat('#f6f4fb',{glow:.25}); horse.position.x = -.5; car.add(horse);
    ball(horse, .11, wm, 0,0,.25, 1.35,.7,.9, true); const neck = add(horse, new THREE.CapsuleGeometry(.045,.14,4,10).rotateX(PI/2), wm, -.13,0,.35, true); neck.rotation.y = -.55;
    ball(horse, .055, wm, -.2,0,.44, 1.4,.9,.95, true); for(let i=0;i<5;i++) ball(horse, .028, mat('#9fc0e8'), -.1-i*.018, 0, .47-i*.028-(i?0:.02));
    const legs = [-.09,-.04,.06,.11].map(x => { const j = new THREE.Group(); j.position.set(x,0,.2); add(j, new THREE.CapsuleGeometry(.018,.17,4,8).rotateX(PI/2).translate(0,0,-.09), wm); horse.add(j); return j; });
    set.put(car, 1.5, -.05, 0, .5); set.carriage = car;
    set.ticks.push((t,dt) => { const v = car.userData.moving ? 1 : 0; wheels.forEach(w => w.rotation.y -= dt*7*v); legs.forEach((l,i) => l.rotation.y = Math.sin(t*10+i*1.7)*.5*v); body.position.z = Math.sin(t*10)*.008*v; });
    flowers(set, '#9fd0f5'); return set; },

  clock(){ const set = popSet(); set.put(cloudHill(3.6, 1.9, 1, '#1b2c58'), 0, 1.15);
    const c = new THREE.Group(); const face = disc(.68, '#f6ead0', {glow:.35}); c.add(face); add(c, new THREE.TorusGeometry(.69,.05,12,80).rotateX(PI/2), gold());
    for(let i=0;i<12;i++){ const a = i*PI/6, m = add(c, new THREE.BoxGeometry(.028,.02,i%3?.07:.13), mat('#2a2140'), Math.sin(a)*.55, -.03, Math.cos(a)*.55); m.rotation.y = a; }
    const hand = (len,w) => { const j = new THREE.Group(); j.position.y = -.05; add(j, new THREE.BoxGeometry(w,.015,len).translate(0,0,len*.42), mat('#2a2140')); c.add(j); return j; };
    const hr = hand(.34,.05), mn = hand(.52,.03); ball(c, .055, gold(), 0,-.06,0);
    hr.rotation.y = -PI/6*.05; c.userData = {min:mn, running:true, a:-PI/6*.55};
    set.put(c, 0, .9, 1.0, .1); set.clock = c;
    set.ticks.push((t,dt) => { if(c.userData.running && c.userData.a < -.07) c.userData.a += dt*.055; mn.rotation.y = c.userData.a; });
    for(let i=0;i<5;i++){ const s = add(new THREE.Group(), new THREE.BoxGeometry(1.1-i*.13,.16,.09), mat(i%2?'#cfe0f4':'#e8f1fc'), 0,0,.045+i*.09, true).parent; set.put(s, -.95, -.05+i*.13, 0, .1); }
    const sl = new THREE.Group(), glass = mat('#9fdcf5',{glow:.35});
    ball(sl, .06, glass, -.06,0,.035, 1.35,.75,.55, true); ball(sl, .05, glass, .05,0,.075, 1.1,.75,.8, true); add(sl, new THREE.CylinderGeometry(.014,.008,.09,8).rotateX(PI/2), glass, .085,0,.04, true); ball(sl, .018, mat('#ffffff',{glow:1}), -.07,-.03,.075); sl.scale.setScalar(1.5);
    set.put(sl, -.55, -.55, 0, .5); set.slipper = sl; floor(set, '#2b4a80'); flowers(set, '#9fd0f5'); return set; },

  theatre(){ const set = popSet(); set.put(cloudHill(3.5, 2.0, 1, '#24103f'), 0, 1.15);
    for(const s of [-1,1]){ const sh = new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(0,1.95); sh.lineTo(-s*.85,1.95); sh.bezierCurveTo(-s*.5,1.5,-s*.05,1.2,-s*.32,.7); sh.bezierCurveTo(-s*.45,.45,-s*.4,.2,-s*.55,0); sh.closePath();
      const c = cut(sh, '#7a1f6a', {depth:.03}); set.put(c, s*1.8, .7); for(let i=1;i<4;i++) add(c, new THREE.CylinderGeometry(.018,.018,1.5,8).rotateX(PI/2), mat('#8e2a7c'), -s*i*.11, -.035, 1.05); }
    set.put(cloudHill(3.6, .26, 9, '#7a1f6a'), 0, .72, 1.72);
    const hung = [...Array(9)].map((_,i) => { const g = new THREE.Group(), x = -1.2+i*.3, len = .25+((i*7)%5)*.09; add(g, new THREE.CylinderGeometry(.003,.003,len,5).rotateX(PI/2), gold(), 0,0,-len/2); const st = star(.065,'#e8e6ff'); st.position.z = -len-.04; g.add(st); set.put(g, x, .75, 1.72, .5); return g; });
    set.ticks.push(t => hung.forEach((g,i) => g.rotation.y = Math.sin(t*1.5+i)*.12));
    floor(set, '#4a1f6e', 1.35, .68); floor(set, '#2b1046', .85, .43); set.group.children.at(-1).position.z = .34; flowers(set, '#d255c4'); return set; },

  birthday(){ const set = popSet(); sky(set, '#38528c');
    const castle = new THREE.Group(); for(const [x,w,h] of [[-.42,.2,.6],[.42,.2,.6],[-.22,.18,.82],[.22,.18,.82],[0,.26,1.05]]){ const t = new THREE.Group(); t.add(cut(S([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]]), '#f4e5c5')); t.add(cut(S([[-w*.7,h],[0,h+w*1.4],[w*.7,h]]), '#86acd8')); add(t, new THREE.BoxGeometry(w*.25,.012,w*.55), mat('#ffc963',{glow:1.3}), 0,-.022,h*.75); t.position.set(x,0,0); castle.add(t); }
    set.put(castle, -1.05, .7);
    const cake = new THREE.Group(); const tier = (r,z,h,c) => { add(cake, turned([[0,z],[r,z],[r,z+h],[0,z+h]]), mat(c,{glow:.2}), 0,0,0, true); add(cake, new THREE.TorusGeometry(r,.014,8,60), gold(), 0,0,z+h); for(let i=0;i<24;i++){ const a = i*PI/12; ball(cake, .022, mat('#fff6e8',{glow:.45}), Math.cos(a)*r, Math.sin(a)*r, z+h-.035); } };
    add(cake, turned([[0,0],[.3,0],[.06,.05],[.05,.12],[.5,.14],[0,.16]]), gold()); tier(.43,.16,.2,'#f6c9cf'); tier(.29,.36,.18,'#fbf0dc'); tier(.17,.54,.15,'#f6c9cf');
    add(cake, turned([[.022,.69],[.022,.86],[0,.86]]), mat('#86acd8')); const flame = ball(cake, .035, mat('#ffd05a',{glow:2.2}), 0,0,.92, 1,1,1.8);
    for(const [a,z,r] of [[-2.1,.4,.42],[-1.2,.58,.3],[-.5,.4,.42]]){ const f = bloom(.07,'#c8324b'); f.position.set(Math.cos(a)*r, Math.sin(a)*r, z); cake.add(f); }
    const bow = mat('#7fb2e8',{glow:.3}); [-1,1].forEach(s => { const l = add(cake, new THREE.TorusGeometry(.07,.022,8,24).rotateX(PI/2), bow, s*.075,-.44,.27); l.scale.set(1.2,1,.7); }); ball(cake, .035, bow, 0,-.45,.27);
    set.put(cake, .2, -.15, 0, .2); set.flame = flame; set.ticks.push(t => { flame.scale.z = 1.7 + Math.sin(t*13)*.3; });
    const bottle = new THREE.Group(); add(bottle, turned([[0,0],[.11,0],[.12,.04],[.12,.22],[.045,.28],[.045,.34],[0,.34]]), mat('#bfe8d8',{opacity:.38, glow:.3})); add(bottle, turned([[0,.34],[.055,.34],[.05,.4],[0,.4]]), mat('#8a5a34'));
    for(let i=0;i<7;i++){ const s = star(.028); s.position.set(-.06+R()*.12, -.02+R()*.05, .05+R()*.17); s.rotation.y = R()*3; bottle.add(s); } set.put(bottle, -.55, -.7, 0, .4);
    const pearls = new THREE.Group(); for(let i=0;i<20;i++){ const a = i*PI/10; ball(pearls, .028, mat('#fbf1e6',{glow:.4}), Math.cos(a)*.17, Math.sin(a)*.12, .03); } set.put(pearls, .85, -.75, 0, .4);
    const l = lantern(1.3); set.put(l, 1.35, -.2, .12, .3); const rose = new THREE.Group(); add(rose, new THREE.CylinderGeometry(.01,.01,.3,6).rotateX(PI/2), mat('#2c6b4c'), 0,0,.15); const rb = bloom(.1,'#c8324b'); rb.position.z = .33; rose.add(rb); set.put(rose, 1.05, -.45, 0, .45);
    flowers(set, '#f08fb0'); return set; },

  // a winter stage in the mountains of Lebanon: cedars, an arched stone house, old columns, a cable car
  lebanon(){ const set = popSet(); const snowM = '#e9f1fb';
    const back = cloudHill(3.8, 2.1, 1, '#16264f'); set.put(back, 0, 1.2);
    const ridge = (x,y,w,h,c) => { const g = new THREE.Group(); g.add(peaks(w,h,c)); const s = cut(S([[-w*.04-w*.09,h*.76],[-w*.04,h],[-w*.04+w*.1,h*.7],[w*.03,h*.78],[-w*.03,h*.66],[-w*.08,h*.75]]), snowM); s.position.y = -.02; g.add(s); const s2 = cut(S([[w*.24,h*.7],[w*.29,h*.82],[w*.37,h*.55],[w*.31,h*.64]]), snowM); s2.position.y = -.02; g.add(s2); set.put(g,x,y); };
    ridge(-.7,1.12,2.6,1.55,'#4d6a9c'); ridge(.95,1.07,2.2,1.25,'#6483b4');
    const moon = disc(.15,'#fff3cf',{glow:1}); set.put(moon, -1.25, 1.15, 1.72);
    const st = [...Array(14)].map(() => { const s = star(.018+R()*.016,'#fff2c8'); set.put(s, -1.6+R()*3.2, 1.16, 1.2+R()*.6); return s; }); set.ticks.push(t => st.forEach((s,i) => s.scale.setScalar(.75+.35*Math.sin(t*2+i*2))));
    // cedars: flat spreading tiers
    const cedar = (x,y,h) => { const g = new THREE.Group(); add(g, turned([[0,0],[.07*h,0],[.035*h,h*.8],[0,h*.9]],10), mat('#5a3c28'), 0,0,0,true);
      [[.3,.62],[.48,.52],[.65,.38],[.8,.24],[.93,.12]].forEach(([z,r],i) => { const o = i%2?.05:-.05; ball(g, r*h, mat('#24604a'), o*h,0,z*h, 1,.5,.13, true); ball(g, r*h*.93, mat(snowM,{glow:.2}), o*h,-.01,z*h+.045*h, 1,.5,.09); }); set.put(g,x,y); };
    cedar(-1.72,.55,1.15); cedar(1.78,.5,1.0); cedar(-1.85,-.15,.6); cedar(1.88,-.2,.55);
    // stone house: red tiles, triple arch
    const h = new THREE.Group(); h.add(cut(S([[-.34,0],[.34,0],[.34,.5],[-.34,.5]]), '#d9c3a0',{depth:.03})); const rf = cut(S([[-.4,.5],[-.24,.7],[.24,.7],[.4,.5]]), '#b5452f',{depth:.04}); rf.position.y = -.01; h.add(rf);
    for(const x of [-.14,0,.14]){ const q = new THREE.Shape(); q.moveTo(-.052,.16); q.lineTo(-.052,.32); q.absarc(0,.32,.052,PI,0,true); q.lineTo(.052,.16); q.closePath(); const w = cut(q,'#ffca6b',{glow:1}); w.position.set(x,-.04,0); h.add(w); }
    set.put(h, 1.22, .62, 0);
    // stage between old stone columns
    const deck = new THREE.Group(); add(deck, turned([[0,0],[.82,0],[.82,.16],[0,.16]],48), mat('#6b4a36'), 0,0,0,true).scale.set(1,.5,1); add(deck, new THREE.TorusGeometry(.82,.014,8,64), gold(), 0,0,.16).scale.set(1,.5,1); set.put(deck, 0,.45,0,.1);
    for(const x of [-.98,-.72,.72,.98]){ const c = new THREE.Group(), m = mat('#d8c39c',{glow:.15}); add(c, turned([[0,0],[.1,0],[.075,.06],[.065,1.18],[.11,1.27],[0,1.27]],14), m, 0,0,0,true); set.put(c, x*1.02, .72); }
    const lintel = new THREE.Group(); add(lintel, new THREE.BoxGeometry(2.25,.16,.12), mat('#d8c39c',{glow:.15}), 0,0,.06,true); add(lintel, new THREE.BoxGeometry(2.2,.15,.045), mat(snowM,{glow:.2}), 0,0,.14); set.put(lintel, 0,.72,1.27,.45);
    // the name on the backcloth
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g2 = cv.getContext('2d'); const gr = g2.createLinearGradient(0,0,0,256); gr.addColorStop(0,'#5f93d6'); gr.addColorStop(1,'#cfe4fb'); g2.fillStyle = gr; g2.fillRect(0,0,512,256); g2.fillStyle = '#17264f'; g2.font = '96px Sch'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('ماجد',345,70); g2.fillText('المهندس',345,165);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.25,.62).rotateX(PI/2), new THREE.MeshBasicMaterial({map:tx, color:'#b9c4d8'})); const ch = new THREE.Group(); ch.add(cloth); set.put(ch, 0,.92,.93,.4);
    // choir in the shadow behind him
    for(let i=0;i<9;i++){ const x = -.6+i*.15; if(Math.abs(x) < .1) continue; const q = new THREE.Shape(); q.moveTo(-.055,0); q.lineTo(-.05,.2); q.quadraticCurveTo(-.045,.25,-.018,.262); q.absarc(0,.3,.042,PI*1.35,-PI*.35,true); q.quadraticCurveTo(.045,.25,.05,.2); q.lineTo(.055,0); q.closePath(); const c = cut(q,'#1b1d33'); set.put(c, x, .64, .16+(i%2)*.03, .45); }
    // string lights
    const bulbs = [...Array(26)].map((_,i) => { const u = i/25, x = -1.7+u*3.4; const b = ball(new THREE.Group(), .022, mat(i%3?'#ffd98a':'#ffb0a0',{glow:1.6}), 0,0,0); const k = new THREE.Group(); k.add(b); set.put(k, x, .18, 1.62-Math.abs(Math.sin(u*PI*3))*.16, .5); return b; }); set.ticks.push(t => bulbs.forEach((b,i) => b.scale.setScalar(.85+.2*Math.sin(t*2.4+i*1.3))));
    // cable car
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.9,1.05,1.35), new THREE.Vector3(1.9,1.05,2.05)]), lineM); set.group.add(wire);
    const car = new THREE.Group(); add(car, new THREE.BoxGeometry(.17,.08,.13), mat('#c8322f'), 0,0,-.17,true); add(car, new THREE.BoxGeometry(.13,.085,.055), mat('#ffe0a0',{glow:1}), 0,0,-.15); add(car, new THREE.CylinderGeometry(.005,.005,.11,5).rotateX(PI/2), gold(), 0,0,-.05); set.group.add(car);
    set.ticks.push(t => { const u = .5+.5*Math.sin(t*.12); car.position.set(-1.7+3.4*u, 1.0, 1.387+.626*u); car.visible = wire.visible = set.amount > .95; });
    floor(set, '#dfe9f7', 1.55, .72); set.group.children.filter(o => o.isMesh).at(-1).position.y = -.5;
    for(const [x,y,r] of [[-1.5,-.95,.2],[1.55,-1.0,.22],[-1.2,-1.15,.13],[1.25,-1.18,.13]]){ const b = new THREE.Group(); ball(b, r, mat(snowM,{glow:.15}), 0,0,0, 1.5,.8,.55); set.put(b,x,y); }
    return set; },
};

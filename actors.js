import * as THREE from 'three';
const PI = Math.PI;

// wash: everything outside the radius is a navy paper silhouette, inside it is in colour
export const wash = {uWC:{value:new THREE.Vector3()}, uWR:{value:99}};
const ramp = new THREE.DataTexture(new Uint8Array([105,105,105,255, 175,175,175,255, 232,232,232,255, 255,255,255,255]), 4, 1);
ramp.needsUpdate = true;
function patch(m, silhouette){
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, wash);
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'uniform vec3 uWC; uniform float uWR; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>
       float wd = distance(vWp, uWC) + sin(vWp.x*23.)*.03 + sin(vWp.z*31.)*.03 - uWR;
       if(wd > 0.) gl_FragColor.rgb = ${silhouette} + gl_FragColor.rgb*.05;
       if(uWR < 8.) gl_FragColor.rgb += vec3(1.,.66,.26)*exp(-pow(wd/.03,2.));`);
  };
  m.customProgramCacheKey = () => 'w' + silhouette;
  return m;
}
const cache = new Map();
export function mat(color, {glow=0, metal=false, opacity=1, side=THREE.FrontSide}={}){
  const k = [color,glow,metal,opacity,side].join();
  if(cache.has(k)) return cache.get(k);
  let m;
  const extra = opacity < 1 ? {transparent:true, opacity, depthWrite:false} : {};
  if(metal) m = new THREE.MeshStandardMaterial({color, metalness:.85, roughness:.32, side, ...extra});
  else m = new THREE.MeshToonMaterial({color, gradientMap:ramp, emissive:color, emissiveIntensity:glow || .12, side, ...extra});
  patch(m, glow || metal ? 'vec3(.5,.34,.12)' : 'vec3(.022,.03,.085)');
  cache.set(k, m); return m;
}
const inkM = new THREE.MeshBasicMaterial({color:'#2a1626', side:THREE.BackSide});
inkM.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, wash);
  sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal*.008;\n vWp = (modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader = 'uniform vec3 uWC; uniform float uWR; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if(distance(vWp,uWC) > uWR) gl_FragColor.rgb = vec3(.62,.42,.14);');
};

export function add(parent, geo, material, x=0, y=0, z=0, ink=false){
  const o = new THREE.Mesh(geo, material); o.position.set(x,y,z); o.castShadow = true;
  if(ink) o.add(new THREE.Mesh(geo, inkM));
  parent.add(o); return o;
}
export const ball = (p, r, m, x,y,z, sx=1,sy=1,sz=1, ink=false) => { const o = add(p, new THREE.SphereGeometry(r,24,18), m, x,y,z, ink); o.scale.set(sx,sy,sz); return o; };
// capsule hanging from its pivot, along -z
const limb = (p, r, len, m, ink=true) => { const g = new THREE.CapsuleGeometry(r, len, 4, 12); g.rotateX(PI/2); g.translate(0,0,-len/2); return add(p, g, m, 0,0,0, ink); };
const joint = (p, x=0, y=0, z=0) => { const g = new THREE.Group(); g.position.set(x,y,z); p.add(g); return g; };
// solid of revolution around z from [radius, height] pairs
export const turned = (pts, seg=36) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.rotateX(PI/2); return g; };
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 8);

/* A person about 1.15 units tall, facing -y (the camera).
   o: skin, hair, style, dress|coat|suit, accent, legs, shoes, hat, cape, veil */
export function person(o){
  const root = new THREE.Group(), body = joint(root);
  const skin = mat(o.skin || '#f0bd93', {glow:.22}), hair = mat(o.hair || '#3b2216'), cloth = mat(o.top, {side:THREE.DoubleSide}),
        trim = mat(o.accent || '#e9c987', {metal:true}), legM = mat(o.legs || o.skin || '#f0bd93'), shoe = mat(o.shoes || '#3a2418');
  const hips = joint(body, 0, 0, .43);
  const legs = [-1,1].map(s => { const h = joint(hips, s*.062, 0, 0); limb(h, .043, .17, legM);
    const k = joint(h, 0, 0, -.19); limb(k, .036, .17, legM); ball(k, .052, shoe, 0, -.025, -.205, 1, 1.45, .75, true); return {h, k}; });
  const spine = joint(hips);
  add(spine, turned([[0,0],[.095,0],[.082,.07],[.105,.18],[.098,.235],[.055,.275],[0,.28]]), cloth, 0,0,0, true).scale.set(1, .82, 1);
  add(spine, new THREE.TorusGeometry(.086, .013, 8, 32), trim, 0,0,.05).scale.set(1, .82, 1);
  let skirt = null;
  if(o.dress){
    const w = o.dress === 'gown' ? .36 : .27, low = o.dress === 'short' ? -.24 : -.4;
    skirt = joint(spine, 0, 0, .05);
    add(skirt, turned([[w, low-.05],[w*.93, low+.06],[w*.62, low+.22],[.13, -.08],[.088, .0]]), cloth, 0,0,0, true).scale.set(1, .88, 1);
    add(skirt, new THREE.TorusGeometry(w*.995, .011, 8, 48), trim, 0,0,low-.045).scale.set(1, .88, 1);
    add(skirt, new THREE.TorusGeometry(w*.66, .006, 8, 48), trim, 0,0,low+.2).scale.set(1, .88, 1);
  } else if(o.coat){ add(spine, turned([[.17,-.14],[.12,-.02],[.09,.07]]), cloth, 0,0,0, true).scale.set(1,.85,1); }
  const arms = [-1,1].map(s => { const sh = joint(spine, s*.125, 0, .215); ball(sh, .045, cloth, 0,0,0, 1,1,1, true);
    limb(sh, .034, .12, cloth); const el = joint(sh, 0,0,-.135); limb(el, .03, .11, o.sleeves === false ? skin : cloth);
    ball(el, .036, skin, 0,0,-.15, 1,1,1.1, true); const hand = joint(el, 0,0,-.16); return {sh, el, hand, s}; });
  const neck = joint(spine, 0,0,.27); limb(neck, .032, .01, skin, false);
  const head = joint(neck, 0,0,.03);
  const R = .175;
  ball(head, R, skin, 0,0,.165, 1,.94,1, true);
  // face
  const white = mat('#ffffff', {glow:.55}), iris = mat(o.eyes || '#4a2a17'), dark = mat('#1c0d0a'), shine = mat('#ffffff', {glow:1});
  const eyes = [-1,1].map(s => { const e = joint(head, s*.064, -.152, .168);
    ball(e, .037, white, 0,0,0, 1,.45,1.18); ball(e, .025, iris, -s*.003,-.016,-.003, 1,.4,1.15); ball(e, .012, dark, -s*.003,-.025,-.003, 1,.4,1.2);
    ball(e, .007, shine, .007,-.03,.01);
    add(e, tube([[-.036,-.012,.034],[0,-.022,.05],[.036,-.012,.036]], .0055), dark);
    add(e, tube([[-.03,.0,.075],[0,-.008,.086],[.03,.0,.078]], .0062), hair); return e; });
  ball(head, .014, skin, 0,-.168,.125, 1,1,.9);
  const blush = mat('#e8837c', {opacity:.55}); [-1,1].forEach(s => ball(head, .028, blush, s*.105,-.128,.11, 1,.3,.65));
  const lips = mat('#a8324a');
  const smile = add(head, tube([[-.036,-.158,.092],[0,-.166,.072],[.036,-.158,.092]], .0075), lips);
  const open = ball(head, .024, mat('#5a1424'), 0,-.158,.08, 1,.4,1); open.visible = false;
  // hair
  const cap = add(head, new THREE.SphereGeometry(R*1.07, 32, 20, 0, PI*2, 0, PI*.56), hair, 0,.012,.172, true); cap.rotation.x = PI/2 - .42;
  const locks = joint(head);
  if(o.style === 'curls'){ for(let i=0;i<34;i++){ const a = i*2.39996, z = .9 - (i/33)*1.15, r = Math.sqrt(Math.max(0,1-z*z));
      const x = Math.cos(a)*r*R*1.08, y = Math.sin(a)*r*R*1.02; if(y < -.055 && z < .62) continue; ball(locks, .062, hair, x, y+.018, .17+z*R*1.08, 1,1,1, true); } }
  if(o.style === 'waves' || o.style === 'long'){ for(const s of [-1,0,1]) for(let j=0;j<6;j++)
      ball(locks, .085-j*.005, hair, s*(.115+Math.sin(j*1.9)*.018), .075+(s?0:.05), .15-j*.068, 1, .7, 1.1, j===5);
    [-1,1].forEach(s => add(locks, tube([[s*.05,-.14,.33],[s*.15,-.11,.24],[s*.17,-.06,.1],[s*.15,-.05,-.02]], .022), hair)); }
  if(o.style === 'braid'){ for(let j=0;j<8;j++) ball(locks, .056-j*.003, hair, -.14-Math.sin(j*.5)*.02, -.06-j*.006, .1-j*.058, 1,1,1.15, true);
    ball(locks, .025, trim, -.14,-.11,-.36); [-1,1].forEach(s => add(locks, tube([[0,-.15,.33],[s*.12,-.13,.28],[s*.165,-.07,.17]], .026), hair)); }
  if(o.style === 'bun'){ ball(locks, .09, hair, 0,.05,.36, 1,1,.85, true); add(locks, new THREE.TorusGeometry(.065,.012,8,24), trim, 0,.05,.32);
    [-1,1].forEach(s => add(locks, tube([[0,-.155,.325],[s*.13,-.12,.29],[s*.17,-.05,.13]], .022), hair)); }
  if(o.style === 'short'){ for(let i=0;i<9;i++) ball(locks, .05, hair, -.12+i*.03, -.115-Math.sin(i/8*PI)*.022, .295+Math.sin(i*1.7)*.012, 1,1,.8); }
  if(o.hat === 'top'){ const h = joint(head, .02,.01,.325); h.rotation.y = .14; add(h, turned([[0,0],[.17,0],[.17,.012],[.11,.016],[.105,.17],[0,.175]]), mat('#17101f'), 0,0,0, true);
    add(h, new THREE.TorusGeometry(.11,.016,8,32), mat(o.accent || '#b53d9a', {glow:.5}), 0,0,.035); }
  if(o.hat === 'cap'){ const h = joint(head, 0,0,.315); add(h, turned([[0,.02],[.185,.0],[.19,.02],[.14,.075],[0,.085]]), mat('#22344f'), 0,.01,0, true); ball(h, .06, mat('#1b2a41'), 0,-.16,.005, 1.4,1,.22); }
  if(o.hat === 'tiara'){ const t = add(head, new THREE.TorusGeometry(.11,.01,8,32,PI), trim, 0,-.06,.31); t.rotation.x = PI/2; ball(head, .022, mat('#dff4ff',{glow:.9}), 0,-.075,.43); }
  if(o.glasses) [-1,1].forEach(s => { const g = add(head, new THREE.TorusGeometry(.046,.005,8,24), trim, s*.064,-.19,.168); g.rotation.x = PI/2; });
  if(o.scarf){ const sc = mat(o.scarf); const k = add(head, new THREE.SphereGeometry(R*1.12, 32, 16, 0, PI*2, 0, PI*.42), sc, 0,.015,.175, true); k.rotation.x = PI/2 - .55; ball(head, .06, sc, .13,.1,.1, 1,.7,1.4, true); }
  if(o.apron){ const ap = joint(spine, 0,0,.05); add(ap, new THREE.CylinderGeometry(.11,.235,.36,24,1,true,-.8,1.6).rotateX(PI/2).translate(0,0,-.2), mat(o.apron, {side:THREE.DoubleSide, glow:.2})).rotation.z = PI; add(spine, new THREE.BoxGeometry(.11,.02,.13), mat(o.apron), 0,-.082,.12);
    [-.09,0,.09].forEach(x => ball(spine, .012, trim, x, -.2, -.22)); }
  if(o.wand){ const w = joint(arms[1].hand); w.rotation.x = -PI/2; add(w, new THREE.CylinderGeometry(.009,.009,.34,8).rotateX(PI/2), mat('#e2b45a',{metal:true}), 0,0,.1); ball(w, .032, mat(o.wand, {glow:2}), 0,0,.3, 1,1,1.5); }
  if(o.fan){ const f = joint(arms[0].hand); add(f, new THREE.CircleGeometry(.13, 12, .35, PI-.7).rotateX(PI/2), mat(o.fan, {side:THREE.DoubleSide, glow:.3}), 0,-.02,0); }
  if(o.oud){ const d = joint(spine, .02,-.14,.06); d.rotation.y = .9; ball(d, .11, mat('#9a5a2c'), 0,0,0, 1,.45,1.25, true); add(d, new THREE.BoxGeometry(.03,.02,.24), mat('#3a2012'), 0,0,.22); ball(d, .028, mat('#3a2012'), 0,-.05,.01, 1,.2,1); root.userData.oud = d; }
  let cape = null;
  if(o.cape || o.veil){ const g = new THREE.PlaneGeometry(1,1,10,12), base = g.attributes.position.array.slice();
    cape = add(o.veil ? head : spine, g, o.veil ? mat('#ffffff', {opacity:.45, side:THREE.DoubleSide, glow:.6}) : mat(o.cape, {side:THREE.DoubleSide}));
    cape.userData = {base, top:o.veil ? .33 : .235, len:o.veil ? .62 : .62, w:o.veil ? .26 : .24}; }

  // ---------- acting: every pose is a set of joint angles, the figure eases toward it
  const cur = {}, seed = Math.random()*9;
  const P = {pose:'idle', mouth:0, flare:0};
  function angles(t){
    const b = Math.sin(t*2.2), a = {z:0, lean:0, spin:0, nod:b*.025, tilt:Math.sin(t*1.1)*.045, twist:0,
      lx:0, ly:.22, le:-.15, rx:0, ry:-.22, re:-.15, lh:0, lk:0, rh:0, rk:0};
    const p = P.pose;
    if(p === 'walk'){ const s = Math.sin(t*9); Object.assign(a, {lh:s*.6, rh:-s*.6, lk:Math.max(0,-s)*.8, rk:Math.max(0,s)*.8, lx:-s*.5, rx:s*.5, z:Math.abs(Math.cos(t*9))*.035, lean:.06}); }
    if(p === 'wave') Object.assign(a, {ry:-2.3, re:0, rx:-.2, twist:Math.sin(t*9)*.55, tilt:.12});
    if(p === 'hold') Object.assign(a, {lx:-1.15, rx:-1.15, ly:-.2, ry:.2, le:-.55, re:-.55, nod:.1});
    if(p === 'up') Object.assign(a, {lx:-2.3+b*.04, rx:-2.3+b*.04, ly:.25, ry:-.25, le:-.25, re:-.25, nod:-.2});
    if(p === 'reach') Object.assign(a, {rx:-1.55, ry:.05, re:-.05, lean:.1});
    if(p === 'sing') Object.assign(a, {rx:-.75, ry:.35, re:-1.7, lx:-.3, ly:.75+Math.sin(t*1.7)*.25, le:-.6, tilt:Math.sin(t*1.7)*.18, nod:-.14, z:b*.01});
    if(p === 'dance') Object.assign(a, {lx:-.5, rx:-1.2, ly:1.25+b*.15, ry:.0, le:-.2, re:-.9, lh:Math.sin(t*4)*.22, rh:-Math.sin(t*4)*.22, z:Math.abs(Math.sin(t*4))*.045, tilt:Math.sin(t*2)*.14});
    if(p === 'cast') Object.assign(a, {ry:-2.0+Math.sin(t*5)*.35, rx:-.7+Math.cos(t*5)*.45, re:-.1, ly:.9, lx:-.2, le:-.5, tilt:-.1, nod:-.1});
    if(p === 'cheer') Object.assign(a, {ly:2.4+Math.sin(t*10)*.2, ry:-2.4-Math.sin(t*10)*.2, z:Math.abs(Math.sin(t*5))*.09});
    if(p === 'sit') Object.assign(a, {z:-.26, lh:-1.45, rh:-1.45, lk:1.35, rk:1.35, lx:-.5, rx:-.5, le:-.5, re:-.5});
    if(p === 'bow') Object.assign(a, {lean:.45, nod:.25, rx:-.4, ry:-1.0, re:-.2});
    if(p === 'swim'){ const s = Math.sin(t*5); Object.assign(a, {lean:.95, nod:-.75, lx:-2.5+s*.5, rx:-2.5-s*.5, ly:.35, ry:-.35, lh:s*.4, rh:-s*.4, z:b*.04}); }
    return a;
  }
  root.userData = {...root.userData, P, head, hands:arms.map(x => x.hand), tick(t, dt){
    t += seed; const a = angles(t), f = Math.min(1, dt*11);
    for(const k in a) cur[k] = k in cur ? cur[k] + (a[k]-cur[k])*f : a[k];
    body.position.z = cur.z; spine.rotation.x = cur.lean; hips.rotation.z = cur.spin;
    head.rotation.set(cur.nod, cur.tilt, 0);
    arms[0].sh.rotation.set(cur.lx, cur.ly, 0); arms[0].el.rotation.x = cur.le;
    arms[1].sh.rotation.set(cur.rx, cur.ry, 0); arms[1].el.rotation.set(cur.re, cur.twist, 0);
    legs[0].h.rotation.x = cur.lh; legs[0].k.rotation.x = cur.lk; legs[1].h.rotation.x = cur.rh; legs[1].k.rotation.x = cur.rk;
    const blink = (t % 3.4) < .13 ? .12 : 1; eyes.forEach(e => e.scale.z = blink);
    const m = P.pose === 'sing' ? .45 + .55*Math.abs(Math.sin(t*4.3)*Math.sin(t*1.9)+.3) : P.mouth;
    open.visible = m > .05; smile.visible = !open.visible; open.scale.set(.9, .4, m*1.15);
    if(skirt){ const spin = P.pose === 'dance' ? 1 : 0; skirt.scale.x += ((1+spin*.14)-skirt.scale.x)*f; skirt.scale.y = skirt.scale.x; skirt.rotation.z = Math.sin(t*4)*.14*spin + Math.sin(t*1.6)*.03; skirt.rotation.x = P.pose === 'sit' ? -1.25 : -cur.lean*.5; }
    if(locks) locks.rotation.y = Math.sin(t*1.8)*.025;
    if(cape){ const {base, top, len, w} = cape.userData, q = cape.geometry.attributes.position;
      for(let i=0;i<q.count;i++){ const u = base[i*3]*2, v = .5 - base[i*3+1];
        q.setXYZ(i, u*w*(.5+v*(.75+P.flare*1.2)), .1 + v*(.05+P.flare*.12) + Math.sin(v*5 - t*4 + u*2)*.03*v*(1+P.flare*2), top - v*len*(1-P.flare*.35)); }
      q.needsUpdate = true; cape.geometry.computeVertexNormals(); }
  }};
  root.scale.setScalar(o.size || 1);
  return root;
}

export const cast = {
  nour:  () => person({top:'#c0334d', dress:'short', hair:'#3a1d10', style:'curls', skin:'#c98a62', legs:'#3f2a4d', shoes:'#6b2d20', accent:'#ffd27a', wand:'#ffb347'}),
  saher: () => person({top:'#2e6f73', coat:true, hair:'#241713', style:'short', hat:'cap', skin:'#d99b6c', legs:'#2b2f45', size:1.04}),
  dorra: () => person({top:'#ee6a52', coat:true, hair:'#17100f', style:'braid', skin:'#b87752', legs:'#1f6f78', shoes:'#f2c14e', accent:'#fff1d0'}),
  dorraGown: () => person({top:'#fbf7ef', dress:'gown', hair:'#17100f', style:'braid', skin:'#b87752', shoes:'#f4ead8', veil:true}),
  younis:() => person({top:'#c9963c', coat:true, hair:'#4a2a18', style:'short', hat:'cap', legs:'#3a3050', size:1.04}),
  ward:  () => person({top:'#3f7a55', dress:'short', hair:'#5b2a1c', style:'bun', eyes:'#2f5b3a', scarf:'#8a2740', apron:'#22336e', legs:'#5a3a2a', shoes:'#6b4a2a'}),
  wardGold: () => person({top:'#f0b93a', dress:'gown', hair:'#5b2a1c', style:'bun', eyes:'#2f5b3a', scarf:'#8a2740', accent:'#fff0b0', shoes:'#8a2740'}),
  zein:  () => person({top:'#28468c', coat:true, hair:'#191114', style:'waves', skin:'#c58a63', legs:'#1d2440', accent:'#e9c987', size:1.06, oud:true}),
  hana:  () => person({top:'#8fc3ea', coat:true, hair:'#e3e8f2', style:'short', skin:'#f3c6a4', eyes:'#2d4f86', accent:'#eef4ff', legs:'#31507e', shoes:'#c9d6ea', glasses:true}),
  sahar: () => person({top:'#6a2a8c', dress:'gown', hair:'#1d0f2b', style:'waves', cape:'#2a2f8c', skin:'#dca07a', shoes:'#170b22', eyes:'#5b2a86', accent:'#e455b8', wand:'#e7a6ff', fan:'#f4c6f0'}),
};

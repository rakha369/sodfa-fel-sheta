// Every sound effect is synthesised here with Web Audio, no recordings.
let ctx = null, out = null, noise = null, on = true; const loops = new Map();
export function unlock(){
  if(ctx){ if(ctx.state === 'suspended' && !held) ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
  ctx = new AC(); out = ctx.createGain(); out.gain.value = on ? 1 : 0; const lim = ctx.createDynamicsCompressor(); out.connect(lim).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate); const d = noise.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1; ctx.resume();
}
let held = false;
export const hold = v => { held = v; if(ctx) v ? ctx.suspend() : ctx.resume(); };
export const mute = v => { on = !v; if(out) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .05); };
function env(g, t, a, peak, d){ g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t+a); g.gain.exponentialRampToValueAtTime(.0001, t+a+d); }
function hiss({at=0, dur=.4, from=800, to=2500, q=.8, vol=.2, attack=.25, type='bandpass'}){
  if(!ctx || held) return; const t = ctx.currentTime+at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t+dur); env(g, t, dur*attack, vol, dur*(1-attack));
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()*1.5); s.stop(t+dur+.05); }
function tone(freq, {at=0, dur=.6, vol=.1, type='sine', to=freq, attack=.008}={}){
  if(!ctx || held) return; const t = ctx.currentTime+at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t+dur);
  env(g, t, attack, vol, dur); o.connect(g).connect(out); o.start(t); o.stop(t+attack+dur+.05); }
const bell = (f, at=0, vol=.07) => { tone(f, {at, dur:1.3, vol}); tone(f*2.76, {at, dur:.5, vol:vol*.3}); };
const rnd = (a,b) => a+Math.random()*(b-a);
export const play = {
  // a sheet lifts, bends through the air and lands
  page(){ hiss({dur:.35, from:1800, to:4200, vol:.16, attack:.5}); hiss({at:.3, dur:.65, from:3800, to:900, vol:.26, attack:.35}); for(let i=0;i<7;i++) hiss({at:.15+i*.11+rnd(0,.05), dur:.035, from:rnd(3000,6000), to:2500, vol:.12, attack:.1}); hiss({at:1.05, dur:.16, from:500, to:160, vol:.4, attack:.05}); },
  // scenery standing up from its folds
  pop(){ for(let i=0;i<10;i++) hiss({at:i*.11+rnd(0,.06), dur:.07, from:rnd(1200,3200), to:rnd(700,1500), vol:.13, attack:.08}); hiss({dur:1.1, from:500, to:1900, vol:.1, attack:.6}); [0,.35,.7].forEach((a,i) => tone(130+i*30, {at:a+.2, dur:.12, vol:.12, to:75})); },
  fold(){ hiss({dur:.7, from:2200, to:450, vol:.17, attack:.3}); hiss({at:.62, dur:.13, from:420, to:140, vol:.36, attack:.05}); },
  book(){ for(let i=0;i<9;i++) tone(rnd(85,140), {at:i*.12, dur:.07, vol:.035, type:'sawtooth', to:rnd(70,110)}); hiss({at:.3, dur:1.6, from:500, to:1800, vol:.17, attack:.6}); hiss({at:2.2, dur:.22, from:320, to:90, vol:.55, attack:.04}); },
  curtain(){ hiss({dur:2.2, from:350, to:1100, vol:.16, attack:.4, q:.5}); },
  step(){ hiss({dur:.1, from:rnd(700,1100), to:260, vol:.5, attack:.08, q:.5}); tone(rnd(130,170), {dur:.09, vol:.16, to:70}); },
  tap(){ bell(1046); bell(1568, .07, .045); },
  shimmer(){ [784,988,1175,1568,1976,2349].forEach((f,i) => bell(f, i*.16, .04)); hiss({dur:1.8, from:3000, to:8000, vol:.04, attack:.6}); },
  flutter(){ for(let i=0;i<9;i++) hiss({at:i*.085, dur:.06, from:1500, to:800, vol:.08, attack:.3}); },
  rise(){ hiss({dur:2.4, from:300, to:1500, vol:.1, attack:.5}); [523,659,784,1046].forEach((f,i) => bell(f, .2+i*.3, .045)); },
  drop(){ tone(900, {dur:.12, vol:.16, to:1900}); tone(600, {at:.16, dur:.15, vol:.08, to:1300}); },
  splash(){ hiss({dur:.9, from:2600, to:350, vol:.42, attack:.05, q:.4}); for(let i=0;i<6;i++) tone(rnd(300,600), {at:.2+i*.09, dur:.08, vol:.07, to:rnd(800,1400)}); },
  umbrella(){ hiss({dur:.16, from:700, to:2200, vol:.3, attack:.5}); tone(150, {at:.13, dur:.14, vol:.22, to:70}); },
  whoosh(){ hiss({dur:.7, from:400, to:2600, vol:.22, attack:.6}); },
  creak(){ for(let i=0;i<8;i++) tone(rnd(170,250)+i*14, {at:i*.09, dur:.08, vol:.04, type:'sawtooth'}); [1318,1760,2093].forEach((f,i) => bell(f, .75+i*.12, .05)); },
  chirp(){ for(let i=0;i<5;i++) tone(rnd(2300,2900), {at:i*.13+rnd(0,.05), dur:.07, vol:.045, to:rnd(3200,4000)}); },
  stopclock(){ hiss({dur:.3, from:1500, to:300, vol:.2}); bell(392, .1, .14); bell(294, .1, .1); },
  spell(){ for(let i=0;i<14;i++) bell(700*Math.pow(1.095,i), i*.07, .035); hiss({dur:1.2, from:600, to:6000, vol:.12, attack:.8}); },
  puff(){ hiss({dur:.5, from:1100, to:300, vol:.3, attack:.15, q:.4}); },
  cheer(){ for(let i=0;i<90;i++) hiss({at:Math.pow(Math.random(),.8)*2.8, dur:.03, from:rnd(900,2200), to:700, vol:rnd(.05,.14), attack:.08}); },
};
const beds = {
  rain:() => bed('highpass', 2200, .045), wind:() => bed('lowpass', 420, .06), sea:() => bed('lowpass', 700, .08, .17), deep:() => bed('lowpass', 260, .13, .1),
  tick:() => every(1000, i => { tone(i%2 ? 1900 : 2300, {dur:.03, vol:.08, type:'square', to:900}); }), hooves:() => every(170, i => { if(i%4 !== 3) hiss({dur:.05, from:900, to:400, vol:.11, attack:.05}); if(i%4 === 0) bell(2600, 0, .018); }),
  bubbles:() => every(420, () => tone(rnd(280,520), {dur:.11, vol:.045, to:rnd(700,1200)})),
};
function bed(type, freq, vol, swell=0){ const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0; g.gain.setTargetAtTime(vol, ctx.currentTime, .8); s.connect(f).connect(g).connect(out); s.start();
  let l, lg; if(swell){ l = ctx.createOscillator(); lg = ctx.createGain(); l.frequency.value = swell; lg.gain.value = vol*.5; l.connect(lg).connect(g.gain); l.start(); }
  return () => { g.gain.setTargetAtTime(0, ctx.currentTime, .35); lg?.gain.setTargetAtTime(0, ctx.currentTime, .35); s.stop(ctx.currentTime+2); l?.stop(ctx.currentTime+2); }; }
function every(ms, fn){ let i = 0; const t = setInterval(() => { if(!held) fn(i++); }, ms); return () => clearInterval(t); }
export function loop(name){ if(!ctx || loops.has(name)) return; loops.set(name, beds[name]()); }
export function endLoop(name){ for(const [k,stop] of [...loops]) if(!name || k === name){ stop(); loops.delete(k); } }

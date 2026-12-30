// The effects here are original and synthesised with Web Audio: harp, music box, warm pads and soft air, all tuned
// to the piano and violin recordings that run under the story. Those two are the only recordings used here.
let ctx = null, out = null, room = null, noise = null, bedGain = null, on = true, held = false, wantMusic = true, timer = 0;
const loops = new Map();
const N = n => 440*Math.pow(2, (n-71)/12); // a tone lower than written, to sit in the key of the piano and violin
const SCALE = [62,64,66,69,71]; const note = i => SCALE[((i%5)+5)%5] + 12*Math.floor(i/5); // D E F# A B
const rnd = (a,b) => a+Math.random()*(b-a);
export function unlock(){
  if(ctx){ if(ctx.state === 'suspended' && !held) ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
  ctx = new AC(); const R = ctx.sampleRate; out = ctx.createGain(); out.gain.value = on ? 1 : 0; out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  noise = ctx.createBuffer(1, R*2, R); const d = noise.getChannelData(0); let p = 0; for(let i=0;i<d.length;i++){ p = p*.6 + (Math.random()*2-1)*.4; d[i] = p*1.6; }
  // a warm hall
  const ir = ctx.createBuffer(2, R*2.8, R); for(let c=0;c<2;c++){ const b = ir.getChannelData(c); let q = 0; for(let i=0;i<b.length;i++){ const t = i/b.length; q += ((Math.random()*2-1)-q)*(.5-.4*t); b[i] = q*Math.pow(1-t, 3.2); } }
  room = ctx.createConvolver(); room.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .5; room.connect(wet).connect(out);
  bedGain = ctx.createGain(); bedGain.gain.value = 0; bedGain.connect(out);
  ctx.resume(); music(wantMusic);
}
export const hold = v => { held = v; if(ctx) v ? ctx.suspend() : ctx.resume(); };
export const mute = v => { on = !v; if(out) out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .05); };
const send = (g, to) => { g.connect(to || out); if(!to) g.connect(room); };
function partial(f, t, vol, dur, attack, type, to){ const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t+attack); g.gain.exponentialRampToValueAtTime(.0001, t+attack+dur); o.connect(g); send(g, to); o.start(t); o.stop(t+attack+dur+.05); }
const ready = () => ctx && !held;
function harp(n, at=0, vol=.1, to){ if(!ready()) return; const f = N(n), t = ctx.currentTime+at; partial(f, t, vol, 1.9, .006, 'triangle', to); partial(f*2, t, vol*.25, .8, .004, 'sine', to); }
function box(n, at=0, vol=.05, to){ if(!ready()) return; const f = N(n), t = ctx.currentTime+at; partial(f, t, vol, 1.7, .003, 'sine', to); partial(f*3.01, t, vol*.16, .4, .002, 'sine', to); }
function pad(n, at=0, vol=.03, dur=4, to){ if(!ready()) return; const t = ctx.currentTime+at; [-3,3].forEach(c => { const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = N(n); o.detune.value = c; l.type = 'lowpass'; l.frequency.value = 900;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t+dur*.4); g.gain.linearRampToValueAtTime(0, t+dur); o.connect(l).connect(g); send(g, to); o.start(t); o.stop(t+dur+.05); }); }
// a breath of air: slow edges, no clicks
function air({at=0, dur=.8, from=500, to=1400, vol=.1}={}){ if(!ready()) return; const t = ctx.currentTime+at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = .5; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t+dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t+dur*.45); g.gain.linearRampToValueAtTime(0, t+dur); s.connect(f).connect(g); send(g); s.start(t, Math.random()); s.stop(t+dur+.05); }
const run = (from, count, step, vol, play=harp, dir=1) => { for(let i=0;i<count;i++) play(note(from+i*dir), i*step+rnd(0,.012), vol*(.65+.35*Math.sin((i+1)/(count+1)*Math.PI))); };
let foot = 0;
export const play = {
  page(){ air({dur:.75, from:900, to:2200, vol:.15}); air({at:.45, dur:.7, from:1900, to:600, vol:.12}); run(0, 9, .075, .085); },
  pop(){ run(-5, 6, .13, .08); air({dur:1.1, from:350, to:900, vol:.05}); },
  fold(){ run(6, 6, .09, .06, harp, -1); air({dur:.8, from:1300, to:450, vol:.09}); },
  book(){ [50,57,62,66,69].forEach((n,i) => harp(n, i*.16, .1)); [50,57,62,66].forEach(n => pad(n, .2, .035, 3.6)); air({at:.2, dur:1.9, from:500, to:1500, vol:.08}); },
  curtain(){ air({dur:2.4, from:300, to:750, vol:.08}); run(-5, 12, .16, .06); },
  step(){ if(foot++ % 2 === 0) box(note(5+[0,2,1,3,2,4][(foot>>1)%6]), 0, .014); },
  tap(){ box(81, 0, .06); box(86, .11, .05); },
  shimmer(){ run(5, 8, .12, .045, box); [62,66,69].forEach(n => pad(n, 0, .025, 3)); },
  flutter(){ for(let i=0;i<4;i++) air({at:i*.17, dur:.16, from:700, to:500, vol:.05}); box(83, .1, .03); box(86, .3, .03); },
  rise(){ [50,57,62,69].forEach(n => pad(n, 0, .035, 4.5)); run(0, 12, .2, .06); },
  drop(){ box(90, 0, .06); box(86, .22, .035); },
  splash(){ air({dur:1.3, from:900, to:250, vol:.17}); run(9, 10, .09, .06, harp, -1); },
  umbrella(){ air({dur:.4, from:400, to:900, vol:.1}); harp(62, .1, .08); harp(69, .2, .08); harp(74, .3, .07); },
  whoosh(){ air({dur:1, from:350, to:1100, vol:.1}); run(2, 7, .08, .05); },
  creak(){ [69,74,78,81].forEach((n,i) => box(n, .3+i*.17, .055)); pad(62, .3, .03, 3); pad(66, .3, .03, 3); },
  chirp(){ box(93, 0, .022); box(95, .12, .02); box(90, .3, .02); },
  stopclock(){ harp(50, 0, .12); harp(57, .08, .09); pad(50, 0, .04, 4); pad(59, 0, .03, 4); },
  spell(){ run(5, 14, .07, .04, box); [62,66,69,76].forEach(n => pad(n, 0, .022, 3)); },
  puff(){ air({dur:.7, from:700, to:300, vol:.12}); box(78, .4, .04); box(74, .65, .04); },
  // after the song: a warm swell rather than a crowd
  cheer(){ [50,57,62,66,69].forEach(n => pad(n, 0, .035, 5)); run(0, 13, .15, .06); },
};
const beds = {
  wind:() => bed(300, .035, .08), rain:() => { const a = bed(1300, .022, .1), b = every(700, i => { if(Math.random() < .7) box(note(8+Math.floor(rnd(0,6))), rnd(0,.3), .012); }); return () => { a(); b(); }; },
  sea:() => bed(420, .06, .11), deep:() => bed(200, .07, .07), tick:() => every(1000, i => box(i%2 ? 69 : 74, 0, .035)),
  hooves:() => every(430, i => box(note(10+[0,2,4,2][i%4]), 0, .016)), bubbles:() => every(900, () => box(note(6+Math.floor(rnd(0,7))), 0, .018)),
};
function bed(freq, vol, swell){ const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = 0; g.gain.setTargetAtTime(vol, ctx.currentTime, 1.2); l.frequency.value = swell; lg.gain.value = vol*.45; l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(out); s.start(); l.start();
  return () => { const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, .6); lg.gain.setTargetAtTime(0, t, .6); s.stop(t+4); l.stop(t+4); }; }
function every(ms, fn){ let i = 0; const t = setInterval(() => { if(!held) fn(i++); }, ms); return () => clearInterval(t); }
export function loop(name){ if(!ctx || loops.has(name)) return; loops.set(name, beds[name]()); }
export function endLoop(name){ for(const [k,stop] of [...loops]) if(!name || k === name){ stop(); loops.delete(k); } }
// ---- Mansour's two recordings: the piano goes round under the whole story, the violin comes in for the tender moments
const files = {}; let nextPiano = 0, violinEnd = 0;
const load = n => files[n] ??= fetch(`audio/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => files[n+'!'] = b).catch(e => { console.warn(n, e.name); delete files[n]; });
const PIANO = 46, CROSS = 5, LEVEL = .34;
function compose(){ const b = files['piano!']; if(!ctx || held || !b || nextPiano > ctx.currentTime+1) return;
  const t = Math.max(ctx.currentTime+.05, nextPiano), s = ctx.createBufferSource(), g = ctx.createGain(), len = Math.min(PIANO, b.duration); s.buffer = b;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t+(nextPiano ? CROSS*.5 : 1.5)); g.gain.setValueAtTime(1, t+len-CROSS); g.gain.linearRampToValueAtTime(0, t+len); s.connect(g).connect(bedGain); s.start(t); s.stop(t+len); nextPiano = t+len-CROSS*2; }
export function music(v){ wantMusic = v; if(!ctx) return; load('piano'); load('violin'); const g = bedGain.gain; g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(v ? LEVEL : 0, ctx.currentTime, v ? 1.2 : .5); clearInterval(timer); if(v){ timer = setInterval(compose, 300); compose(); } else stopViolin(); }
let bow = null;
function stopViolin(){ if(!bow) return; bow.g.gain.setTargetAtTime(0, ctx.currentTime, .3); bow.s.stop(ctx.currentTime+1.5); bow = null; violinEnd = 0; }
export function violin(){ const b = files['violin!']; if(!ctx || held || !b || !wantMusic || ctx.currentTime < violinEnd) return; const t = ctx.currentTime+.6, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = .36; s.connect(g); send(g); s.start(t); violinEnd = t+b.duration; bow = {s,g};
  bedGain.gain.setTargetAtTime(LEVEL*.3, t-.5, .4); bedGain.gain.setTargetAtTime(LEVEL, violinEnd-1.6, 1.2); }

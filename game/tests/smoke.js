'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.DATA = require(path.join(ROOT, 'js/data.js'));
global.SIM = require(path.join(ROOT, 'js/sim.js'));
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const step = (s, inp, n, dt = 0.016) => { for (let i = 0; i < n; i++) SIM.step(s, inp, dt); };
const IDLE = { aimX: 20, aimY: 10 };

const s = SIM.create();
ok(s.phase === 'title', 'title');
SIM.start(s);
ok(s.phase === 'play', 'play');
ok(s.s.aliens.length === 0, 'no aliens before first wave');
ok(s.s.core.hp === DATA.CORE.hp, 'core integrity full');

// wave launches after between timer
for (let i = 0; i < 400; i++) SIM.step(s, IDLE, 0.016);
ok(s.s.spawnQueue.length > 0 || s.s.aliens.length > 0, 'wave 1 spawns');

// run until wave 1 fully spawned
for (let i = 0; i < 2000 && s.s.spawnQueue.length > 0; i++) SIM.step(s, IDLE, 0.016);
ok(s.s.aliens.length >= 3, `aliens spawned (${s.s.aliens.length})`);

// player moves
const p = s.s.player; const px = p.x;
step(s, Object.assign({ r: true }, IDLE), 30);
ok(p.x > px, 'player moves');

// player shoots an alien: teleport alien in front
const a = s.s.aliens[0];
p.x = 10.5; p.y = 10.5; p.aim = 0;
a.x = 13.5; a.y = 10.5; a.hp = a.maxHp = 9999; a.type = 'brute'; // tanky so it survives
const hp0 = a.hp;
for (let i = 0; i < 60; i++) SIM.step(s, { fire: true, aimX: a.x, aimY: a.y }, 0.016);
ok(a.hp < hp0, 'gunfire damages alien');

// mine placement + detonation
const ms = SIM.create(); SIM.start(ms);
// fast-forward to wave spawn
for (let i = 0; i < 400; i++) SIM.step(ms, IDLE, 0.016);
for (let i = 0; i < 2000 && ms.s.spawnQueue.length; i++) SIM.step(ms, IDLE, 0.016);
const mAliens = ms.s.aliens;
ok(mAliens.length > 0, 'test world has aliens');
const target = mAliens[0];
// place mine right next to alien's path: put mine at alien pos
ms.s.player.x = target.x - 3; ms.s.player.y = target.y;
// force place via input with aim at alien
ms.s.mines.length = 0;
const inp = { aimX: target.x, aimY: target.y, mine: true };
SIM.step(ms, inp, 0.016);
ok(ms.s.mines.length === 1, 'mine placed');
// wait for arm + alien walks over (alien moves toward core; if it won't reach, teleport check trigger)
const mine = ms.s.mines[0];
mine.arm = 0;
// verify trigger radius logic directly: move alien onto mine
target.x = mine.x; target.y = mine.y;
let boom = false;
for (let i = 0; i < 20 && !boom; i++) { SIM.step(ms, IDLE, 0.016); if (!ms.s.mines.length) boom = true; }
ok(boom, 'mine detonates on alien contact');

// alien reaches core → core damage
const cs = SIM.create(); SIM.start(cs);
for (let i = 0; i < 400; i++) SIM.step(cs, IDLE, 0.016);
for (let i = 0; i < 2000 && cs.s.spawnQueue.length; i++) SIM.step(cs, IDLE, 0.016);
const ca = cs.s.aliens[0];
ca.x = cs.s.core.x - 0.5; ca.y = cs.s.core.y; ca.type = 'crawler';
const coreHp0 = cs.s.core.hp;
for (let i = 0; i < 30; i++) SIM.step(cs, IDLE, 0.016);
ok(cs.s.core.hp < coreHp0, 'alien reaching core damages it');

// player death → lose
const ds = SIM.create(); SIM.start(ds);
ds.s.player.hp = 5; ds.s.player.dead = false;
const da = { type: 'brute', x: ds.s.player.x + 0.5, y: ds.s.player.y, r: 0.65, hp: 999, maxHp: 999, speed: 0, state: 'seek', shootCd: 9, hitT: 0, wob: 0 };
ds.s.aliens.push(da);
for (let i = 0; i < 120 && ds.phase === 'play'; i++) SIM.step(ds, IDLE, 0.016);
ok(ds.phase === 'lose', `player death loses (phase=${ds.phase})`);

// win: clear all 5 waves quickly — simulate by killing spawns
const ws = SIM.create(); SIM.start(ws);
for (let wv = 0; wv < DATA.WAVES.length; wv++) {
  for (let i = 0; i < 400 && ws.s.waveState !== 'combat'; i++) SIM.step(ws, IDLE, 0.016);
  for (let i = 0; i < 3000 && (ws.s.spawnQueue.length || ws.s.aliens.length); i++) {
    // kill everything each frame
    for (const a of ws.s.aliens) a.hp = 0;
    SIM.step(ws, IDLE, 0.016);
  }
}
ok(ws.phase === 'win', `all waves cleared → win (phase=${ws.phase}, wave=${ws.s.wave})`);

// soak 90s: finite positions
const sk = SIM.create(); SIM.start(sk);
let nan = false;
for (let i = 0; i < 5400; i++) {
  SIM.step(sk, { r: i % 120 < 60, fire: i % 90 < 30, mine: i % 300 === 0, aimX: 20, aimY: 10 }, 0.016);
  if (!isFinite(sk.s.player.x) || !isFinite(sk.s.player.y)) { nan = true; break; }
  for (const a of sk.s.aliens) if (!isFinite(a.x) || !isFinite(a.y)) { nan = true; break; }
  if (nan) break;
}
ok(!nan, '90s soak finite');
ok(['play','win','lose'].includes(sk.phase), 'soak valid phase');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

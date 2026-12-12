'use strict';
// Faithful hooks: radar shows ALL alien movement; mines explode when
// aliens step on them; F1-style start; waves of aliens vs the RADAR BUNKER DEFENSE
// experiment core. Everything else invented.
const SIM = (() => {
  const D = DATA;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cellAt = (x, y) => {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= D.WORLD.w || cy >= D.WORLD.h) return '#';
    return D.ROWS[cy][cx];
  };
  const blocked = (x, y, r) => {
    // circle vs wall cells
    for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++)
      for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
        if (cellAt(cx + 0.5, cy + 0.5) === '#') {
          // closest point on cell to circle center
          const nx = clamp(x, cx, cx + 1), ny = clamp(y, cy, cy + 1);
          if (Math.hypot(x - nx, y - ny) < r) return true;
        }
      }
    return false;
  };
  const moveEntity = (e, dx, dy) => {
    if (dx && !blocked(e.x + dx, e.y, e.r)) e.x += dx;
    if (dy && !blocked(e.x, e.y + dy, e.r)) e.y += dy;
  };

  function create() { return { phase: 'title', score: 0, wave: 0, msg: '', msgT: 0 }; }
  function start(s) {
    s.s = {
      time: 0, phase: 'play', score: 0, wave: 0, waveState: 'between', betweenT: 3,
      spawnQueue: [], spawnT: 0, betweenT: 0,
      player: { x: D.PLAYER.start.x + 0.5, y: D.PLAYER.start.y + 0.5, r: D.PLAYER.radius,
        hp: D.PLAYER.hp, aim: 0, fireCd: 0, hurtT: 0, dead: false },
      core: { x: D.CORE.x, y: D.CORE.y, hp: D.CORE.hp, r: 0.8 },
      aliens: [], mines: [], parts: [], shots: [],
      minesPlaced: 0,
    };
    s.phase = 'play'; s.msg = 'RADAR BUNKER DEFENSE BETA — defend the experiment'; s.msgT = 3;
  }
  const toast = (s, m) => { s.msg = m; s.msgT = 2; };
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.s.parts.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, t: 0.5, color });
  }

  // spawn points: open cells on map edges
  const SPAWNS = [];
  for (let x = 0; x < D.WORLD.w; x++) {
    if (cellAt(x + 0.5, 0.5) !== '#') SPAWNS.push([x + 0.5, 0.6]);
    if (cellAt(x + 0.5, D.WORLD.h - 0.5) !== '#') SPAWNS.push([x + 0.5, D.WORLD.h - 0.6]);
  }
  for (let y = 0; y < D.WORLD.h; y++) {
    if (cellAt(0.5, y + 0.5) !== '#') SPAWNS.push([0.6, y + 0.5]);
    if (cellAt(D.WORLD.w - 0.5, y + 0.5) !== '#') SPAWNS.push([D.WORLD.w - 0.6, y + 0.5]);
  }

  function launchWave(s) {
    const w = D.WAVES[s.s.wave];
    const q = [];
    for (const [type, count] of [['crawler', w.crawlers], ['spitter', w.spitters], ['brute', w.brutes]])
      for (let i = 0; i < count; i++) q.push(type);
    // shuffle
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    s.s.spawnQueue = q; s.s.spawnT = 0;
    s.s.waveState = 'combat';
    toast(s, `WAVE ${s.s.wave + 1} — ${q.length} hostiles inbound`);
  }

  function spawnAlien(s, type) {
    const t = D.ALIEN_TYPES[type];
    const [sx, sy] = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
    s.s.aliens.push({ type, x: sx, y: sy, r: t.radius, hp: t.hp, maxHp: t.hp,
      speed: t.speed * (0.85 + Math.random() * 0.3), state: 'seek', shootCd: 1 + Math.random(),
      hitT: 0, wob: Math.random() * TAU });
    burst(s, sx, sy, '#7cb342', 6);
  }

  function updatePlayer(s, inp, dt) {
    const p = s.s.player, w = D.PLAYER;
    if (p.dead) return;
    if (inp.aimX != null) p.aim = Math.atan2(inp.aimY - p.y, inp.aimX - p.x);
    let mx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    let my = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
    const ml = Math.hypot(mx, my); if (ml > 0) { mx /= ml; my /= ml; }
    moveEntity(p, mx * w.speed * dt, my * w.speed * dt);
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    // fire: hitscan burst
    if (inp.fire && p.fireCd <= 0) {
      p.fireCd = 1 / w.gun.rate;
      for (let i = 0; i < w.gun.pellets; i++) {
        const a = p.aim + (Math.random() - 0.5) * 2 * w.gun.spread;
        s.s.shots.push({ x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), life: w.gun.range, dmg: w.gun.dmg });
      }
    }
    // place mine
    if (inp.mine && s.s.mines.filter(m => !m.dead).length < w.mine.max && s.s.minesPlaced < 99) {
      s.s.mines.push({ x: p.x + Math.cos(p.aim) * 1.2, y: p.y + Math.sin(p.aim) * 1.2,
        arm: w.mine.armTime, dead: false });
      s.s.minesPlaced++;
    }
  }

  function updateAliens(s, dt) {
    const st = s.s, core = st.core, p = st.player;
    for (const a of st.aliens) {
      if (a.hitT > 0) a.hitT -= dt;
      const t = D.ALIEN_TYPES[a.type];
      // target: core (objective) — they beeline for the experiment
      const tx = core.x, ty = core.y;
      const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
      // wobble for organic movement
      const wx = Math.cos(a.wob + s.s.time * 2) * 0.35, wy = Math.sin(a.wob * 1.3 + s.s.time * 1.7) * 0.35;
      moveEntity(a, (dx / d + wx * (d > 4 ? 1 : 0)) * a.speed * dt, (dy / d + wy * (d > 4 ? 1 : 0)) * a.speed * dt);
      // reached core?
      if (Math.hypot(a.x - core.x, a.y - core.y) < core.r + a.r) {
        core.hp -= t.dmg; a.hp = 0; a.dead = true;
        toast(s, `CORE HIT — ${Math.max(0, core.hp)} integrity`);
        burst(s, core.x, core.y, '#ff5252', 16);
        if (core.hp <= 0) { s.phase = 'lose'; toast(s, 'RADAR BUNKER DEFENSE DESTROYED'); s.msgT = 999; }
        continue;
      }
      // spitter shoots player if close & in range
      if (a.type === 'spitter' && !p.dead) {
        a.shootCd -= dt;
        const pd = Math.hypot(p.x - a.x, p.y - a.y);
        if (pd < t.range && a.shootCd <= 0 && Math.random() < 0.02) {
          a.shootCd = t.cd;
          const ang = Math.atan2(p.y - a.y, p.x - a.x) + (Math.random() - 0.5) * 0.2;
          st.shots.push({ x: a.x, y: a.y, dx: Math.cos(ang), dy: Math.sin(ang), life: 12, dmg: t.dmg, hostile: true });
          burst(s, a.x, a.y, '#ce93d8', 3);
        }
      }
      // touch damage to player
      if (!p.dead && Math.hypot(p.x - a.x, p.y - a.y) < a.r + p.r) {
        p.hp -= t.dmg; p.hurtT = 0.3;
        burst(s, p.x, p.y, '#ef5350', 6);
        if (p.hp <= 0) { p.hp = 0; p.dead = true; s.phase = 'lose'; toast(s, 'You died defending RADAR BUNKER DEFENSE'); s.msgT = 999; }
      }
    }
    st.aliens = st.aliens.filter(a => !a.dead && a.hp > 0);
  }

  function updateMines(s, dt) {
    const st = s.s, wm = D.PLAYER.mine;
    for (const m of st.mines) {
      if (m.dead) continue;
      if (m.arm > 0) { m.arm -= dt; continue; }
      // trigger on alien proximity
      for (const a of st.aliens) {
        if (a.dead || a.hp <= 0) continue;
        if (Math.hypot(a.x - m.x, a.y - m.y) < wm.trigger + a.r) {
          m.dead = true;
          explode(s, m.x, m.y, wm.dmg, wm.radius);
          break;
        }
      }
    }
    st.mines = st.mines.filter(m => !m.dead);
  }
  function explode(s, x, y, dmg, radius) {
    burst(s, x, y, '#ff9800', 20);
    burst(s, x, y, '#ffeb3b', 10);
    for (const a of s.s.aliens) {
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < radius) { a.hp -= dmg * (1 - d / radius); a.hitT = 0.15; }
    }
    const p = s.s.player;
    const pd = Math.hypot(p.x - x, p.y - y);
    if (pd < radius * 0.8 && !p.dead) { p.hp -= dmg * 0.4 * (1 - pd / radius); p.hurtT = 0.3; if (p.hp <= 0) { p.hp = 0; p.dead = true; s.phase = 'lose'; toast(s, 'You died defending RADAR BUNKER DEFENSE'); s.msgT = 999; } }
    // chain other mines
    for (const m of s.s.mines) if (!m.dead && Math.hypot(m.x - x, m.y - y) < radius * 0.7) { m.dead = true; explode(s, m.x, m.y, dmg * 0.7, radius * 0.7); }
  }

  function updateShots(s, dt) {
    const st = s.s;
    for (let i = st.shots.length - 1; i >= 0; i--) {
      const b = st.shots[i];
      const nx = b.x + b.dx * dt * 22, ny = b.y + b.dy * dt * 22; // fast bolts
      b.life -= dt * 22;
      let dead = b.life <= 0;
      // wall check at cell granularity
      if (!dead && (cellAt(nx, ny) === '#')) { dead = true; burst(s, nx, ny, '#90a4ae', 2); }
      // alien hit
      if (!dead && !b.hostile) {
        for (const a of st.aliens) {
          if (a.dead || a.hp <= 0) continue;
          if (Math.hypot(nx - a.x, ny - a.y) < a.r + 0.12) {
            a.hp -= b.dmg; a.hitT = 0.12;
            if (a.hp <= 0) { a.dead = true; st.score += D.ALIEN_TYPES[a.type].score; burst(s, a.x, a.y, '#33691e', 10); }
            dead = true; break;
          }
        }
      }
      if (!dead && b.hostile && !st.player.dead) {
        const p = st.player;
        if (Math.hypot(nx - p.x, ny - p.y) < p.r + 0.12) {
          p.hp -= b.dmg; p.hurtT = 0.3; dead = true;
          if (p.hp <= 0) { p.hp = 0; p.dead = true; s.phase = 'lose'; toast(s, 'You died defending RADAR BUNKER DEFENSE'); s.msgT = 999; }
        }
      }
      b.x = nx; b.y = ny;
      if (dead) st.shots.splice(i, 1);
    }
  }

  function updateWaves(s, dt) {
    const st = s.s;
    if (st.waveState === 'combat') {
      // spawn queue
      if (st.spawnQueue.length) {
        st.spawnT -= dt;
        if (st.spawnT <= 0) { st.spawnT = D.SPAWN_INTERVAL * (0.7 + Math.random() * 0.6); spawnAlien(s, st.spawnQueue.shift()); }
      } else if (st.aliens.length === 0) {
        st.wave++;
        if (st.wave >= D.WAVES.length) { s.phase = 'win'; toast(s, `ALL WAVES REPELLED — score ${st.score}`); s.msgT = 999; }
        else { st.waveState = 'between'; st.betweenT = D.BETWEEN_WAVE; toast(s, 'Wave cleared — breathe. Next wave soon.'); }
      }
    } else if (st.waveState === 'between') {
      st.betweenT -= dt;
      if (st.betweenT <= 0) launchWave(s);
    }
  }

  function step(s, inp, dt) {
    dt = Math.min(dt, 0.05);
    const st = s.s; if (!st) return;
    if (s.phase === 'title') return;
    if (['win', 'lose'].includes(s.phase)) {
      for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
      st.parts = st.parts.filter(p => p.t > 0);
      if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
      return;
    }
    st.time += dt;
    updatePlayer(s, inp, dt);
    updateAliens(s, dt);
    updateMines(s, dt);
    updateShots(s, dt);
    updateWaves(s, dt);
    for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
    st.parts = st.parts.filter(p => p.t > 0);
    if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
  }
  return { create, start, step };
})();
if (typeof module !== 'undefined') module.exports = SIM;

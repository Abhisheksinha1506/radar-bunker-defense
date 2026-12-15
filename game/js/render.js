'use strict';
/* Radar Bunker Defense renderer: a bunker control console. The facility
   map is a live feed with concrete walls, steel floor and a glowing
   reactor core; a round radar scope sweeps beside it and shows every
   alien; status panels sit above and below. Reads the simulation state
   and draws it; it never changes the rules.

   The map keeps its old place and size on the 960 x 620 stage, because
   game.js turns mouse positions into map positions with that layout. */
const RENDER = (() => {
  const D = DATA;
  const VW = 960, VH = 620;
  const CELL = 34;
  const MW = D.WORLD.w * CELL, MH = D.WORLD.h * CELL;
  const SCALE = Math.min((VW - 240) / MW, (VH - 60) / MH);
  const OX = 30, OY = 40 + ((VH - 60) - MH * SCALE) / 2;     // same as game.js
  const CS = CELL * SCALE;                                     // pixels per map cell
  const FW = D.WORLD.w * CS, FH = D.WORLD.h * CS;
  const SCOPE = { x: 858, y: 262, r: 76 };
  const TAU = Math.PI * 2;
  const rnd = n => FX.rnd(n);
  const INK = '#05080c';
  const MONO = "'Courier New',monospace";
  const FONT = "'Trebuchet MS',Verdana,sans-serif";
  const X = wx => OX + wx * CS, Y = wy => OY + wy * CS;
  const wall = (x, y) => x < 0 || y < 0 || x >= D.WORLD.w || y >= D.WORLD.h || D.ROWS[y][x] === '#';
  const look = { last: 0, world: null, aliens: new Set(), mines: new Set(), decals: [], coreHp: 0, coreFlash: 0, hurt: 0, hp: 0, lights: [] };
  const calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /** Sizes the canvas to its CSS box (kept at the stage's shape) and maps the 960 x 620 stage onto it. */
  function begin(ctx) {
    const c = ctx.canvas, ratio = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    const pw = Math.max(1, Math.round((r.width || VW) * ratio)), ph = Math.max(1, Math.round((r.height || VH) * ratio));
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const v = FX.view, now = performance.now() / 1000;
    v.dt = Math.min(0.05, look.last ? now - look.last : 0); look.last = now;
    v.t += v.dt; v.calm = calmQuery.matches;
    v.k = Math.min(pw / VW, ph / VH); v.x = 0; v.y = 0; v.w = VW; v.h = VH;
    ctx.setTransform(v.k, 0, 0, v.k, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return v;
  }

  /** One cached canvas per key; rebuilt, and the old one dropped, when the scale changes. */
  const layers = {};
  function layer(key, w, h, paint, scale) {
    scale = scale || FX.view.k;
    const hit = layers[key];
    if (hit && hit.k === scale) return hit.canvas;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d'); g.scale(scale, scale); g.lineJoin = 'round'; g.lineCap = 'round';
    paint(g, w, h);
    layers[key] = { k: scale, canvas: c };
    return c;
  }

  // ---------- console and map (painted once) ----------
  function panel(g, x, y, w, h, label) {
    FX.box(g, x, y, w, h, 10); g.fillStyle = FX.fade(g, 0, y, 0, y + h, ['#1d252c', '#12181d']); g.fill();
    g.strokeStyle = '#3c4a54'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#56636c'; for (const [px, py] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) { FX.disc(g, px, py, 2.5); g.fill(); }
    if (label) FX.text(g, label, x + 16, y + 16, { size: 10, weight: 700, align: 'left', font: MONO, color: '#78909c' });
  }
  function paintConsole(g) {
    g.fillStyle = FX.fade(g, 0, 0, 0, VH, ['#0e1317', '#151c21', '#0b0f12']); g.fillRect(0, 0, VW, VH);
    g.strokeStyle = 'rgba(255,255,255,.03)'; g.lineWidth = 1;
    for (let x = 0; x < VW; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, VH); g.stroke(); }
    for (let y = 0; y < VH; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); }
    // hazard trim along the bottom
    g.save(); g.beginPath(); g.rect(0, VH - 10, VW, 10); g.clip();
    for (let x = -20; x < VW; x += 24) { FX.poly(g, [x, VH, x + 12, VH - 10, x + 24, VH - 10, x + 12, VH]); g.fillStyle = '#c9a227'; g.fill(); }
    g.restore();
    panel(g, 14, 12, VW - 28, 66);
    panel(g, 14, 90, 744, 72, 'OPERATIONS');
    panel(g, 770, 90, 176, 380, 'RADAR');
    panel(g, 14, 478, VW - 28, 122);
    // bezel around the live feed
    FX.box(g, OX - 10, OY - 10, FW + 20, FH + 20, 12); g.fillStyle = '#0a0d10'; g.fill(); g.strokeStyle = '#3c4a54'; g.lineWidth = 2; g.stroke();
    FX.text(g, 'LIVE FEED · SECTOR 7', OX + FW, OY - 16, { size: 10, weight: 700, align: 'right', font: MONO, color: '#4db6ac' });
    paintMap(g);
  }
  function paintMap(g) {
    g.save(); g.beginPath(); g.rect(OX, OY, FW, FH); g.clip();
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) {
      const px = X(x), py = Y(y), n = x * 31 + y * 17;
      if (wall(x, y)) continue;
      g.fillStyle = (x + y) % 2 ? '#2b343b' : '#283037'; g.fillRect(px, py, CS + 0.5, CS + 0.5);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, CS - 1, CS - 1);
      g.fillStyle = 'rgba(255,255,255,.05)'; for (let k = 3; k < CS; k += 4) g.fillRect(px + 2, py + k, CS - 4, 1);
      if (rnd(n) < 0.06) { g.fillStyle = 'rgba(0,0,0,.3)'; FX.disc(g, px + CS / 2, py + CS / 2, CS * 0.35, CS * 0.22); g.fill(); }
    }
    // vault floor around the core
    const cx = X(D.CORE.x), cy = Y(D.CORE.y);
    g.fillStyle = 'rgba(255,82,82,.08)'; g.fillRect(X(4), Y(3), CS * 6, CS * 3);
    g.strokeStyle = 'rgba(255,214,0,.6)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(X(4) + 2, Y(3) + 2, CS * 6 - 4, CS * 3 - 4); g.setLineDash([]);
    // wall shadows, then raised wall tops
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) if (wall(x, y)) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(X(x) + 4, Y(y) + 4, CS, CS); }
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) {
      if (!wall(x, y)) continue;
      const px = X(x), py = Y(y) - 3, n = x * 13 + y * 7;
      if (!wall(x, y + 1)) { g.fillStyle = '#3b4248'; g.fillRect(px, py + CS, CS + 0.5, 3); }
      g.fillStyle = `rgb(${92 + Math.floor(rnd(n) * 14)},${98 + Math.floor(rnd(n) * 14)},${104 + Math.floor(rnd(n) * 14)})`; g.fillRect(px, py, CS + 0.5, CS + 0.5);
      if (!wall(x, y - 1)) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(px, py, CS + 0.5, 2); }
      if (!wall(x, y + 1)) { g.save(); g.beginPath(); g.rect(px, py + CS - 4, CS + 0.5, 4); g.clip(); for (let k = -4; k < CS; k += 8) { FX.poly(g, [px + k, py + CS, px + k + 4, py + CS - 4, px + k + 8, py + CS - 4, px + k + 4, py + CS]); g.fillStyle = '#c9a227'; g.fill(); } g.restore(); }
      if (rnd(n + 3) < 0.15) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px + 3, py + 3, CS - 6, 2); }
    }
    // breach points on the outer wall
    for (let x = 0; x < D.WORLD.w; x++) for (const y of [0, D.WORLD.h - 1]) if (!wall(x, y)) { g.fillStyle = 'rgba(124,179,66,.18)'; g.fillRect(X(x), Y(y), CS, CS); }
    for (let y = 0; y < D.WORLD.h; y++) for (const x of [0, D.WORLD.w - 1]) if (!wall(x, y)) { g.fillStyle = 'rgba(124,179,66,.18)'; g.fillRect(X(x), Y(y), CS, CS); }
    g.restore();
    // core plinth
    FX.disc(g, cx, cy, CS * 1.2); g.fillStyle = '#20262b'; g.fill(); g.strokeStyle = '#56636c'; g.lineWidth = 2; g.stroke();
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.fillStyle = '#56636c'; FX.disc(g, cx + Math.cos(a) * CS * 1.02, cy + Math.sin(a) * CS * 1.02, 1.8); g.fill(); }
  }
  function consoleLayer() { const v = FX.view; return layer('console', VW, VH, paintConsole, v.k); }

  // ---------- things on the map ----------
  function core(ctx, st, t, v) {
    const c = st.core, x = X(c.x), y = Y(c.y), hpK = Math.max(0, c.hp / D.CORE.hp);
    const pulse = v.calm ? 0.8 : 0.7 + Math.sin(t * 4) * 0.3;
    FX.glow(ctx, x, y, CS * 3, hpK > 0.3 ? '#ff5252' : '#ffab40', 0.35 * pulse + look.coreFlash);
    FX.disc(ctx, x, y, CS * 0.75); FX.ink(ctx, FX.fade(ctx, x - CS, y - CS, x + CS, y + CS, ['#ffcdd2', '#ef5350', '#7f0000']), 1.6, INK);
    // spinning radar arm on top of the core
    const a = v.calm ? 0.6 : t * 2.2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(-1.5, -CS * 0.9, 3, CS * 0.9);
    ctx.beginPath(); ctx.ellipse(0, -CS * 0.9, CS * 0.45, CS * 0.18, 0, 0, TAU); FX.ink(ctx, '#eceff1', 1.2, INK);
    ctx.restore();
    FX.disc(ctx, x, y, 3); ctx.fillStyle = '#fff'; ctx.fill();
    FX.bar(ctx, x - 26, y + CS * 1.3, 52, 5, hpK, ['#ff8a80', '#c62828']);
  }
  function mine(ctx, mn, t) {
    const x = X(mn.x), y = Y(mn.y), armed = mn.arm <= 0;
    FX.shadow(ctx, x + 1.5, y + 2, 6, 3, 0.4);
    FX.disc(ctx, x, y, 5.5); FX.ink(ctx, FX.fade(ctx, x - 5, y - 5, x + 5, y + 5, ['#9e9e7a', '#4e5236']), 1.2, INK);
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1; FX.disc(ctx, x, y, 3.2); ctx.stroke();
    if (armed) { const on = Math.sin(t * 8 + mn.x) > 0; FX.disc(ctx, x, y, 1.6); ctx.fillStyle = on ? '#ff1744' : '#5d1010'; ctx.fill(); if (on) FX.glow(ctx, x, y, 8, '#ff1744', 0.6); }
    else { ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 8, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - mn.arm / D.PLAYER.mine.armTime)); ctx.stroke(); }
  }
  function alien(ctx, a, t, st) {
    const x = X(a.x), y = Y(a.y), r = a.r * CS * 1.15, mm = FX.mem(a), hit = a.hitT > 0;
    const dirx = mm.px === undefined ? st.core.x - a.x : a.x - mm.px, diry = mm.px === undefined ? st.core.y - a.y : a.y - mm.py;
    if (Math.hypot(dirx, diry) > 1e-4) mm.a = Math.atan2(diry, dirx);
    mm.px = a.x; mm.py = a.y;
    const ang = mm.a || 0, wig = Math.sin(t * 14 + (a.wob || 0) * 5);
    FX.shadow(ctx, x + 2, y + 3, r * 1.1, r * 0.6, 0.45);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (a.type === 'crawler') {
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * r * 0.4, 0); ctx.quadraticCurveTo(k * r * 0.4 + wig * sd * 2, sd * r * 0.9, k * r * 0.5 + wig * 3, sd * r * 1.4); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.7, 0, 0, TAU); FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#c5e1a5', '#7cb342', '#33691e']), 1.4, INK);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let k = -1; k <= 1; k++) ctx.fillRect(k * r * 0.35 - 1, -r * 0.6, 2, r * 1.2);
      ctx.fillStyle = '#ffeb3b'; FX.disc(ctx, r * 0.75, -r * 0.25, 1.6); ctx.fill(); FX.disc(ctx, r * 0.75, r * 0.25, 1.6); ctx.fill();
    } else if (a.type === 'spitter') {
      const sac = 1 + Math.sin(t * 5 + (a.wob || 0)) * 0.08;
      ctx.beginPath(); ctx.ellipse(-r * 0.3, 0, r * 0.9 * sac, r * 0.85 * sac, 0, 0, TAU); FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#e1bee7', '#ab47bc', '#4a148c']), 1.4, INK);
      FX.glow(ctx, -r * 0.3, 0, r * 0.9, '#ea80fc', 0.35);
      FX.disc(ctx, r * 0.55, 0, r * 0.45); FX.ink(ctx, hit ? '#fff' : '#7b1fa2', 1.3, INK);
      ctx.fillStyle = '#1a0024'; FX.disc(ctx, r * 0.9, 0, r * 0.18); ctx.fill();
      for (const sd of [-1, 1]) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, sd * r * 0.5); ctx.lineTo(wig * 2, sd * r * 1.1); ctx.stroke(); }
    } else {
      for (const sd of [-1, 1]) { FX.disc(ctx, r * 0.35 + wig * sd * 1.5, sd * r * 0.85, r * 0.38); FX.ink(ctx, hit ? '#fff' : '#b71c1c', 1.4, INK); }
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.85, r * 0.95, 0, 0, TAU); FX.ink(ctx, hit ? '#fff' : FX.fade(ctx, -r, -r, r, r, ['#ef9a9a', '#e53935', '#5d0b0b']), 1.8, INK);
      ctx.fillStyle = 'rgba(40,0,0,.5)'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.ellipse(-r * 0.2, k * r * 0.4, r * 0.35, r * 0.14, 0, 0, TAU); ctx.fill(); }
      FX.disc(ctx, r * 0.6, 0, r * 0.38); FX.ink(ctx, hit ? '#fff' : '#8e1b1b', 1.4, INK);
      ctx.fillStyle = '#ffeb3b'; FX.disc(ctx, r * 0.8, -r * 0.15, 1.8); ctx.fill(); FX.disc(ctx, r * 0.8, r * 0.15, 1.8); ctx.fill();
    }
    ctx.restore();
    if (a.hp < a.maxHp) FX.bar(ctx, x - 9, y - r - 6, 18, 4, a.hp / a.maxHp, ['#c5e1a5', '#7cb342']);
  }
  function soldier(ctx, p, t) {
    const x = X(p.x), y = Y(p.y), R = p.r * CS * 1.35, mm = FX.mem(p);
    const moving = mm.px !== undefined && Math.hypot(p.x - mm.px, p.y - mm.py) > 1e-4; mm.px = p.x; mm.py = p.y;
    const step = moving ? Math.sin(t * 16) * R * 0.3 : 0;
    FX.shadow(ctx, x + 2, y + 3, R * 1.1, R * 0.7, 0.45);
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.aim);
    for (const sd of [-1, 1]) { FX.disc(ctx, step * sd, sd * R * 0.45, R * 0.3); ctx.fillStyle = '#1b1f22'; ctx.fill(); }
    ctx.fillStyle = '#263238'; ctx.fillRect(R * 0.2, R * 0.1, R * 1.7, R * 0.32);
    ctx.fillStyle = '#4fc3f7'; ctx.fillRect(R * 1.6, R * 0.12, R * 0.3, R * 0.28);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 0.62, R * 0.95, 0, 0, TAU); FX.ink(ctx, p.hurtT > 0 ? '#fff' : FX.fade(ctx, -R, -R, R, R, ['#7e8f64', '#4b5a37']), 1.5, INK);
    FX.disc(ctx, R * 0.6, R * 0.3, R * 0.22); FX.ink(ctx, '#d7a77f', 1, INK);
    FX.disc(ctx, R * 0.05, 0, R * 0.48); FX.ink(ctx, '#556b2f', 1.5, INK);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-R * 0.3, -R * 0.05, R * 0.6, R * 0.1);
    ctx.restore();
  }

  // ---------- radar scope ----------
  function scope(ctx, st, t, v) {
    const { x, y, r } = SCOPE, k = (r * 1.8) / D.WORLD.w, ox = x - D.WORLD.w * k / 2, oy = y - D.WORLD.h * k / 2;
    const RX = wx => ox + wx * k, RY = wy => oy + wy * k;
    FX.disc(ctx, x, y, r + 6); FX.ink(ctx, '#0b1210', 3, '#3c4a54');
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.fillStyle = FX.fade(ctx, 0, y - r, 0, y + r, ['#04140f', '#02100a']); ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(77,182,172,.25)'; ctx.lineWidth = 1;
    for (const rr of [r * 0.33, r * 0.66, r]) { FX.disc(ctx, x, y, rr); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    ctx.fillStyle = 'rgba(77,182,172,.25)';
    for (let yy = 0; yy < D.WORLD.h; yy++) for (let xx = 0; xx < D.WORLD.w; xx++) if (wall(xx, yy)) ctx.fillRect(RX(xx), RY(yy), k + 0.3, k + 0.3);
    const sw = v.calm ? -0.8 : t * 2.4;
    const gr = ctx.createConicGradient ? ctx.createConicGradient(sw - 1.2, x, y) : null;
    if (gr) { gr.addColorStop(0, 'rgba(105,240,174,0)'); gr.addColorStop(0.19, 'rgba(105,240,174,.28)'); gr.addColorStop(0.191, 'rgba(105,240,174,0)'); gr.addColorStop(1, 'rgba(105,240,174,0)'); ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.strokeStyle = 'rgba(105,240,174,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(sw) * r, y + Math.sin(sw) * r); ctx.stroke();
    ctx.fillStyle = '#ff5252'; FX.disc(ctx, RX(st.core.x), RY(st.core.y), 3); ctx.fill();
    for (const mn of st.mines) { ctx.fillStyle = '#ffb300'; ctx.fillRect(RX(mn.x) - 1.2, RY(mn.y) - 1.2, 2.4, 2.4); }
    if (!st.player.dead) { ctx.fillStyle = '#4fc3f7'; FX.disc(ctx, RX(st.player.x), RY(st.player.y), 2.6); ctx.fill(); }
    // every alien, always: the beta's radar knows all
    for (const a of st.aliens) {
      const ax = RX(a.x), ay = RY(a.y), da = ((Math.atan2(ay - y, ax - x) - sw) % TAU + TAU) % TAU, fresh = 1 - Math.min(1, (TAU - da) / TAU * 1.5);
      FX.glow(ctx, ax, ay, 8, D.ALIEN_TYPES[a.type].color, 0.4 + fresh * 0.5);
      ctx.fillStyle = D.ALIEN_TYPES[a.type].color; FX.disc(ctx, ax, ay, a.type === 'brute' ? 2.8 : 2); ctx.fill();
    }
    ctx.restore();
    // legend
    const types = ['crawler', 'spitter', 'brute'];
    types.forEach((ty, i) => {
      const n = st.aliens.filter(a => a.type === ty).length + st.spawnQueue.filter(q => q === ty).length, ly = 372 + i * 24;
      FX.disc(ctx, 790, ly, 5); FX.ink(ctx, D.ALIEN_TYPES[ty].color, 1.2, INK);
      FX.text(ctx, ty, 802, ly + 1, { size: 12, align: 'left', font: MONO, color: '#b0bec5' });
      FX.text(ctx, String(n), 930, ly + 1, { size: 13, weight: 700, align: 'right', font: MONO, color: '#eceff1' });
    });
    FX.text(ctx, `mines ${st.mines.length}/${D.PLAYER.mine.max}`, 790, 450, { size: 12, align: 'left', font: MONO, color: '#ffcc80' });
  }

  // ---------- panels ----------
  function hud(ctx, s, st, t) {
    const p = st.player;
    FX.text(ctx, 'SOLDIER', 34, 34, { size: 11, weight: 700, align: 'left', font: MONO, color: '#90a4ae' });
    FX.bar(ctx, 34, 44, 180, 16, p.hp / D.PLAYER.hp, p.hp > 30 ? ['#a5d6a7', '#43a047'] : ['#ff8a80', '#c62828']);
    FX.text(ctx, `${Math.ceil(p.hp)}`, 124, 53, { size: 11, weight: 700, color: '#fff' });
    FX.text(ctx, 'CORE INTEGRITY', 240, 34, { size: 11, weight: 700, align: 'left', font: MONO, color: '#ef9a9a' });
    for (let k = 0; k < D.CORE.hp; k++) { ctx.fillStyle = k < st.core.hp ? (st.core.hp > 6 ? '#ef5350' : '#ffab40') : 'rgba(255,255,255,.08)'; ctx.fillRect(240 + k * 11, 44, 9, 16); }
    FX.text(ctx, 'RADAR BUNKER DEFENSE', 640, 40, { size: 18, weight: 900, font: FONT, color: '#ef5350' });
    FX.text(ctx, 'BETA version', 640, 60, { size: 10, font: MONO, color: '#78909c' });
    FX.text(ctx, String(st.score).padStart(6, '0'), VW - 34, 50, { size: 28, weight: 700, align: 'right', font: MONO, color: '#ffe082' });
    FX.text(ctx, 'SCORE', VW - 34, 28, { size: 10, weight: 700, align: 'right', font: MONO, color: '#90a4ae' });
    // operations strip
    const between = st.waveState === 'between';
    FX.text(ctx, between ? `NEXT WAVE IN ${Math.max(0, Math.ceil(st.betweenT))}s` : `WAVE ${st.wave + 1} / ${D.WAVES.length}`, 34, 124, { size: 24, weight: 900, align: 'left', font: FONT, color: between ? '#80cbc4' : '#ffd54f' });
    FX.text(ctx, `hostiles ${st.aliens.length + st.spawnQueue.length} · inbound ${st.spawnQueue.length}`, 34, 150, { size: 13, align: 'left', font: MONO, color: '#b0bec5' });
    for (let k = 0; k < D.WAVES.length; k++) { const done = k < st.wave, cur = k === st.wave; FX.box(ctx, 420 + k * 58, 106, 50, 22, 5); FX.ink(ctx, done ? '#43a047' : cur ? 'rgba(255,213,79,.3)' : 'rgba(255,255,255,.05)', 1.2, cur ? '#ffd54f' : '#3c4a54'); FX.text(ctx, `W${k + 1}`, 445 + k * 58, 118, { size: 11, weight: 700, font: MONO, color: done || cur ? '#fff' : '#607d8b' }); }
    for (let k = 0; k < D.PLAYER.mine.max; k++) { FX.disc(ctx, 432 + k * 33, 145, 7); FX.ink(ctx, k < D.PLAYER.mine.max - st.mines.length ? '#8d8a5e' : 'rgba(255,255,255,.06)', 1.2, '#3c4a54'); }
    // lower panel
    FX.text(ctx, 'WASD move · mouse aim · LMB fire · Space/Enter mine · P pause · F1 restart', VW / 2, 586, { size: 13, color: '#78909c', font: MONO });
    if (s.msgT > 0 && s.phase === 'play') { ctx.globalAlpha = Math.min(1, s.msgT * 2); FX.text(ctx, s.msg, VW / 2, 530, { size: 24, weight: 900, font: FONT, color: '#ffd54f', line: INK, width: 5, fit: VW - 80 }); ctx.globalAlpha = 1; }
    else FX.text(ctx, st.waveState === 'between' ? 'Lay mines on the approaches. They arm in under a second.' : 'Hold the line. Aliens head straight for the core.', VW / 2, 530, { size: 16, font: FONT, color: '#90a4ae' });
  }

  // ---------- title / end ----------
  function drawTitle(ctx, v) {
    const t = v.t;
    const c = layer('title', VW, VH, g => {
      g.fillStyle = FX.fade(g, 0, 0, 0, VH, ['#050b09', '#0b1713', '#050807']); g.fillRect(0, 0, VW, VH);
      g.strokeStyle = 'rgba(77,182,172,.06)'; g.lineWidth = 1;
      for (let x = 0; x < VW; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, VH); g.stroke(); }
      for (let y = 0; y < VH; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); }
    });
    ctx.drawImage(c, 0, 0, VW, VH);
    // a large radar scope behind the title
    const x = VW / 2, y = 330, r = 250, sw = v.calm ? -0.8 : t * 1.6;
    ctx.strokeStyle = 'rgba(77,182,172,.3)'; ctx.lineWidth = 1.5;
    for (const rr of [r * 0.25, r * 0.5, r * 0.75, r]) { FX.disc(ctx, x, y, rr); ctx.stroke(); }
    if (ctx.createConicGradient) { const gr = ctx.createConicGradient(sw - 1, x, y); gr.addColorStop(0, 'rgba(105,240,174,0)'); gr.addColorStop(0.159, 'rgba(105,240,174,.25)'); gr.addColorStop(0.16, 'rgba(105,240,174,0)'); ctx.fillStyle = gr; FX.disc(ctx, x, y, r); ctx.fill(); }
    ctx.strokeStyle = 'rgba(105,240,174,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(sw) * r, y + Math.sin(sw) * r); ctx.stroke();
    for (let i = 0; i < 14; i++) { const a = rnd(i) * TAU, d = r * (0.3 + rnd(i + 3) * 0.65), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, da = ((a - sw) % TAU + TAU) % TAU; FX.glow(ctx, bx, by, 10, '#8bc34a', Math.max(0.15, 1 - (TAU - da) / TAU * 1.6)); }
    FX.vignette(ctx, 0.6);
    FX.text(ctx, 'RADAR BUNKER', VW / 2, 150, { size: 78, weight: 900, font: FONT, color: FX.fade(ctx, 0, 100, 0, 160, ['#ffcdd2', '#ef5350', '#8e1b1b']), line: INK, width: 9 });
    FX.text(ctx, 'DEFENSE', VW / 2, 222, { size: 58, weight: 900, font: FONT, color: '#eceff1', line: INK, width: 7 });
    FX.text(ctx, 'BETA version', VW / 2, 258, { size: 16, weight: 700, font: MONO, color: '#80cbc4' });
    FX.box(ctx, VW / 2 - 340, 330, 680, 140, 14); FX.ink(ctx, 'rgba(4,10,8,.88)', 1.5, 'rgba(77,182,172,.5)');
    FX.text(ctx, 'You guard the radar bunker — home of a breakthrough military experiment.', VW / 2, 362, { size: 16, font: FONT, color: '#eceff1' });
    FX.text(ctx, 'Aliens are breaching the facility. Defend the core.', VW / 2, 388, { size: 16, font: FONT, color: '#eceff1' });
    FX.text(ctx, 'Radar shows ALL hostile movement. Mines detonate on contact.', VW / 2, 418, { size: 15, weight: 700, font: FONT, color: '#ffe082' });
    FX.text(ctx, '5 waves · crawler / spitter / brute · no sound in this beta', VW / 2, 446, { size: 13, font: MONO, color: '#78909c' });
    ctx.globalAlpha = v.calm ? 1 : 0.7 + Math.sin(t * 4) * 0.3;
    FX.text(ctx, 'F1 / Enter — start game', VW / 2, 540, { size: 28, weight: 900, font: FONT, color: '#69f0ae', line: INK, width: 5 });
    ctx.globalAlpha = 1;
  }
  function drawEnd(ctx, s) {
    const win = s.phase === 'win', st = s.s;
    ctx.fillStyle = win ? 'rgba(2,12,8,.72)' : 'rgba(16,2,2,.8)'; ctx.fillRect(0, 0, VW, VH);
    FX.box(ctx, VW / 2 - 320, VH / 2 - 100, 640, 200, 16); FX.ink(ctx, 'rgba(6,10,12,.95)', 2, win ? '#66bb6a' : '#ef5350');
    FX.text(ctx, win ? 'EXPERIMENT SAVED' : 'BUNKER LOST', VW / 2, VH / 2 - 40, { size: 46, weight: 900, font: FONT, color: win ? '#66bb6a' : '#ef5350', line: INK, width: 6 });
    FX.text(ctx, `Score ${st.score} · wave ${Math.min(st.wave + 1, D.WAVES.length)}/${D.WAVES.length} reached`, VW / 2, VH / 2 + 8, { size: 18, font: FONT, color: '#eceff1' });
    FX.text(ctx, 'Enter — title screen', VW / 2, VH / 2 + 56, { size: 16, weight: 700, color: '#ffe082' });
  }

  // ---------- events seen between frames ----------
  function watch(st, v) {
    if (look.world !== st) { look.world = st; look.aliens = new Set(); look.mines = new Set(); look.decals = []; look.lights = []; look.coreHp = st.core.hp; look.hp = st.player.hp; FX.clear(); }
    const nowA = new Set(st.aliens);
    for (const a of look.aliens) if (!nowA.has(a)) {
      const x = X(a.x), y = Y(a.y), atCore = Math.hypot(a.x - st.core.x, a.y - st.core.y) < st.core.r + a.r + 0.2;
      if (!atCore) look.decals.push({ x, y, r: a.r * CS * 1.3, c: a.type === 'spitter' ? 'rgba(123,31,162,.5)' : a.type === 'brute' ? 'rgba(120,20,20,.5)' : 'rgba(85,139,47,.55)', a: Math.random() * TAU });
      FX.burst(12, 120, { x, y, life: 0.5, size: 3, color: D.ALIEN_TYPES[a.type].color, kind: 'chunk', drag: 3 });
      if (!atCore) FX.emit({ x, y: y - 10, vy: -30, life: 0.8, size: 12, color: '#ffe082', kind: 'text', str: `+${D.ALIEN_TYPES[a.type].score}` });
    }
    look.aliens = nowA;
    const nowM = new Set(st.mines);
    for (const mn of look.mines) if (!nowM.has(mn)) {
      const x = X(mn.x), y = Y(mn.y), R = D.PLAYER.mine.radius * CS;
      look.decals.push({ x, y, r: R * 0.5, c: 'rgba(10,8,6,.55)', a: 0 });
      look.lights.push({ x, y, r: R * 1.4, t: 0.4, life: 0.4 });
      FX.emit({ x, y, life: 0.4, size: 6, grow: R * 2.2, color: '#ffe0b2', kind: 'ring', width: 4 });
      FX.burst(22, 200, { x, y, life: 0.5, size: 3, color: '#ffb74d', kind: 'spark', drag: 2 });
      FX.burst(8, 50, { x, y, life: 1.2, size: 6, grow: 22, color: '#3a3a3a', kind: 'smoke', alpha: 0.6 });
    }
    look.mines = nowM;
    if (st.core.hp < look.coreHp) look.coreFlash = 0.6;
    look.coreHp = st.core.hp; look.coreFlash = Math.max(0, look.coreFlash - v.dt * 1.5);
    if (st.player.hp < look.hp) look.hurt = 0.35;
    look.hp = st.player.hp; look.hurt = Math.max(0, look.hurt - v.dt);
    for (const L of look.lights) L.t -= v.dt;
    look.lights = look.lights.filter(L => L.t > 0);
  }

  // ---------- frame ----------
  function draw(ctx, s) {
    const v = begin(ctx), t = v.t;
    if (s.phase === 'title') { drawTitle(ctx, v); return; }
    const st = s.s;
    watch(st, v);
    ctx.drawImage(consoleLayer(), 0, 0, VW, VH);
    ctx.save(); ctx.beginPath(); ctx.rect(OX, OY, FW, FH); ctx.clip();
    for (const d of look.decals) { ctx.fillStyle = d.c; FX.disc(ctx, d.x, d.y, d.r, d.r * 0.7); ctx.fill(); }
    core(ctx, st, t, v);
    for (const mn of st.mines) mine(ctx, mn, t);
    for (const a of st.aliens) alien(ctx, a, t, st);
    if (!st.player.dead) soldier(ctx, st.player, t);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const b of st.shots) {
      const x = X(b.x), y = Y(b.y), tx = X(b.x - b.dx * 0.6), ty = Y(b.y - b.dy * 0.6), col = b.hostile ? '#ea80fc' : '#fff59d';
      ctx.strokeStyle = col; ctx.lineWidth = b.hostile ? 4 : 2; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      if (b.hostile) FX.glow(ctx, x, y, 10, col, 0.6);
    }
    for (const L of look.lights) FX.glow(ctx, L.x, L.y, L.r, '#ff9800', L.t / L.life);
    ctx.restore();
    for (const pt of st.parts) { ctx.globalAlpha = Math.min(1, pt.t * 2); ctx.fillStyle = pt.color; FX.disc(ctx, X(pt.x), Y(pt.y), 1.8); ctx.fill(); }
    ctx.globalAlpha = 1;
    FX.particles(ctx);
    // scanlines over the feed
    ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = OY; y < OY + FH; y += 3) ctx.fillRect(OX, y, FW, 1);
    if (look.hurt > 0) { ctx.fillStyle = `rgba(220,0,20,${look.hurt * 0.4})`; ctx.fillRect(OX, OY, FW, FH); }
    ctx.restore();
    scope(ctx, st, t, v);
    hud(ctx, s, st, t);
    if (s.phase === 'win' || s.phase === 'lose') drawEnd(ctx, s);
  }
  return { draw, VW, VH };
})();

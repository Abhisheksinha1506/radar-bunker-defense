'use strict';
// Radar Bunker Defense — canvas renderer.
// Top-down facility defense: riveted deck tiles, the glowing RADAR
// core vault, distinct alien sprites (crawler/spitter/brute), armed
// mines, a phosphor radar sweep, and a styled HUD. Layout math
// (CELL/ox/oy/scale) is unchanged — game.js mirrors it for aiming.
const RENDER = (() => {
  const D = DATA;
  const VW = 960, VH = 620;
  const CELL = 34;

  function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }

  function draw(ctx, s) {
    ctx.fillStyle = '#070b11'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    const mw = D.WORLD.w * CELL, mh = D.WORLD.h * CELL;
    const scale = Math.min((VW - 240) / mw, (VH - 60) / mh);
    const ox = 30, oy = 40 + ((VH - 60) - mh * scale) / 2;
    const X = wx => ox + wx * CELL * scale, Y = wy => oy + wy * CELL * scale;
    const CS = CELL * scale;
    const t = s.s.time;

    // deck base
    ctx.fillStyle = '#10161f'; ctx.fillRect(ox - 8, oy - 8, mw * scale + 16, mh * scale + 16);

    // map cells
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) {
      const c = D.ROWS[y][x];
      const px = X(x), py = Y(y), h = hash(x, y);
      if (c === '#') {
        // bulkhead block — riveted metal with bevel
        ctx.fillStyle = h < 0.5 ? '#2b3542' : '#323d4c';
        ctx.fillRect(px, py, CS + 0.5, CS + 0.5);
        ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(px, py, CS, 2.5);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px, py + CS - 2.5, CS, 2.5);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px + CS - 2.5, py, 2.5, CS);
        // rivets
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.arc(px + 4, py + 4, 1.3, 0, 7); ctx.arc(px + CS - 4, py + 4, 1.3, 0, 7);
        ctx.arc(px + 4, py + CS - 4, 1.3, 0, 7); ctx.arc(px + CS - 4, py + CS - 4, 1.3, 0, 7); ctx.fill();
        // hazard stripe on some wall cells facing floor
        if (h > 0.8) {
          ctx.save(); ctx.beginPath(); ctx.rect(px, py, CS, CS); ctx.clip();
          ctx.strokeStyle = 'rgba(255,190,60,0.35)'; ctx.lineWidth = 3;
          for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + i * 10, py + CS); ctx.lineTo(px + i * 10 + CS, py); ctx.stroke(); }
          ctx.restore();
        }
      } else if (c === 'C') {
        // core vault floor — glowing circuit plating
        ctx.fillStyle = '#1a2436'; ctx.fillRect(px, py, CS + 0.5, CS + 0.5);
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + x);
        ctx.strokeStyle = `rgba(255,82,110,${0.25 + pulse * 0.3})`; ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 3.5, py + 3.5, CS - 7, CS - 7);
        ctx.fillStyle = `rgba(255,82,110,${0.2 + pulse * 0.25})`;
        ctx.beginPath(); ctx.arc(px + CS / 2, py + CS / 2, 4 + pulse * 3, 0, 7); ctx.fill();
      } else {
        // deck floor — alternating plates + grid seams
        ctx.fillStyle = (x + y) % 2 ? '#18222e' : '#1d2836';
        ctx.fillRect(px, py, CS + 0.5, CS + 0.5);
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        if (h < 0.4) ctx.fillRect(px + 4, py + 4, CS * 0.3, 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, CS - 1, CS - 1);
        // occasional floor light
        if (h > 0.93) {
          ctx.fillStyle = `rgba(120,200,255,${0.15 + 0.1 * Math.sin(t * 2 + x * 3)})`;
          ctx.fillRect(px + CS * 0.3, py + CS * 0.3, CS * 0.4, CS * 0.4);
        }
      }
    }

    // core — the experiment: dome + radar dish + pulse rings
    const core = s.s.core;
    const cx = X(core.x), cy = Y(core.y);
    const pr = 15 * scale;
    // rotating sweep ring
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(255,82,110,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, pr + 8 + Math.sin(t * 4) * 3, t * 2, t * 2 + Math.PI * 1.2); ctx.stroke();
    ctx.restore();
    // dome
    const dg = ctx.createRadialGradient(cx - 3, cy - 4, 2, cx, cy, pr);
    dg.addColorStop(0, '#ff8a80'); dg.addColorStop(0.6, '#e53935'); dg.addColorStop(1, '#8e1414');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5c0f0f'; ctx.lineWidth = 2; ctx.stroke();
    // core hp arc
    const hpFrac = Math.max(0, core.hp / D.CORE.hp);
    ctx.strokeStyle = hpFrac > 0.5 ? '#81c784' : hpFrac > 0.25 ? '#ffd54f' : '#e53935';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, pr + 5, -Math.PI / 2, -Math.PI / 2 + hpFrac * Math.PI * 2); ctx.stroke();
    // dish
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy - pr * 0.6, 5, 0, 7); ctx.stroke();
    const dishA = t * 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy - pr * 0.6); ctx.lineTo(cx + Math.cos(dishA) * 10, cy - pr * 0.6 + Math.sin(dishA) * 10); ctx.stroke();
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
    ctx.fillText('CORE', cx, cy + pr + 14);
    ctx.textAlign = 'left';

    // mines — spiked discs, blink when armed
    for (const m of s.s.mines) {
      const mx = X(m.x), my = Y(m.y);
      const armed = m.arm <= 0;
      const blink = armed ? (Math.sin(t * 10) > 0 ? 1 : 0.4) : 0.6;
      ctx.fillStyle = armed ? `rgba(255,179,0,${blink})` : '#6d4c41';
      ctx.beginPath(); ctx.arc(mx, my, 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 1.5; ctx.stroke();
      // spikes
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + t * (armed ? 2 : 0.5);
        ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * 4, my + Math.sin(a) * 4); ctx.lineTo(mx + Math.cos(a) * 7, my + Math.sin(a) * 7); ctx.stroke();
      }
      if (!armed) {
        ctx.fillStyle = '#fff'; ctx.font = '8px monospace'; ctx.textAlign = 'center';
        ctx.fillText(m.arm.toFixed(1), mx, my - 9); ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = `rgba(255,179,0,${blink})`; ctx.beginPath(); ctx.arc(mx, my, 8, 0, 7); ctx.stroke();
      }
    }

    // aliens — distinct sprites per type
    for (const a of s.s.aliens) {
      const tp = D.ALIEN_TYPES[a.type];
      const px = X(a.x), py = Y(a.y), r = a.r * CELL * scale;
      const wob = Math.sin(t * 6 + a.wob) * 0.08;
      ctx.save(); ctx.translate(px, py); ctx.rotate(wob);
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(0, r * 0.7, r * 1.1, r * 0.4, 0, 0, 7); ctx.fill();
      if (a.type === 'crawler') {
        // insectoid — oval body, legs, eyes
        const g2 = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
        g2.addColorStop(0, '#c5e1a5'); g2.addColorStop(1, tp.color);
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.75, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        // legs
        ctx.strokeStyle = '#558b2f'; ctx.lineWidth = 1.5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(i * r * 0.5, r * 0.4); ctx.lineTo(i * r * 0.9, r * 1.1); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i * r * 0.5, -r * 0.4); ctx.lineTo(i * r * 0.9, -r * 1.1); ctx.stroke();
        }
      } else if (a.type === 'spitter') {
        // sac creature — pulsing orb with nozzle
        const pulse = 1 + Math.sin(t * 5 + a.wob) * 0.12;
        const g2 = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r * pulse);
        g2.addColorStop(0, '#e1bee7'); g2.addColorStop(1, tp.color);
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        // nozzle toward core
        const ang = Math.atan2(s.s.core.y - a.y, s.s.core.x - a.x);
        ctx.fillStyle = '#6a1b9a';
        ctx.beginPath(); ctx.arc(Math.cos(ang) * r * 0.9, Math.sin(ang) * r * 0.9, r * 0.3, 0, 7); ctx.fill();
      } else {
        // brute — armored mass with plates
        const g2 = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
        g2.addColorStop(0, '#ef9a9a'); g2.addColorStop(1, tp.color);
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
        // armor plates
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, 7); ctx.stroke();
        // horns
        ctx.fillStyle = '#b71c1c';
        for (const sgn of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(sgn * r * 0.6, -r * 0.7); ctx.lineTo(sgn * r * 1.1, -r * 1.3); ctx.lineTo(sgn * r * 0.3, -r * 0.9); ctx.closePath(); ctx.fill();
        }
      }
      // eyes toward core
      const ang = Math.atan2(s.s.core.y - a.y, s.s.core.x - a.x);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(Math.cos(ang - 0.4) * r * 0.5, Math.sin(ang - 0.4) * r * 0.5, 1.8, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(Math.cos(ang + 0.4) * r * 0.5, Math.sin(ang + 0.4) * r * 0.5, 1.8, 0, 7); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(Math.cos(ang - 0.4) * r * 0.5, Math.sin(ang - 0.4) * r * 0.5, 0.9, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(Math.cos(ang + 0.4) * r * 0.5, Math.sin(ang + 0.4) * r * 0.5, 0.9, 0, 7); ctx.fill();
      ctx.restore();
      if (a.hitT > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, r + 3 + a.hitT * 8, 0, 7); ctx.stroke(); }
      if (a.hp < a.maxHp) {
        ctx.fillStyle = '#0a0a0a'; ctx.fillRect(px - 9, py - r - 8, 18, 3);
        ctx.fillStyle = '#aed581'; ctx.fillRect(px - 9, py - r - 8, 18 * (a.hp / a.maxHp), 3);
      }
    }

    // player — soldier with rifle
    const p = s.s.player;
    if (!p.dead) {
      const px = X(p.x), py = Y(p.y), r = p.r * CELL * scale;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(px, py + r * 0.8, r * 1.1, r * 0.45, 0, 0, 7); ctx.fill();
      const g3 = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, 1, px, py, r);
      g3.addColorStop(0, '#b3e5fc'); g3.addColorStop(1, '#0288d1');
      ctx.fillStyle = g3; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#01579b'; ctx.lineWidth = 2; ctx.stroke();
      // helmet
      ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(px, py - r * 0.25, r * 0.75, Math.PI, 0); ctx.fill();
      // rifle toward aim
      ctx.save(); ctx.translate(px, py); ctx.rotate(p.aim);
      ctx.strokeStyle = '#263238'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(r * 0.4, 0); ctx.lineTo(r * 2.2, 0); ctx.stroke();
      ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(r * 0.3, 0); ctx.lineTo(r * 0.8, 0); ctx.stroke();
      ctx.restore();
      if (p.hurtT > 0) { ctx.strokeStyle = '#ef5350'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py, r + 3 + p.hurtT * 6, 0, 7); ctx.stroke(); }
      // hp pip
      ctx.fillStyle = '#0a0a0a'; ctx.fillRect(px - 12, py - r - 12, 24, 3.5);
      ctx.fillStyle = p.hp > 30 ? '#66bb6a' : '#ef5350'; ctx.fillRect(px - 12, py - r - 12, 24 * (p.hp / D.PLAYER.hp), 3.5);
    }

    // shots — tracers with glow
    for (const b of s.s.shots) {
      const x1 = X(b.x - b.dx * 0.4), y1 = Y(b.y - b.dy * 0.4), x2 = X(b.x), y2 = Y(b.y);
      ctx.strokeStyle = b.hostile ? 'rgba(206,147,216,0.5)' : 'rgba(255,245,157,0.5)';
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = b.hostile ? '#ce93d8' : '#fff59d'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x2, y2, 1.6, 0, 7); ctx.fill();
    }
    // particles — sparks/debris
    for (const pt of s.s.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(X(pt.x), Y(pt.y), 2, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }

    drawRadar(ctx, s, ox, oy, scale, CS);
    drawHUD(ctx, s, t);
    if (['win', 'lose'].includes(s.phase)) drawEnd(ctx, s);
    if (s.msgT > 0 && s.phase === 'play') {
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 15px monospace';
      ctx.globalAlpha = Math.min(1, s.msgT * 2);
      ctx.fillText(s.msg, VW / 2, 26); ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
  }

  // RADAR — phosphor sweep showing ALL hostile movement
  function drawRadar(ctx, s, ox, oy, scale, CS) {
    const rw = D.WORLD.w * CS, rh = D.WORLD.h * CS;
    const rx = VW - rw - 24, ry = oy;
    ctx.fillStyle = 'rgba(4,10,8,0.85)'; ctx.fillRect(rx - 8, ry - 8, rw + 16, rh + 16);
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 1.5; ctx.strokeRect(rx - 8, ry - 8, rw + 16, rh + 16);
    ctx.fillStyle = '#66bb6a'; ctx.font = 'bold 10px monospace';
    ctx.fillText('◉ RADAR', rx, ry - 12);
    const RX = wx => rx + wx * CS, RY = wy => ry + wy * CS;
    // terrain
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) {
      if (D.ROWS[y][x] === '#') { ctx.fillStyle = '#1b3a24'; ctx.fillRect(RX(x), RY(y), CS, CS); }
    }
    // grid
    ctx.strokeStyle = 'rgba(60,160,80,0.15)'; ctx.lineWidth = 1;
    for (let x = 0; x <= D.WORLD.w; x += 5) { ctx.beginPath(); ctx.moveTo(RX(x), ry); ctx.lineTo(RX(x), ry + rh); ctx.stroke(); }
    for (let y = 0; y <= D.WORLD.h; y += 5) { ctx.beginPath(); ctx.moveTo(rx, RY(y)); ctx.lineTo(rx + rw, RY(y)); ctx.stroke(); }
    // sweep line
    const sweep = (s.s.time * 1.2) % (Math.PI * 2);
    const scx = RX(s.s.core.x), scy = RY(s.s.core.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(120,255,140,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(scx, scy);
    ctx.lineTo(scx + Math.cos(sweep) * rw, scy + Math.sin(sweep) * rh); ctx.stroke();
    ctx.restore();
    // blips
    ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(RX(s.s.core.x), RY(s.s.core.y), 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(RX(s.s.player.x), RY(s.s.player.y), 3, 0, 7); ctx.fill();
    for (const a of s.s.aliens) {
      const blink = 0.6 + 0.4 * Math.sin(s.s.time * 8 + a.wob);
      ctx.globalAlpha = blink;
      ctx.fillStyle = D.ALIEN_TYPES[a.type].color;
      ctx.beginPath(); ctx.arc(RX(a.x), RY(a.y), a.type === 'brute' ? 3.6 : 2.6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const m of s.s.mines) { ctx.fillStyle = '#ffb300'; ctx.fillRect(RX(m.x) - 1.5, RY(m.y) - 1.5, 3, 3); }
  }

  function drawHUD(ctx, s, t) {
    const p = s.s.player, st = s.s;
    // top wave banner
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, VW, 30);
    ctx.fillStyle = '#ef5350'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
    const waveLabel = st.waveState === 'between' ? `NEXT WAVE IN ${Math.ceil(st.betweenT)}s` : `WAVE ${st.wave + 1}/${D.WAVES.length}`;
    ctx.fillText(waveLabel, 14, 20);
    ctx.fillStyle = '#90a4ae'; ctx.font = '11px monospace';
    ctx.fillText(`hostiles ${st.aliens.length + st.spawnQueue.length} · mines ${st.mines.length}/${D.PLAYER.mine.max}`, 140, 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 15px monospace';
    ctx.fillText(`SCORE ${st.score}`, VW - 14, 21);
    ctx.textAlign = 'left';
    // bottom vitals panel
    ctx.fillStyle = 'rgba(6,10,14,0.85)'; ctx.fillRect(0, VH - 46, VW, 46);
    ctx.fillStyle = 'rgba(120,200,255,0.15)'; ctx.fillRect(0, VH - 46, VW, 1);
    // HP bar
    ctx.fillStyle = '#0d1a12'; ctx.fillRect(14, VH - 34, 170, 14);
    const hpFrac = Math.max(0, p.hp / D.PLAYER.hp);
    const hg = ctx.createLinearGradient(14, 0, 184, 0);
    hg.addColorStop(0, hpFrac > 0.3 ? '#43a047' : '#e53935'); hg.addColorStop(1, hpFrac > 0.3 ? '#7bc96f' : '#ff7043');
    ctx.fillStyle = hg; ctx.fillRect(15, VH - 33, 168 * hpFrac, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.strokeRect(14.5, VH - 33.5, 169, 13);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace';
    ctx.fillText(`HP ${Math.ceil(p.hp)}`, 20, VH - 24);
    // CORE bar
    ctx.fillStyle = '#0d1a12'; ctx.fillRect(196, VH - 34, 170, 14);
    const cf = Math.max(0, st.core.hp / D.CORE.hp);
    ctx.fillStyle = cf > 0.3 ? '#e53935' : '#ff9800'; ctx.fillRect(197, VH - 33, 168 * cf, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.strokeRect(196.5, VH - 33.5, 169, 13);
    ctx.fillStyle = '#fff'; ctx.fillText(`CORE ${Math.ceil(st.core.hp)}`, 202, VH - 24);
    // controls
    ctx.fillStyle = '#546e7a'; ctx.font = '10px monospace';
    ctx.fillText('WASD move · mouse aim · LMB fire · SPACE mine · P pause', 380, VH - 24);
  }

  function drawTitle(ctx, s) {
    // backdrop — facility at night
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#050a12'); g.addColorStop(0.6, '#0a1420'); g.addColorStop(1, '#0e1a14');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // radar grid
    ctx.strokeStyle = 'rgba(60,180,100,0.12)'; ctx.lineWidth = 1;
    for (let x = 0; x < VW; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
    for (let y = 0; y < VH; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }
    // sweeping radar arc
    const sweep = (performance.now() / 1000 * 1.2) % (Math.PI * 2);
    const cx = VW / 2, cy = VH * 0.42;
    ctx.save();
    ctx.strokeStyle = 'rgba(120,255,140,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * 300, cy + Math.sin(sweep) * 300); ctx.stroke();
    ctx.restore();
    // blips
    for (let i = 0; i < 8; i++) {
      const bx = VW * (0.2 + hash(i, 3) * 0.6), by = VH * (0.25 + hash(i, 4) * 0.4);
      ctx.fillStyle = `rgba(255,82,110,${0.4 + 0.4 * Math.sin(performance.now() / 400 + i)})`;
      ctx.beginPath(); ctx.arc(bx, by, 3, 0, 7); ctx.fill();
    }
    // bunker silhouette
    ctx.fillStyle = '#0d1620'; ctx.fillRect(VW / 2 - 160, VH * 0.68, 320, VH * 0.2);
    ctx.fillStyle = '#16222e'; ctx.fillRect(VW / 2 - 160, VH * 0.68, 320, 14);
    ctx.fillStyle = '#ef5350'; ctx.beginPath(); ctx.arc(VW / 2, VH * 0.66, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 46px monospace'; ctx.textAlign = 'center';
    ctx.shadowColor = '#ef5350'; ctx.shadowBlur = 24;
    ctx.fillText('RADAR BUNKER DEFENSE', VW / 2, VH * 0.32);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#78909c'; ctx.font = 'bold 15px monospace';
    ctx.fillText('BETA version', VW / 2, VH * 0.32 + 28);
    ctx.fillStyle = '#cfd8dc'; ctx.font = '14px monospace';
    ctx.fillText('You guard the radar bunker — home of a breakthrough military experiment.', VW / 2, VH * 0.5);
    ctx.fillText('Aliens are breaching the facility. Defend the core.', VW / 2, VH * 0.5 + 24);
    ctx.fillStyle = '#ffd54f'; ctx.font = '13px monospace';
    ctx.fillText('Radar shows ALL hostile movement. Mines detonate on contact.', VW / 2, VH * 0.58);
    ctx.fillStyle = '#4fc3f7'; ctx.font = 'bold 15px monospace';
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 300);
    ctx.globalAlpha = pulse;
    ctx.fillText('F1 / ENTER — start game', VW / 2, VH * 0.72);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#546e7a'; ctx.font = '11px monospace';
    ctx.fillText('5 waves · crawler / spitter / brute · no sound in this beta', VW / 2, VH * 0.78);
  }

  function drawEnd(ctx, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = s.phase === 'win' ? '#66bb6a' : '#ef5350';
    ctx.font = 'bold 46px monospace';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 20;
    ctx.fillText(s.phase === 'win' ? 'EXPERIMENT SAVED' : 'RADAR BUNKER DEFENSE LOST', VW / 2, VH / 2 - 30);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cfd8dc'; ctx.font = '16px monospace';
    ctx.fillText(`Score ${s.s.score} · wave ${Math.min(s.s.wave + 1, D.WAVES.length)}/${D.WAVES.length} reached`, VW / 2, VH / 2 + 8);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 15px monospace';
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 300);
    ctx.globalAlpha = pulse;
    ctx.fillText('ENTER — title', VW / 2, VH / 2 + 52);
    ctx.globalAlpha = 1;
  }

  return { draw, VW, VH };
})();
if (typeof module !== 'undefined') module.exports = RENDER;

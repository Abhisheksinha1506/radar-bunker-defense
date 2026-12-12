'use strict';
const RENDER = (() => {
  const D = DATA;
  const VW = 960, VH = 620;
  const CELL = 34; // px per cell
  const OX = 60, OY = 40; // map offset for radar margin

  function draw(ctx, s) {
    ctx.fillStyle = '#0a0e14'; ctx.fillRect(0, 0, VW, VH);
    if (s.phase === 'title') return drawTitle(ctx, s);
    const mw = D.WORLD.w * CELL, mh = D.WORLD.h * CELL;
    const scale = Math.min((VW - 240) / mw, (VH - 60) / mh);
    const ox = 30, oy = 40 + ((VH - 60) - mh * scale) / 2;
    const X = wx => ox + wx * CELL * scale, Y = wy => oy + wy * CELL * scale;

    // map cells
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) {
      const c = D.ROWS[y][x];
      ctx.fillStyle = c === '#' ? '#263238' : (x + y) % 2 ? '#1b2733' : '#18222d';
      ctx.fillRect(X(x), Y(y), CELL * scale + 0.5, CELL * scale + 0.5);
    }
    // core
    const core = s.s.core;
    const pulse = 0.6 + Math.sin(s.s.time * 4) * 0.3;
    ctx.fillStyle = `rgba(255,82,82,${pulse * 0.5})`;
    ctx.beginPath(); ctx.arc(X(core.x), Y(core.y), 14 * scale, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5252'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
    ctx.fillText('RADAR BUNKER DEFENSE', X(core.x), Y(core.y) - 18 * scale);
    ctx.textAlign = 'left';

    // mines
    for (const m of s.s.mines) {
      ctx.fillStyle = m.arm > 0 ? '#8d6e63' : '#ffb300';
      ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#333'; ctx.stroke();
      if (m.arm > 0) { ctx.fillStyle = '#fff'; ctx.font = '8px monospace'; ctx.fillText(m.arm.toFixed(1), X(m.x) - 8, Y(m.y) - 6); }
    }

    // aliens
    for (const a of s.s.aliens) {
      const t = D.ALIEN_TYPES[a.type];
      const r = a.r * CELL * scale;
      ctx.fillStyle = t.color;
      ctx.beginPath(); ctx.arc(X(a.x), Y(a.y), r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      // eyes toward core
      const ang = Math.atan2(core.y - a.y, core.x - a.x);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(X(a.x) + Math.cos(ang - 0.4) * r * 0.5, Y(a.y) + Math.sin(ang - 0.4) * r * 0.5, 1.8, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(X(a.x) + Math.cos(ang + 0.4) * r * 0.5, Y(a.y) + Math.sin(ang + 0.4) * r * 0.5, 1.8, 0, 7); ctx.fill();
      if (a.hitT > 0) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(X(a.x), Y(a.y), r + 3, 0, 7); ctx.stroke(); }
      // hp pip for damaged
      if (a.hp < a.maxHp) {
        ctx.fillStyle = '#333'; ctx.fillRect(X(a.x) - 8, Y(a.y) - r - 6, 16, 2.5);
        ctx.fillStyle = '#aed581'; ctx.fillRect(X(a.x) - 8, Y(a.y) - r - 6, 16 * (a.hp / a.maxHp), 2.5);
      }
    }

    // player
    const p = s.s.player;
    if (!p.dead) {
      const px = X(p.x), py = Y(p.y), r = p.r * CELL * scale;
      ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#01579b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(p.aim) * r * 1.7, py + Math.sin(p.aim) * r * 1.7); ctx.stroke();
      if (p.hurtT > 0) { ctx.strokeStyle = '#ef5350'; ctx.beginPath(); ctx.arc(px, py, r + 3, 0, 7); ctx.stroke(); }
    }

    // shots
    for (const b of s.s.shots) {
      ctx.strokeStyle = b.hostile ? '#ce93d8' : '#fff59d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(b.x - b.dx * 0.4), Y(b.y - b.dy * 0.4)); ctx.lineTo(X(b.x), Y(b.y)); ctx.stroke();
    }
    // particles
    for (const pt of s.s.parts) {
      ctx.globalAlpha = Math.min(1, pt.t * 2);
      ctx.fillStyle = pt.color; ctx.fillRect(X(pt.x) - 1.5, Y(pt.y) - 1.5, 3, 3);
      ctx.globalAlpha = 1;
    }

    drawRadar(ctx, s, ox, oy, scale);
    drawHUD(ctx, s);
    if (['win','lose'].includes(s.phase)) drawEnd(ctx, s);
    if (s.msgT > 0 && s.phase === 'play') {
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 15px monospace';
      ctx.fillText(s.msg, VW / 2, 26); ctx.textAlign = 'left';
    }
  }

  // RADAR — the signature beta feature: shows ALL alien movement
  function drawRadar(ctx, s, ox, oy, scale) {
    const rw = D.WORLD.w * CELL * scale, rh = D.WORLD.h * CELL * scale;
    const rx = VW - rw - 24, ry = oy;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(rx - 6, ry - 6, rw + 12, rh + 12);
    ctx.strokeStyle = '#37474f'; ctx.strokeRect(rx - 6, ry - 6, rw + 12, rh + 12);
    ctx.fillStyle = '#78909c'; ctx.font = 'bold 10px monospace';
    ctx.fillText('RADAR', rx, ry - 10);
    const RX = wx => rx + wx * CELL * scale, RY = wy => ry + wy * CELL * scale;
    // terrain simplified
    for (let y = 0; y < D.WORLD.h; y++) for (let x = 0; x < D.WORLD.w; x++) {
      if (D.ROWS[y][x] === '#') { ctx.fillStyle = '#37474f'; ctx.fillRect(RX(x), RY(y), CELL * scale, CELL * scale); }
    }
    // core
    ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(RX(s.s.core.x), RY(s.s.core.y), 3, 0, 7); ctx.fill();
    // player
    ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(RX(s.s.player.x), RY(s.s.player.y), 3, 0, 7); ctx.fill();
    // ALL aliens — full radar knowledge, exactly like the beta
    for (const a of s.s.aliens) {
      ctx.fillStyle = D.ALIEN_TYPES[a.type].color;
      ctx.beginPath(); ctx.arc(RX(a.x), RY(a.y), a.type === 'brute' ? 3.4 : 2.4, 0, 7); ctx.fill();
    }
    // mines
    for (const m of s.s.mines) { ctx.fillStyle = '#ffb300'; ctx.fillRect(RX(m.x) - 1.5, RY(m.y) - 1.5, 3, 3); }
  }

  function drawHUD(ctx, s) {
    const p = s.s.player, st = s.s;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, VH - 42, VW, 42);
    ctx.fillStyle = '#333'; ctx.fillRect(14, VH - 32, 160, 12);
    ctx.fillStyle = p.hp > 30 ? '#66bb6a' : '#ef5350'; ctx.fillRect(14, VH - 32, 160 * (p.hp / D.PLAYER.hp), 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.fillText(`HP ${Math.ceil(p.hp)}`, 18, VH - 23);
    // core integrity
    ctx.fillStyle = '#333'; ctx.fillRect(190, VH - 32, 160, 12);
    ctx.fillStyle = '#ef5350'; ctx.fillRect(190, VH - 32, 160 * (st.core.hp / D.CORE.hp), 12);
    ctx.fillText(`CORE ${Math.ceil(st.core.hp)}`, 194, VH - 23);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 14px monospace';
    ctx.fillText(`SCORE ${st.score}`, 370, VH - 24);
    ctx.fillStyle = '#90a4ae'; ctx.font = '11px monospace';
    const waveLabel = st.waveState === 'between' ? `next wave in ${Math.ceil(st.betweenT)}s` : `wave ${st.wave + 1}/${D.WAVES.length}`;
    ctx.fillText(`${waveLabel} · hostiles ${st.aliens.length + st.spawnQueue.length} · mines ${st.mines.length}/${D.PLAYER.mine.max}`, 370, VH - 10);
    ctx.fillStyle = '#78909c'; ctx.font = '10px monospace';
    ctx.fillText('WASD move · mouse aim · LMB fire · SPACE/ENTER mine · P pause · F1 restart', 14, VH - 48);
  }
  function drawTitle(ctx, s) {
    ctx.fillStyle = '#0a0e14'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef5350'; ctx.font = 'bold 46px monospace';
    ctx.fillText('RADAR BUNKER DEFENSE', VW / 2, VH / 2 - 90);
    ctx.fillStyle = '#78909c'; ctx.font = 'bold 15px monospace';
    ctx.fillText('BETA version', VW / 2, VH / 2 - 64);
    ctx.fillStyle = '#cfd8dc'; ctx.font = '14px monospace';
    ctx.fillText('You guard the radar bunker — home of a breakthrough military experiment.', VW / 2, VH / 2 - 30);
    ctx.fillText('Aliens are breaching the facility. Defend the core.', VW / 2, VH / 2 - 10);
    ctx.fillStyle = '#ffd54f'; ctx.font = '13px monospace';
    ctx.fillText('Radar shows ALL hostile movement. Mines detonate on contact.', VW / 2, VH / 2 + 18);
    ctx.fillStyle = '#4fc3f7'; ctx.font = 'bold 15px monospace';
    ctx.fillText('F1 / ENTER — start game', VW / 2, VH / 2 + 58);
    ctx.fillStyle = '#546e7a'; ctx.font = '11px monospace';
    ctx.fillText('5 waves · crawler / spitter / brute · no sound in this beta', VW / 2, VH / 2 + 84);
  }
  function drawEnd(ctx, s) {
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.fillStyle = s.phase === 'win' ? '#66bb6a' : '#ef5350';
    ctx.font = 'bold 44px monospace';
    ctx.fillText(s.phase === 'win' ? 'EXPERIMENT SAVED' : 'RADAR BUNKER DEFENSE LOST', VW / 2, VH / 2 - 30);
    ctx.fillStyle = '#cfd8dc'; ctx.font = '16px monospace';
    ctx.fillText(`Score ${s.s.score} · wave ${Math.min(s.s.wave + 1, D.WAVES.length)}/${D.WAVES.length} reached`, VW / 2, VH / 2 + 8);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 15px monospace';
    ctx.fillText('ENTER — title', VW / 2, VH / 2 + 52);
  }
  return { draw, VW, VH };
})();

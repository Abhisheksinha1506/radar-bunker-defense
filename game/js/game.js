'use strict';
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = RENDER.VW; canvas.height = RENDER.VH;
  const s = SIM.create();
  const keys = {}; let last = 0, paused = false;
  const mouse = { sx: RENDER.VW / 2, sy: RENDER.VH / 2, down: false };

  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.sx = (e.clientX - r.left) * (RENDER.VW / r.width);
    mouse.sy = (e.clientY - r.top) * (RENDER.VH / r.height);
  });
  canvas.addEventListener('mousedown', e => { if (e.button === 0) mouse.down = true; });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) e.preventDefault();
    if (!keys[k]) {
      if ((s.phase === 'title' || ['win','lose'].includes(s.phase)) && (k === 'enter' || k === 'f1')) {
        if (s.phase === 'title') SIM.start(s); else s.phase = 'title';
      } else if (k === 'p') paused = !paused;
      else if (k === 'f11') { e.preventDefault(); s.phase = 'title'; paused = false; }
      else if (k === ' ') keys['__mine'] = true;
    }
    keys[k] = true;
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  // aim: convert mouse px -> world cells using same layout math as render
  function buildInput() {
    const CELL = 34;
    const mw = DATA.WORLD.w * CELL, mh = DATA.WORLD.h * CELL;
    const scale = Math.min((RENDER.VW - 240) / mw, (RENDER.VH - 60) / mh);
    const ox = 30, oy = 40 + ((RENDER.VH - 60) - mh * scale) / 2;
    const p = s.s ? s.s.player : null;
    // world coords = (screen px - map origin) / (scale * px-per-cell)
    const wx = p ? (mouse.sx - ox) / (scale * CELL) : 0;
    const wy = p ? (mouse.sy - oy) / (scale * CELL) : 0;
    return {
      u: keys['arrowup'] || keys['w'], d: keys['arrowdown'] || keys['s'],
      l: keys['arrowleft'] || keys['a'], r: keys['arrowright'] || keys['d'],
      fire: mouse.down && !paused, mine: !!keys['__mine'],
      aimX: wx, aimY: wy,
    };
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    if (s.phase !== 'title' && !paused) {
      SIM.step(s, buildInput(), dt);
      keys['__mine'] = false;
    }
    RENDER.draw(ctx, s);
    if (paused && s.phase === 'play') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, RENDER.VW, RENDER.VH);
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', RENDER.VW / 2, RENDER.VH / 2); ctx.textAlign = 'left';
    }
  }
  requestAnimationFrame(frame);
})();

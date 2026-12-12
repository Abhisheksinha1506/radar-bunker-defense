# Build Plan — Radar Bunker Defense

## Files
- data.js: 40×15 cell facility map, player/gun/mine/alien/wave data
- sim.js: movement+collision, hitscan shots, mine arming/detonation/chain,
  alien AI (seek core, spitter ranged attack, touch damage), wave manager
- render.js: facility map, entities, RADAR panel, HUD, title/end screens
- game.js: WASD+mouse input, F1/ENTER start, P pause

## Verification
- 16 smoke assertions incl. wave spawn, shooting, mine detonation,
  core damage, player death, full 5-wave win path, 90s NaN soak

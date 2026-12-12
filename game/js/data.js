'use strict';
// Evidence from START.EXE strings (via generated docs): "RADAR BUNKER DEFENSE - BETA
// version", "F1 - Start game", radar shows ALL alien movement, mines
// explode when aliens step on them, military experiment "RADAR BUNKER DEFENSE" vs
// aliens, real-mode DOS ~580KB, no sound in beta, "p - pause".
// Everything else is invented in that spirit: top-down facility defense.
// World units = map cells; map is 40 x 15.
const DATA = (() => {
  const WORLD = { w: 40, h: 15 };
  const MAP = [
    '####################....################',
    '#..................#....#..............#',
    '#..####....####....#....#....####..##..#',
    '#..#......#........#....#....#.........#',
    '#..#..CC..#...##...#....#....#..####...#',
    '#..#......#........#....#....#.........#',
    '#..####....####....#....#....####..##..#',
    '#..................#....#..............#',
    '####......##########....##########......#',
    '#......................................#',
    '#..##..........##..........##..........#',
    '#......................................#',
    '#..........##..........##..............#',
    '#......................................#',
    '#################....###################',
  ];
  const ROWS = MAP.map(r => r.padEnd(WORLD.w, '#'));

  const PLAYER = {
    hp: 100, speed: 4.2, radius: 0.4,
    gun: { dmg: 12, rate: 6, range: 20, spread: 0.035, pellets: 1 },
    mine: { max: 8, armTime: 0.8, radius: 2.6, dmg: 90, trigger: 0.65 },
    start: { x: 10, y: 10 },
  };
  const CORE = { hp: 20, x: 6.5, y: 4 };      // the RADAR BUNKER DEFENSE experiment (CC vault, rows3-5)
  const ALIEN_TYPES = {
    crawler: { hp: 30, speed: 2.0, dmg: 8,  radius: 0.38, score: 10, color: '#8bc34a' },
    spitter: { hp: 45, speed: 1.5, dmg: 12, radius: 0.48, score: 20, color: '#ab47bc', range: 7, cd: 2.2 },
    brute:   { hp: 90, speed: 1.0, dmg: 20, radius: 0.65, score: 35, color: '#e53935' },
  };
  const WAVES = [
    { crawlers: 4, spitters: 0, brutes: 0 },
    { crawlers: 6, spitters: 2, brutes: 0 },
    { crawlers: 6, spitters: 3, brutes: 1 },
    { crawlers: 8, spitters: 4, brutes: 2 },
    { crawlers: 10, spitters: 5, brutes: 3 },
  ];
  const SPAWN_INTERVAL = 1.3;
  const BETWEEN_WAVE = 5;
  return { WORLD, ROWS, PLAYER, CORE, ALIEN_TYPES, WAVES, SPAWN_INTERVAL, BETWEEN_WAVE };
})();
if (typeof module !== 'undefined') module.exports = DATA;

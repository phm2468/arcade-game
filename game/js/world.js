// Starshard Rush — the arena's state: the ship, the shards, the meteors,
// the bullets and the particles, plus spawning and the wave clock.
// world.js owns the numbers; game.js owns the loop and the screens.

'use strict';

function freshState(seed) {
  return {
    mode: 'title',           // title | play | paused | over
    time: 0,
    rng: makeRng(seed || 20261202),
    score: 0,
    combo: 0,
    comboTimer: 0,
    lives: START_LIVES,
    wave: 1,
    waveTimer: 0,
    maxWave: 1,
    bannerTimer: 0,
    spawnAcc: 0,
    shardAcc: 0,
    flash: 0,                // white flash on meteor kill (seconds left)
    ship: {
      x: VIEW_W / 2, y: VIEW_H / 2 + 60, vx: 0, vy: 0,
      angle: -Math.PI / 2, dashCd: 0, dashing: 0, invuln: 0, fireCd: 0,
    },
    shards: [],
    meteors: [],
    bullets: [],
    particles: [],
    kills: 0,
    collected: 0,
  };
}

function waveDef(wave) {
  return WAVES[Math.min(wave - 1, WAVES.length - 1)];
}

function spawnShard(S) {
  const rng = S.rng;
  S.shards.push({
    x: ARENA_PAD + 30 + rng() * (VIEW_W - ARENA_PAD * 2 - 60),
    y: ARENA_PAD + 20 + rng() * 120,
    vy: 26 + rng() * 34,
    vx: (rng() - 0.5) * 22,
    r: 11 + rng() * 5,
    spin: (rng() - 0.5) * 2.4,
    phase: rng() * Math.PI * 2,
  });
}

function spawnMeteor(S, elite) {
  const rng = S.rng;
  const def = waveDef(S.wave);
  // Enter from a random edge, aimed roughly across the arena.
  const edge = Math.floor(rng() * 4);
  let x, y, ang;
  if (edge === 0) { x = rng() * VIEW_W; y = -30; ang = Math.PI / 2 + (rng() - 0.5) * 1.2; }
  else if (edge === 1) { x = rng() * VIEW_W; y = VIEW_H + 30; ang = -Math.PI / 2 + (rng() - 0.5) * 1.2; }
  else if (edge === 2) { x = -30; y = rng() * VIEW_H; ang = (rng() - 0.5) * 1.2; }
  else { x = VIEW_W + 30; y = rng() * VIEW_H; ang = Math.PI + (rng() - 0.5) * 1.2; }
  const speed = def.meteorSpeed * (0.75 + rng() * 0.5);
  const r = elite ? 34 + rng() * 8 : 16 + rng() * 16;
  const points = [];
  const n = 9;
  for (let i = 0; i < n; i++) points.push(0.78 + rng() * 0.3);
  const craters = [];
  for (let i = 0; i < 3; i++) {
    craters.push({ x: (rng() - 0.5) * r, y: (rng() - 0.5) * r, r: 2 + rng() * 4 });
  }
  S.meteors.push({
    x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    r, rot: rng() * Math.PI * 2, rotV: (rng() - 0.5) * 1.6,
    points, craters, elite: !!elite, hp: elite ? 3 : 1,
  });
}

function burst(S, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = S.rng() * Math.PI * 2;
    const v = speed * (0.4 + S.rng() * 0.8);
    S.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 2 + S.rng() * 3.5, colour, life: 0.5 + S.rng() * 0.4, maxLife: 0.9,
    });
  }
}

function startWave(S, wave) {
  S.wave = wave;
  S.maxWave = Math.max(S.maxWave, wave);
  S.waveTimer = 0;
  S.bannerTimer = 2.2;
  const def = waveDef(wave);
  for (let i = 0; i < def.elites; i++) spawnMeteor(S, true);
  sfxWave();
}

function addScore(S, base) {
  const mult = Math.max(1, S.combo);
  S.score += base * mult;
}

// A shard is collected: points, combo climbs, the streak timer resets.
function collectShard(S, shard) {
  S.collected++;
  S.combo = Math.min(COMBO_MAX, S.combo + 1);
  S.comboTimer = COMBO_WINDOW;
  addScore(S, SHARD_VALUE);
  burst(S, shard.x, shard.y, PALETTE.shard, 10, 140);
  sfxCollect(S.combo);
}

// A meteor is destroyed: points, a flash, and elites split into fragments.
function destroyMeteor(S, m) {
  S.kills++;
  S.combo = Math.min(COMBO_MAX, S.combo + 1);
  S.comboTimer = COMBO_WINDOW;
  addScore(S, m.elite ? ELITE_VALUE : METEOR_VALUE);
  S.flash = 0.12;
  burst(S, m.x, m.y, m.elite ? PALETTE.elite : PALETTE.meteorHot, m.elite ? 26 : 16, 260);
  sfxExplosion();
  if (m.elite) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + S.rng();
      const points = [];
      for (let j = 0; j < 7; j++) points.push(0.8 + S.rng() * 0.25);
      S.meteors.push({
        x: m.x, y: m.y,
        vx: Math.cos(a) * FRAGMENT_SPEED, vy: Math.sin(a) * FRAGMENT_SPEED,
        r: 11, rot: 0, rotV: 2, points,
        craters: [], elite: false, hp: 1,
      });
    }
  }
}

// The ship is hit: a life goes, the shield flashes, the combo breaks.
function hitShip(S) {
  S.lives--;
  S.combo = 0;
  S.comboTimer = 0;
  S.ship.invuln = INVULN_TIME;
  burst(S, S.ship.x, S.ship.y, PALETTE.heart, 24, 300);
  sfxHit();
  if (S.lives <= 0) {
    S.mode = 'over';
    sfxGameOver();
  }
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

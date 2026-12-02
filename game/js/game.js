// Starshard Rush — the game loop, input, collisions, screens and the
// self-test. One file, one job: turn the state in world.js into a playable
// arcade game and prove it works without a human at the keyboard.

'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let S = freshState();

const keys = {};
let mouse = { x: VIEW_W / 2, y: VIEW_H / 2 - 120, down: false };

// --- input ------------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  unlockAudio();
  if (e.code === 'KeyP' && (S.mode === 'play' || S.mode === 'paused')) {
    S.mode = S.mode === 'play' ? 'paused' : 'play';
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    if (S.mode === 'title') startGame();
    else if (S.mode === 'over') startGame();
  }
  if (e.code === 'KeyM') muted = !muted;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);
  mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
});
canvas.addEventListener('pointerdown', (e) => {
  mouse.down = true;
  unlockAudio();
  if (S.mode === 'title' || S.mode === 'over') startGame();
});
window.addEventListener('pointerup', () => { mouse.down = false; });

function startGame() {
  S = freshState(20261202);
  S.mode = 'play';
  startWave(S, 1);
  for (let i = 0; i < 5; i++) spawnShard(S);
}

// --- step -------------------------------------------------------------------

function stepShip(S, dt) {
  const ship = S.ship;
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let my = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }
  // Aim at the pointer; the ship fires where it looks.
  ship.angle = Math.atan2(mouse.y - ship.y, mouse.x - ship.x);
  // Dash: a burst along the movement keys, or forward if none are held.
  if (keys.Space && ship.dashCd <= 0) {
    ship.dashing = DASH_TIME;
    ship.dashCd = DASH_COOLDOWN;
    ship.invuln = Math.max(ship.invuln, DASH_TIME + 0.1);
    const dx = len > 0 ? mx : Math.cos(ship.angle);
    const dy = len > 0 ? my : Math.sin(ship.angle);
    ship.vx = dx * DASH_SPEED;
    ship.vy = dy * DASH_SPEED;
    sfxDash();
  }
  if (ship.dashing > 0) {
    ship.dashing -= dt;
  } else {
    const accel = 2400;
    ship.vx += mx * accel * dt;
    ship.vy += my * accel * dt;
    // Drag keeps the ship from sliding forever.
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > SHIP_SPEED) { ship.vx *= SHIP_SPEED / sp; ship.vy *= SHIP_SPEED / sp; }
  }
  ship.x = Math.min(VIEW_W - ARENA_PAD - SHIP_RADIUS, Math.max(ARENA_PAD + SHIP_RADIUS, ship.x + ship.vx * dt));
  ship.y = Math.min(VIEW_H - ARENA_PAD - SHIP_RADIUS, Math.max(ARENA_PAD + SHIP_RADIUS, ship.y + ship.vy * dt));
  ship.dashCd = Math.max(0, ship.dashCd - dt);
  ship.invuln = Math.max(0, ship.invuln - dt);
  // Fire while the pointer is held.
  ship.fireCd -= dt;
  if (mouse.down && ship.fireCd <= 0) {
    ship.fireCd = FIRE_INTERVAL;
    S.bullets.push({
      x: ship.x + Math.cos(ship.angle) * 22,
      y: ship.y + Math.sin(ship.angle) * 22,
      vx: Math.cos(ship.angle) * BULLET_SPEED,
      vy: Math.sin(ship.angle) * BULLET_SPEED,
      life: 0.9,
    });
    sfxShoot();
  }
}

function stepGame(S, dt) {
  S.time += dt;
  S.flash = Math.max(0, S.flash - dt);
  if (S.bannerTimer > 0) S.bannerTimer -= dt;
  if (S.comboTimer > 0) {
    S.comboTimer -= dt;
    if (S.comboTimer <= 0) S.combo = 0;
  }

  stepShip(S, dt);

  // Spawning: shards drift in steadily, meteors on the wave's clock.
  S.shardAcc += dt;
  if (S.shardAcc > 1.4 && S.shards.length < 9) { S.shardAcc = 0; spawnShard(S); }
  const def = waveDef(S.wave);
  S.spawnAcc += dt;
  const interval = 1 / def.meteorsPerSec;
  if (S.spawnAcc > interval) {
    S.spawnAcc = 0;
    spawnMeteor(S, false);
    if (def.rain && S.rng() < 0.4) spawnMeteor(S, false);
  }

  // Wave clock: survive the wave, bank the bonus, ring in the next.
  S.waveTimer += dt;
  if (S.waveTimer >= WAVE_SECONDS) {
    S.score += WAVE_CLEAR_BONUS;
    startWave(S, S.wave + 1);
  }

  // Shards drift and get collected on touch.
  for (let i = S.shards.length - 1; i >= 0; i--) {
    const sh = S.shards[i];
    sh.y += sh.vy * dt;
    sh.x += sh.vx * dt;
    if (sh.y > VIEW_H + 20) { S.shards.splice(i, 1); continue; }
    if (dist2(sh.x, sh.y, S.ship.x, S.ship.y) < (sh.r + SHIP_RADIUS) * (sh.r + SHIP_RADIUS)) {
      collectShard(S, sh);
      S.shards.splice(i, 1);
    }
  }

  // Meteors drift, spin, and leave the arena.
  for (let i = S.meteors.length - 1; i >= 0; i--) {
    const m = S.meteors[i];
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.rot += m.rotV * dt;
    if (m.x < -70 || m.x > VIEW_W + 70 || m.y < -70 || m.y > VIEW_H + 70) S.meteors.splice(i, 1);
  }

  // Bullets fly; a hit chips a meteor, a kill bursts it.
  for (let i = S.bullets.length - 1; i >= 0; i--) {
    const b = S.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.x > VIEW_W || b.y < 0 || b.y > VIEW_H) {
      S.bullets.splice(i, 1);
      continue;
    }
    for (let j = S.meteors.length - 1; j >= 0; j--) {
      const m = S.meteors[j];
      if (dist2(b.x, b.y, m.x, m.y) < (m.r + 4) * (m.r + 4)) {
        S.bullets.splice(i, 1);
        m.hp--;
        burst(S, b.x, b.y, '#7df9ff', 4, 120);
        if (m.hp <= 0) {
          destroyMeteor(S, m);
          S.meteors.splice(j, 1);
        }
        break;
      }
    }
  }

  // A meteor touching the ship costs a life — unless the shield is up.
  if (S.ship.invuln <= 0) {
    for (let i = S.meteors.length - 1; i >= 0; i--) {
      const m = S.meteors[i];
      if (dist2(m.x, m.y, S.ship.x, S.ship.y) < (m.r + SHIP_RADIUS - 4) * (m.r + SHIP_RADIUS - 4)) {
        destroyMeteor(S, m);
        S.meteors.splice(i, 1);
        hitShip(S);
        break;
      }
    }
  }

  // Particles fade.
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const p = S.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) S.particles.splice(i, 1);
  }
}

// --- render -----------------------------------------------------------------

function render() {
  drawBackdrop(ctx, S.time);
  if (S.mode === 'title') {
    renderTitle();
    return;
  }
  for (const sh of S.shards) drawShard(ctx, sh, S.time);
  for (const m of S.meteors) drawMeteor(ctx, m, S.time);
  for (const b of S.bullets) drawBullet(ctx, b);
  for (const p of S.particles) drawParticle(ctx, p);
  drawShip(ctx, S.ship, S.time);
  drawHud(ctx, S);
  if (S.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${S.flash * 2.2})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (S.mode === 'over') renderGameOver();
  else if (S.mode === 'paused') renderPaused();
}

function renderTitle() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = '700 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = PALETTE.nebulaPink;
  ctx.shadowBlur = 30;
  ctx.fillText('STARSHARD', VIEW_W / 2, 300);
  ctx.fillStyle = PALETTE.ship;
  ctx.shadowColor = PALETTE.nebulaCyan;
  ctx.fillText('RUSH', VIEW_W / 2, 390);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '400 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Collect the starshards. Shatter the meteors. Survive the storm.', VIEW_W / 2, 450);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '400 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('WASD / arrows to fly  ·  mouse to aim  ·  hold click to fire  ·  SPACE to dash', VIEW_W / 2, 500);
  ctx.fillText('P to pause  ·  M to mute', VIEW_W / 2, 530);
  const pulse = 0.6 + 0.4 * Math.sin(S.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', VIEW_W / 2, 600);
  ctx.restore();
}

function renderGameOver() {
  ctx.save();
  ctx.fillStyle = 'rgba(7,10,26,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a7a';
  ctx.font = '700 72px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = '#ff5a7a';
  ctx.shadowBlur = 26;
  ctx.fillText('GAME OVER', VIEW_W / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 370);
  ctx.font = '700 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.banner;
  ctx.shadowColor = PALETTE.banner;
  ctx.shadowBlur = 18;
  ctx.fillText(String(S.score), VIEW_W / 2, 440);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '400 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Reached wave ${S.maxWave}  ·  ${S.kills} meteors shattered  ·  ${S.collected} shards collected`, VIEW_W / 2, 490);
  const pulse = 0.6 + 0.4 * Math.sin(S.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('— PRESS ENTER TO FLY AGAIN —', VIEW_W / 2, 560);
  ctx.restore();
}

function renderPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(7,10,26,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 56px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '400 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 44);
  ctx.restore();
}

// --- staged scenes for the screenshots --------------------------------------
// Deterministic scenes, seeded and stepped, so the screenshots are real
// renders of the game at its best moments.

function stageScene(n) {
  if (n === 1) {
    // Early play: shards scattered, ship mid-collect, score already ticking.
    S = freshState(41);
    S.mode = 'play';
    startWave(S, 1);
    S.bannerTimer = 0;
    for (let i = 0; i < 7; i++) spawnShard(S);
    S.ship.x = 560; S.ship.y = 430;
    mouse.x = 700; mouse.y = 380;
    S.score = 120; S.combo = 3; S.comboTimer = 2.4;
    for (let i = 0; i < 90; i++) stepGame(S, 1 / 60);
    S.bannerTimer = 0;
  } else if (n === 2) {
    // Wave 3, meteor rain: dense field, combo x8, ship firing into the storm.
    S = freshState(77);
    S.mode = 'play';
    startWave(S, 3);
    S.bannerTimer = 0;
    S.score = 2840; S.combo = 8; S.comboTimer = 2.8;
    for (let i = 0; i < 6; i++) spawnShard(S);
    for (let i = 0; i < 10; i++) spawnMeteor(S, false);
    S.ship.x = 640; S.ship.y = 560;
    mouse.x = 640; mouse.y = 200;
    mouse.down = true;
    for (let i = 0; i < 150; i++) stepGame(S, 1 / 60);
    mouse.down = false;
    S.bannerTimer = 0;
  } else if (n === 3) {
    // Last life: one heart left, shield flashing after a hit, elite closing in.
    S = freshState(99);
    S.mode = 'play';
    startWave(S, 4);
    S.bannerTimer = 0;
    S.score = 4120; S.combo = 2; S.comboTimer = 1.2;
    S.lives = 1;
    S.ship.x = 500; S.ship.y = 480;
    S.ship.invuln = 1.4;
    mouse.x = 800; mouse.y = 300;
    spawnMeteor(S, true);
    S.meteors[0].x = 760; S.meteors[0].y = 320;
    S.meteors[0].vx = -60; S.meteors[0].vy = 40;
    for (let i = 0; i < 4; i++) spawnShard(S);
    for (let i = 0; i < 60; i++) stepGame(S, 1 / 60);
    S.bannerTimer = 0;
    // Keep every meteor fully in frame for the shot.
    for (const m of S.meteors) {
      m.x = Math.min(VIEW_W - 70, Math.max(70, m.x));
      m.y = Math.min(VIEW_H - 70, Math.max(150, m.y));
    }
  } else {
    // Game over: final score and the wave reached, on the end screen.
    S = freshState(55);
    S.mode = 'play';
    startWave(S, 3);
    S.bannerTimer = 0;
    S.score = 5380; S.combo = 0;
    S.lives = 1;
    S.kills = 41; S.collected = 57;
    S.ship.x = 640; S.ship.y = 420;
    spawnMeteor(S, false);
    S.meteors[0].x = 640; S.meteors[0].y = 420;
    S.meteors[0].vx = 0; S.meteors[0].vy = 0;
    stepGame(S, 1 / 60);
    S.mode = 'over';
  }
  // Scene 3 renders with the shield blink on its bright phase so the ship
  // reads clearly instead of catching the blink's dim half.
  S.time = n === 3 ? 1.75 : 1.7;
}

// --- self-test ---------------------------------------------------------------

function runSelfTest() {
  const out = [];
  const check = (name, ok) => out.push((ok ? 'PASS ' : 'FAIL ') + name);

  // Boot: a fresh game starts on the title screen with three lives.
  S = freshState(1);
  check('boots to title with 3 lives', S.mode === 'title' && S.lives === 3);

  // Movement: holding D moves the ship right.
  startGame();
  const x0 = S.ship.x;
  keys.KeyD = true;
  for (let i = 0; i < 30; i++) stepGame(S, 1 / 60);
  keys.KeyD = false;
  check('movement moves the ship', S.ship.x > x0 + 20);

  // Collecting: a shard on the ship scores and raises the combo.
  const score0 = S.score;
  const sh = { x: S.ship.x, y: S.ship.y, vy: 0, vx: 0, r: 12, spin: 0, phase: 0 };
  S.shards.push(sh);
  stepGame(S, 1 / 60);
  check('collecting a shard scores and combos', S.score > score0 && S.combo === 1 && S.collected === 1);

  // Shooting: a bullet fired at a still meteor destroys it and scores.
  const m = {
    x: S.ship.x + 120, y: S.ship.y, vx: 0, vy: 0, r: 20, rot: 0, rotV: 0,
    points: [1, 1, 1, 1, 1, 1, 1, 1, 1], craters: [], elite: false, hp: 1,
  };
  S.meteors.push(m);
  mouse.x = m.x; mouse.y = m.y;
  mouse.down = true;
  const kills0 = S.kills;
  for (let i = 0; i < 40 && S.kills === kills0; i++) stepGame(S, 1 / 60);
  mouse.down = false;
  check('shooting destroys a meteor', S.kills === kills0 + 1);

  // Hit: a meteor on the ship costs a life and raises the shield.
  const lives0 = S.lives;
  const m2 = {
    x: S.ship.x, y: S.ship.y, vx: 0, vy: 0, r: 20, rot: 0, rotV: 0,
    points: [1, 1, 1, 1, 1, 1, 1, 1, 1], craters: [], elite: false, hp: 1,
  };
  S.ship.invuln = 0;
  S.meteors.push(m2);
  stepGame(S, 1 / 60);
  check('meteor hit costs a life and shields', S.lives === lives0 - 1 && S.ship.invuln > 0);

  // Wave: the clock advances and a new wave banners in.
  const wave0 = S.wave;
  S.waveTimer = WAVE_SECONDS - 0.01;
  stepGame(S, 1 / 60);
  stepGame(S, 1 / 60);
  check('wave advances after its time', S.wave === wave0 + 1 && S.bannerTimer > 0);

  // Elite: destroying one splits it into three fragments.
  const elite = {
    x: S.ship.x + 200, y: S.ship.y, vx: 0, vy: 0, r: 34, rot: 0, rotV: 0,
    points: [1, 1, 1, 1, 1, 1, 1, 1, 1], craters: [], elite: true, hp: 1,
  };
  S.meteors.push(elite);
  const before = S.meteors.length;
  mouse.x = elite.x; mouse.y = elite.y;
  mouse.down = true;
  const kills1 = S.kills;
  for (let i = 0; i < 60 && S.kills === kills1; i++) stepGame(S, 1 / 60);
  mouse.down = false;
  check('elite splits into fragments', S.kills === kills1 + 1 && S.meteors.length >= before + 2);

  // Dash: space gives a burst and a cooldown.
  S.ship.dashCd = 0;
  keys.Space = true;
  stepGame(S, 1 / 60);
  keys.Space = false;
  check('dash fires and cools down', S.ship.dashing > 0 && S.ship.dashCd > 0);

  // Losing: the last life ends the game on the over screen.
  startGame();
  S.lives = 1;
  S.ship.invuln = 0;
  const m3 = {
    x: S.ship.x, y: S.ship.y, vx: 0, vy: 0, r: 20, rot: 0, rotV: 0,
    points: [1, 1, 1, 1, 1, 1, 1, 1, 1], craters: [], elite: false, hp: 1,
  };
  S.meteors.push(m3);
  stepGame(S, 1 / 60);
  check('last life lost ends the game', S.mode === 'over' && S.lives === 0);

  // Staging: every screenshot scene renders without throwing.
  let staged = true;
  try {
    for (let n = 1; n <= 4; n++) { stageScene(n); render(); }
  } catch (e) { staged = false; }
  check('all four staged scenes render', staged);

  const passed = out.filter(l => l.startsWith('PASS')).length;
  document.getElementById('testlog').hidden = false;
  document.getElementById('testlog').textContent = out.join('\n');
  document.title = `TEST ${passed}/${out.length}`;
}

// --- boot -------------------------------------------------------------------

const params = new URLSearchParams(location.search);
if (params.has('test')) {
  runSelfTest();
  render();
} else if (params.has('screen')) {
  stageScene(Number(params.get('screen')) || 1);
  render();
} else {
  S.mode = 'title';
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.mode === 'play') stepGame(S, dt);
    else { S.time += dt; }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

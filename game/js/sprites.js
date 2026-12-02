// Starshard Rush — everything drawn on the canvas: the starfield backdrop,
// the ship, the shards, the meteors and the particle bursts. All art is
// procedural: neon strokes, glows and gradients, no image files.

'use strict';

// --- backdrop ---------------------------------------------------------------

// A fixed field of stars, seeded once so the backdrop never shimmers.
const BACKDROP_STARS = (() => {
  const rng = makeRng(1337);
  const stars = [];
  for (let i = 0; i < 150; i++) {
    stars.push({
      x: rng() * VIEW_W, y: rng() * VIEW_H,
      r: 0.5 + rng() * 1.6, tw: rng() * Math.PI * 2,
      c: rng() < 0.7 ? '#cfe6ff' : (rng() < 0.5 ? '#ffd9ec' : '#d9f7ff'),
    });
  }
  return stars;
})();

function drawBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.space);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Two soft nebula blobs, painted once per frame from radial gradients.
  const neb = (x, y, r, colour) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, colour);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  neb(210, 150, 320, 'rgba(123,47,255,0.16)');
  neb(1080, 640, 360, 'rgba(255,46,136,0.12)');
  neb(900, 120, 260, 'rgba(0,229,255,0.08)');

  for (const s of BACKDROP_STARS) {
    const a = 0.45 + 0.4 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Faint arena grid.
  ctx.strokeStyle = PALETTE.grid;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  for (let x = 80; x < VIEW_W; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); ctx.stroke();
  }
  for (let y = 80; y < VIEW_H; y += 80) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(0,229,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ARENA_PAD, ARENA_PAD, VIEW_W - ARENA_PAD * 2, VIEW_H - ARENA_PAD * 2);
}

// --- entities ---------------------------------------------------------------

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shield ring while invulnerable after a hit or a dash.
  if (ship.invuln > 0) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 10);
    ctx.strokeStyle = '#7df9ff';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Engine flame, flickering.
  const flame = 14 + Math.sin(time * 40) * 5 + (ship.dashing ? 14 : 0);
  const fg = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
  fg.addColorStop(0, 'rgba(255,180,60,0.9)');
  fg.addColorStop(1, 'rgba(255,60,120,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-13, -6); ctx.lineTo(-13 - flame, 0); ctx.lineTo(-13, 6);
  ctx.closePath(); ctx.fill();
  // Hull: a swept neon dart.
  ctx.shadowColor = PALETTE.ship;
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#0b2a3a';
  ctx.strokeStyle = PALETTE.ship;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-6, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.shipCore;
  ctx.beginPath(); ctx.arc(4, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Dash ghost trail.
  if (ship.dashing) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath(); ctx.arc(ship.x - Math.cos(ship.angle) * 26, ship.y - Math.sin(ship.angle) * 26, 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawShard(ctx, shard, time) {
  const pulse = 0.75 + 0.25 * Math.sin(time * 5 + shard.phase);
  const r = shard.r * pulse;
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(shard.spin * time);
  ctx.shadowColor = PALETTE.shardGlow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.shard;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMeteor(ctx, m, time) {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.rot);
  const hot = m.elite ? PALETTE.elite : PALETTE.meteorHot;
  ctx.shadowColor = hot;
  ctx.shadowBlur = m.elite ? 22 : 10;
  ctx.fillStyle = m.elite ? '#2a0a3d' : '#3a2a22';
  ctx.strokeStyle = hot;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = m.points.length;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = m.r * m.points[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // Craters.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (const c of m.craters) {
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
  }
  if (m.elite) {
    ctx.strokeStyle = '#e9b3ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, m.r * 0.55, time * 2, time * 2 + Math.PI * 1.4); ctx.stroke();
  }
  ctx.restore();
}

function drawBullet(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vy, b.vx));
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 10;
  ctx.fillStyle = PALETTE.bullet;
  ctx.fillRect(-9, -2, 18, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-9, -1, 18, 2);
  ctx.restore();
}

function drawParticle(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.colour;
  ctx.shadowColor = p.colour;
  ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- HUD --------------------------------------------------------------------

function drawHeart(ctx, x, y, filled, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
  ctx.strokeStyle = filled ? '#ff8fb0' : '#5a2a44';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = filled ? PALETTE.heart : 'transparent';
  ctx.shadowBlur = filled ? 10 : 0;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-11, -2, -7, -11, 0, -5);
  ctx.bezierCurveTo(7, -11, 11, -2, 0, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, S) {
  // Score, top centre, big.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = PALETTE.nebulaCyan;
  ctx.shadowBlur = 14;
  ctx.fillText(String(S.score).padStart(6, '0'), VIEW_W / 2, 62);
  ctx.shadowBlur = 0;
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('S C O R E', VIEW_W / 2, 84);
  if (S.combo > 1) {
    ctx.font = '700 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = S.combo >= COMBO_MAX ? '#ffd94d' : '#7df9ff';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.fillText('COMBO x' + S.combo, VIEW_W / 2, 118);
    ctx.shadowBlur = 0;
    // Combo timer bar.
    const w = 120 * (S.comboTimer / COMBO_WINDOW);
    ctx.fillStyle = 'rgba(125,249,255,0.25)';
    ctx.fillRect(VIEW_W / 2 - 60, 126, 120, 5);
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(VIEW_W / 2 - 60, 126, w, 5);
  }
  // Lives, top left.
  ctx.textAlign = 'left';
  for (let i = 0; i < START_LIVES; i++) {
    drawHeart(ctx, 62 + i * 34, 52, i < S.lives, 1.15);
  }
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('LIVES', 48, 84);
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.banner;
  ctx.font = '700 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = PALETTE.banner;
  ctx.shadowBlur = 10;
  ctx.fillText('WAVE ' + S.wave, VIEW_W - 48, 60);
  ctx.shadowBlur = 0;
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(WAVES[Math.min(S.wave - 1, WAVES.length - 1)].name, VIEW_W - 48, 84);
  ctx.textAlign = 'left';
  // Dash cooldown pip, bottom left.
  ctx.fillStyle = 'rgba(143,163,200,0.5)';
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('DASH [SPACE]', 48, VIEW_H - 44);
  const cd = S.ship.dashCd > 0 ? S.ship.dashCd / DASH_COOLDOWN : 0;
  ctx.fillStyle = 'rgba(0,240,255,0.25)';
  ctx.fillRect(48, VIEW_H - 36, 110, 6);
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(48, VIEW_H - 36, 110 * (1 - cd), 6);
  // Wave banner.
  if (S.bannerTimer > 0) {
    const a = Math.min(1, S.bannerTimer);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '700 64px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.banner;
    ctx.shadowColor = PALETTE.banner;
    ctx.shadowBlur = 24;
    ctx.fillText('WAVE ' + S.wave, VIEW_W / 2, VIEW_H / 2 - 40);
    ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowBlur = 8;
    ctx.fillText(WAVES[Math.min(S.wave - 1, WAVES.length - 1)].name, VIEW_W / 2, VIEW_H / 2 + 4);
    ctx.restore();
  }
}

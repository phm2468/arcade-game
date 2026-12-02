// Starshard Rush — tuning, palette and the wave tables.
// Everything the other files need to agree on lives here: how big the arena
// is, how fast the ship flies, what a shard is worth, and how each wave
// escalates from a gentle drift into a meteor rain.

'use strict';

const VIEW_W = 1280;             // canvas width
const VIEW_H = 800;              // canvas height
const ARENA_PAD = 28;            // playfield margin inside the frame

const SHIP_SPEED = 340;          // pixels per second
const SHIP_RADIUS = 16;
const DASH_SPEED = 720;          // dash burst speed
const DASH_TIME = 0.16;          // seconds a dash lasts
const DASH_COOLDOWN = 1.1;       // seconds between dashes
const BULLET_SPEED = 760;
const FIRE_INTERVAL = 0.16;      // seconds between shots while firing

const SHARD_VALUE = 10;          // base points per starshard
const METEOR_VALUE = 25;         // base points per meteor destroyed
const ELITE_VALUE = 60;          // base points per elite meteor
const COMBO_MAX = 8;             // combo multiplier caps at x8
const COMBO_WINDOW = 3.0;        // seconds to keep the combo alive

const START_LIVES = 3;
const INVULN_TIME = 2.0;         // seconds of shield after a hit
const WAVE_SECONDS = 26;         // seconds a wave runs before the next
const WAVE_CLEAR_BONUS = 150;    // points for surviving a whole wave

// One row per wave; waves past the table reuse the last row, harder.
const WAVES = [
  { name: 'DRIFT',     meteorsPerSec: 0.45, meteorSpeed: 70,  elites: 0, rain: false },
  { name: 'SPARKS',    meteorsPerSec: 0.7,  meteorSpeed: 95,  elites: 0, rain: false },
  { name: 'METEOR RAIN', meteorsPerSec: 1.5, meteorSpeed: 120, elites: 0, rain: true },
  { name: 'CROSSFIRE', meteorsPerSec: 1.1,  meteorSpeed: 145, elites: 1, rain: false },
  { name: 'ELITE STORM', meteorsPerSec: 1.4, meteorSpeed: 165, elites: 2, rain: true },
];
const FRAGMENT_SPEED = 210;      // speed of shards an elite splits into

const PALETTE = {
  space: '#070a1a',
  spaceTop: '#0d1230',
  grid: '#1a2150',
  nebulaPink: '#ff2e88',
  nebulaCyan: '#00e5ff',
  nebulaViolet: '#7b2fff',
  ship: '#00f0ff',
  shipCore: '#e8feff',
  shard: '#ffd94d',
  shardGlow: '#ffae00',
  meteor: '#8a6f5c',
  meteorHot: '#ff5a2a',
  elite: '#c44dff',
  bullet: '#7df9ff',
  heart: '#ff3b6b',
  heartEmpty: '#3a2040',
  text: '#eaf6ff',
  dim: '#8fa3c8',
  banner: '#ffd94d',
};

// A tiny seeded generator (mulberry32) so staged scenes and the self-test
// replay exactly the same layout every time they run.
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

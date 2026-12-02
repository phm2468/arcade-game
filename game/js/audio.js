// Starshard Rush — synthesized sound. No audio files: every effect is an
// oscillator or a burst of filtered noise built with WebAudio on the fly.
// Audio starts only after the player's first gesture, so browsers allow it.

'use strict';

let audioCtx = null;
let muted = false;

function ensureAudio() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audioCtx = new AC();
  return audioCtx;
}

// Call from any key / pointer handler so the context is allowed to start.
function unlockAudio() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq || 900;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.2, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

// The collect chime climbs a semitone with the combo, so a hot streak
// sounds like one.
function sfxCollect(combo) {
  const base = 660 * Math.pow(2, Math.min(combo, COMBO_MAX) / 12);
  tone(base, 0.12, 'sine', 0.14);
  tone(base * 1.5, 0.16, 'sine', 0.08);
}

function sfxShoot() { tone(920, 0.07, 'square', 0.045, 420); }
function sfxExplosion() { noiseBurst(0.35, 0.25, 700); tone(140, 0.3, 'sine', 0.2, 40); }
function sfxHit() { noiseBurst(0.4, 0.3, 500); tone(220, 0.35, 'sawtooth', 0.16, 55); }
function sfxDash() { noiseBurst(0.18, 0.12, 2400); }
function sfxWave() { tone(220, 0.35, 'triangle', 0.16, 440); tone(440, 0.4, 'triangle', 0.12, 880); }
function sfxGameOver() {
  tone(392, 0.3, 'triangle', 0.16);
  setTimeout(() => tone(311, 0.3, 'triangle', 0.16), 280);
  setTimeout(() => tone(233, 0.6, 'triangle', 0.16), 560);
}

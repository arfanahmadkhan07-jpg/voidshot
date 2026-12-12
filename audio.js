// VOIDSHOT — Procedural Web Audio SFX & Ambient Music Engine

import { SETTINGS_STORAGE_KEY, defaultUserSettings } from './config.js';

const parseStoredAudioSettings = () => {
  const defaults = defaultUserSettings();
  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) return defaults;
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.warn('VOIDSHOT: Failed to parse saved audio settings, using defaults.', err);
    return defaults;
  }
  if (!parsed || typeof parsed !== 'object') return defaults;
  const vol = (v, fb) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fb;
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(0, Math.min(100, Math.round(n / 5) * 5));
  };
  defaults.masterVol = vol(parsed.masterVol, 100);
  defaults.laserVol = vol(parsed.laserVol, 100);
  defaults.impactVol = vol(parsed.impactVol, 100);
  defaults.uiVol = vol(parsed.uiVol, 100);
  defaults.musicVol = vol(parsed.musicVol, 100);
  return defaults;
};

export class SoundFX {
  constructor(initialSettings = parseStoredAudioSettings()) {
    this._getSettings = typeof initialSettings === 'function' ? initialSettings : null;
    const userSettings = (typeof initialSettings === 'function' ? initialSettings() : initialSettings) || defaultUserSettings();
    this.ctx = null;
    this.masterVol = this._normalizeChannelVol(userSettings.masterVol, 1);
    this.weaponVol = this._normalizeChannelVol(userSettings.laserVol ?? userSettings.weaponVol, 1);
    this.impactVol = this._normalizeChannelVol(userSettings.impactVol, 1);
    this.uiVol = this._normalizeChannelVol(userSettings.uiVol, 1);
    this.musicVol = this._normalizeChannelVol(userSettings.musicVol, 1);
    this.masterGain = null;
    this.sfxComp = null;
    this.weaponGain = null;
    this.impactGain = null;
    this.uiGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this._voiceEnds = new Float64Array(28);
    this._voiceCursor = 0;
    this._last = Object.create(null);
    this._pausedDuck = false;
    this._musicTimer = 0;
    this._musicNextAt = 0;
    this._musicStep = 0;
    this._unlockedOnce = false;
    this._resumingPromise = null;
  }

  get audioCtx() { return this.ctx; }

  _normalizeChannelVol(rawPct, fallback = 1) {
    if (rawPct === null || rawPct === undefined || rawPct === '' || typeof rawPct === 'boolean') return fallback;
    const n = Number(rawPct);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(1, n / 100));
  }

  _refreshLiveVolumes(settingsOverride = null) {
    const src = settingsOverride || (typeof this._getSettings === 'function' ? this._getSettings() : null);
    if (src && typeof src === 'object') {
      this.masterVol = this._normalizeChannelVol(src.masterVol, 1);
      this.weaponVol = this._normalizeChannelVol(src.laserVol ?? src.weaponVol, 1);
      this.impactVol = this._normalizeChannelVol(src.impactVol, 1);
      this.uiVol = this._normalizeChannelVol(src.uiVol, 1);
      this.musicVol = this._normalizeChannelVol(src.musicVol, 1);
      return;
    }
    const clampUnit = (v) => (typeof v === 'number' && Number.isFinite(v)) ? Math.max(0, Math.min(1, v)) : 1;
    this.masterVol = clampUnit(this.masterVol);
    this.weaponVol = clampUnit(this.weaponVol);
    this.impactVol = clampUnit(this.impactVol);
    this.uiVol = clampUnit(this.uiVol);
    this.musicVol = clampUnit(this.musicVol);
  }

  bindSettings(getter) {
    this._getSettings = typeof getter === 'function' ? getter : null;
    this.syncVolumes();
  }

  _gainVal(vol, scale = 1) { return vol <= 0.001 ? 0 : vol * scale; }

  unlock() {
    this._refreshLiveVolumes();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        console.warn('VOIDSHOT: Web Audio API is unavailable in this browser.');
        return Promise.resolve(null);
      }
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this._gainVal(this.masterVol), ctx.currentTime);
      this.masterGain.connect(ctx.destination);

      this.sfxComp = ctx.createDynamicsCompressor();
      this.sfxComp.threshold.setValueAtTime(-14, ctx.currentTime);
      this.sfxComp.knee.setValueAtTime(22, ctx.currentTime);
      this.sfxComp.ratio.setValueAtTime(4.5, ctx.currentTime);
      this.sfxComp.attack.setValueAtTime(0.014, ctx.currentTime);
      this.sfxComp.release.setValueAtTime(0.24, ctx.currentTime);
      this.sfxComp.connect(this.masterGain);

      this.weaponGain = ctx.createGain();
      this.weaponGain.gain.setValueAtTime(this._gainVal(this.weaponVol), ctx.currentTime);
      this.weaponGain.connect(this.sfxComp);

      this.impactGain = ctx.createGain();
      this.impactGain.gain.setValueAtTime(this._gainVal(this.impactVol), ctx.currentTime);
      this.impactGain.connect(this.sfxComp);

      this.uiGain = ctx.createGain();
      this.uiGain.gain.setValueAtTime(this._gainVal(this.uiVol, 0.65), ctx.currentTime);
      this.uiGain.connect(this.sfxComp);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.setValueAtTime(this._gainVal(this.musicVol, this._pausedDuck ? 0.085 : 0.16), ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      // Pre-allocated warm brown/pink filtered noise buffer (2.0s)
      const len = Math.floor(ctx.sampleRate * 2.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        lastOut = lastOut * 0.65 + (b0 + b1 + b2 + white * 0.04) * 0.35;
        data[i] = Math.max(-0.9, Math.min(0.9, lastOut * 1.8));
      }
      this.noiseBuffer = buf;
    }
    this._unlockedOnce = true;
    this.syncVolumes();
    if (this.ctx.state !== 'running' && !document.hidden) {
      if (!this._resumingPromise) {
        this._resumingPromise = this.ctx.resume().then(() => {
          this._resumingPromise = null;
          this._ensureMusicScheduler();
          this.syncVolumes();
          console.log('VOIDSHOT Audio Unlocked:', sfx.ctx?.state);
          return this.ctx;
        }).catch((err) => {
          this._resumingPromise = null;
          console.warn('VOIDSHOT: AudioContext resume failed:', err);
          return this.ctx;
        });
      }
      return this._resumingPromise;
    }
    this._ensureMusicScheduler();
    console.log('VOIDSHOT Audio Unlocked:', sfx.ctx?.state);
    return Promise.resolve(this.ctx);
  }

  syncVolumes(settingsOverride = null) {
    this._refreshLiveVolumes(settingsOverride);
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this._gainVal(this.masterVol), t, 0.025);
    this.weaponGain.gain.setTargetAtTime(this._gainVal(this.weaponVol), t, 0.025);
    this.impactGain.gain.setTargetAtTime(this._gainVal(this.impactVol), t, 0.025);
    if (this.uiGain) this.uiGain.gain.setTargetAtTime(this._gainVal(this.uiVol, 0.65), t, 0.025);
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(this._gainVal(this.musicVol, this._pausedDuck ? 0.085 : 0.16), t, 0.07);
  }

  setPausedDuck(paused) {
    this._pausedDuck = Boolean(paused);
    this._refreshLiveVolumes();
    if (!this.ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(this._gainVal(this.musicVol, this._pausedDuck ? 0.085 : 0.16), this.ctx.currentTime, 0.12);
  }

  onVisibility(hidden) {
    if (!this.ctx) return;
    if (hidden) {
      if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = 0; }
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch((err) => console.warn('VOIDSHOT: AudioContext suspend failed:', err));
      }
    } else if (this._unlockedOnce) {
      this.ctx.resume().then(() => {
        if (this.ctx) this._musicNextAt = Math.max(this._musicNextAt, this.ctx.currentTime + 0.15);
        this._ensureMusicScheduler();
        this.syncVolumes();
      }).catch((err) => console.warn('VOIDSHOT: AudioContext resume on visibility failed:', err));
    }
  }

  _ready(channel, tag = '', minCooldownSec = 0) {
    if (!this.ctx || this.ctx.state === 'closed' || document.hidden || !this._unlockedOnce) return false;
    if (this.ctx.state !== 'running') {
      if (!this._resumingPromise) {
        this._resumingPromise = this.ctx.resume().then(() => {
          this._resumingPromise = null;
          this._ensureMusicScheduler();
          this.syncVolumes();
        }).catch((err) => {
          this._resumingPromise = null;
          console.warn('VOIDSHOT: AudioContext resume failed:', err);
        });
      }
    }
    this._refreshLiveVolumes();
    if (this.masterVol <= 0.001) return false;
    if (channel === 'weapon' && this.weaponVol <= 0.001) return false;
    if (channel === 'impact' && this.impactVol <= 0.001) return false;
    if (channel === 'ui' && this.uiVol <= 0.001) return false;
    if (channel === 'music' && this.musicVol <= 0.001) return false;
    const now = this.ctx.currentTime;
    if (tag && minCooldownSec > 0) {
      const prev = this._last[tag] || 0;
      if (now - prev < minCooldownSec) return false;
      this._last[tag] = now;
    }
    let active = 0;
    const ends = this._voiceEnds;
    for (let i = 0; i < ends.length; i++) {
      if (ends[i] > now) active++;
    }
    return active < 24;
  }

  _regVoice(endTime) {
    this._voiceEnds[this._voiceCursor] = endTime;
    this._voiceCursor = (this._voiceCursor + 1) % this._voiceEnds.length;
  }

  _destFor(channel) {
    if (channel === 'impact') return this.impactGain;
    if (channel === 'ui') return this.uiGain;
    if (channel === 'master') return this.sfxComp;
    if (channel === 'music') return this.musicGain;
    return this.weaponGain;
  }

  _softTone(channel, type, f0, f1, dur, vol, attack = 0.02, lpFreq = 950, delay = 0, q = 0.7) {
    if (!this._ready(channel)) return;
    const t = this.ctx.currentTime + delay;
    const atk = Math.max(0.014, attack);
    const safeDur = Math.max(atk + 0.02, dur);
    const end = t + safeDur;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type === 'sine' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(Math.max(24, f0), t);
    if (Math.abs(f1 - f0) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), end);
    }

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.max(100, lpFreq), t);
    flt.Q.setValueAtTime(Math.min(1.5, q), t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(flt);
    flt.connect(gain);
    gain.connect(this._destFor(channel));

    osc.start(t);
    osc.stop(end + 0.015);
    this._regVoice(end + 0.015);
  }

  _laserVoice(fStart, fEnd, dur, vol, modFreq = 92, modDepth = 75, lpStart = 1850, lpEnd = 460, delay = 0) {
    if (!this._ready('weapon')) return;
    const t = this.ctx.currentTime + delay;
    const atk = 0.014;
    const safeDur = Math.max(0.06, dur);
    const end = t + safeDur;

    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const flt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(Math.max(60, fStart), t);
    carrier.frequency.exponentialRampToValueAtTime(Math.max(55, fEnd), end);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(25, modFreq), t);
    modGain.gain.setValueAtTime(modDepth, t);
    modGain.gain.exponentialRampToValueAtTime(4, end);

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.max(240, lpStart), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(180, lpEnd), end);
    flt.Q.setValueAtTime(1.15, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(flt);
    flt.connect(gain);
    gain.connect(this.weaponGain);

    carrier.start(t);
    mod.start(t);
    carrier.stop(end + 0.015);
    mod.stop(end + 0.015);
    this._regVoice(end + 0.015);
  }

  _harshUiTone(type, f0, f1, dur, vol, bpFreq = 2400, delay = 0, q = 1.35) {
    if (!this._ready('ui')) return;
    const t = this.ctx.currentTime + delay;
    const atk = 0.0035;
    const safeDur = Math.max(0.03, dur);
    const end = t + safeDur;

    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type === 'square' ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(65, f0), t);
    if (Math.abs(f1 - f0) > 1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(65, f1), end);
    }

    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(Math.max(280, bpFreq), t);
    flt.Q.setValueAtTime(q, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(flt);
    flt.connect(gain);
    gain.connect(this.uiGain);

    osc.start(t);
    osc.stop(end + 0.012);
    this._regVoice(end + 0.012);
  }

  _softNoise(channel, dur, vol, attack = 0.04, filterType = 'lowpass', f0 = 380, f1 = 220, delay = 0, q = 0.8) {
    if (!this.noiseBuffer || !this._ready(channel)) return;
    const t = this.ctx.currentTime + delay;
    const atk = Math.max(0.02, attack);
    const safeDur = Math.max(atk + 0.03, dur);
    const end = t + safeDur;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType === 'bandpass' ? 'bandpass' : 'lowpass';
    flt.frequency.setValueAtTime(Math.max(70, f0), t);
    if (Math.abs(f1 - f0) > 1) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(70, f1), end);
    }
    flt.Q.setValueAtTime(Math.min(1.4, q), t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(this._destFor(channel));

    src.start(t, Math.random() * 1.2);
    src.stop(end + 0.02);
    this._regVoice(end + 0.02);
  }

  _ensureMusicScheduler() {
    if (!this.ctx || this._musicTimer) return;
    if (this._musicNextAt < this.ctx.currentTime) this._musicNextAt = this.ctx.currentTime + 0.15;
    this._scheduleMusicAhead();
    this._musicTimer = window.setInterval(() => this._scheduleMusicAhead(), 320);
  }

  _scheduleMusicAhead() {
    if (!this.ctx || this.ctx.state !== 'running' || document.hidden) return;
    this._refreshLiveVolumes();
    const now = this.ctx.currentTime;
    if (this._musicNextAt < now) this._musicNextAt = now + 0.08;
    while (this._musicNextAt < now + 1.4) {
      this._scheduleAmbientBar(this._musicNextAt, this._musicStep++);
      this._musicNextAt += 3.2;
    }
  }

  _scheduleAmbientBar(t, step) {
    if (!this.ctx || !this.musicGain || this.masterVol <= 0.001 || this.musicVol <= 0.001) return;
    // Friendlier warm low-to-mid pads: Fmaj9 -> G6 -> Em7 -> Am9 (82Hz - 247Hz)
    const prog = [
      [87.31, 130.81, 164.81, 196.00],
      [98.00, 146.83, 164.81, 246.94],
      [82.41, 123.47, 146.83, 196.00],
      [110.00, 130.81, 164.81, 246.94]
    ];
    const bassBeats = [87.31, 98.00, 82.41, 110.00];
    const fifthBeats = [130.81, 146.83, 123.47, 164.81];
    const idx = step % prog.length;
    const chord = prog[idx];
    const padDur = 3.65;

    for (let i = 0; i < chord.length; i++) {
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      const detune = i === 0 ? 0 : (i % 2 === 0 ? 1.002 : 0.998);
      osc.frequency.setValueAtTime(chord[i] * detune, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(i === 0 ? 210 : 350, t);
      flt.Q.setValueAtTime(0.5, t);
      const peak = i === 0 ? 0.115 : 0.052;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 1.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + padDur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + padDur + 0.04);
    }

    // More soft low-to-mid rhythmic beat pulses across each 3.2s bar (8th-note groove, non-punchy)
    const beatStep = 0.4;
    const baseBass = bassBeats[idx];
    const fifth = fifthBeats[idx];
    const midWarm = chord[2];
    const pulseSteps = [
      [0.0, baseBass, 0.115, 0.38, 175],
      [1.0, fifth, 0.048, 0.30, 230],
      [1.5, baseBass, 0.072, 0.32, 185],
      [2.0, baseBass * 0.75, 0.105, 0.36, 170],
      [3.0, midWarm, 0.046, 0.28, 250],
      [4.0, baseBass, 0.112, 0.38, 175],
      [5.0, fifth, 0.052, 0.30, 235],
      [5.5, baseBass, 0.070, 0.32, 185],
      [6.0, fifth * 0.75, 0.100, 0.36, 180],
      [7.0, midWarm, 0.052, 0.30, 250]
    ];
    for (let b = 0; b < pulseSteps.length; b++) {
      const [slot, freq, amp, pDur, lp] = pulseSteps[b];
      const bt = t + slot * beatStep;
      const bOsc = this.ctx.createOscillator();
      const bFlt = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();
      bOsc.type = b % 2 === 0 ? 'sine' : 'triangle';
      bOsc.frequency.setValueAtTime(freq * 1.04, bt);
      bOsc.frequency.exponentialRampToValueAtTime(freq, bt + 0.09);
      bFlt.type = 'lowpass';
      bFlt.frequency.setValueAtTime(lp, bt);
      bFlt.Q.setValueAtTime(0.6, bt);
      bGain.gain.setValueAtTime(0.0001, bt);
      bGain.gain.linearRampToValueAtTime(amp, bt + 0.04);
      bGain.gain.exponentialRampToValueAtTime(0.0001, bt + pDur);
      bOsc.connect(bFlt);
      bFlt.connect(bGain);
      bGain.connect(this.musicGain);
      bOsc.start(bt);
      bOsc.stop(bt + pDur + 0.03);
    }

    // Soft warm low-mid shaker breath on off-beats 2 & 6
    if (this.noiseBuffer) {
      for (let h = 0; h < 2; h++) {
        const ht = t + (h === 0 ? 2 : 6) * beatStep;
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        nSrc.loop = true;
        const nFlt = this.ctx.createBiquadFilter();
        nFlt.type = 'bandpass';
        nFlt.frequency.setValueAtTime(195, ht);
        nFlt.Q.setValueAtTime(0.85, ht);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, ht);
        nGain.gain.linearRampToValueAtTime(0.032, ht + 0.05);
        nGain.gain.exponentialRampToValueAtTime(0.0001, ht + 0.24);
        nSrc.connect(nFlt);
        nFlt.connect(nGain);
        nGain.connect(this.musicGain);
        nSrc.start(ht, (h * 0.45) % 1.2);
        nSrc.stop(ht + 0.26);
      }
    }
  }

  // Weapons & Player Mechanics (More Laser-Like, Strictly Non-Punchy)
  laser(mode = 'standard') {
    if (!this._ready('weapon', 'laser', 0.048)) return;
    if (mode === 'sniper' || mode === 'dualSniper' || mode === 'overdriveSniper') {
      this._laserVoice(960, 195, 0.165, 0.068, 72, 85, 1650, 380);
      this._softTone('weapon', 'sine', 1420, 390, 0.15, 0.032, 0.016, 1750);
      if (mode !== 'sniper') this._softNoise('weapon', 0.12, 0.022, 0.022, 'bandpass', 740, 320);
    } else if (mode === 'overdrive') {
      this._laserVoice(1280, 275, 0.13, 0.058, 108, 92, 1950, 480);
      this._softTone('weapon', 'sine', 780, 210, 0.125, 0.034, 0.014, 1200);
      this._softNoise('weapon', 0.09, 0.018, 0.018, 'bandpass', 820, 380);
    } else if (mode === 'dual') {
      this._laserVoice(1180, 265, 0.12, 0.056, 98, 82, 1850, 460);
      this._softTone('weapon', 'sine', 860, 225, 0.115, 0.030, 0.015, 1180);
    } else {
      this._laserVoice(1120, 250, 0.115, 0.060, 88, 74, 1780, 440);
      this._softTone('weapon', 'sine', 560, 185, 0.105, 0.028, 0.015, 960);
    }
  }
  enemyLaser() {
    if (!this._ready('weapon', 'enemyLaser', 0.085)) return;
    this._laserVoice(680, 165, 0.135, 0.048, 62, 54, 1180, 320);
  }
  scatter() {
    if (!this._ready('weapon', 'scatter', 0.07)) return;
    this._laserVoice(1360, 460, 0.095, 0.038, 120, 62, 1950, 680);
    this._laserVoice(1520, 560, 0.095, 0.028, 130, 56, 2000, 740, 0.026);
  }
  crit() {
    if (!this._ready('weapon', 'crit', 0.085)) return;
    this._softTone('weapon', 'sine', 587, 880, 0.16, 0.05, 0.020, 1250);
    this._softTone('weapon', 'triangle', 440, 660, 0.15, 0.03, 0.022, 950, 0.02);
  }
  siphon() {
    if (!this._ready('weapon', 'siphon', 0.095)) return;
    this._softTone('weapon', 'sine', 392, 622, 0.18, 0.042, 0.025, 1000);
    this._softNoise('weapon', 0.18, 0.026, 0.04, 'bandpass', 620, 920);
  }
  lockAcquire(isAuto = false) {
    if (!this._ready('ui', 'lockAcq', 0.18)) return;
    this._harshUiTone('sawtooth', isAuto ? 740 : 660, isAuto ? 920 : 810, 0.055, 0.042, 2300);
  }
  lockComplete() {
    if (!this._ready('ui', 'lockDone', 0.22)) return;
    this._harshUiTone('square', 780, 820, 0.05, 0.046, 2600);
    this._harshUiTone('square', 1040, 1100, 0.07, 0.048, 2900, 0.055);
  }
  heatWarn() {
    if (!this._ready('weapon', 'heatWarn', 0.65)) return;
    this._softTone('weapon', 'triangle', 320, 390, 0.18, 0.044, 0.03, 720);
  }
  overheat() {
    if (!this._ready('weapon', 'overheat', 0.4)) return;
    this._softTone('weapon', 'triangle', 290, 110, 0.48, 0.072, 0.04, 520);
    this._softNoise('weapon', 0.55, 0.062, 0.08, 'lowpass', 640, 190);
  }
  coolReady() {
    if (!this._ready('weapon', 'coolReady', 0.3)) return;
    this._softTone('weapon', 'sine', 420, 560, 0.18, 0.046, 0.025, 950);
    this._softTone('weapon', 'sine', 560, 720, 0.20, 0.042, 0.025, 1050, 0.07);
  }
  impact(isBoss = false) {
    if (!this._ready('impact', 'impact', 0.055)) return;
    this._softTone('impact', 'sine', isBoss ? 175 : 215, isBoss ? 92 : 120, 0.085, isBoss ? 0.04 : 0.032, 0.015, 420);
  }
  explosion(size = 'small') {
    if (!this._ready('impact', 'explosion', 0.055)) return;
    if (size === 'rammer') {
      this._softTone('impact', 'sine', 142, 32, 0.58, 0.105, 0.032, 260);
      this._softTone('impact', 'triangle', 210, 54, 0.48, 0.064, 0.04, 340, 0.06);
      this._softNoise('impact', 0.64, 0.105, 0.048, 'lowpass', 620, 105);
      this._softNoise('impact', 0.42, 0.068, 0.04, 'bandpass', 420, 140, 0.09);
    } else if (size === 'med') {
      this._softTone('impact', 'sine', 162, 38, 0.46, 0.092, 0.028, 290);
      this._softTone('impact', 'triangle', 235, 62, 0.38, 0.052, 0.035, 360, 0.05);
      this._softNoise('impact', 0.50, 0.092, 0.04, 'lowpass', 540, 115);
    } else {
      this._softTone('impact', 'sine', 188, 48, 0.32, 0.075, 0.024, 330);
      this._softNoise('impact', 0.34, 0.074, 0.032, 'lowpass', 480, 130);
    }
  }
  hit(shieldAbsorbed = false) {
    if (!this._ready('impact', 'playerHit', 0.14)) return;
    if (shieldAbsorbed) {
      this._softTone('impact', 'triangle', 260, 140, 0.22, 0.078, 0.022, 620);
      this._softTone('impact', 'sine', 480, 310, 0.24, 0.052, 0.025, 880, 0.02);
    } else {
      this._softTone('impact', 'sine', 135, 54, 0.24, 0.105, 0.024, 300);
      this._softNoise('impact', 0.24, 0.08, 0.035, 'lowpass', 320, 120);
    }
  }
  beamTick(shieldAbsorbed = false) {
    if (!this._ready('impact', 'beamTick', 0.11)) return;
    if (shieldAbsorbed) {
      this._softTone('impact', 'triangle', 340, 210, 0.095, 0.048, 0.014, 720);
    } else {
      this._softTone('impact', 'sine', 180, 92, 0.095, 0.062, 0.014, 380);
      this._softNoise('impact', 0.09, 0.038, 0.015, 'bandpass', 480, 260);
    }
  }
  immortalHit() {
    if (!this._ready('impact', 'immortalHit', 0.26)) return;
    this._softTone('impact', 'sine', 440, 554, 0.15, 0.038, 0.02, 950);
  }
  rammerWhoosh() {
    if (!this._ready('impact', 'whoosh', 0.15)) return;
    this._softNoise('impact', 0.34, 0.052, 0.12, 'bandpass', 420, 190, 0, 0.9);
  }
  dodgeBonus() {
    if (!this._ready('ui', 'dodge', 0.18)) return;
    this._harshUiTone('sawtooth', 620, 740, 0.06, 0.036, 2200);
    this._harshUiTone('sawtooth', 820, 960, 0.07, 0.038, 2500, 0.055);
  }

  // Bosses (#1, #2, #3, #4) & Carrier Minions
  bossArrive(type = 1) {
    if (!this._ready('impact', 'bossArrive', 0.5)) return;
    const f0 = type === 4 ? 55 : (type === 3 ? 65 : 73);
    const f1 = type === 4 ? 82 : (type === 3 ? 98 : 110);
    this._softTone('impact', 'sine', f0, f1, 1.2, 0.105, 0.28, 320);
    this._softTone('impact', 'triangle', type === 2 ? 147 : 110, type === 4 ? 118 : (type === 3 ? 131 : 147), 1.08, 0.07, 0.28, 420, 0.08);
    this._softNoise('impact', 1.15, 0.06, 0.30, 'lowpass', 280, 180);
  }
  bossPrimary(type = 1) {
    if (!this._ready('weapon', 'bossPrimary', 0.11)) return;
    this._laserVoice(type >= 3 ? 520 : 590, 138, 0.175, 0.065, 58, 65, 1100, 300);
  }
  boss1BeamCharge() {
    if (!this._ready('weapon', 'b1BeamChg', 0.45)) return;
    this._softTone('weapon', 'sine', 190, 520, 0.72, 0.058, 0.18, 920);
    this._softTone('weapon', 'triangle', 125, 290, 0.72, 0.042, 0.20, 540, 0.04);
  }
  boss1BeamStart() {
    if (!this._ready('weapon', 'b1BeamStart', 0.45)) return;
    this._laserVoice(540, 155, 0.36, 0.082, 54, 72, 1250, 360);
    this._softTone('weapon', 'sine', 110, 92, 0.55, 0.075, 0.05, 320);
    this._softNoise('weapon', 0.52, 0.055, 0.06, 'bandpass', 540, 260);
  }
  boss1BeamHumTick() {
    if (!this._ready('weapon', 'b1BeamHum', 0.18)) return;
    this._softTone('weapon', 'triangle', 148, 138, 0.24, 0.048, 0.04, 420);
    this._softNoise('weapon', 0.22, 0.028, 0.04, 'bandpass', 460, 380);
  }
  crateDeploy() {
    if (!this._ready('impact', 'crateDep', 0.32)) return;
    this._softTone('impact', 'triangle', 175, 92, 0.34, 0.072, 0.03, 380);
    this._softNoise('impact', 0.36, 0.056, 0.04, 'lowpass', 440, 160);
    this._softTone('impact', 'sine', 290, 210, 0.22, 0.042, 0.03, 640, 0.08);
  }
  minionLaunch() {
    if (!this._ready('weapon', 'minionLaunch', 0.085)) return;
    this._laserVoice(760, 290, 0.14, 0.046, 82, 58, 1350, 420);
    this._softNoise('weapon', 0.12, 0.024, 0.02, 'bandpass', 680, 320);
  }
  minionHit() {
    if (!this._ready('impact', 'minionHit', 0.09)) return;
    this._softTone('impact', 'sine', 165, 42, 0.38, 0.088, 0.024, 300);
    this._softNoise('impact', 0.40, 0.082, 0.03, 'lowpass', 520, 120);
  }
  bossBurst() {
    if (!this._ready('weapon', 'bossBurst', 0.13)) return;
    this._laserVoice(460, 115, 0.25, 0.068, 52, 72, 980, 260);
    this._softTone('weapon', 'sine', 340, 140, 0.26, 0.042, 0.035, 620, 0.03);
  }
  boss2Flyby(intensity = 1.0) {
    if (!this._ready('impact', 'b2Fly', 0.24)) return;
    const d = Math.max(0.32, Math.min(0.85, 0.45 * intensity));
    this._softNoise('impact', d, 0.068, d * 0.35, 'bandpass', 360, 170, 0, 0.85);
    this._softTone('impact', 'sine', 165, 78, d, 0.062, d * 0.3, 360);
  }
  boss2Break() {
    if (!this._ready('impact', 'b2Break', 0.3)) return;
    this._softTone('impact', 'sine', 190, 110, 0.42, 0.058, 0.08, 380);
  }
  boss3Strafe() {
    if (!this._ready('impact', 'b3Strafe', 1.4)) return;
    this._softTone('impact', 'sine', 92, 82, 0.65, 0.042, 0.20, 240);
  }
  boss3SideShot(gunIdx = 0) {
    if (!this._ready('weapon', 'b3Side', 0.06)) return;
    const pitch = 520 + (gunIdx % 4) * 35;
    this._laserVoice(pitch, 145, 0.145, 0.054, 68, 60, 1080, 280);
  }
  boss3SideOverheat() {
    if (!this._ready('impact', 'b3Heat', 0.4)) return;
    this._softNoise('impact', 0.68, 0.062, 0.14, 'lowpass', 580, 180);
    this._softTone('impact', 'sine', 210, 96, 0.55, 0.048, 0.08, 400);
  }
  boss3NoseShot() {
    if (!this._ready('weapon', 'b3Nose', 0.10)) return;
    this._laserVoice(440, 108, 0.20, 0.066, 52, 70, 940, 240);
  }
  bossHit(type = 1) {
    if (!this._ready('impact', 'bossHit', 0.065)) return;
    this._softTone('impact', 'sine', type >= 3 ? 135 : 165, 78, 0.10, 0.042, 0.016, 360);
  }
  bossExplosion(type = 1) {
    if (!this._ready('impact', 'bossBoom', 0.35)) return;
    // Multi-stage theatrical boss detonation (rolling deep rumble, cascading hull ruptures, long decaying powerdown)
    const basePitch = type === 4 ? 86 : (type === 3 ? 98 : (type === 2 ? 110 : 118));
    this._softTone('impact', 'sine', basePitch, 28, 1.85, 0.14, 0.09, 250);
    this._softTone('impact', 'triangle', 380, 56, 1.55, 0.082, 0.10, 440, 0.04);
    this._softNoise('impact', 1.95, 0.13, 0.10, 'lowpass', 640, 82);
    // Cascading secondary hull ruptures
    this._softTone('impact', 'sine', 185, 44, 0.65, 0.088, 0.05, 320, 0.18);
    this._softNoise('impact', 0.78, 0.092, 0.06, 'bandpass', 560, 120, 0.18);
    this._softTone('impact', 'sine', 150, 36, 0.72, 0.088, 0.06, 280, 0.38);
    this._softNoise('impact', 0.85, 0.088, 0.07, 'lowpass', 480, 95, 0.38);
    this._softTone('impact', 'triangle', 124, 30, 0.95, 0.078, 0.08, 230, 0.64);
    this._softNoise('impact', 1.1, 0.082, 0.09, 'lowpass', 360, 75, 0.64);
  }

  // Waves, Storms, Checkpoints & Game Over
  waveStart() {
    if (!this._ready('master', 'waveStart', 0.25)) return;
    this._softTone('master', 'sine', 330, 495, 0.34, 0.062, 0.06, 900);
  }
  waveClear() {
    if (!this._ready('master', 'waveClear', 0.25)) return;
    this._softTone('master', 'sine', 440, 440, 0.16, 0.058, 0.025, 950);
    this._softTone('master', 'sine', 587, 659, 0.28, 0.058, 0.03, 1050, 0.10);
  }
  stormStart() {
    if (!this._ready('impact', 'stormStart', 0.4)) return;
    this._softNoise('impact', 0.95, 0.075, 0.24, 'bandpass', 240, 520, 0, 0.7);
    this._softTone('impact', 'sine', 110, 146, 0.85, 0.06, 0.22, 320);
  }
  stormEnd() {
    if (!this._ready('impact', 'stormEnd', 0.4)) return;
    this._softNoise('impact', 0.65, 0.052, 0.12, 'lowpass', 420, 150);
  }
  checkpointUnlock() {
    if (!this._ready('master', 'chkUnl', 0.4)) return;
    this._softTone('master', 'sine', 440, 440, 0.14, 0.052, 0.022, 1000);
    this._softTone('master', 'sine', 554, 554, 0.16, 0.052, 0.022, 1050, 0.09);
    this._softTone('master', 'sine', 659, 659, 0.26, 0.058, 0.025, 1100, 0.18);
  }
  checkpointLoad() {
    if (!this._ready('master', 'chkLoad', 0.3)) return;
    this._softTone('master', 'sine', 330, 587, 0.36, 0.062, 0.05, 960);
  }
  gameOver() {
    if (!this._ready('master', 'gameOver', 0.5)) return;
    this._softTone('master', 'sine', 293, 196, 0.85, 0.078, 0.08, 520);
    this._softTone('master', 'triangle', 220, 146, 0.95, 0.062, 0.10, 460, 0.14);
  }

  // UI, Account, Upgrades, Skins, Reset & Pause (Sharper / Harsher Tactile UI Clicks)
  uiClick() {
    if (!this._ready('ui', 'uiClk', 0.04)) return;
    this._harshUiTone('square', 920, 560, 0.042, 0.056, 2650);
  }
  uiTab() {
    if (!this._ready('ui', 'uiTab', 0.05)) return;
    this._harshUiTone('sawtooth', 760, 1140, 0.055, 0.058, 2850);
  }
  uiOpen() {
    if (!this._ready('ui', 'uiOpen', 0.085)) return;
    this._harshUiTone('sawtooth', 540, 880, 0.072, 0.056, 2500);
    this._harshUiTone('square', 820, 1180, 0.062, 0.042, 3000, 0.032);
  }
  uiClose() {
    if (!this._ready('ui', 'uiClose', 0.085)) return;
    this._harshUiTone('sawtooth', 860, 430, 0.072, 0.054, 2250);
  }
  uiSlider() {
    if (!this._ready('ui', 'uiSld', 0.065)) return;
    this._harshUiTone('square', 1020, 940, 0.032, 0.038, 2900);
  }
  pauseCue(paused) {
    if (!this._ready('ui', 'pause', 0.12)) return;
    if (paused) this._harshUiTone('sawtooth', 620, 340, 0.09, 0.056, 1950);
    else this._harshUiTone('sawtooth', 420, 740, 0.09, 0.056, 2350);
  }
  upgradeBuy(isMajor = false) {
    if (!this._ready('ui', 'upgBuy', 0.08)) return;
    if (isMajor) {
      this._harshUiTone('sawtooth', 660, 720, 0.06, 0.052, 2400);
      this._harshUiTone('sawtooth', 880, 960, 0.065, 0.054, 2700, 0.05);
      this._harshUiTone('square', 1175, 1320, 0.11, 0.056, 3000, 0.10);
    } else {
      this._harshUiTone('sawtooth', 680, 760, 0.055, 0.05, 2500);
      this._harshUiTone('square', 980, 1120, 0.085, 0.052, 2850, 0.05);
    }
  }
  upgradeDeny() {
    if (!this._ready('ui', 'upgDeny', 0.11)) return;
    this._harshUiTone('sawtooth', 240, 155, 0.105, 0.072, 1650, 0, 1.8);
    this._harshUiTone('square', 310, 205, 0.095, 0.056, 1850, 0.02, 1.6);
  }
  skinSelect() {
    if (!this._ready('ui', 'skinSel', 0.055)) return;
    this._harshUiTone('square', 840, 1020, 0.048, 0.052, 2750);
  }
  skinBuy() {
    if (!this._ready('ui', 'skinBuy', 0.1)) return;
    this.upgradeBuy(false);
  }
  accountSuccess() {
    if (!this._ready('ui', 'accOk', 0.18)) return;
    this._harshUiTone('sawtooth', 680, 740, 0.06, 0.05, 2500);
    this._harshUiTone('square', 940, 1080, 0.09, 0.054, 2850, 0.06);
  }
  accountError() {
    if (!this._ready('ui', 'accErr', 0.18)) return;
    this.upgradeDeny();
  }
  resetProgress() {
    if (!this._ready('ui', 'rst', 0.3)) return;
    this._harshUiTone('sawtooth', 420, 190, 0.16, 0.064, 1750);
    this._softNoise('ui', 0.24, 0.036, 0.03, 'bandpass', 920, 260);
  }
}

export const sfx = new SoundFX();
export const unlockAudio = () => sfx.unlock();
export const bindAudioSettings = (getter) => sfx.bindSettings(getter);
export const syncAudioVolumes = (settingsOverride) => sfx.syncVolumes(settingsOverride);
export const setPausedMusicDuck = (paused) => sfx.setPausedDuck(paused);
export const onAudioVisibility = (hidden) => sfx.onVisibility(hidden);
export default sfx;

if (typeof window !== 'undefined') {
  const unlockGestureEvents = ['pointerdown', 'touchstart', 'keydown'];
  const onFirstAudioGesture = () => {
    const cleanup = () => {
      for (const evt of unlockGestureEvents) {
        window.removeEventListener(evt, onFirstAudioGesture, { capture: true });
      }
    };
    const p = sfx.unlock();
    if (p && typeof p.then === 'function') {
      p.then((ctx) => {
        if (ctx && ctx.state === 'running') cleanup();
      }).catch((err) => {
        console.warn('VOIDSHOT: Gesture audio unlock failed:', err);
      });
    } else if (sfx.ctx && sfx.ctx.state === 'running') {
      cleanup();
    }
  };
  for (const evt of unlockGestureEvents) {
    window.addEventListener(evt, onFirstAudioGesture, { capture: true, passive: true });
  }
}

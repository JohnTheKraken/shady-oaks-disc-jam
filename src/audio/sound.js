// Expressive Web Audio Synthesizer — PaRappa-style funky groove + Mario Tennis arcade SFX

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicEnabled = true;
    this.grooveTimer = null;
    this.beatStep = 0;
    this.bpm = 112;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startGroove() {
    this.ensureContext();
    if (this.grooveTimer || !this.musicEnabled) return;
    const stepMs = (60 / this.bpm / 2) * 1000; // eighth notes
    this.grooveTimer = setInterval(() => {
      if (this.muted || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.playBeatStep(this.beatStep);
      this.beatStep = (this.beatStep + 1) % 16;
    }, stepMs);
  }

  toggleMusic() {
    return this.setMusicEnabled(!this.musicEnabled);
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicEnabled) {
      this.ensureContext();
      this.startGroove();
    } else if (this.grooveTimer) {
      clearInterval(this.grooveTimer);
      this.grooveTimer = null;
    }
    return this.musicEnabled;
  }

  setSfxEnabled(enabled) {
    this.muted = !enabled;
    return !this.muted;
  }

  playBeatStep(step) {
    const now = this.ctx.currentTime;
    // Kick on 0, 6, 8, 14
    if (step === 0 || step === 6 || step === 8 || step === 14) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }
    // Crisp hi-hat on odd steps
    if (step % 2 === 1) {
      this.noiseBurst(0.03, 7500, 0.022);
    }
    // Funky snappy snare on 4, 12
    if (step === 4 || step === 12) {
      this.noiseBurst(0.08, 2200, 0.045);
    }
    // Bouncy PaRappa bassline (C major / G9 sunny California groove)
    const bassNotes = [130.8, 0, 146.8, 164.8, 0, 196.0, 164.8, 0, 174.6, 0, 196.0, 220.0, 0, 196.0, 164.8, 146.8];
    const freq = bassNotes[step];
    if (freq > 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
    // Sunny chord stab on 2 and 10
    if (step === 2 || step === 10) {
      const chord = step === 2 ? [261.6, 329.6, 392.0, 493.9] : [293.7, 349.2, 440.0, 523.3];
      chord.forEach((f) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.018, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
        o.connect(g).connect(this.ctx.destination);
        o.start(now);
        o.stop(now + 0.17);
      });
    }
  }

  noiseBurst(dur, filterFreq, gainVal) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = filterFreq;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  playClick(pitch = 560) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.06);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playThrow(styleId, isPerfect) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    // Whoosh noise
    this.noiseBurst(0.24, styleId === 'SUPER' ? 1800 : 1200, styleId === 'SUPER' ? 0.22 : 0.14);

    // Snappy whip pitch sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = styleId === 'SUPER' ? 'sawtooth' : 'triangle';
    const startF = styleId === 'HYZER' ? 220 : styleId === 'SCURVE' ? 320 : 270;
    const peakF = styleId === 'SUPER' ? 880 : 540;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(peakF, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.26);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);

    if (isPerfect || styleId === 'SUPER') {
      // Mario Tennis power chord sparkle!
      const notes = styleId === 'SUPER' ? [523.25, 659.25, 783.99, 1046.5] : [587.3, 880];
      notes.forEach((n, idx) => {
        const o = ctx.createOscillator();
        const gn = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(n, now + idx * 0.035);
        gn.gain.setValueAtTime(0.12, now + idx * 0.035);
        gn.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.28);
        o.connect(gn).connect(ctx.destination);
        o.start(now + idx * 0.035);
        o.stop(now + idx * 0.035 + 0.3);
      });
    }
  }

  playAirCurl() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.09);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playStarRing() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [659.25, 880, 1174.66, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.05);
      g.gain.setValueAtTime(0.14, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(now + i * 0.05);
      o.stop(now + i * 0.05 + 0.24);
    });
  }

  playTreeBonk() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    // Hollow cartoon wood BONK + comic boing!
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.18);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playSplash() {
    this.noiseBurst(0.35, 950, 0.24);
    this.noiseBurst(0.25, 2400, 0.12);
  }

  playChains() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    // Iconic metallic Mach-X chain clatter!
    const freqs = [2280, 3140, 2670, 3890, 1980, 4210, 2910, 3550];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.032 + Math.random() * 0.015;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.14);
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.17);
    });
  }

  playVictoryFanfare(isBirdieOrBetter) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const melody = isBirdieOrBetter
      ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5]
      : [392.0, 493.88, 587.33, 523.25];
    melody.forEach((f, i) => {
      const t = now + i * 0.11;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.3);
    });
  }
}

export const sound = new SoundEngine();

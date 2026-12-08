// Floodlight Cup — synthesized sound, no audio files.
// One job: kick thumps, whistle blasts and crowd cheers from WebAudio alone.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  // Browsers only allow audio after a user gesture; call from a key/click handler.
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone({ freq = 440, to = null, dur = 0.15, type = 'sine', vol = 0.2, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise({ dur = 0.5, vol = 0.25, freq = 1000, when = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur);
  }

  kick(power = 1) {
    this._tone({ freq: 150, to: 55, dur: 0.12, type: 'sine', vol: 0.22 * power });
    this._noise({ dur: 0.06, vol: 0.08 * power, freq: 900 });
  }

  pass() {
    this._tone({ freq: 220, to: 140, dur: 0.08, type: 'triangle', vol: 0.12 });
  }

  bounce() {
    this._tone({ freq: 110, to: 70, dur: 0.07, type: 'sine', vol: 0.08 });
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      this._tone({ freq: 2350, dur: 0.22, type: 'square', vol: 0.05, when: i * 0.3 });
      this._tone({ freq: 2450, dur: 0.22, type: 'square', vol: 0.04, when: i * 0.3 });
    }
  }

  cheer() {
    // A rising crowd roar: layered noise swells, then settles.
    this._noise({ dur: 1.6, vol: 0.3, freq: 800 });
    this._noise({ dur: 1.2, vol: 0.2, freq: 1400, when: 0.15 });
    this._noise({ dur: 0.9, vol: 0.14, freq: 2400, when: 0.3 });
  }

  click() {
    this._tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.1 });
  }
}

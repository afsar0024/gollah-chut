// Procedural Web Audio sound engine for Gollachut 3D (zero external audio files)

export function createAudio() {
  let ctx = null;
  let master = null;
  let ambientGain = null;
  let ambientNode = null;
  let cricketTimer = null;
  let enabled = true;
  let volume = 0.7;
  let currentMood = 'dusk';

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? volume : 0;
      master.connect(ctx.destination);
      startAmbience();
      return true;
    } catch {
      return false;
    }
  }

  function makeNoiseBuffer(duration = 2) {
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.2;
    }
    return buf;
  }

  function startAmbience() {
    if (!ctx || ambientNode) return;
    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.08;

    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(3);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = currentMood === 'monsoon' ? 920 : 340;
    filter.Q.value = currentMood === 'monsoon' ? 0.5 : 1.1;

    src.connect(filter);
    filter.connect(ambientGain);
    ambientGain.connect(master);
    src.start();
    ambientNode = { src, filter };

    // Occasional village dusk cricket chirp
    cricketTimer = setInterval(() => {
      if (!enabled || !ctx || ctx.state !== 'running') return;
      if (currentMood !== 'dusk' && currentMood !== 'twilight') return;
      if (Math.random() > 0.42) return;
      chirp();
    }, 2400);
  }

  function chirp() {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const base = 3650 + Math.random() * 550;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.011, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  function setMood(moodId) {
    currentMood = moodId;
    if (!ambientNode || !ambientGain || !ctx) return;
    const now = ctx.currentTime;
    const isRain = moodId === 'monsoon';
    ambientNode.filter.frequency.setTargetAtTime(isRain ? 1050 : 340, now, 0.4);
    ambientNode.filter.Q.setTargetAtTime(isRain ? 0.42 : 1.0, now, 0.4);
    ambientGain.gain.setTargetAtTime(isRain ? 0.16 : 0.055, now, 0.4);
  }

  function setEnabled(on) {
    enabled = !!on;
    if (master && ctx) master.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.06);
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master && ctx && enabled) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.06);
  }

  function click() {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  function whistle(double = false) {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const notes = double ? [0, 0.22] : [0];
    for (const off of notes) {
      const t = now + off;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2480, t);
      osc.frequency.exponentialRampToValueAtTime(2720, t + 0.05);
      osc.frequency.setValueAtTime(2600, t + 0.14);
      lfo.frequency.value = 34;
      lfoGain.gain.value = 55;
      lfo.connect(lfoGain).connect(osc.frequency);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + (double ? 0.17 : 0.34));
      osc.connect(g).connect(master);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + (double ? 0.19 : 0.36));
      lfo.stop(t + (double ? 0.19 : 0.36));
    }
  }

  function step() {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(0.06);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420 + Math.random() * 180;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(f).connect(g).connect(master);
    src.start(now);
    src.stop(now + 0.06);
  }

  function tag() {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.2);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(360, now);
    osc2.frequency.exponentialRampToValueAtTime(180, now + 0.12);
    g2.gain.setValueAtTime(0.07, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc2.connect(g2).connect(master);
    osc2.start(now);
    osc2.stop(now + 0.15);
  }

  function jump(power = 0.7) {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(380 + power * 240, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function land() {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function cheer() {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.085, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  function dispose() {
    if (cricketTimer) clearInterval(cricketTimer);
    if (ctx) ctx.close().catch(() => {});
  }

  return {
    unlock: ensure,
    setMood,
    setEnabled,
    setVolume,
    get enabled() { return enabled; },
    click,
    whistle,
    step,
    tag,
    jump,
    land,
    cheer,
    dispose
  };
}

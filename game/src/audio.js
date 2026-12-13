// Procedural sound: a little WebAudio kit of clicks, splashes, bites, reel ticks, stamps and
// bells, plus a soft water bed. No samples, no requests; it wakes on the first real input.

export function createAudio() {
  let ctx = null;
  let master = null;
  let bed = null;
  let enabled = true;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, duration, options = {}) {
    if (!enabled || !ensure()) return;
    const { type = 'sine', gain = 0.1, slide = 0, delay = 0 } = options;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), at + duration);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(env);
    env.connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  function noise(duration, options = {}) {
    if (!enabled || !ensure()) return;
    const { gain = 0.12, freq = 1200, q = 0.7, delay = 0, sweep = 0 } = options;
    const at = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, at);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(80, freq + sweep), at + duration);
    filter.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(at);
  }

  const sfx = {
    click: () => tone(660, 0.06, { type: 'square', gain: 0.05, slide: -180 }),
    plan: () => tone(520, 0.09, { type: 'triangle', gain: 0.07, slide: 140 }),
    whoosh: () => noise(0.35, { gain: 0.09, freq: 900, sweep: -700 }),
    plop: () => {
      tone(220, 0.14, { type: 'sine', gain: 0.12, slide: -120 });
      noise(0.18, { gain: 0.05, freq: 600 });
    },
    bite: () => {
      tone(880, 0.07, { type: 'square', gain: 0.06 });
      tone(1170, 0.07, { type: 'square', gain: 0.05, delay: 0.07 });
    },
    hook: () => {
      tone(340, 0.12, { type: 'sawtooth', gain: 0.08, slide: 260 });
      noise(0.2, { gain: 0.06, freq: 1800 });
    },
    tick: () => tone(1400, 0.03, { type: 'square', gain: 0.03 }),
    splash: () => noise(0.5, { gain: 0.14, freq: 1400, sweep: -900 }),
    snap: () => {
      noise(0.12, { gain: 0.2, freq: 2600 });
      tone(180, 0.2, { type: 'sawtooth', gain: 0.1, slide: -100 });
    },
    land: () => {
      [523, 659, 784, 1047].forEach((freq, index) => tone(freq, 0.3, { type: 'triangle', gain: 0.07, delay: index * 0.06 }));
    },
    stamp: () => {
      tone(90, 0.18, { type: 'sine', gain: 0.22, slide: -40 });
      noise(0.1, { gain: 0.08, freq: 300 });
    },
    bell: () => {
      tone(1318, 0.6, { type: 'sine', gain: 0.08 });
      tone(1975, 0.5, { type: 'sine', gain: 0.04, delay: 0.02 });
    },
    shop: () => {
      tone(784, 0.1, { type: 'triangle', gain: 0.08 });
      tone(1046, 0.16, { type: 'triangle', gain: 0.08, delay: 0.08 });
    },
    bad: () => tone(160, 0.22, { type: 'sawtooth', gain: 0.07, slide: -60 }),
  };

  /** A low, filtered water bed that loops while a fishing scene is up. */
  function startBed() {
    if (!enabled || !ensure() || bed) return;
    const length = Math.floor(ctx.sampleRate * 4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < length; index += 1) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
      data[index] = last * 3;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const env = ctx.createGain();
    env.gain.value = 0.0001;
    env.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 1.5);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start();
    bed = { src, env };
  }

  function stopBed() {
    if (!bed || !ctx) return;
    const current = bed;
    bed = null;
    current.env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    setTimeout(() => current.src.stop(), 600);
  }

  return {
    sfx,
    startBed,
    stopBed,
    unlock: ensure,
    toggle() {
      enabled = !enabled;
      if (master) master.gain.value = enabled ? 0.5 : 0;
      return enabled;
    },
    get enabled() {
      return enabled;
    },
  };
}

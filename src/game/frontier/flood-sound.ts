import type { FrontierWorld } from './world';

// Two eight-bar melodies over a walking bass. The quieter counterline
// answers the lead on a streak and climbs an octave on the spring.
function trailMusic(ctx: AudioContext, noise: AudioBuffer) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  const chords = [
    [48, 55, 60, 64, 71],
    [43, 50, 59, 62, 69],
    [45, 52, 60, 64, 67],
    [41, 48, 57, 60, 64],
    [50, 57, 60, 65, 69],
    [40, 47, 56, 59, 62],
    [45, 52, 60, 64, 71],
    [43, 50, 59, 62, 65],
    [41, 48, 57, 60, 67],
    [43, 50, 59, 62, 69],
    [40, 47, 55, 59, 62],
    [45, 52, 60, 64, 67],
    [38, 45, 53, 57, 64],
    [43, 50, 59, 62, 65],
    [48, 55, 60, 64, 69],
    [43, 50, 59, 62, 69],
  ];
  const tune = [
    [76, 0, 79, 81, 84, 0, 83, 79],
    [74, 0, 71, 74, 79, 0, 0, 76],
    [72, 76, 0, 79, 81, 0, 76, 72],
    [77, 0, 76, 72, 69, 0, 0, 72],
    [74, 77, 81, 0, 84, 81, 0, 79],
    [80, 0, 83, 0, 88, 86, 83, 80],
    [81, 0, 76, 79, 72, 0, 71, 72],
    [74, 0, 0, 71, 67, 71, 74, 79],
    [81, 0, 84, 0, 88, 86, 84, 81],
    [83, 0, 0, 81, 79, 0, 74, 76],
    [79, 0, 83, 86, 0, 83, 79, 76],
    [81, 84, 0, 88, 0, 86, 84, 79],
    [77, 0, 81, 0, 86, 84, 81, 77],
    [79, 0, 74, 79, 83, 86, 0, 83],
    [84, 0, 0, 79, 76, 72, 0, 0],
    [71, 74, 0, 79, 0, 74, 76, 79],
  ];
  let next = 0,
    beat = 0,
    active = false;
  const hz = (key: number) => 440 * 2 ** ((key - 69) / 12);
  function pluck(
    key: number,
    at: number,
    duration: number,
    level: number,
    wave: OscillatorType = 'triangle',
    glide = 0
  ) {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(hz(key), at);
    if (glide) o.frequency.exponentialRampToValueAtTime(hz(key + glide), at + duration * 0.75);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    o.connect(g).connect(bus);
    o.start(at);
    o.stop(at + duration + 0.005);
  }
  function percussion(at: number, accent: boolean) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      g = ctx.createGain();
    src.buffer = noise;
    src.playbackRate.value = accent ? 1.7 : 3;
    filter.type = 'highpass';
    filter.frequency.value = accent ? 1500 : 5300;
    g.gain.setValueAtTime(accent ? 0.24 : 0.125, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + (accent ? 0.14 : 0.062));
    src.connect(filter).connect(g).connect(bus);
    src.start(at, 0.18);
    src.stop(at + 0.16);
  }
  function pause() {
    if (!active) return;
    active = false;
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  }
  function play(w: FrontierWorld) {
    if (w.call || ctx.state !== 'running') {
      pause();
      return;
    }
    const now = ctx.currentTime;
    if (!active) {
      active = true;
      bus.gain.setTargetAtTime(0.46, now, 0.066);
    }
    next = Math.max(now + 0.005, next);
    const hurry = w.surge.phase === 'closing' || w.surge.phase === 'crest';
    const running = Math.hypot(w.player.vx, w.player.vz) > 0.8;
    const step = 30 / (hurry ? 153 : w.surge.phase === 'ebb' ? 110 : 137);
    while (next < now + 0.098) {
      const bar = (beat >> 3) % 16,
        i = beat % 8,
        c = chords[bar],
        lead = tune[bar][i];
      const at = next + (i % 2 ? 0.012 : 0);
      if (lead) {
        pluck(lead, at, step * (tune[bar][i + 1] ? 1.45 : 2.55), running ? 0.092 : 0.062);
        pluck(lead + 12, at + 0.008, 0.127, 0.026, 'sine');
      }
      if (i % 2 === 0 || (running && i === 5)) {
        pluck(c[i === 4 ? 1 : i === 5 ? 2 : 0], at, step * 2.24, 0.122);
        if (i === 0 || i === 4) pluck(50, at, 0.19, 0.15, 'sine', -22);
      }
      if (i === 3 || i === 6) for (const n of c.slice(2)) pluck(n, at, 0.23, 0.033, 'sine');
      if (running || hurry) percussion(at, i === 2 || i === 6);
      if (w.dash.combo > 1 || hurry) {
        const arp = [1, 3, 2, 4, 3, 2, 4, 3];
        pluck(c[arp[i]] + (w.dash.flight ? 24 : 12), at + step * 0.48, step * 0.87, 0.035, 'sine');
      }
      next += step;
      beat++;
    }
  }
  return {
    play,
    pause,
    close() {
      pause();
      bus.disconnect();
    },
  };
}

// The outfall is a continuous low churn. Alarm calls use the expedition synth separately.
export function makeFloodSound(ctx: AudioContext) {
  const length = Math.floor(ctx.sampleRate * 2.8),
    buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let previous = 0,
    seed = 23;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    previous = 0.972 * previous + 0.23 * white;
    const envelope = Math.min(1, i / 400, (length - i - 1) / 400);
    samples[i] = envelope * (previous * 0.87 + white * 0.08);
  }
  const outfall = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  outfall.buffer = buffer;
  outfall.loop = true;
  filter.type = 'lowpass';
  filter.frequency.value = 440;
  filter.Q.value = 0.7;
  gain.gain.value = 0;
  outfall.connect(filter).connect(gain).connect(ctx.destination);
  outfall.start();
  const music = trailMusic(ctx, buffer);
  let last = 0;
  return {
    play: music.play,
    pause: music.pause,
    mix(level: number) {
      if (Math.abs(level - last) < 0.007 && !(level === 0 && last !== 0)) return;
      last = level;
      gain.gain.setTargetAtTime(level * 0.095, ctx.currentTime, 0.18);
      filter.frequency.setTargetAtTime(230 + level * 1050, ctx.currentTime, 0.2);
    },
    close() {
      music.close();
      outfall.stop();
      outfall.disconnect();
      filter.disconnect();
      gain.disconnect();
    },
  };
}

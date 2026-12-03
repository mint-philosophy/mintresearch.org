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
  let last = 0;
  return {
    mix(level: number) {
      if (Math.abs(level - last) < 0.007 && !(level === 0 && last !== 0)) return;
      last = level;
      gain.gain.setTargetAtTime(level * 0.095, ctx.currentTime, 0.18);
      filter.frequency.setTargetAtTime(230 + level * 1050, ctx.currentTime, 0.2);
    },
    close() {
      outfall.stop();
      outfall.disconnect();
      filter.disconnect();
      gain.disconnect();
    },
  };
}

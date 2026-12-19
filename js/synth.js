// Every drum sound is built from oscillators and noise at the moment it is
// played. There are no samples in this project, which keeps the page small and
// means the sounds can be tuned from the code.

function noiseBuffer(ctx) {
  if (!ctx.__noise) {
    const length = Math.floor(ctx.sampleRate * 1);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    ctx.__noise = buffer;
  }
  return ctx.__noise;
}

function noiseSource(ctx, time, duration) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  source.start(time);
  source.stop(time + duration);
  return source;
}

function envelope(ctx, time, level, attack, decay) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(level, 0.0001), time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  return gain;
}

export function kick(ctx, out, time, level) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);
  const gain = envelope(ctx, time, level, 0.004, 0.42);
  osc.connect(gain).connect(out);
  osc.start(time);
  osc.stop(time + 0.46);

  const click = noiseSource(ctx, time, 0.02);
  const clickGain = envelope(ctx, time, level * 0.35, 0.001, 0.015);
  click.connect(clickGain).connect(out);
}

export function snare(ctx, out, time, level) {
  const noise = noiseSource(ctx, time, 0.3);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1900;
  filter.Q.value = 0.7;
  const noiseGain = envelope(ctx, time, level * 0.9, 0.002, 0.18);
  noise.connect(filter).connect(noiseGain).connect(out);

  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(190, time);
  body.frequency.exponentialRampToValueAtTime(150, time + 0.08);
  const bodyGain = envelope(ctx, time, level * 0.5, 0.002, 0.09);
  body.connect(bodyGain).connect(out);
  body.start(time);
  body.stop(time + 0.1);
}

export function hat(ctx, out, time, level) {
  const noise = noiseSource(ctx, time, 0.08);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 7200;
  const gain = envelope(ctx, time, level * 0.7, 0.001, 0.045);
  noise.connect(filter).connect(gain).connect(out);
}

export function openhat(ctx, out, time, level) {
  const noise = noiseSource(ctx, time, 0.45);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 6200;
  const gain = envelope(ctx, time, level * 0.6, 0.002, 0.32);
  noise.connect(filter).connect(gain).connect(out);
}

export function clap(ctx, out, time, level) {
  // Three very short bursts and a tail: that is what makes a clap sound like
  // several hands instead of one.
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1300;
  filter.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  for (const offset of [0, 0.011, 0.022]) {
    gain.gain.setValueAtTime(level * 0.8, time + offset);
    gain.gain.exponentialRampToValueAtTime(level * 0.08, time + offset + 0.009);
  }
  gain.gain.setValueAtTime(level * 0.7, time + 0.033);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
  const noise = noiseSource(ctx, time, 0.2);
  noise.connect(filter).connect(gain).connect(out);
}

export function tom(ctx, out, time, level) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160, time);
  osc.frequency.exponentialRampToValueAtTime(95, time + 0.18);
  const gain = envelope(ctx, time, level, 0.003, 0.28);
  osc.connect(gain).connect(out);
  osc.start(time);
  osc.stop(time + 0.32);
}

export const VOICES = { kick, snare, hat, openhat, clap, tom };

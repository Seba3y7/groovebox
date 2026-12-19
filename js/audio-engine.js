// Playback and offline rendering. The timing itself lives in scheduler.js; this
// file only connects that timing to the Web Audio graph.

import { TRACKS } from './pattern.js';
import { Clock, TICK_MS, stepTimes, loopDuration, shouldSchedule } from './scheduler.js';
import { VOICES } from './synth.js';
import { encodeWav, normalise } from './wav.js';

const START_DELAY = 0.08;
const TAIL_SECONDS = 0.6;

export class Engine {
  constructor(project) {
    this.project = project;
    this.patternIndex = 0;
    this.clock = new Clock(project.bpm, project.swing);
    this.ctx = null;
    this.master = null;
    this.timer = null;
    this.playing = false;
    this.onStep = null;
    this.onStop = null;
  }

  get context() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.project.master;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  setMaster(value) {
    this.project.master = value;
    if (this.master) this.master.gain.value = value;
  }

  setTempo(bpm, swing) {
    this.project.bpm = bpm;
    this.project.swing = swing;
    this.clock.setTempo(bpm, swing);
    if (this.playing && this.ctx) this.clock.rebase(this.ctx.currentTime);
  }

  setPattern(index) {
    this.patternIndex = index;
  }

  start() {
    if (this.playing) return;
    const ctx = this.context;
    if (ctx.state === 'suspended') ctx.resume();
    this.playing = true;
    this.clock.reset(ctx.currentTime + START_DELAY);
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    if (this.onStop) this.onStop();
  }

  toggle() {
    if (this.playing) this.stop();
    else this.start();
    return this.playing;
  }

  // The browser timer is only a wake-up call. Everything up to 100 ms ahead is
  // placed on the audio clock now, which is what keeps the beat steady even
  // when the page is busy.
  tick() {
    if (!this.playing) return;
    const ctx = this.context;
    while (shouldSchedule(this.clock.peek(), ctx.currentTime)) {
      const step = this.clock.step;
      const time = this.clock.advance();
      this.scheduleStep(step, time, ctx, this.master);
      if (this.onStep) this.onStep(step, time);
    }
  }

  scheduleStep(step, time, ctx, destination, pattern = null) {
    const rows = pattern || this.project.patterns[this.patternIndex];
    for (let trackIndex = 0; trackIndex < TRACKS.length; trackIndex++) {
      if (!rows[trackIndex][step]) continue;
      const track = TRACKS[trackIndex];
      const settings = this.project.mixer[track.id];
      if (settings.mute) continue;
      VOICES[track.id](ctx, destination, time, settings.level);
    }
  }

  preview(trackId) {
    const ctx = this.context;
    if (ctx.state === 'suspended') ctx.resume();
    const settings = this.project.mixer[trackId];
    VOICES[trackId](ctx, this.master, ctx.currentTime + 0.01, settings.level);
  }

  // Renders the current pattern once, offline, and returns a wav file.
  async renderPatternWav(patternIndex = this.patternIndex) {
    const rate = 44100;
    const duration = loopDuration(this.project.bpm);
    const frames = Math.ceil((duration + START_DELAY + TAIL_SECONDS) * rate);
    const offline = new OfflineAudioContext(2, frames, rate);
    const master = offline.createGain();
    master.gain.value = this.project.master;
    master.connect(offline.destination);

    const rows = this.project.patterns[patternIndex];
    const times = stepTimes(START_DELAY, 16, this.project.bpm, this.project.swing);
    for (let step = 0; step < 16; step++) {
      for (let trackIndex = 0; trackIndex < TRACKS.length; trackIndex++) {
        if (!rows[trackIndex][step]) continue;
        const track = TRACKS[trackIndex];
        const settings = this.project.mixer[track.id];
        if (settings.mute) continue;
        VOICES[track.id](offline, master, times[step], settings.level);
      }
    }

    const rendered = await offline.startRendering();
    const channels = [];
    for (let channel = 0; channel < rendered.numberOfChannels; channel++) {
      channels.push(Array.from(rendered.getChannelData(channel)));
    }
    normalise(channels);
    return encodeWav(channels, rate);
  }
}

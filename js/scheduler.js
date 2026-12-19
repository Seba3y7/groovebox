// The timing side of the drum machine. It is kept away from the Web Audio code
// so the maths can be tested in node.

export const STEPS_PER_BEAT = 4;
export const LOOKAHEAD_SECONDS = 0.1;
export const TICK_MS = 25;

export function stepDuration(bpm) {
  return 60 / bpm / STEPS_PER_BEAT;
}

// Swing pushes every second sixteenth a little later. A swing of 0.15 delays
// the off-beats by 15% of a step, which is the usual light shuffle.
export function swingOffset(stepIndex, duration, swing) {
  return stepIndex % 2 === 1 ? duration * swing : 0;
}

export function stepTime(startTime, stepIndex, bpm, swing) {
  const duration = stepDuration(bpm);
  return startTime + stepIndex * duration + swingOffset(stepIndex, duration, swing);
}

// The times of `count` steps starting at `startTime`. Used by the offline
// renderer, which has to place every sound before the render starts.
export function stepTimes(startTime, count, bpm, swing) {
  const times = [];
  for (let i = 0; i < count; i++) times.push(stepTime(startTime, i, bpm, swing));
  return times;
}

// How long one pass over a pattern lasts, swing included.
export function loopDuration(bpm) {
  return stepDuration(bpm) * 16;
}

// A small clock for the live playback loop. The audio clock is the only thing
// that counts: the timer that wakes us up is allowed to be late, and the step
// times are still exact because they are calculated from the start time.
export class Clock {
  constructor(bpm, swing) {
    this.setTempo(bpm, swing);
    this.step = 0;
    this.startTime = 0;
  }

  setTempo(bpm, swing) {
    this.bpm = bpm;
    this.swing = swing;
  }

  reset(startTime) {
    this.startTime = startTime;
    this.step = 0;
  }

  // The time of the step that is waiting to be scheduled.
  peek() {
    return stepTime(this.startTime, this.step, this.bpm, this.swing);
  }

  advance() {
    const scheduled = this.peek();
    this.step += 1;
    if (this.step === 16) {
      // The next pass starts one whole loop later, so the times keep moving
      // forward instead of going back to where the loop began.
      this.step = 0;
      this.startTime += loopDuration(this.bpm);
    }
    return scheduled;
  }

  // After a tempo change in the middle of a loop the step times have to be
  // rebuilt, otherwise the next step would land in the past or far ahead.
  rebase(now) {
    this.startTime = now - this.step * stepDuration(this.bpm);
  }
}

export function shouldSchedule(stepAt, now) {
  return stepAt < now + LOOKAHEAD_SECONDS;
}

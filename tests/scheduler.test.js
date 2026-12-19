import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepDuration,
  swingOffset,
  stepTime,
  stepTimes,
  loopDuration,
  Clock,
  shouldSchedule,
} from '../js/scheduler.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' is not close to ' + b);

test('a sixteenth at 120 BPM lasts 0.125 s', () => {
  close(stepDuration(120), 0.125);
  close(stepDuration(60), 0.25);
  close(stepDuration(100), 0.15);
});

test('swing only moves the odd steps', () => {
  close(swingOffset(0, 0.125, 0.2), 0);
  close(swingOffset(1, 0.125, 0.2), 0.025);
  close(swingOffset(2, 0.125, 0.2), 0);
  close(swingOffset(1, 0.125, 0), 0);
});

test('step times are worked out from the start time, so they never drift', () => {
  const times = stepTimes(10, 5, 120, 0);
  close(times[0], 10);
  close(times[1], 10.125);
  close(times[4], 10.5);

  const swung = stepTimes(0, 4, 120, 0.3);
  close(swung[1], 0.125 + 0.0375);
  close(swung[2], 0.25);
  close(stepTime(0, 15, 120, 0.3), 15 * 0.125 + 0.0375);
});

test('one loop is sixteen steps long, swing or not', () => {
  close(loopDuration(120), 2);
  close(loopDuration(100), 2.4);
  const last = stepTimes(0, 16, 120, 0.4)[15];
  assert.ok(last < loopDuration(120));
});

test('the clock walks the sixteen steps and wraps around', () => {
  const clock = new Clock(120, 0);
  clock.reset(1);
  const seen = [];
  for (let i = 0; i < 17; i++) {
    seen.push(clock.advance());
  }
  close(seen[0], 1);
  close(seen[15], 1 + 15 * 0.125);
  close(seen[16], 1 + 16 * 0.125);
  assert.equal(clock.step, 1);
});

test('rebase keeps the next step in the future after a tempo change', () => {
  const clock = new Clock(120, 0);
  clock.reset(0);
  for (let i = 0; i < 8; i++) clock.advance();
  clock.setTempo(60, 0);
  clock.rebase(1.0);
  close(clock.peek(), 1.0);
  const next = clock.advance();
  close(next, 1.0);
  close(clock.peek(), 1.25);
});

test('a step is scheduled as soon as it is inside the lookahead window', () => {
  assert.equal(shouldSchedule(10.05, 10), true);
  assert.equal(shouldSchedule(10.2, 10), false);
  assert.equal(shouldSchedule(9.9, 10), true);
});

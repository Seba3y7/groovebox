import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRACKS,
  STEPS,
  PATTERN_COUNT,
  createProject,
  toggleStep,
  clearPattern,
  copyPattern,
  countHits,
  loadDemo,
  parseProject,
  serialize,
} from '../js/pattern.js';

test('a new project has four empty patterns and a mixer for every track', () => {
  const project = createProject();
  assert.equal(project.patterns.length, PATTERN_COUNT);
  assert.equal(project.patterns[0].length, TRACKS.length);
  assert.equal(project.patterns[0][0].length, STEPS);
  assert.equal(countHits(project.patterns[0]), 0);
  assert.equal(project.mixer.kick.level, 0.8);
  assert.equal(project.mixer.snare.mute, false);
});

test('toggleStep flips one step and leaves the rest alone', () => {
  const project = createProject();
  assert.equal(toggleStep(project, 0, 2, 5), true);
  assert.equal(project.patterns[0][2][5], true);
  assert.equal(countHits(project.patterns[0]), 1);
  assert.equal(toggleStep(project, 0, 2, 5), false);
  assert.equal(countHits(project.patterns[0]), 0);
  assert.equal(project.patterns[1][2][5], false);
});

test('copyPattern makes a real copy, not another reference', () => {
  const project = loadDemo(createProject());
  copyPattern(project, 0, 2);
  assert.deepEqual(project.patterns[2], project.patterns[0]);
  toggleStep(project, 2, 0, 1);
  assert.equal(project.patterns[0][0][1], false);
});

test('clearPattern empties only the pattern it is given', () => {
  const project = loadDemo(createProject());
  const before = countHits(project.patterns[0]);
  assert.ok(before > 0);
  clearPattern(project, 0);
  assert.equal(countHits(project.patterns[0]), 0);
  assert.equal(project.patterns[1].length, TRACKS.length);
});

test('the demo beat keeps the kick on the four corners', () => {
  const project = loadDemo(createProject());
  const kick = project.patterns[0][0];
  assert.deepEqual(
    kick.map((on, step) => (on ? step : null)).filter((step) => step !== null),
    [0, 4, 8, 12],
  );
  assert.equal(project.patterns[1][0].every((on) => on === false), true);
});

test('a project survives a save and a load unchanged', () => {
  const project = loadDemo(createProject());
  project.bpm = 128;
  project.swing = 0.22;
  project.mixer.tom.mute = true;
  project.mixer.tom.level = 0.4;
  const copy = parseProject(serialize(project));
  assert.deepEqual(copy, project);
});

test('a loaded project is cleaned up instead of trusted', () => {
  const copy = parseProject(JSON.stringify({
    bpm: 900,
    swing: -1,
    master: 'loud',
    mixer: { kick: { mute: 1, level: 5 } },
    patterns: [[[true, 'yes', 1]], 'nonsense'],
  }));
  assert.equal(copy.bpm, 220);
  assert.equal(copy.swing, 0);
  assert.equal(copy.master, 0.8);
  assert.equal(copy.mixer.kick.mute, true);
  assert.equal(copy.mixer.kick.level, 1);
  assert.equal(copy.patterns[0][0][0], true);
  assert.equal(copy.patterns[0][0][1], false);
  assert.equal(copy.patterns[1][0][0], false);
});

test('bad files are refused with a message', () => {
  assert.throws(() => parseProject('not json'), /valid JSON/);
  assert.throws(() => parseProject('[]'), /does not contain a project/);
  assert.throws(() => parseProject('{"bpm": 100}'), /no patterns/);
});

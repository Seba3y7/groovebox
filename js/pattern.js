// The project data: four patterns of 16 steps for six tracks, plus the tempo,
// the swing and the mixer settings. Everything here is plain data and pure
// functions, so the tests can run in node without a browser.

export const TRACKS = [
  { id: 'kick', name: 'Kick', key: 'q' },
  { id: 'snare', name: 'Snare', key: 'w' },
  { id: 'hat', name: 'Closed hat', key: 'e' },
  { id: 'openhat', name: 'Open hat', key: 'r' },
  { id: 'clap', name: 'Clap', key: 't' },
  { id: 'tom', name: 'Tom', key: 'y' },
];

export const STEPS = 16;
export const PATTERN_COUNT = 4;
export const PATTERN_NAMES = ['A', 'B', 'C', 'D'];
export const MIN_BPM = 40;
export const MAX_BPM = 220;

export function createPattern() {
  return TRACKS.map(() => new Array(STEPS).fill(false));
}

export function createMixer() {
  const mixer = {};
  for (const track of TRACKS) {
    mixer[track.id] = { mute: false, level: 0.8 };
  }
  return mixer;
}

export function createProject() {
  return {
    version: 1,
    bpm: 100,
    swing: 0.1,
    master: 0.8,
    mixer: createMixer(),
    patterns: Array.from({ length: PATTERN_COUNT }, createPattern),
  };
}

export function toggleStep(project, patternIndex, trackIndex, step) {
  const row = project.patterns[patternIndex][trackIndex];
  row[step] = !row[step];
  return row[step];
}

export function clearPattern(project, patternIndex) {
  project.patterns[patternIndex] = createPattern();
}

export function copyPattern(project, from, to) {
  project.patterns[to] = project.patterns[from].map((row) => row.slice());
}

export function countHits(pattern) {
  return pattern.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
}

export function isPatternEmpty(pattern) {
  return countHits(pattern) === 0;
}

// A short starting beat so the page does not open on a silent grid.
export function loadDemo(project) {
  const demo = {
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    openhat: [6, 14],
    clap: [12],
    tom: [15],
  };
  for (let trackIndex = 0; trackIndex < TRACKS.length; trackIndex++) {
    const steps = demo[TRACKS[trackIndex].id] || [];
    for (const step of steps) {
      project.patterns[0][trackIndex][step] = true;
    }
  }
  return project;
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Turns anything that looks roughly like a project into a valid one, or throws
// with a message that says what is wrong. Used for the JSON import and for
// whatever was left in localStorage.
export function parseProject(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('That file does not contain a project.');
  }
  if (!Array.isArray(raw.patterns) || raw.patterns.length === 0) {
    throw new Error('The project has no patterns.');
  }

  const project = createProject();
  project.bpm = Math.round(clampNumber(raw.bpm, MIN_BPM, MAX_BPM, 100));
  project.swing = clampNumber(raw.swing, 0, 0.5, 0);
  project.master = clampNumber(raw.master, 0, 1, 0.8);

  if (raw.mixer && typeof raw.mixer === 'object') {
    for (const track of TRACKS) {
      const saved = raw.mixer[track.id];
      if (!saved || typeof saved !== 'object') continue;
      project.mixer[track.id].mute = Boolean(saved.mute);
      project.mixer[track.id].level = clampNumber(saved.level, 0, 1, 0.8);
    }
  }

  for (let p = 0; p < PATTERN_COUNT; p++) {
    const source = raw.patterns[p];
    if (!Array.isArray(source)) continue;
    for (let t = 0; t < TRACKS.length; t++) {
      const row = source[t];
      if (!Array.isArray(row)) continue;
      for (let s = 0; s < STEPS; s++) {
        project.patterns[p][t][s] = row[s] === true;
      }
    }
  }
  return project;
}

export function serialize(project) {
  return JSON.stringify(project, null, 2);
}

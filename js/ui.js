// Builds the grid, wires the controls and keeps the page and the project data
// in step. All the music lives in the other files.

import {
  TRACKS,
  STEPS,
  PATTERN_NAMES,
  PATTERN_COUNT,
  createProject,
  parseProject,
  serialize,
  toggleStep,
  clearPattern,
  copyPattern,
  loadDemo,
  countHits,
} from './pattern.js';
import { Engine } from './audio-engine.js';

const STORAGE_KEY = 'groovebox.project.v1';

const state = {
  project: loadSavedProject(),
  patternIndex: 0,
  engine: null,
  playheadTimers: [],
};

function loadSavedProject() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return parseProject(saved);
  } catch (error) {
    // A broken save is not worth stopping for: fall back to the demo beat.
  }
  return loadDemo(createProject());
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(state.project));
  } catch (error) {
    // Private mode can refuse to save. The machine still works.
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setStatus(message) {
  document.getElementById('status').textContent = message;
}

// ---- the grid ------------------------------------------------------------

function buildGrid() {
  const sequencer = document.getElementById('sequencer');
  sequencer.innerHTML = '';
  const ruler = el('div', 'row ruler');
  ruler.append(el('span', 'name'), el('span', 'mute'), el('span', 'level'));
  const rulerSteps = el('div', 'steps');
  for (let step = 0; step < STEPS; step++) {
    const tick = el('span', 'tick', String(step + 1));
    if (step % 4 === 0) tick.classList.add('accent');
    rulerSteps.append(tick);
  }
  ruler.append(rulerSteps);
  sequencer.append(ruler);

  TRACKS.forEach((track, trackIndex) => {
    const row = el('div', 'row');
    row.dataset.track = track.id;

    const name = el('button', 'name', track.name);
    name.type = 'button';
    name.title = 'Play this sound';
    name.addEventListener('click', () => {
      ensureEngine().preview(track.id);
    });

    const mute = el('button', 'mute', 'M');
    mute.type = 'button';
    mute.title = 'Mute ' + track.name;
    mute.setAttribute('aria-pressed', String(state.project.mixer[track.id].mute));
    mute.addEventListener('click', () => {
      const settings = state.project.mixer[track.id];
      settings.mute = !settings.mute;
      mute.setAttribute('aria-pressed', String(settings.mute));
      mute.classList.toggle('on', settings.mute);
      save();
    });

    const level = document.createElement('input');
    level.type = 'range';
    level.className = 'level';
    level.min = '0';
    level.max = '100';
    level.value = String(Math.round(state.project.mixer[track.id].level * 100));
    level.title = track.name + ' volume';
    level.addEventListener('input', () => {
      state.project.mixer[track.id].level = Number(level.value) / 100;
      save();
    });

    const steps = el('div', 'steps');
    for (let step = 0; step < STEPS; step++) {
      const button = el('button', 'step');
      button.type = 'button';
      button.dataset.step = String(step);
      button.dataset.track = track.id;
      if (step % 4 === 0) button.classList.add('accent');
      button.setAttribute('aria-label', track.name + ' step ' + (step + 1));
      button.addEventListener('click', () => {
        const on = toggleStep(state.project, state.patternIndex, trackIndex, step);
        button.classList.toggle('on', on);
        button.setAttribute('aria-pressed', String(on));
        save();
      });
      steps.append(button);
    }

    row.append(name, mute, level, steps);
    sequencer.append(row);
  });

  paintSteps();
}

function paintSteps() {
  const pattern = state.project.patterns[state.patternIndex];
  document.querySelectorAll('.row[data-track]').forEach((row) => {
    const trackIndex = TRACKS.findIndex((track) => track.id === row.dataset.track);
    row.querySelectorAll('.step').forEach((button) => {
      const on = pattern[trackIndex][Number(button.dataset.step)];
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    });
    const mute = row.querySelector('.mute');
    const muted = state.project.mixer[row.dataset.track].mute;
    mute.classList.toggle('on', muted);
    mute.setAttribute('aria-pressed', String(muted));
  });
}

function buildPatternButtons() {
  const container = document.getElementById('patterns');
  container.innerHTML = '';
  PATTERN_NAMES.forEach((label, index) => {
    const button = el('button', 'pattern', label);
    button.type = 'button';
    button.dataset.pattern = String(index);
    button.addEventListener('click', () => selectPattern(index));
    container.append(button);
  });
  paintPatternButtons();
}

function paintPatternButtons() {
  document.querySelectorAll('.pattern').forEach((button) => {
    const index = Number(button.dataset.pattern);
    button.classList.toggle('active', index === state.patternIndex);
    const hits = countHits(state.project.patterns[index]);
    button.title = 'Pattern ' + PATTERN_NAMES[index] + (hits ? ' (' + hits + ' hits)' : ' (empty)');
  });
}

function selectPattern(index) {
  state.patternIndex = index;
  ensureEngine().setPattern(index);
  paintSteps();
  paintPatternButtons();
}

// ---- the playhead --------------------------------------------------------

function clearPlayhead() {
  for (const timer of state.playheadTimers) clearTimeout(timer);
  state.playheadTimers = [];
  document.querySelectorAll('.step.current, .tick.current').forEach((node) => {
    node.classList.remove('current');
  });
}

function markStep(step, time) {
  const ctx = state.engine.context;
  const delay = Math.max(0, (time - ctx.currentTime) * 1000);
  const timer = setTimeout(() => {
    document.querySelectorAll('.step.current, .tick.current').forEach((node) => {
      node.classList.remove('current');
    });
    document.querySelectorAll('.step[data-step="' + step + '"]').forEach((node) => {
      node.classList.add('current');
    });
    const tick = document.querySelectorAll('.tick')[step];
    if (tick) tick.classList.add('current');
  }, delay);
  state.playheadTimers.push(timer);
}

// ---- engine --------------------------------------------------------------

function ensureEngine() {
  if (!state.engine) {
    state.engine = new Engine(state.project);
    state.engine.setPattern(state.patternIndex);
    state.engine.onStep = markStep;
    state.engine.onStop = () => {
      clearPlayhead();
      document.getElementById('play').classList.remove('playing');
      document.getElementById('play').textContent = 'Play';
    };
  }
  return state.engine;
}

function togglePlay() {
  const engine = ensureEngine();
  const playing = engine.toggle();
  const button = document.getElementById('play');
  button.textContent = playing ? 'Stop' : 'Play';
  button.classList.toggle('playing', playing);
  if (playing) {
    clearPlayhead();
    setStatus('Playing pattern ' + PATTERN_NAMES[state.patternIndex] + ' at ' + state.project.bpm + ' BPM.');
  } else {
    setStatus('Stopped.');
  }
}

// ---- files ---------------------------------------------------------------

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function exportWav() {
  const button = document.getElementById('export-wav');
  button.disabled = true;
  setStatus('Rendering the loop...');
  try {
    const buffer = await ensureEngine().renderPatternWav(state.patternIndex);
    const name = 'groovebox-pattern-' + PATTERN_NAMES[state.patternIndex] + '-' + state.project.bpm + 'bpm.wav';
    download(new Blob([buffer], { type: 'audio/wav' }), name);
    setStatus('WAV downloaded: ' + name);
  } catch (error) {
    setStatus('The render failed: ' + error.message);
  } finally {
    button.disabled = false;
  }
}

function exportProject() {
  const blob = new Blob([serialize(state.project)], { type: 'application/json' });
  download(blob, 'groovebox-project.json');
  setStatus('Project saved as JSON.');
}

function importProject(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      state.project = parseProject(String(reader.result));
      if (state.engine) {
        state.engine.project = state.project;
        state.engine.setTempo(state.project.bpm, state.project.swing);
        state.engine.setMaster(state.project.master);
      }
      state.patternIndex = 0;
      syncControls();
      buildGrid();
      paintPatternButtons();
      save();
      setStatus('Loaded ' + file.name + '.');
    } catch (error) {
      setStatus('Could not load that file: ' + error.message);
    }
  };
  reader.readAsText(file);
}

function syncControls() {
  document.getElementById('bpm').value = String(state.project.bpm);
  document.getElementById('swing').value = String(Math.round(state.project.swing * 100));
  document.getElementById('swing-value').textContent = Math.round(state.project.swing * 100) + '%';
  document.getElementById('master').value = String(Math.round(state.project.master * 100));
}

// ---- wiring --------------------------------------------------------------

function wire() {
  document.getElementById('play').addEventListener('click', togglePlay);

  const bpm = document.getElementById('bpm');
  bpm.addEventListener('change', () => {
    const value = Math.min(220, Math.max(40, Math.round(Number(bpm.value) || 100)));
    bpm.value = String(value);
    ensureEngine().setTempo(value, state.project.swing);
    save();
    setStatus('Tempo ' + value + ' BPM.');
  });

  const swing = document.getElementById('swing');
  swing.addEventListener('input', () => {
    const amount = Number(swing.value) / 100;
    document.getElementById('swing-value').textContent = Math.round(amount * 100) + '%';
    ensureEngine().setTempo(state.project.bpm, amount);
    save();
  });

  const master = document.getElementById('master');
  master.addEventListener('input', () => {
    ensureEngine().setMaster(Number(master.value) / 100);
    save();
  });

  document.getElementById('clear').addEventListener('click', () => {
    clearPattern(state.project, state.patternIndex);
    paintSteps();
    paintPatternButtons();
    save();
    setStatus('Pattern ' + PATTERN_NAMES[state.patternIndex] + ' cleared.');
  });

  document.getElementById('copy').addEventListener('click', () => {
    const target = (state.patternIndex + 1) % PATTERN_COUNT;
    copyPattern(state.project, state.patternIndex, target);
    save();
    selectPattern(target);
    setStatus('Copied to pattern ' + PATTERN_NAMES[target] + '.');
  });

  document.getElementById('export-wav').addEventListener('click', exportWav);
  document.getElementById('export-json').addEventListener('click', exportProject);
  document.getElementById('import-json').addEventListener('click', () => {
    document.getElementById('file').click();
  });
  document.getElementById('file').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) importProject(file);
    event.target.value = '';
  });

  document.addEventListener('keydown', (event) => {
    const typing = event.target instanceof HTMLElement
      && (event.target.tagName === 'INPUT' || event.target.isContentEditable);
    if (typing) return;
    if (event.code === 'Space') {
      event.preventDefault();
      togglePlay();
      return;
    }
    if (event.key >= '1' && event.key <= String(PATTERN_COUNT)) {
      selectPattern(Number(event.key) - 1);
      return;
    }
    const track = TRACKS.find((item) => item.key === event.key.toLowerCase());
    if (track) ensureEngine().preview(track.id);
  });
}

buildGrid();
buildPatternButtons();
syncControls();
wire();
setStatus('Space plays and stops. 1 to 4 switch patterns.');

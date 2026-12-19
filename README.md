# groovebox

A drum machine that runs in the browser. Four patterns of sixteen steps, six drum sounds, a tempo and a swing control, and a button that renders the loop you made into a `.wav` file.

There are no samples and no audio files in the project: every kick, snare and hat is built from oscillators and noise with the Web Audio API at the moment it plays.

Live version: https://seba3y7.github.io/groovebox/

## How to run it

Open the live link above, or run it locally:

```
python3 -m http.server 8000
```

then open http://localhost:8000. It has to be a local server and not a double click on `index.html`, because the code is split into ES modules and the browser refuses to load those from a file.

Press Play, then click the squares. Space starts and stops, keys 1 to 4 switch patterns, and Q W E R T Y play the six sounds so you can hear one on its own.

## What it does

- **Four patterns (A to D).** Copy a pattern to the next slot, change a few steps, and you have a second part. Patterns switch while the beat is running.
- **Six sounds.** Kick, snare, closed hat, open hat, clap and tom, each with its own mute button and volume.
- **Tempo and swing.** 40 to 220 BPM. Swing delays every second sixteenth, which is the difference between a straight beat and a shuffle.
- **Export to WAV.** Renders the current pattern once, offline, normalises the peak and downloads it as a 16-bit stereo file.
- **Save and load.** The project is saved in `localStorage` as you work. "Save project" downloads the same data as JSON and "Load project" reads it back.
- **Keyboard.** Space, 1 to 4, and the six sound keys.

## What each file does

- `index.html` and `css/style.css`: the page, the transport and the grid.
- `js/pattern.js`: the project data. The four patterns, the mixer, the tempo, and the code that checks a project loaded from a file instead of trusting it.
- `js/scheduler.js`: the timing. Step length, swing offsets, and a small clock that works out the time of each step from the start time instead of adding up intervals.
- `js/synth.js`: the six drum voices. Each one is a few nodes: an oscillator or a noise buffer, a filter, and an envelope.
- `js/audio-engine.js`: connects the clock to the Web Audio graph, schedules the steps, and renders the offline version for the WAV export.
- `js/wav.js`: writes the WAV header and the samples by hand.
- `js/ui.js`: builds the grid, wires the buttons, the keyboard and the file loading.

## Tests

```
npm test
```

or `node --test tests/*.test.js` if you do not want to use npm. The 21 tests cover the project data and its import checks, the step timing with and without swing, the clock wrapping round the loop, and the WAV header and sample conversion. They run in node, so the browser code has to be split so that the parts worth testing do not need a browser.

## Some notes

- The timer that wakes the scheduler up is a normal `setInterval` every 25 ms, and it is allowed to be late. The steps it schedules are placed on the audio clock 100 ms ahead, worked out from the loop's start time, so a late timer does not move the beat. That is the usual way to do this: the timer is a reminder, the audio clock is the truth.
- Changing the tempo in the middle of a loop recalculates where the loop started, otherwise the next step would land in the past.
- The WAV export uses `OfflineAudioContext`, so it renders faster than real time and it does not depend on the speakers.
- Nothing is uploaded anywhere. Everything stays in the browser.
- The sounds are synthesised, not sampled, so they are not going to sound like a real 808. Tuning them means editing the numbers in `synth.js`.

## What I learned

- A drum machine is mostly a timing problem. The sounds were the easy part; keeping sixteen steps in time when the page is doing something else was the part that needed thinking.
- Swing is just a delay on the off-beats, but it changes the feel of a pattern completely.
- Writing the WAV header by hand made the format make sense: 44 bytes, then the samples interleaved left and right.
- Splitting the code so the timing and the data can be tested in node, without a browser or a sound card, caught two real bugs: the clock went back to the start of the loop instead of moving forward, and an imported file that was not an object was accepted.

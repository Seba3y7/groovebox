import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, floatToInt16, peakOf, normalise } from '../js/wav.js';

const ascii = (view, offset, length) => {
  let text = '';
  for (let i = 0; i < length; i++) text += String.fromCharCode(view.getUint8(offset + i));
  return text;
};

test('the header is a valid 44 byte PCM header', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1]);
  const right = new Float32Array([0, -0.5, 0.5, -1]);
  const buffer = encodeWav([left, right], 44100);
  const view = new DataView(buffer);

  assert.equal(buffer.byteLength, 44 + 4 * 2 * 2);
  assert.equal(ascii(view, 0, 4), 'RIFF');
  assert.equal(view.getUint32(4, true), 36 + 16);
  assert.equal(ascii(view, 8, 4), 'WAVE');
  assert.equal(ascii(view, 12, 4), 'fmt ');
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), 44100);
  assert.equal(view.getUint32(28, true), 44100 * 4);
  assert.equal(view.getUint16(32, true), 4);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(ascii(view, 36, 4), 'data');
  assert.equal(view.getUint32(40, true), 16);
});

test('samples are interleaved left then right', () => {
  const buffer = encodeWav([new Float32Array([0.5, 0]), new Float32Array([-0.5, 0])], 8000);
  const view = new DataView(buffer);
  assert.equal(view.getInt16(44, true), floatToInt16(0.5));
  assert.equal(view.getInt16(46, true), floatToInt16(-0.5));
  assert.equal(view.getInt16(48, true), 0);
  assert.equal(view.getInt16(50, true), 0);
});

test('loud samples are clamped instead of wrapping round', () => {
  assert.equal(floatToInt16(2), 32767);
  assert.equal(floatToInt16(-2), -32768);
  assert.equal(floatToInt16(0), 0);
  assert.equal(floatToInt16(0.5), 16384);
  assert.equal(floatToInt16(-0.5), -16384);
});

test('a quiet render is lifted to a sensible peak', () => {
  const channels = [new Float32Array([0.1, -0.2, 0.05]), new Float32Array([0, 0, 0])];
  assert.ok(Math.abs(peakOf(channels) - 0.2) < 1e-6);
  normalise(channels, 0.8);
  assert.ok(Math.abs(peakOf(channels) - 0.8) < 1e-6);
  assert.ok(Math.abs(channels[0][0] - 0.4) < 1e-6);
});

test('silence is left alone', () => {
  const channels = [new Float32Array([0, 0, 0])];
  normalise(channels);
  assert.equal(peakOf(channels), 0);
});

test('an empty channel list is an error', () => {
  assert.throws(() => encodeWav([], 44100), /no audio/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { subscribe, showStatus } from '../src/status.js';

test('showStatus sends the text to each subscriber', () => {
  const first = [];
  const second = [];
  const stopFirst = subscribe((text) => first.push(text));
  const stopSecond = subscribe((text) => second.push(text));

  showStatus('Logged out.');

  assert.deepEqual(first, ['Logged out.']);
  assert.deepEqual(second, ['Logged out.']);
  stopFirst();
  stopSecond();
});

test('a stopped subscriber gets no more text', () => {
  const received = [];
  const stop = subscribe((text) => received.push(text));
  stop();

  showStatus('Hello');

  assert.deepEqual(received, []);
});

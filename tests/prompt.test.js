import test from 'node:test';
import assert from 'node:assert/strict';
import { promptForDate, PROMPTS, DEFAULT_PROMPT } from '../src/prompt/prompt.js';


test('promptForDate: the same day gives the same prompt', () => {
  const morning = new Date('2026-12-02T01:00:00Z');
  const evening = new Date('2026-12-02T23:00:00Z');
  assert.equal(promptForDate(morning), promptForDate(evening));
});

test('promptForDate: the next day gives the next prompt', () => {
  const list = ['a', 'b', 'c'];
  const today = promptForDate(new Date('2026-12-02T12:00:00Z'), list);
  const tomorrow = promptForDate(new Date('2026-12-03T12:00:00Z'), list);
  assert.equal(list.indexOf(tomorrow), (list.indexOf(today) + 1) % list.length);
});

test('promptForDate: always gives a prompt from the list', () => {
  assert.ok(PROMPTS.includes(promptForDate(new Date())));
});

test('promptForDate: an empty list gives the default prompt', () => {
  assert.equal(promptForDate(new Date(), []), DEFAULT_PROMPT);
});
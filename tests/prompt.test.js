import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPrompt, titleForPrompt, UNNAMED_TITLE } from '../src/prompt/prompt.js';

test('something', async () =>  {
  globalThis.fetch = async() => Response.json({ theme: "Storm" });
  assert.equal(await loadPrompt(), "Storm");
});

test('throws when the backend returns an error status', async () => {
  globalThis.fetch = async () => new Response('Not found', { status: 404 });
  await assert.rejects(loadPrompt(), /HTTP 404/);
});

test('throws when the response has no theme', async () => {
  globalThis.fetch = async () => Response.json({});
  await assert.rejects(loadPrompt(), "malformed or empty theme");
});

test('a new drawing is named after the prompt', () => {
  assert.equal(titleForPrompt(UNNAMED_TITLE, 'Storm'), 'Storm');
});

test('a blank name becomes the prompt', () => {
  assert.equal(titleForPrompt('', 'Storm'), 'Storm');
  assert.equal(titleForPrompt('   ', 'Storm'), 'Storm');
});

test('a name the user typed stays', () => {
  assert.equal(titleForPrompt('My cat', 'Storm'), 'My cat');
});

test('the name of a drawing from an earlier prompt stays', () => {
  assert.equal(titleForPrompt('Seaside', 'Storm'), 'Seaside');
});

test('the name stays when there is no prompt', () => {
  assert.equal(titleForPrompt(UNNAMED_TITLE, ''), UNNAMED_TITLE);
  assert.equal(titleForPrompt(UNNAMED_TITLE, undefined), UNNAMED_TITLE);
});

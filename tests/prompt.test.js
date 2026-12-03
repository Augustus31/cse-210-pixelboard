import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPrompt } from '../src/prompt/prompt.js';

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

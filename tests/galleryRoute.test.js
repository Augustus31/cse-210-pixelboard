import test from 'node:test';
import assert from 'node:assert/strict';
import { GALLERY_HASH, viewFor } from '../src/gallery/route.js';

test('the gallery hash is #gallery', () => {
  assert.equal(GALLERY_HASH, '#gallery');
});

test('#gallery shows the gallery when the user is logged in', () => {
  assert.equal(viewFor({ hash: '#gallery', loggedIn: true }), 'gallery');
});

test('#gallery shows the editor when the user is logged out', () => {
  assert.equal(viewFor({ hash: '#gallery', loggedIn: false }), 'editor');
});

test('any other hash shows the editor', () => {
  for (const hash of ['', '#', '#other', '#gallery/2', '#Gallery']) {
    assert.equal(viewFor({ hash, loggedIn: true }), 'editor', hash);
  }
});

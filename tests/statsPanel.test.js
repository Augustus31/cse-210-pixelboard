import test, { describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers';
import {
  createStatsPanel,
  EMPTY_VALUE,
  LOADING_VALUE,
  LOGGED_OUT_MESSAGE,
  ERROR_MESSAGE,
} from '../src/stats/UI/statsPanelUI.js';

const USER = { did: 'did:plc:alice', handle: 'alice.bsky.social' };

/** A stand-in for a DOM element. Node has no DOM, so the tests use this. */
class FakeElement {
  constructor() {
    this.textContent = '';
  }
}

/** A promise with its resolve and reject functions, so a test decides when it settles. */
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

/** Waits until all the promise callbacks that are ready have run. */
function flush() {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

let winsValue;
let likesValue;
let message;
let eventTarget;
let auth;
let wins;
let likes;
let winsCalls;
let likesCalls;

function getWins(did) {
  winsCalls.push(did);
  return wins.promise;
}

function getLikes(did) {
  likesCalls.push(did);
  return likes.promise;
}

function startPanel(options = {}) {
  const defaults = { winsValue, likesValue, message, eventTarget, initAuth, getWins, getLikes };
  createStatsPanel({ ...defaults, ...options });
}

function initAuth() {
  return auth.promise;
}

async function logIn(user = USER) {
  auth.resolve(user);
  await flush();
}

function assertShown(expectedWins, expectedLikes, expectedMessage) {
  assert.equal(winsValue.textContent, expectedWins, 'wins');
  assert.equal(likesValue.textContent, expectedLikes, 'likes');
  assert.equal(message.textContent, expectedMessage, 'message');
}

beforeEach(() => {
  winsValue = new FakeElement();
  likesValue = new FakeElement();
  message = new FakeElement();
  eventTarget = new EventTarget();
  auth = deferred();
  wins = deferred();
  likes = deferred();
  winsCalls = [];
  likesCalls = [];
});

describe('createStatsPanel before the login check finishes', () => {
  test('shows empty values and no message', () => {
    startPanel();
    assertShown(EMPTY_VALUE, EMPTY_VALUE, '');
  });

  test('does not ask for the stats', () => {
    startPanel();
    assert.deepEqual(winsCalls, []);
    assert.deepEqual(likesCalls, []);
  });
});

describe('createStatsPanel when no user is logged in', () => {
  test('shows empty values and asks the user to log in', async () => {
    startPanel();
    await logIn(null);
    assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
  });

  test('does not ask for the stats', async () => {
    startPanel();
    await logIn(null);
    assert.deepEqual(winsCalls, []);
    assert.deepEqual(likesCalls, []);
  });

  test('a failed login check shows the logged-out view', async () => {
    startPanel();
    auth.reject(new Error('network down'));
    await flush();
    assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    assert.deepEqual(winsCalls, []);
  });
});

describe('createStatsPanel when a user is logged in', () => {
  test('asks each callback one time with the DID of the user', async () => {
    startPanel();
    await logIn();
    assert.deepEqual(winsCalls, ['did:plc:alice']);
    assert.deepEqual(likesCalls, ['did:plc:alice']);
  });

  test('shows the loading value until the stats arrive', async () => {
    startPanel();
    await logIn();
    assertShown(LOADING_VALUE, LOADING_VALUE, '');
  });

  test('shows the wins and likes when they arrive', async () => {
    startPanel();
    await logIn();
    wins.resolve(3);
    likes.resolve(12);
    await flush();
    assertShown('3', '12', '');
  });

  test('shows each value when it arrives, without waiting for the other', async () => {
    startPanel();
    await logIn();
    likes.resolve(5);
    await flush();
    assertShown(LOADING_VALUE, '5', '');
    wins.resolve(2);
    await flush();
    assertShown('2', '5', '');
  });

  test('shows zero as 0, not as an empty value', async () => {
    startPanel();
    await logIn();
    wins.resolve(0);
    likes.resolve(0);
    await flush();
    assertShown('0', '0', '');
  });

  test('accepts callbacks that give a number directly, not a promise', async () => {
    startPanel({ getWins: () => 4, getLikes: () => 9 });
    await logIn();
    assertShown('4', '9', '');
  });

  test('shows a large number in full', async () => {
    startPanel();
    await logIn();
    wins.resolve(1234567);
    likes.resolve(98765);
    await flush();
    assertShown('1234567', '98765', '');
  });

  test('works for a user without a handle', async () => {
    startPanel();
    await logIn({ did: 'did:plc:bob' });
    assert.deepEqual(winsCalls, ['did:plc:bob']);
    assert.deepEqual(likesCalls, ['did:plc:bob']);
  });
});

describe('createStatsPanel when a callback fails', () => {
  test('a rejected wins callback shows an empty value and the error message', async () => {
    startPanel();
    await logIn();
    wins.reject(new Error('backend down'));
    likes.resolve(7);
    await flush();
    assertShown(EMPTY_VALUE, '7', ERROR_MESSAGE);
  });

  test('a rejected likes callback shows an empty value and the error message', async () => {
    startPanel();
    await logIn();
    wins.resolve(1);
    likes.reject(new Error('backend down'));
    await flush();
    assertShown('1', EMPTY_VALUE, ERROR_MESSAGE);
  });

  test('both callbacks rejected show empty values and the error message', async () => {
    startPanel();
    await logIn();
    wins.reject(new Error('backend down'));
    likes.reject(new Error('backend down'));
    await flush();
    assertShown(EMPTY_VALUE, EMPTY_VALUE, ERROR_MESSAGE);
  });

  test('a callback that throws is a failure, and the other value still shows', async () => {
    const throwWins = () => {
      throw new Error('not ready');
    };
    startPanel({ getWins: throwWins });
    await logIn();
    likes.resolve(6);
    await flush();
    assertShown(EMPTY_VALUE, '6', ERROR_MESSAGE);
  });

  test('the error message stays when the other value arrives after the failure', async () => {
    startPanel();
    await logIn();
    wins.reject(new Error('backend down'));
    await flush();
    likes.resolve(8);
    await flush();
    assertShown(EMPTY_VALUE, '8', ERROR_MESSAGE);
  });
});

describe('createStatsPanel with values that are not a count', () => {
  const badValues = [
    ['a negative number', -1],
    ['a fraction', 2.5],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['a numeric string', '5'],
    ['null', null],
    ['undefined', undefined],
    ['an object', { wins: 3 }],
  ];

  for (const [name, value] of badValues) {
    test(`${name} shows an empty value and the error message`, async () => {
      startPanel();
      await logIn();
      wins.resolve(value);
      likes.resolve(4);
      await flush();
      assertShown(EMPTY_VALUE, '4', ERROR_MESSAGE);
    });
  }
});

describe('createStatsPanel when a callback is not given yet', () => {
  test('a missing wins callback shows an empty wins value without an error', async () => {
    startPanel({ getWins: undefined });
    await logIn();
    likes.resolve(3);
    await flush();
    assertShown(EMPTY_VALUE, '3', '');
  });

  test('a missing likes callback shows an empty likes value without an error', async () => {
    startPanel({ getLikes: undefined });
    await logIn();
    wins.resolve(2);
    await flush();
    assertShown('2', EMPTY_VALUE, '');
  });
});

describe('createStatsPanel when the user logs out or the session ends', () => {
  for (const eventName of ['auth-ended', 'storage-signed-out']) {
    test(`${eventName} clears the stats and shows the logged-out view`, async () => {
      startPanel();
      await logIn();
      wins.resolve(3);
      likes.resolve(12);
      await flush();
      eventTarget.dispatchEvent(new Event(eventName));
      assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    });

    test(`${eventName} during loading ignores the values that arrive later`, async () => {
      startPanel();
      await logIn();
      eventTarget.dispatchEvent(new Event(eventName));
      wins.resolve(3);
      likes.resolve(12);
      await flush();
      assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    });

    test(`${eventName} during loading ignores a failure that arrives later`, async () => {
      startPanel();
      await logIn();
      eventTarget.dispatchEvent(new Event(eventName));
      wins.reject(new Error('backend down'));
      likes.reject(new Error('backend down'));
      await flush();
      assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    });

    test(`${eventName} clears the error message of a failed load`, async () => {
      startPanel();
      await logIn();
      wins.reject(new Error('backend down'));
      likes.resolve(1);
      await flush();
      eventTarget.dispatchEvent(new Event(eventName));
      assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    });
  }

  test('a second logout event changes nothing and asks for nothing', async () => {
    startPanel();
    await logIn();
    eventTarget.dispatchEvent(new Event('storage-signed-out'));
    eventTarget.dispatchEvent(new Event('auth-ended'));
    await flush();
    assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    assert.equal(winsCalls.length, 1);
    assert.equal(likesCalls.length, 1);
  });

  test('a logout event when no user is logged in keeps the logged-out view', async () => {
    startPanel();
    await logIn(null);
    eventTarget.dispatchEvent(new Event('auth-ended'));
    assertShown(EMPTY_VALUE, EMPTY_VALUE, LOGGED_OUT_MESSAGE);
    assert.deepEqual(winsCalls, []);
  });
});

describe('the stats panel constants', () => {
  test('the empty, loading, and message texts are different and not blank', () => {
    const texts = [EMPTY_VALUE, LOADING_VALUE, LOGGED_OUT_MESSAGE, ERROR_MESSAGE];
    for (const text of texts) {
      assert.equal(typeof text, 'string');
      assert.notEqual(text.trim(), '');
    }
    assert.equal(new Set(texts).size, texts.length);
  });
});

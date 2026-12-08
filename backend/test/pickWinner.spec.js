import { describe, it, expect } from 'vitest';
import { pickWinner } from '../src/lib/cron.js';

const pairing = { one_id: 1, one_did: 'did:plc:alice', two_id: 2, two_did: 'did:plc:bob' };

describe('pickWinner', () => {
  it('picks submission one when it has more votes', () => {
    expect(pickWinner(pairing, 3, 1)).toEqual({
      winnerId: 1, winnerDid: 'did:plc:alice', loserDid: 'did:plc:bob',
    });
  });

  it('picks submission two when it has more votes', () => {
    expect(pickWinner(pairing, 0, 2)).toEqual({
      winnerId: 2, winnerDid: 'did:plc:bob', loserDid: 'did:plc:alice',
    });
  });

  it('returns no winner on a tie', () => {
    expect(pickWinner(pairing, 2, 2)).toEqual({ winnerId: null, winnerDid: null, loserDid: null });
  });
});

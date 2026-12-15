import test from 'node:test';
import assert from 'node:assert/strict';
import { runChecks } from '../scripts/verify-sources.mjs';

test('live source smoke reports all six outages honestly and makes no retries', async () => {
  const calls = [];
  const results = await runChecks({ fetchImpl: async (url) => {
    calls.push(new URL(url).hostname);
    throw new Error('intentional network failure');
  } });
  assert.equal(calls.length, 6);
  assert.equal(new Set(calls).size, 6);
  assert.equal(results.length, 6);
  assert.equal(new Set(results.map(r => r.id)).size, 6);
  assert(results.every(r => r.state === 'not_verified' && r.error.includes('intentional network failure')));
  assert(results.every(r => !('retrievedAt' in r) && !('observations' in r)));
});

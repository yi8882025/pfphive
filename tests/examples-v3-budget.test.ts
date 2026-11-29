import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBudget } from '../scripts/make-examples-v3';

test('unknown/unfinished costs stop new paid submissions', () => {
  assert.throws(() => checkBudget([{}]), /Unresolved/);
  assert.throws(() => checkBudget([{ costUsd: null }]), /Unresolved/);
});
test('stop at 90 cents and reserve 10 cents below the hard dollar cap', () => {
  assert.throws(() => checkBudget([{ costUsd: 0.9 }]), /Budget stop/);
  assert.throws(() => checkBudget([{ costUsd: 1 }]), /Budget stop/);
  assert.equal(checkBudget([{ costUsd: 0.89 }]), 0.89);
});
test('zero-charge failures count as known costs, and actual Standard costs accumulate', () => {
  assert.equal(
    checkBudget([{ costUsd: 0 }, { costUsd: 0.0085 }, { costUsd: 0.03 }]),
    0.0385
  );
});

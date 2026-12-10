import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRIBUTOR_BADGE_THRESHOLDS, getContributorBadge } from '../src/utils/contributorBadge.js';

test('contributor badges reflect active-upload thresholds', () => {
  assert.equal(getContributorBadge(0), '');
  assert.equal(getContributorBadge(CONTRIBUTOR_BADGE_THRESHOLDS.bronze - 1), '');
  assert.equal(getContributorBadge(CONTRIBUTOR_BADGE_THRESHOLDS.bronze), 'Bronze Contributor');
  assert.equal(getContributorBadge(CONTRIBUTOR_BADGE_THRESHOLDS.silver), 'Silver Contributor');
  assert.equal(getContributorBadge(CONTRIBUTOR_BADGE_THRESHOLDS.gold), 'Gold Contributor');
});

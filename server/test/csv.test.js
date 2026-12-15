import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell } from '../src/utils/csv.js';

test('CSV cells escape spreadsheet formulas and quote embedded delimiters', () => {
  assert.equal(escapeCsvCell('=1+1'), '"\'=1+1"');
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), '"\'+SUM(A1:A2)"');
  assert.equal(escapeCsvCell('-1'), '"\'-1"');
  assert.equal(escapeCsvCell('@value'), '"\'@value"');
  assert.equal(escapeCsvCell('Student, "A"'), '"Student, ""A"""');
});

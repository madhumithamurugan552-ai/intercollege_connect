import test from 'node:test';
import assert from 'node:assert/strict';
import { slugifyCompanyName } from '../src/utils/companySlug.js';

test('company slugs are stable and URL-friendly', () => {
  assert.equal(slugifyCompanyName('Tata Consultancy Services'), 'tata-consultancy-services');
  assert.equal(slugifyCompanyName('  Zoho  '), 'zoho');
});

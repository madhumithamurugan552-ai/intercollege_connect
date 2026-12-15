import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldSkipEmailVerification } from '../src/utils/emailVerification.js';

test('email verification is skipped in development only when SMTP is unset', () => {
  assert.equal(shouldSkipEmailVerification({ nodeEnv: 'development' }), true);
  assert.equal(shouldSkipEmailVerification({ nodeEnv: 'production' }), false);
  assert.equal(shouldSkipEmailVerification({ nodeEnv: 'development', smtpHost: 'smtp.example.com' }), false);
  assert.equal(shouldSkipEmailVerification({ nodeEnv: 'development', smtpUser: 'user@example.com' }), false);
  assert.equal(shouldSkipEmailVerification({ nodeEnv: 'development', smtpPassword: 'configured' }), false);
});

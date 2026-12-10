import test from 'node:test';
import assert from 'node:assert/strict';
import { canManageResource } from '../src/middleware/resourceAccess.js';

test('allows a resource owner to manage their upload', async () => {
  assert.equal(canManageResource({ id: 'student-1', role: 'student' }, { uploaderId: 'student-1' }), true);
});

test('blocks a different student from managing an upload', async () => {
  assert.equal(canManageResource({ id: 'student-2', role: 'student' }, { uploaderId: 'student-1' }), false);
});

test('allows admins to manage another user’s upload', async () => {
  assert.equal(canManageResource({ id: 'admin-1', role: 'admin' }, { uploaderId: 'student-1' }), true);
});

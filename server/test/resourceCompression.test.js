import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { compressResource, MAX_COMPRESSED_RESOURCE_SIZE } from '../src/utils/resourceCompression.js';

test('compresses compressible resource contents losslessly', async () => {
  const source = Buffer.from('Operating systems notes\n'.repeat(1000));
  const result = await compressResource(source);

  assert.equal(result.compressed, true);
  assert.ok(result.buffer.length < source.length);
  assert.deepEqual(gunzipSync(result.buffer), source);
});

test('keeps content unchanged when compression would increase its size', async () => {
  const source = Buffer.from([0x00, 0x7f, 0x2a, 0xb3, 0x19]);
  const result = await compressResource(source);

  assert.equal(result.compressed, false);
  assert.strictEqual(result.buffer, source);
});

test('sets the compressed resource storage ceiling to 500 KB', () => {
  assert.equal(MAX_COMPRESSED_RESOURCE_SIZE, 500 * 1024);
});

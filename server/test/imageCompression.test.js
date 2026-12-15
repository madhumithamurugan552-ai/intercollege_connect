import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { compressAvatarImage, MAX_COMPRESSED_IMAGE_SIZE } from '../src/utils/imageCompression.js';

test('sets the compressed image storage ceiling to 100 KB', () => {
  assert.equal(MAX_COMPRESSED_IMAGE_SIZE, 100 * 1024);
});

test('automatically compresses large images down to 100 KB or less', async () => {
  const width = 640;
  const height = 640;
  const rawPixels = crypto.randomBytes(width * height * 3);
  const largePng = await sharp(rawPixels, { raw: { width, height, channels: 3 } }).png().toBuffer();

  assert.ok(largePng.length > MAX_COMPRESSED_IMAGE_SIZE);

  const result = await compressAvatarImage(largePng, 'image/png');
  assert.equal(result.contentType, 'image/webp');
  assert.ok(result.buffer.length <= MAX_COMPRESSED_IMAGE_SIZE, `Expected <= 102400 bytes, got ${result.buffer.length}`);
});

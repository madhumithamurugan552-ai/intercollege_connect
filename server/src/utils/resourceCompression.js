import { constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';

const gzipAsync = promisify(gzip);

export const MAX_COMPRESSED_RESOURCE_SIZE = 500 * 1024;

/**
 * Losslessly compresses a resource buffer with maximum gzip compression when it reduces size.
 */
export async function compressResource(buffer) {
  const compressed = await gzipAsync(buffer, { level: constants.Z_BEST_COMPRESSION });
  return compressed.length < buffer.length
    ? { buffer: compressed, compressed: true }
    : { buffer, compressed: false };
}

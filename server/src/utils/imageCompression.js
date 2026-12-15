import sharp from 'sharp';
import { AppError } from './AppError.js';

export const MAX_COMPRESSED_IMAGE_SIZE = 100 * 1024;

const WEBP_STEPS = [
  { width: 512, quality: 82 },
  { width: 512, quality: 68 },
  { width: 512, quality: 52 },
  { width: 512, quality: 36 },
  { width: 384, quality: 55 },
  { width: 384, quality: 36 },
  { width: 256, quality: 45 },
  { width: 256, quality: 28 },
  { width: 160, quality: 32 },
  { width: 128, quality: 20 }
];

const GIF_STEPS = [
  { width: 512, colours: 256 },
  { width: 384, colours: 128 },
  { width: 256, colours: 64 },
  { width: 192, colours: 48 },
  { width: 128, colours: 32 }
];

async function encodeImageStep(buffer, isGif, step) {
  const pipeline = sharp(buffer, { animated: isGif })
    .rotate()
    .resize({ width: step.width, height: step.width, fit: 'inside', withoutEnlargement: true });

  return isGif
    ? pipeline.gif({ effort: 7, colours: step.colours }).toBuffer()
    : pipeline.webp({ quality: step.quality, effort: 5 }).toBuffer();
}

/**
 * Automatically compresses an avatar image (WebP or animated GIF) to fit within MAX_COMPRESSED_IMAGE_SIZE (100 KB).
 */
export async function compressAvatarImage(buffer, mimetype, maxBytes = MAX_COMPRESSED_IMAGE_SIZE) {
  const isGif = mimetype === 'image/gif';
  const steps = isGif ? GIF_STEPS : WEBP_STEPS;
  const convertedType = isGif ? 'image/gif' : 'image/webp';

  let smallest = null;
  for (const step of steps) {
    const candidate = await encodeImageStep(buffer, isGif, step);
    if (!smallest || candidate.length < smallest.length) smallest = candidate;
    if (candidate.length <= maxBytes) {
      if (buffer.length <= maxBytes && buffer.length <= candidate.length) {
        return { buffer, contentType: mimetype };
      }
      return { buffer: candidate, contentType: convertedType };
    }
  }

  if (buffer.length <= maxBytes && (!smallest || buffer.length <= smallest.length)) {
    return { buffer, contentType: mimetype };
  }

  throw new AppError('Avatar image exceeds the 100 KB limit even after automatic compression. Choose a smaller image.', 400);
}

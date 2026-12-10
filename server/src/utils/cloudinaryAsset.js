import cloudinary from '../config/cloudinary.js';
import { AppError } from './AppError.js';
import { logError } from './logger.js';

export async function deleteCloudinaryAsset(publicId, resourceType) {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true
    });
    if (!['ok', 'not found'].includes(result.result)) {
      throw new AppError('The stored file could not be removed from Cloudinary.', 502);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    logError('Cloudinary asset deletion failed', error);
    throw new AppError('The stored file could not be removed from Cloudinary.', 502);
  }
}

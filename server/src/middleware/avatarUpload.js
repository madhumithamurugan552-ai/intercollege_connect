import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const avatarTypes = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif']
]);

export const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
export const supportedAvatarTypes = avatarTypes;

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
    if (avatarTypes.get(extension) !== file.mimetype) {
      callback(new AppError('Choose a JPG, PNG, WEBP, or GIF image.', 400));
      return;
    }
    callback(null, true);
  }
});

import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { getSafeUploadName, MAX_RESOURCE_SIZE } from '../utils/resourceFile.js';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESOURCE_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    try {
      getSafeUploadName(file.originalname, file.mimetype);
    } catch (error) {
      return callback(error instanceof AppError ? error : new AppError('Unsupported file type.', 400));
    }
    callback(null, true);
  }
});

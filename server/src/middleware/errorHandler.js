import { logError } from '../utils/logger.js';

export function notFound(req, _res, next) {
  const error = new Error('Route not found');
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  let statusCode = error.statusCode || 500;
  let message = error.isOperational || statusCode < 500
    ? error.message || 'Request failed'
    : 'Internal server error';

  if (error.name === 'MulterError') {
    statusCode = 400;
    message = error.code === 'LIMIT_FILE_SIZE'
      ? error.field === 'avatar' ? 'Avatar exceeds the 2 MB upload limit' : 'File exceeds the 15 MB upload limit'
      : error.message;
  } else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(error.errors).map(({ message: detail }) => detail).join(', ');
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A record with that value already exists';
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier';
  }

  if (statusCode >= 500) logError('Request failed', error);
  res.status(statusCode).json({
    success: false,
    message,
    ...(error.validationErrors && { errors: error.validationErrors })
  });
}

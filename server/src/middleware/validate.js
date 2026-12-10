import { validationResult } from 'express-validator';
import { AppError } from '../utils/AppError.js';

export function validate(req, _res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const details = result.array();
    const error = new AppError(details.map(({ msg }) => msg).join(', '), 400);
    error.validationErrors = details;
    return next(error);
  }
  next();
}

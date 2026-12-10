import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { eq, selectRows } from '../config/supabase.js';
import { publicUserSelect } from '../utils/supabaseQueries.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function findActiveUser(userId) {
  const [user] = await selectRows('users', {
    select: publicUserSelect,
    filters: { id: eq(userId) },
    limit: 1
  });
  return user;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return next(new AppError('Authentication required', 401));

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return next(new AppError('Invalid or expired token', 401));
  }

  const user = await findActiveUser(payload.sub);
  if (!user || user.status !== 'active') {
    return next(new AppError('Account is unavailable', 401));
  }
  req.user = user;
  next();
});

export const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return next();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return next(new AppError('Invalid or expired token', 401));
  }

  const user = await findActiveUser(payload.sub);
  if (!user || user.status !== 'active') {
    return next(new AppError('Account is unavailable', 401));
  }
  req.user = user;
  next();
});

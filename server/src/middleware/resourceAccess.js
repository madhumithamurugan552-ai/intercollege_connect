import { eq, selectRows } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const canManageResource = (user, resource) => (
  user.role === 'admin' || String(resource.uploaderId) === String(user.id)
);

export const requireResourceOwner = asyncHandler(async (req, _res, next) => {
  const [resource] = await selectRows('resources', {
    select: '*',
    filters: { id: eq(req.params.id) },
    limit: 1
  });
  if (!resource) throw new AppError('Resource not found', 404);
  if (!canManageResource(req.user, resource)) {
    throw new AppError('You can only manage your own resources', 403);
  }
  req.resource = resource;
  next();
});

import { callRpc, eq, selectRows } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listCategories = asyncHandler(async (req, res) => {
  const { type, featured } = req.query;
  if (type && !['academic', 'placement'].includes(type)) {
    throw new AppError('Category type must be academic or placement', 400);
  }
  if (featured && !['true', 'false'].includes(featured)) {
    throw new AppError('Featured must be true or false', 400);
  }

  const limit = Math.min(30, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filters = { is_active: eq(true) };
  if (type) filters.type = eq(type);
  if (featured) filters.is_featured = eq(featured === 'true');

  const [categories, resourceCounts] = await Promise.all([
    selectRows('categories', { filters, order: 'type.asc,name.asc', limit }),
    callRpc('get_category_resource_counts')
  ]);
  const countsByCategory = new Map(resourceCounts.map(({ categoryId, resourceCount }) => [String(categoryId), Number(resourceCount)]));
  res.json({
    success: true,
    categories: categories.map((category) => ({
      ...category,
      resourceCount: countsByCategory.get(String(category.id)) || 0
    }))
  });
});

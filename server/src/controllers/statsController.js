import { callRpc } from '../config/supabase.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getStats = asyncHandler(async (_req, res) => {
  const [stats] = await callRpc('get_platform_stats');
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    stats: {
      colleges: Number(stats.colleges),
      registeredStudents: Number(stats.registeredStudents),
      resources: Number(stats.resources),
      downloads: Number(stats.downloads)
    }
  });
});

import { callRpc, countRows, eq, selectRows } from '../config/supabase.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listColleges = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const [colleges, total, studentCounts] = await Promise.all([
    selectRows('colleges', {
      select: 'id,name,university,location',
      filters: { is_active: eq(true) },
      order: 'name.asc',
      limit
    }),
    countRows('colleges', { is_active: eq(true) }),
    callRpc('get_college_student_counts')
  ]);
  const countsByCollege = new Map(studentCounts.map(({ collegeId, studentCount }) => [String(collegeId), Number(studentCount)]));

  res.json({
    success: true,
    colleges: colleges.map((college) => ({
      ...college,
      studentCount: countsByCollege.get(String(college.id)) || 0
    })),
    total
  });
});

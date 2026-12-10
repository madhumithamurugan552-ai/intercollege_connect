import {
  callRpc,
  countRows,
  deleteRows,
  eq,
  insertRows,
  safeLike,
  selectRows,
  updateRows
} from '../config/supabase.js';
import { getMailTransport } from '../utils/mailer.js';
import { logError } from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { deleteCloudinaryAsset } from '../utils/cloudinaryAsset.js';
import { resourceSelect } from '../utils/supabaseQueries.js';
import { updateContributorBadge } from '../utils/contributorBadge.js';

const pageParams = (query) => ({
  page: Number.parseInt(query.page, 10) || 1,
  limit: Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20))
});

const pagination = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit)
});

const reportSelect = [
  'id', 'reason', 'details', 'status', 'created_at',
  'reporter:users!reports_reporter_id_fkey(id,name,email,college:colleges(id,name))',
  `resource:resources!reports_resource_id_fkey(id,title,description,status,public_id,file_type,created_at,category:categories(id,name),college:colleges(id,name),uploader:users!resources_uploader_id_fkey(id,name,email))`
].join(',');

async function getRecentActivity(limit = 12) {
  const [students, uploads, reports] = await Promise.all([
    selectRows('users', {
      select: 'id,name,email,created_at,college:colleges(id,name)',
      filters: { role: eq('student') },
      order: 'created_at.desc',
      limit
    }),
    selectRows('resources', {
      select: 'id,title,created_at,uploader:users!resources_uploader_id_fkey(id,name),college:colleges(id,name)',
      filters: { status: eq('active') },
      order: 'created_at.desc',
      limit
    }),
    selectRows('reports', {
      select: 'id,reason,created_at,resource:resources!reports_resource_id_fkey(id,title),reporter:users!reports_reporter_id_fkey(id,name)',
      order: 'created_at.desc',
      limit
    })
  ]);
  return [
    ...students.map((student) => ({
      id: `student-${student.id}`,
      kind: 'student',
      createdAt: student.createdAt,
      title: `${student.name} joined`,
      detail: student.college?.name || student.email
    })),
    ...uploads.map((resource) => ({
      id: `upload-${resource.id}`,
      kind: 'upload',
      createdAt: resource.createdAt,
      title: `${resource.uploader?.name || 'A student'} uploaded ${resource.title}`,
      detail: resource.college?.name || 'College not listed'
    })),
    ...reports.map((report) => ({
      id: `report-${report.id}`,
      kind: 'report',
      createdAt: report.createdAt,
      title: `A resource was reported: ${report.resource?.title || 'Removed resource'}`,
      detail: `${report.reason}${report.reporter?.name ? ` · Reported by ${report.reporter.name}` : ''}`
    }))
  ].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt)).slice(0, limit);
}

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const [
    platformStats,
    downloadsByDay,
    uploadsByCategory,
    suspendedStudents,
    openReports,
    activity
  ] = await Promise.all([
    callRpc('get_platform_stats'),
    callRpc('get_admin_downloads_by_day', { dayLimit: 30 }),
    callRpc('get_admin_uploads_by_category'),
    countRows('users', { role: eq('student'), status: eq('suspended') }),
    countRows('reports', { status: eq('open') }),
    getRecentActivity()
  ]);
  const [stats] = platformStats;
  const [students, colleges, resources, downloads] = [
    stats.registeredStudents,
    stats.colleges,
    stats.resources,
    stats.downloads
  ].map(Number);
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    stats: { students, colleges, resources, downloads, suspendedStudents, openReports },
    downloadsByDay: downloadsByDay.map((row) => ({
      day: row.downloadDay,
      downloads: Number(row.downloadCount)
    })),
    uploadsByCategory: uploadsByCategory.map((row) => ({
      id: row.categoryId,
      name: row.categoryName,
      type: row.categoryType,
      uploads: Number(row.uploadCount)
    })),
    activity
  });
});

export const getAdminStatistics = asyncHandler(async (_req, res) => {
  const [downloadsByDay, downloadsByFormat, uploadsByCategory, topResources] = await Promise.all([
    callRpc('get_admin_downloads_by_day', { dayLimit: 30 }),
    callRpc('get_admin_downloads_by_format'),
    callRpc('get_admin_uploads_by_category'),
    callRpc('get_admin_top_resources', { maxRows: 10 })
  ]);
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    downloadsByDay: downloadsByDay.map((row) => ({ day: row.downloadDay, downloads: Number(row.downloadCount) })),
    downloadsByFormat: downloadsByFormat.map((row) => ({ fileType: row.fileType, downloads: Number(row.downloadCount) })),
    uploadsByCategory: uploadsByCategory.map((row) => ({
      id: row.categoryId,
      name: row.categoryName,
      type: row.categoryType,
      uploads: Number(row.uploadCount)
    })),
    topResources: topResources.map((row) => ({
      ...row,
      downloads: Number(row.downloadCount)
    }))
  });
});

export const listAdminActivity = asyncHandler(async (_req, res) => {
  res.json({ success: true, activity: await getRecentActivity(50) });
});

export const listAdminStudents = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = { role: eq('student') };
  if (req.query.status && req.query.status !== 'all') filters.status = eq(req.query.status);
  const search = String(req.query.q || '').trim().slice(0, 100);
  const result = await selectRows('users', {
    select: 'id,name,email,status,is_verified,department,degree,academic_year,created_at,college:colleges(id,name,university)',
    filters,
    or: search
      ? ['name', 'email', 'department'].map((field) => `${field}.${safeLike(search)}`).join(',')
      : undefined,
    order: 'created_at.desc',
    limit,
    offset: (page - 1) * limit,
    count: true
  });
  const contributors = await callRpc('get_admin_student_stats');
  const byStudent = new Map(contributors.map((row) => [String(row.userId), row]));
  res.json({
    success: true,
    students: result.rows.map((student) => {
      const metrics = byStudent.get(String(student.id));
      return {
        ...student,
        uploads: Number(metrics?.uploads || 0),
        downloads: Number(metrics?.downloads || 0)
      };
    }),
    pagination: pagination(page, limit, result.count)
  });
});

export const setStudentStatus = asyncHandler(async (req, res) => {
  const [student] = await selectRows('users', {
    select: 'id,status',
    filters: { id: eq(req.params.id), role: eq('student') },
    limit: 1
  });
  if (!student) throw new AppError('Student not found.', 404);
  const [updated] = await updateRows('users', { id: eq(student.id) }, { status: req.body.status });
  res.json({ success: true, student: updated });
});

async function getUserAssets(userId) {
  const assets = [];
  let offset = 0;
  while (true) {
    const batch = await selectRows('resources', {
      select: 'public_id',
      filters: { uploader_id: eq(userId) },
      order: 'created_at.asc',
      limit: 500,
      offset
    });
    assets.push(...batch.map(({ publicId }) => publicId));
    if (batch.length < 500) break;
    offset += batch.length;
  }
  return assets;
}

export const removeStudent = asyncHandler(async (req, res) => {
  const [student] = await selectRows('users', {
    select: 'id,avatar_public_id',
    filters: { id: eq(req.params.id), role: eq('student') },
    limit: 1
  });
  if (!student) throw new AppError('Student not found.', 404);

  await updateRows('users', { id: eq(student.id) }, { status: 'suspended' });
  const assetIds = await getUserAssets(student.id);
  for (const publicId of assetIds) await deleteCloudinaryAsset(publicId, 'raw');
  if (student.avatarPublicId) await deleteCloudinaryAsset(student.avatarPublicId, 'image');
  await deleteRows('users', { id: eq(student.id) });
  res.json({ success: true, message: 'Student account and associated data removed.' });
});

export const listAdminColleges = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = {};
  const status = req.query.status || 'active';
  if (status !== 'all') filters.is_active = eq(status === 'active');
  const search = String(req.query.q || '').trim().slice(0, 100);
  const [result, studentCounts, resourceCounts] = await Promise.all([
    selectRows('colleges', {
      select: 'id,name,university,location,website,is_active,created_at',
      filters,
      or: search
        ? ['name', 'university', 'location'].map((field) => `${field}.${safeLike(search)}`).join(',')
        : undefined,
      order: 'name.asc',
      limit,
      offset: (page - 1) * limit,
      count: true
    }),
    callRpc('get_college_student_counts'),
    callRpc('get_college_resource_counts')
  ]);
  const students = new Map(studentCounts.map(({ collegeId, studentCount }) => [String(collegeId), Number(studentCount)]));
  const resources = new Map(resourceCounts.map(({ collegeId, resourceCount }) => [String(collegeId), Number(resourceCount)]));
  res.json({
    success: true,
    colleges: result.rows.map((college) => ({
      ...college,
      studentCount: students.get(String(college.id)) || 0,
      resourceCount: resources.get(String(college.id)) || 0
    })),
    pagination: pagination(page, limit, result.count)
  });
});

export const createAdminCollege = asyncHandler(async (req, res) => {
  const [college] = await insertRows('colleges', {
    name: req.body.name,
    university: req.body.university || null,
    location: req.body.location || null,
    website: req.body.website || null
  });
  res.status(201).json({ success: true, college });
});

export const updateAdminCollege = asyncHandler(async (req, res) => {
  const changes = {};
  for (const field of ['name', 'university', 'location', 'website', 'isActive']) {
    if (req.body[field] !== undefined) {
      changes[field] = field === 'isActive' ? req.body[field] : req.body[field] || null;
    }
  }
  const [college] = await updateRows('colleges', { id: eq(req.params.id) }, changes);
  if (!college) throw new AppError('College not found.', 404);
  res.json({ success: true, college });
});

export const deactivateAdminCollege = asyncHandler(async (req, res) => {
  const [college] = await updateRows('colleges', { id: eq(req.params.id) }, { isActive: false });
  if (!college) throw new AppError('College not found.', 404);
  res.json({ success: true, message: 'College deactivated.' });
});

export const listAdminCategories = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = {};
  const status = req.query.status || 'active';
  if (status !== 'all') filters.is_active = eq(status === 'active');
  if (req.query.type && req.query.type !== 'all') filters.type = eq(req.query.type);
  const search = String(req.query.q || '').trim().slice(0, 100);
  const [result, resourceCounts] = await Promise.all([
    selectRows('categories', {
      select: 'id,name,type,description,is_featured,is_active,created_at',
      filters,
      ...(search ? { name: safeLike(search) } : {}),
      order: 'type.asc,name.asc',
      limit,
      offset: (page - 1) * limit,
      count: true
    }),
    callRpc('get_category_resource_counts')
  ]);
  const counts = new Map(resourceCounts.map(({ categoryId, resourceCount }) => [String(categoryId), Number(resourceCount)]));
  res.json({
    success: true,
    categories: result.rows.map((category) => ({
      ...category,
      resourceCount: counts.get(String(category.id)) || 0
    })),
    pagination: pagination(page, limit, result.count)
  });
});

export const createAdminCategory = asyncHandler(async (req, res) => {
  const [category] = await insertRows('categories', {
    name: req.body.name,
    type: req.body.type,
    description: req.body.description || '',
    isFeatured: req.body.isFeatured || false
  });
  res.status(201).json({ success: true, category });
});

export const updateAdminCategory = asyncHandler(async (req, res) => {
  const changes = {};
  for (const field of ['name', 'type', 'description', 'isFeatured', 'isActive']) {
    if (req.body[field] !== undefined) changes[field] = req.body[field];
  }
  const [category] = await updateRows('categories', { id: eq(req.params.id) }, changes);
  if (!category) throw new AppError('Category not found.', 404);
  res.json({ success: true, category });
});

export const deactivateAdminCategory = asyncHandler(async (req, res) => {
  const [category] = await updateRows('categories', { id: eq(req.params.id) }, { isActive: false });
  if (!category) throw new AppError('Category not found.', 404);
  res.json({ success: true, message: 'Category deactivated.' });
});

export const listAdminUploads = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = {};
  const status = req.query.status || 'active';
  if (status !== 'all') filters.status = eq(status);
  if (req.query.category) filters.category_id = eq(req.query.category);
  const search = String(req.query.q || '').trim().slice(0, 100);
  const result = await selectRows('resources', {
    select: resourceSelect,
    filters,
    or: search
      ? ['title', 'description', 'subject'].map((field) => `${field}.${safeLike(search)}`).join(',')
      : undefined,
    order: 'created_at.desc',
    limit,
    offset: (page - 1) * limit,
    count: true
  });
  res.json({
    success: true,
    uploads: result.rows,
    pagination: pagination(page, limit, result.count)
  });
});

async function removeResourceFromCatalog(resource) {
  if (resource.status !== 'removed') {
    await updateRows('resources', { id: eq(resource.id) }, { status: 'removed' });
  }
  await deleteCloudinaryAsset(resource.publicId, 'raw');
  await updateContributorBadge(resource.uploaderId);
}

export const removeAdminUpload = asyncHandler(async (req, res) => {
  const [resource] = await selectRows('resources', {
    select: 'id,public_id,uploader_id,status',
    filters: { id: eq(req.params.id) },
    limit: 1
  });
  if (!resource) throw new AppError('Upload not found.', 404);
  await removeResourceFromCatalog(resource);
  res.json({ success: true, message: 'Upload removed from the student-facing catalog.' });
});

export const listAdminReports = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = {};
  const status = req.query.status || 'open';
  if (status !== 'all') filters.status = eq(status);
  const search = String(req.query.q || '').trim().slice(0, 100);
  const result = await selectRows('reports', {
    select: reportSelect,
    filters,
    or: search
      ? ['reason', 'details'].map((field) => `${field}.${safeLike(search)}`).join(',')
      : undefined,
    order: 'created_at.desc',
    limit,
    offset: (page - 1) * limit,
    count: true
  });
  res.json({
    success: true,
    reports: result.rows,
    pagination: pagination(page, limit, result.count)
  });
});

export const dismissAdminReport = asyncHandler(async (req, res) => {
  const [report] = await updateRows('reports', {
    id: eq(req.params.id),
    status: eq('open')
  }, { status: 'dismissed' });
  if (!report) throw new AppError('Open report not found.', 404);
  res.json({ success: true, message: 'Report dismissed; the resource remains available.' });
});

export const removeReportedResource = asyncHandler(async (req, res) => {
  const [report] = await selectRows('reports', {
    select: reportSelect,
    filters: { id: eq(req.params.id), status: eq('open') },
    limit: 1
  });
  if (!report) throw new AppError('Open report not found.', 404);
  if (!report.resource) throw new AppError('The reported resource is no longer available.', 404);
  await removeResourceFromCatalog({
    id: report.resource.id,
    publicId: report.resource.publicId,
    uploaderId: report.resource.uploaderId,
    status: report.resource.status
  });
  const email = report.resource.uploader?.email;
  if (email) {
    try {
      await getMailTransport().sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'A resource was removed from InterCollege Connect',
        text: `Your resource "${report.resource.title}" was removed following a review of a report. If you believe this was a mistake, contact the InterCollege Connect support team.`
      });
    } catch (error) {
      logError(`Resource-removal notice could not be sent for report ${report.id}`, error);
      throw new AppError('The resource was removed, but the uploader notification email could not be sent.', 502);
    }
  }
  await updateRows('reports', { id: eq(report.id) }, { status: 'reviewed' });
  res.json({ success: true, message: 'Resource removed and uploader notified.' });
});

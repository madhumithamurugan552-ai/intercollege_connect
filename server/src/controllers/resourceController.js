import { randomUUID } from 'node:crypto';
import { createGunzip } from 'node:zlib';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { env } from '../config/env.js';
import {
  callRpc,
  countRows,
  deleteRows,
  eq,
  inList,
  insertRows,
  isUuid,
  safeLike,
  selectRows,
  updateRows
} from '../config/supabase.js';
import { addInteractions, resourceSelect } from '../utils/supabaseQueries.js';
import { findOrCreateCompany } from '../utils/catalog.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getSafeUploadName, validateResourceFile } from '../utils/resourceFile.js';
import { updateContributorBadge } from '../utils/contributorBadge.js';
import {
  deleteStoredResource,
  downloadStorageObject,
  isSupabaseResource,
  uploadStorageObject
} from '../utils/supabaseStorage.js';
import { compressResource, MAX_COMPRESSED_RESOURCE_SIZE } from '../utils/resourceCompression.js';
import { logError } from '../utils/logger.js';

const previewableTypes = new Set(['application/pdf', 'text/plain']);
const fileExtensions = {
  'application/pdf': 'pdf',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt'
};
const emptyUuid = '00000000-0000-4000-8000-000000000000';
const exactInsensitive = (value) => `ilike."${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

async function findActiveResource(id) {
  const [resource] = await selectRows('resources', {
    filters: { id: eq(id), status: eq('active') },
    limit: 1
  });
  if (!resource) throw new AppError('Resource not found.', 404);
  return resource;
}

async function getPopulatedResource(id) {
  const [resource] = await selectRows('resources', {
    select: resourceSelect,
    filters: { id: eq(id) },
    limit: 1
  });
  return resource;
}

async function streamResourceFile(resource, res, disposition, beforeStream) {
  let response;
  try {
    response = isSupabaseResource(resource)
      ? await downloadStorageObject('resources', resource.publicId)
      : await fetch(resource.fileUrl, { signal: AbortSignal.timeout(60000) });
  } catch (error) {
    if (!(error instanceof AppError)) logError('Resource file retrieval failed', error);
    throw new AppError('The stored resource file is currently unavailable.', 502);
  }
  if (!response.ok || !response.body) {
    throw new AppError('The stored resource file is currently unavailable.', 502);
  }
  if (beforeStream) {
    try {
      await beforeStream();
    } catch (error) {
      await response.body.cancel();
      throw error;
    }
  }

  const safeName = resource.title
    .normalize('NFKD')
    .replace(/[^\w .-]/g, '')
    .trim()
    .replace(/[ .]+/g, '-')
    .slice(0, 100) || 'resource';
  const filename = `${safeName}.${fileExtensions[resource.fileType] || 'file'}`;

  res.status(200);
  res.setHeader('Content-Type', resource.fileType);
  res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(filename)}`);
  res.setHeader('Content-Length', resource.fileSize);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  const source = Readable.fromWeb(response.body);
  if (isSupabaseResource(resource) && resource.publicId.endsWith('.gz')) {
    await pipeline(source, createGunzip(), res);
    return;
  }
  await pipeline(source, res);
}

async function validateReferences({ college, category }) {
  const [collegeRecord, categoryRecord] = await Promise.all([
    selectRows('colleges', { select: 'id', filters: { id: eq(college), is_active: eq(true) }, limit: 1 }),
    selectRows('categories', { select: 'id', filters: { id: eq(category), is_active: eq(true) }, limit: 1 })
  ]);
  if (!collegeRecord[0]) throw new AppError('Select an active college.', 400);
  if (!categoryRecord[0]) throw new AppError('Select an active resource category.', 400);
}

async function uploadResourceFile(file, resourceId) {
  validateResourceFile(file);
  const { safeName } = getSafeUploadName(file.originalname, file.mimetype);
  const optimized = await compressResource(file.buffer);
  if (optimized.buffer.length > MAX_COMPRESSED_RESOURCE_SIZE) {
    throw new AppError('Document exceeds the 500 KB limit even after automatic gzip compression. Choose a smaller file.', 400);
  }
  const objectPath = `${randomUUID()}_${safeName}${optimized.compressed ? '.gz' : ''}`;
  const stored = await uploadStorageObject(
    'resources',
    objectPath,
    optimized.buffer,
    optimized.compressed ? 'application/gzip' : file.mimetype
  );
  return {
    ...stored,
    fileUrl: `${env.apiPublicUrl}/api/resources/${resourceId}/file`,
    fileSize: file.buffer.length
  };
}

async function getFilterIds(table, value, nameColumn = 'name') {
  const activeColumn = table === 'companies' ? 'active' : 'is_active';
  if (isUuid(value)) {
    const [record] = await selectRows(table, {
      select: 'id',
      filters: { id: eq(value), [activeColumn]: eq(true) },
      limit: 1
    });
    return record ? [record.id] : [];
  }
  const rows = await selectRows(table, {
    select: 'id',
    filters: { [nameColumn]: exactInsensitive(value), [activeColumn]: eq(true) },
    limit: 20
  });
  return rows.map(({ id }) => id);
}

async function buildResourceFilters({ college, university, department, academicYear, subject, category, type, company, q, search }) {
  const filters = { status: eq('active') };
  if (college) {
    const ids = await getFilterIds('colleges', college);
    filters.college_id = ids.length ? inList(ids) : eq(emptyUuid);
  }
  if (university) {
    const rows = await selectRows('colleges', {
      select: 'id',
      filters: { university: exactInsensitive(university), is_active: eq(true) },
      limit: 1000
    });
    const ids = rows.map(({ id }) => id);
    filters.college_id = ids.length ? inList(ids) : eq(emptyUuid);
  }
  if (department) filters.department = exactInsensitive(department);
  if (academicYear) filters.academic_year = eq(Number(academicYear));
  if (subject) filters.subject = exactInsensitive(subject);

  let selectedCategoryIds = null;
  if (category) {
    const values = (Array.isArray(category) ? category : String(category).split(','))
      .map((value) => value.trim()).filter(Boolean);
    const categorySets = await Promise.all(values.map((value) => getFilterIds('categories', value)));
    selectedCategoryIds = [...new Set(categorySets.flat())];
  }
  if (type) {
    const rows = await selectRows('categories', {
      select: 'id',
      filters: { type: eq(type), is_active: eq(true) },
      limit: 100
    });
    const typeIds = new Set(rows.map(({ id }) => String(id)));
    selectedCategoryIds = selectedCategoryIds
      ? selectedCategoryIds.filter((id) => typeIds.has(String(id)))
      : [...typeIds];
  }
  if (selectedCategoryIds) filters.category_id = selectedCategoryIds.length ? inList(selectedCategoryIds) : eq(emptyUuid);

  if (company) {
    const ids = await getFilterIds('companies', company);
    filters.company_id = ids.length ? inList(ids) : eq(emptyUuid);
  }

  const searchTerm = String(q || search || '').trim().slice(0, 100);
  if (searchTerm) {
    const [textMatches, colleges, users] = await Promise.all([
      callRpc('search_resource_ids', { searchTerm }),
      selectRows('colleges', {
        select: 'id',
        or: `name.${safeLike(searchTerm)},university.${safeLike(searchTerm)}`,
        filters: { is_active: eq(true) },
        limit: 1000
      }),
      selectRows('users', {
        select: 'id',
        filters: { name: safeLike(searchTerm), status: eq('active') },
        limit: 1000
      })
    ]);
    const collegeIds = colleges.map(({ id }) => id);
    const userIds = users.map(({ id }) => id);
    const [collegeResources, userResources] = await Promise.all([
      collegeIds.length
        ? selectRows('resources', { select: 'id', filters: { college_id: inList(collegeIds), status: eq('active') }, limit: 10000 })
        : [],
      userIds.length
        ? selectRows('resources', { select: 'id', filters: { uploader_id: inList(userIds), status: eq('active') }, limit: 10000 })
        : []
    ]);
    const ids = [...new Set([
      ...textMatches.map(({ resourceId }) => resourceId),
      ...collegeResources.map(({ id }) => id),
      ...userResources.map(({ id }) => id)
    ])];
    filters.id = ids.length ? inList(ids) : eq(emptyUuid);
  }
  return filters;
}

export const listResources = asyncHandler(async (req, res) => {
  const {
    q, search, college, university, department, academicYear, subject, category, type, company,
    sort = 'newest', page = '1', limit = '12'
  } = req.query;
  const pageNumber = Number.parseInt(page, 10);
  const pageSize = Number.parseInt(limit, 10);
  const offset = (pageNumber - 1) * pageSize;
  const filters = await buildResourceFilters({ q, search, college, university, department, academicYear, subject, category, type, company });
  const total = await countRows('resources', filters);
  const orders = {
    newest: 'created_at.desc',
    mostDownloaded: 'download_count.desc,created_at.desc',
    topRated: 'avg_rating.desc,created_at.desc'
  };
  let resources;

  if (sort === 'trending') {
    const candidateRows = [];
    for (let candidateOffset = 0; ; candidateOffset += 1000) {
      const batch = await selectRows('resources', {
        select: 'id',
        filters,
        limit: 1000,
        offset: candidateOffset
      });
      candidateRows.push(...batch);
      if (batch.length < 1000) break;
    }
    const candidateIds = candidateRows.map(({ id }) => id);
    const ranked = candidateIds.length
      ? await callRpc('get_trending_resources', { maxRows: Math.min(candidateIds.length, 10000), candidateIds })
      : [];
    const orderedIds = ranked.map(({ resourceId }) => resourceId);
    const pageIds = orderedIds.slice(offset, offset + pageSize);
    if (pageIds.length) {
      resources = await selectRows('resources', {
        select: resourceSelect,
        filters: { id: inList(pageIds) },
        limit: pageIds.length
      });
      const positions = new Map(pageIds.map((id, index) => [String(id), index]));
      resources.sort((left, right) => positions.get(String(left.id)) - positions.get(String(right.id)));
    } else resources = [];
  } else {
    resources = await selectRows('resources', {
      select: resourceSelect,
      filters,
      order: orders[sort],
      limit: pageSize,
      offset
    });
  }

  if (req.user) {
    resources = await addInteractions(resources, req.user.id);
  }
  res.json({
    success: true,
    resources,
    pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) },
    sort
  });
});

export const getResource = asyncHandler(async (req, res) => {
  const resource = await getPopulatedResource(req.params.id);
  if (!resource || resource.status !== 'active') throw new AppError('Resource not found.', 404);
  if (req.user) {
    await insertRows('view_history', { userId: req.user.id, resourceId: resource.id }, { select: 'id' });
  }
  const [rating, likes, bookmarks] = req.user
    ? await Promise.all([
      selectRows('ratings', { select: 'value', filters: { user_id: eq(req.user.id), resource_id: eq(resource.id) }, limit: 1 }),
      selectRows('likes', { select: 'id', filters: { user_id: eq(req.user.id), resource_id: eq(resource.id) }, limit: 1 }),
      selectRows('bookmarks', { select: 'id', filters: { user_id: eq(req.user.id), resource_id: eq(resource.id) }, limit: 1 })
    ])
    : [[], [], []];
  res.json({
    success: true,
    resource: {
      ...resource,
      userRating: rating[0]?.value || null,
      likedByMe: Boolean(likes.length),
      bookmarkedByMe: Boolean(bookmarks.length)
    }
  });
});

export const previewResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  if (!previewableTypes.has(resource.fileType)) {
    throw new AppError('Inline preview is available for PDF and TXT files only.', 415);
  }
  await streamResourceFile(resource, res, 'inline');
});

export const getResourceFile = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await streamResourceFile(resource, res, 'attachment');
});

export const downloadResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await streamResourceFile(resource, res, 'attachment', async () => {
    const [download] = await insertRows('downloads', { userId: req.user.id, resourceId: resource.id }, { select: 'id' });
    try {
      await updateContributorBadge(resource.uploaderId);
    } catch (error) {
      await deleteRows('downloads', { id: eq(download.id) });
      throw error;
    }
  });
});

export const likeResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await insertRows('likes', { userId: req.user.id, resourceId: resource.id }, {
    select: 'id',
    upsertOn: 'user_id,resource_id'
  });
  res.json({ success: true, liked: true });
});

export const unlikeResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await deleteRows('likes', { user_id: eq(req.user.id), resource_id: eq(resource.id) });
  res.json({ success: true, liked: false });
});

export const bookmarkResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await insertRows('bookmarks', { userId: req.user.id, resourceId: resource.id }, {
    select: 'id',
    upsertOn: 'user_id,resource_id'
  });
  res.json({ success: true, bookmarked: true });
});

export const unbookmarkResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await deleteRows('bookmarks', { user_id: eq(req.user.id), resource_id: eq(resource.id) });
  res.json({ success: true, bookmarked: false });
});

export const rateResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  await insertRows('ratings', {
    userId: req.user.id,
    resourceId: resource.id,
    value: req.body.value
  }, { select: 'id', upsertOn: 'user_id,resource_id' });
  const [updated] = await selectRows('resources', {
    select: 'avg_rating',
    filters: { id: eq(resource.id) },
    limit: 1
  });
  res.json({ success: true, rating: req.body.value, avgRating: Number(updated.avgRating) });
});

const commentSelect = '*,user:users!comments_user_id_fkey(id,name,avatar,college:colleges(id,name))';

export const listComments = asyncHandler(async (req, res) => {
  await findActiveResource(req.params.id);
  const comments = await selectRows('comments', {
    select: commentSelect,
    filters: { resource_id: eq(req.params.id) },
    order: 'created_at.desc',
    limit: 200
  });
  res.json({ success: true, comments });
});

export const createComment = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  const [created] = await insertRows('comments', {
    resourceId: resource.id,
    userId: req.user.id,
    body: req.body.body
  });
  const [comment] = await selectRows('comments', {
    select: commentSelect,
    filters: { id: eq(created.id) },
    limit: 1
  });
  res.status(201).json({ success: true, comment });
});

export const deleteComment = asyncHandler(async (req, res) => {
  const [comment] = await selectRows('comments', {
    select: 'id,user_id',
    filters: { id: eq(req.params.commentId) },
    limit: 1
  });
  if (!comment) throw new AppError('Comment not found.', 404);
  if (String(comment.userId) !== String(req.user.id) && req.user.role !== 'admin') {
    throw new AppError('You can only delete your own comments.', 403);
  }
  await deleteRows('comments', { id: eq(comment.id) });
  res.json({ success: true, message: 'Comment deleted.' });
});

export const reportResource = asyncHandler(async (req, res) => {
  const resource = await findActiveResource(req.params.id);
  const [report] = await insertRows('reports', {
    reporterId: req.user.id,
    resourceId: resource.id,
    reason: req.body.reason,
    details: req.body.details || ''
  }, { select: 'id' });
  res.status(201).json({ success: true, reportId: report.id });
});

export const listMyResources = asyncHandler(async (req, res) => {
  const resources = await selectRows('resources', {
    select: resourceSelect,
    filters: { uploader_id: eq(req.user.id), status: eq('active') },
    order: 'created_at.desc',
    limit: 1000
  });
  res.json({ success: true, resources });
});

export const createResource = asyncHandler(async (req, res) => {
  await validateReferences(req.body);
  const resourceId = randomUUID();
  const uploaded = await uploadResourceFile(req.file, resourceId);
  let resource;
  try {
    const companyId = req.body.company?.trim() ? await findOrCreateCompany(req.body.company) : null;
    [resource] = await insertRows('resources', {
      id: resourceId,
      title: req.body.title,
      description: req.body.description,
      collegeId: req.body.college,
      department: req.body.department,
      subject: req.body.subject,
      categoryId: req.body.category,
      companyId,
      academicYear: Number(req.body.academicYear),
      fileUrl: uploaded.fileUrl,
      publicId: uploaded.path,
      fileType: req.file.mimetype,
      fileSize: uploaded.fileSize,
      uploaderId: req.user.id
    }, { select: 'id' });
  } catch (error) {
    try {
      await deleteStoredResource({ id: resourceId, fileUrl: uploaded.fileUrl, publicId: uploaded.path });
    } catch (cleanupError) {
      logError('Could not clean up an unrecorded Supabase Storage upload', cleanupError);
    }
    throw error;
  }
  await updateContributorBadge(req.user.id);
  const populatedResource = await getPopulatedResource(resource.id);
  res.status(201).json({ success: true, resource: populatedResource });
});

export const updateResource = asyncHandler(async (req, res) => {
  const resource = req.resource;
  const nextCollege = req.body.college ?? resource.collegeId;
  const nextCategory = req.body.category ?? resource.categoryId;
  await validateReferences({ college: nextCollege, category: nextCategory });
  const uploaded = req.file ? await uploadResourceFile(req.file, resource.id) : null;
  const changes = {};
  for (const field of ['title', 'description', 'department', 'subject']) {
    if (req.body[field] !== undefined) changes[field] = req.body[field];
  }
  if (req.body.college !== undefined) changes.collegeId = req.body.college;
  if (req.body.category !== undefined) changes.categoryId = req.body.category;
  if (req.body.academicYear !== undefined) changes.academicYear = Number(req.body.academicYear);
  if (req.body.company !== undefined) changes.companyId = req.body.company.trim() ? await findOrCreateCompany(req.body.company) : null;
  if (uploaded) {
    changes.fileUrl = uploaded.fileUrl;
    changes.publicId = uploaded.path;
    changes.fileType = req.file.mimetype;
    changes.fileSize = uploaded.fileSize;
  }
  try {
    await updateRows('resources', { id: eq(resource.id) }, changes);
  } catch (error) {
    if (uploaded) {
      try {
        await deleteStoredResource({ id: resource.id, fileUrl: uploaded.fileUrl, publicId: uploaded.path });
      } catch (cleanupError) {
        logError('Could not clean up an unrecorded replacement Supabase Storage upload', cleanupError);
      }
    }
    throw error;
  }
  if (uploaded) await deleteStoredResource(resource);
  res.json({ success: true, resource: await getPopulatedResource(resource.id) });
});

export const deleteResource = asyncHandler(async (req, res) => {
  const resource = req.resource;
  if (!await deleteStoredResource(resource)) {
    throw new AppError('This older file must be migrated from its previous storage provider before it can be deleted here.', 409);
  }
  await deleteRows('resources', { id: eq(resource.id) });
  await updateContributorBadge(resource.uploaderId);
  res.json({ success: true, message: 'Resource deleted.' });
});

import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { callRpc, deleteRows, eq, insertRows, selectRows, updateRows } from '../config/supabase.js';
import { publicUserSelect, resourceSelect, addInteractions } from '../utils/supabaseQueries.js';
import { findOrCreateCollege } from '../utils/catalog.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  deleteStoredAvatar,
  deleteStoredResource,
  isSupabaseAvatar,
  isSupabaseResource,
  uploadStorageObject
} from '../utils/supabaseStorage.js';
import { supportedAvatarTypes } from '../middleware/avatarUpload.js';
import { compressAvatarImage } from '../utils/imageCompression.js';
import { logError } from '../utils/logger.js';

const safeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  college: user.college,
  university: user.university,
  department: user.department,
  degree: user.degree,
  academicYear: user.academicYear,
  avatar: user.avatar,
  badge: user.badge,
  theme: user.theme,
  isVerified: user.isVerified
});

function validateAvatarSignature(file) {
  const { buffer, mimetype, originalname } = file;
  const extension = originalname.slice(originalname.lastIndexOf('.')).toLowerCase();
  if (supportedAvatarTypes.get(extension) !== mimetype) {
    throw new AppError('Choose a JPG, PNG, WEBP, or GIF image.', 400);
  }

  const signatures = {
    'image/jpeg': buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    'image/png': buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/webp': buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP',
    'image/gif': buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))
  };
  if (!signatures[mimetype]) throw new AppError('The selected file is not a valid image.', 400);
}

async function uploadAvatar(file) {
  validateAvatarSignature(file);
  const { buffer, contentType } = await compressAvatarImage(file.buffer, file.mimetype);
  const extension = contentType === 'image/webp' ? 'webp'
    : contentType === 'image/gif' ? 'gif'
      : contentType === 'image/png' ? 'png' : 'jpg';
  const path = `${randomUUID()}.${extension}`;
  const stored = await uploadStorageObject('profile-avatars', path, buffer, contentType);
  return { ...stored, public_id: stored.path, secure_url: stored.publicUrl };
}

export const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, college, university, department, degree, academicYear, theme } = req.body;
  const changes = {};
  if (fullName !== undefined) changes.name = fullName;
  if (college !== undefined) changes.collegeId = await findOrCreateCollege(college, university);
  if (university !== undefined) changes.university = university;
  if (department !== undefined) changes.department = department;
  if (degree !== undefined) changes.degree = degree;
  if (academicYear !== undefined) changes.academicYear = academicYear;
  if (theme !== undefined) changes.theme = theme;

  await updateRows('users', { id: eq(req.user.id) }, changes);
  const [updated] = await selectRows('users', {
    select: publicUserSelect,
    filters: { id: eq(req.user.id) },
    limit: 1
  });
  if (!updated) throw new AppError('Account not found.', 404);
  res.json({ success: true, user: safeUser(updated) });
});

export const updatePassword = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: 'id,password_hash',
    filters: { id: eq(req.user.id) },
    limit: 1
  });
  if (!user || !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
    throw new AppError('Current password is incorrect', 400);
  }
  await updateRows('users', { id: eq(user.id) }, {
    passwordHash: await bcrypt.hash(req.body.password, 12)
  });
  res.json({ success: true, message: 'Your password has been updated.' });
});

export const uploadProfileAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Choose an avatar image to upload.', 400);
  const [user] = await selectRows('users', {
    select: 'id,avatar,avatar_public_id',
    filters: { id: eq(req.user.id) },
    limit: 1
  });
  if (!user) throw new AppError('Account not found.', 404);

  const uploaded = await uploadAvatar(req.file);
  try {
    await updateRows('users', { id: eq(user.id) }, {
      avatar: uploaded.secure_url,
      avatarPublicId: uploaded.public_id
    });
  } catch (error) {
    try {
      await deleteStoredAvatar(uploaded.publicUrl, uploaded.path);
    } catch (cleanupError) {
      logError('Could not clean up an unrecorded Supabase Storage avatar', cleanupError);
    }
    throw error;
  }
  if (isSupabaseAvatar(user.avatar, user.avatarPublicId)) {
    await deleteStoredAvatar(user.avatar, user.avatarPublicId);
  }
  const [updated] = await selectRows('users', {
    select: publicUserSelect,
    filters: { id: eq(user.id) },
    limit: 1
  });
  res.json({ success: true, user: safeUser(updated) });
});

export const getPublicProfile = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: 'id,name,college:colleges(id,name,university),university,department,degree,academic_year,avatar,badge,created_at',
    filters: { id: eq(req.params.id), status: eq('active'), is_verified: eq(true) },
    limit: 1
  });
  if (!user) throw new AppError('Profile not found.', 404);

  const contributors = (await callRpc('get_contributor_stats'))
    .sort((left, right) => Number(right.uploads) - Number(left.uploads)
      || Number(right.downloads) - Number(left.downloads)
      || String(left.userId).localeCompare(String(right.userId)));
  const index = contributors.findIndex(({ userId }) => String(userId) === String(user.id));
  const metrics = index < 0 ? { uploads: 0, downloads: 0, likes: 0 } : contributors[index];
  res.json({
    success: true,
    user,
    resourceCount: Number(metrics.uploads),
    uploads: Number(metrics.uploads),
    downloads: Number(metrics.downloads),
    likes: Number(metrics.likes),
    rank: index < 0 ? null : index + 1
  });
});

export const listMyBookmarks = asyncHandler(async (req, res) => {
  const records = await selectRows('bookmarks', {
    select: `created_at,resource:resources(${resourceSelect})`,
    filters: { user_id: eq(req.user.id), 'resource.status': eq('active') },
    order: 'created_at.desc',
    limit: 100
  });
  const resources = records
    .filter(({ resource }) => resource)
    .map(({ resource, createdAt }) => ({ ...resource, bookmarkedByMe: true, savedAt: createdAt }));
  res.json({ success: true, resources: await addInteractions(resources, req.user.id) });
});

export const listMyRecentlyViewed = asyncHandler(async (req, res) => {
  const records = await selectRows('view_history', {
    select: `viewed_at,resource:resources(${resourceSelect})`,
    filters: { user_id: eq(req.user.id), 'resource.status': eq('active') },
    order: 'viewed_at.desc',
    limit: 100
  });
  const seen = new Set();
  const history = records.reduce((items, record) => {
    if (!record.resource || seen.has(String(record.resource.id))) return items;
    seen.add(String(record.resource.id));
    items.push({ resource: record.resource, viewedAt: record.viewedAt });
    return items;
  }, []);
  const resources = await addInteractions(history.map(({ resource }) => resource), req.user.id);
  res.json({
    success: true,
    history: history.map((entry, index) => ({ ...entry, resource: resources[index] }))
  });
});

export const createSupportFeedback = asyncHandler(async (req, res) => {
  const [feedback] = await insertRows('support_feedback', {
    userId: req.user.id,
    category: req.body.category || 'feedback',
    subject: req.body.subject,
    message: req.body.message
  }, { select: 'id' });
  res.status(201).json({ success: true, feedbackId: feedback.id, message: 'Thank you. Your feedback has been received.' });
});

export const deleteMyAccount = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: 'id,password_hash,avatar,avatar_public_id',
    filters: { id: eq(req.user.id) },
    limit: 1
  });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new AppError('Password is incorrect.', 400);
  }

  if (user.avatarPublicId && !isSupabaseAvatar(user.avatar, user.avatarPublicId)) {
    throw new AppError('The older profile image must be migrated from its previous storage provider before this account can be deleted.', 409);
  }
  const resources = [];
  let offset = 0;
  while (true) {
    const batch = await selectRows('resources', {
      select: 'id,public_id,file_url',
      filters: { uploader_id: eq(user.id) },
      limit: 1000,
      offset
    });
    resources.push(...batch);
    if (batch.length < 1000) break;
    offset += batch.length;
  }
  if (resources.some((resource) => !isSupabaseResource(resource))) {
    throw new AppError('Some older files must be migrated from their previous storage provider before this account can be deleted.', 409);
  }
  for (const resource of resources) await deleteStoredResource(resource);
  if (user.avatarPublicId) await deleteStoredAvatar(user.avatar, user.avatarPublicId);

  await deleteRows('users', { id: eq(user.id) });
  res.json({ success: true, message: 'Your account and personal data have been deleted.' });
});

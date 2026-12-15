import { createHash, randomBytes } from 'node:crypto';
import {
  callRpc,
  countRows,
  deleteRows,
  eq,
  inList,
  insertRows,
  selectRows,
  updateRows
} from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  deleteStoredAvatar,
  deleteStoredResource,
  isSupabaseAvatar,
  isSupabaseResource
} from '../utils/supabaseStorage.js';
import { env } from '../config/env.js';
import { getMailTransport, isMailTransportConfigured } from '../utils/mailer.js';
import { escapeCsvCell } from '../utils/csv.js';

const pageParams = (query) => ({
  page: Number(query.page || 1),
  limit: Math.min(100, Math.max(1, Number(query.limit || 20)))
});

function normalizedFilters(query) {
  return {
    search: String(query.search || query.q || '').trim() || null,
    collegeId: query.college || null,
    university: String(query.university || '').trim() || null,
    department: String(query.department || '').trim() || null,
    degree: String(query.degree || '').trim() || null,
    academicYear: query.academicYear ? Number(query.academicYear) : null,
    status: query.status && query.status !== 'all' ? query.status : null,
    verified: query.verified === 'yes' ? true : query.verified === 'no' ? false : null,
    joinedFrom: query.joinedFrom || null,
    joinedTo: query.joinedTo || null,
    sort: query.sort || 'newest'
  };
}

function rpcFilters(filters, limit, offset) {
  return {
    pSearch: filters.search,
    pCollegeId: filters.collegeId,
    pUniversity: filters.university,
    pDepartment: filters.department,
    pDegree: filters.degree,
    pAcademicYear: filters.academicYear,
    pStatus: filters.status,
    pVerified: filters.verified,
    pJoinedFrom: filters.joinedFrom,
    pJoinedTo: filters.joinedTo,
    pSort: filters.sort,
    pLimit: limit,
    pOffset: offset
  };
}

function mapStudent(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    college: row.collegeId ? { id: row.collegeId, name: row.collegeName } : null,
    university: row.university,
    department: row.department,
    degree: row.degree,
    academicYear: row.academicYear,
    role: row.role,
    status: row.status,
    isVerified: row.isVerified,
    avatar: row.avatar,
    badge: row.badge,
    lastLoginAt: row.lastLoginAt,
    loginCount: Number(row.loginCount || 0),
    createdAt: row.createdAt,
    uploadsCount: Number(row.uploadsCount || 0),
    totalDownloadsReceived: Number(row.totalDownloadsReceived || 0),
    bookmarksCount: Number(row.bookmarksCount || 0),
    commentsCount: Number(row.commentsCount || 0),
    reportsAgainstCount: Number(row.reportsAgainstCount || 0),
    totalCount: Number(row.totalCount || 0)
  };
}

async function writeAudit(req, action, targetUserId = null, details = {}) {
  await insertRows('admin_audit_logs', {
    adminId: req.user.id,
    action,
    targetUserId,
    details,
    ipAddress: req.ip || null
  }, { select: 'id' });
}

async function findStudent(id, select = 'id,name,email,role,status,is_verified') {
  const [student] = await selectRows('users', {
    select,
    filters: { id: eq(id), role: eq('student') },
    limit: 1
  });
  if (!student) throw new AppError('Student not found.', 404);
  return student;
}

export const getAdminUserStats = asyncHandler(async (_req, res) => {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const weekStart = new Date();
  weekStart.setUTCHours(0, 0, 0, 0);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));

  const [total, verified, unverified, suspended, newThisWeek, newThisMonth, collegeCounts] = await Promise.all([
    countRows('users', { role: eq('student') }),
    countRows('users', { role: eq('student'), is_verified: eq(true) }),
    countRows('users', { role: eq('student'), is_verified: eq(false) }),
    countRows('users', { role: eq('student'), status: eq('suspended') }),
    countRows('users', { role: eq('student'), created_at: `gte.${weekStart.toISOString()}` }),
    countRows('users', { role: eq('student'), created_at: `gte.${monthStart.toISOString()}` }),
    callRpc('get_college_student_counts')
  ]);
  const collegeIds = collegeCounts.map(({ collegeId }) => collegeId).filter(Boolean);
  const colleges = collegeIds.length
    ? await selectRows('colleges', {
      select: 'id,name,university',
      filters: { id: inList(collegeIds) }
    })
    : [];
  const collegeById = new Map(colleges.map((college) => [String(college.id), college]));

  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    stats: {
      total,
      verified,
      unverified,
      suspended,
      newThisWeek,
      newThisMonth,
      topColleges: collegeCounts
        .filter((row) => Number(row.studentCount) > 0)
        .map((row) => ({
          id: row.collegeId,
          name: collegeById.get(String(row.collegeId))?.name || 'College not listed',
          university: collegeById.get(String(row.collegeId))?.university || null,
          students: Number(row.studentCount)
        }))
        .sort((left, right) => right.students - left.students)
        .slice(0, 10)
    }
  });
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = normalizedFilters(req.query);
  const rows = await callRpc('get_admin_student_page', rpcFilters(filters, limit, (page - 1) * limit));
  const total = rows.length
    ? Number(rows[0].totalCount)
    : Number((await callRpc('get_admin_student_page', rpcFilters(filters, 1, 0)))[0]?.totalCount || 0);

  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    students: rows.map(mapStudent),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

export const getAdminUser = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.id, [
    'id', 'name', 'email', 'role', 'status', 'is_verified', 'university', 'department',
    'degree', 'academic_year', 'avatar', 'badge', 'created_at', 'updated_at',
    'last_login_at', 'login_count', 'suspended_reason', 'suspended_at', 'suspended_by',
    'terms_accepted_at', 'college:colleges(id,name,university)'
  ].join(','));
  const [metrics, uploads, downloads, comments, reportsMade, reportsAgainst] = await Promise.all([
    callRpc('get_admin_student_metrics', { targetUserId: student.id }),
    selectRows('resources', {
      select: 'id,title,status,created_at,download_count,file_type',
      filters: { uploader_id: eq(student.id) },
      order: 'created_at.desc',
      limit: 20
    }),
    selectRows('downloads', {
      select: 'id,created_at,resource:resources!downloads_resource_id_fkey(id,title)',
      filters: { user_id: eq(student.id) },
      order: 'created_at.desc',
      limit: 20
    }),
    selectRows('comments', {
      select: 'id,body,created_at,resource:resources!comments_resource_id_fkey(id,title)',
      filters: { user_id: eq(student.id) },
      order: 'created_at.desc',
      limit: 20
    }),
    selectRows('reports', {
      select: 'id,reason,details,status,created_at,resource:resources!reports_resource_id_fkey(id,title)',
      filters: { reporter_id: eq(student.id) },
      order: 'created_at.desc',
      limit: 20
    }),
    selectRows('reports', {
      select: 'id,reason,details,status,created_at,resource:resources!reports_resource_id_fkey!inner(id,title,uploader_id)',
      filters: { 'resource.uploader_id': eq(student.id) },
      order: 'created_at.desc',
      limit: 20
    })
  ]);
  const [counts] = metrics;
  const activity = [
    ...uploads.map((item) => ({ id: item.id, kind: 'upload', title: item.title, createdAt: item.createdAt })),
    ...downloads.map((item) => ({ id: item.id, kind: 'download', title: item.resource?.title || 'Resource download', createdAt: item.createdAt })),
    ...comments.map((item) => ({ id: item.id, kind: 'comment', title: item.resource?.title || 'Resource comment', createdAt: item.createdAt })),
    ...reportsMade.map((item) => ({ id: item.id, kind: 'report', title: item.resource?.title || 'Resource report', createdAt: item.createdAt })),
    ...reportsAgainst.map((item) => ({ id: item.id, kind: 'report against upload', title: item.resource?.title || 'Reported resource', createdAt: item.createdAt }))
  ].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt)).slice(0, 30);

  await writeAudit(req, 'view_profile', student.id);
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    student: {
      id: student.id,
      name: student.name,
      email: student.email,
      role: student.role,
      status: student.status,
      isVerified: student.isVerified,
      university: student.university,
      department: student.department,
      degree: student.degree,
      academicYear: student.academicYear,
      avatar: student.avatar,
      badge: student.badge,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
      lastLoginAt: student.lastLoginAt,
      loginCount: Number(student.loginCount || 0),
      suspendedReason: student.suspendedReason,
      suspendedAt: student.suspendedAt,
      suspendedBy: student.suspendedBy,
      termsAcceptedAt: student.termsAcceptedAt,
      college: student.college,
      counts: {
        uploads: Number(counts?.uploadsCount || 0),
        downloadsReceived: Number(counts?.totalDownloadsReceived || 0),
        bookmarks: Number(counts?.bookmarksCount || 0),
        comments: Number(counts?.commentsCount || 0),
        reportsAgainst: Number(counts?.reportsAgainstCount || 0)
      },
      uploads,
      downloads,
      comments,
      reportsMade,
      reportsAgainst,
      activity
    }
  });
});

export const updateAdminUser = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.id);
  const changes = {};
  const changedFields = [];
  const fields = {
    fullName: 'name',
    university: 'university',
    department: 'department',
    degree: 'degree',
    academicYear: 'academicYear',
    collegeId: 'collegeId',
    role: 'role'
  };
  for (const [field, column] of Object.entries(fields)) {
    if (req.body[field] !== undefined) {
      changes[column] = field === 'collegeId' && !req.body[field]
        ? null
        : field === 'academicYear' && !req.body[field]
          ? null
          : req.body[field];
      changedFields.push(field);
    }
  }
  if (req.body.email !== undefined) {
    const email = req.body.email.toLowerCase();
    if (email !== student.email.toLowerCase()) {
      const [existing] = await selectRows('users', {
        select: 'id',
        filters: { email: `ilike.${email}` },
        limit: 1
      });
      if (existing && existing.id !== student.id) throw new AppError('An account with this email already exists.', 409);
      changes.email = email;
      changedFields.push('email');
    }
  }
  if (changes.role && student.id === req.user.id && changes.role !== 'admin') {
    throw new AppError('You cannot remove your own administrator role.', 400);
  }
  const [updated] = await updateRows('users', { id: eq(student.id) }, changes, {
    select: 'id,name,email,role,status,is_verified,university,department,degree,academic_year,college:colleges(id,name,university)'
  });
  await writeAudit(req, 'edit_profile', student.id, { fields: changedFields });
  res.json({ success: true, student: updated });
});

export const setAdminUserStatus = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.id);
  if (student.id === req.user.id && req.body.status === 'suspended') {
    throw new AppError('You cannot suspend your own administrator account.', 400);
  }
  const changes = req.body.status === 'suspended'
    ? { status: 'suspended', suspendedReason: req.body.reason.trim(), suspendedAt: new Date().toISOString(), suspendedBy: req.user.id }
    : { status: 'active', suspendedReason: null, suspendedAt: null, suspendedBy: null };
  await updateRows('users', { id: eq(student.id) }, changes);
  await writeAudit(req, req.body.status === 'suspended' ? 'suspend' : 'activate', student.id,
    req.body.status === 'suspended' ? { reason: changes.suspendedReason } : {});
  res.json({ success: true, message: req.body.status === 'suspended' ? 'Student suspended.' : 'Student activated.' });
});

export const verifyAdminUser = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.id);
  if (student.isVerified) throw new AppError('This student is already verified.', 409);
  await updateRows('users', { id: eq(student.id) }, {
    isVerified: true,
    verificationToken: null,
    verificationTokenExpires: null
  });
  await writeAudit(req, 'verify_email', student.id);
  res.json({ success: true, message: 'Student email marked as verified.' });
});

export const sendAdminUserReset = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.id, 'id,name,email,role');
  if (!isMailTransportConfigured()) {
    throw new AppError('Password reset email is unavailable because SMTP is not configured on this server.', 503);
  }
  const mailTransport = getMailTransport();
  const token = randomBytes(32).toString('hex');
  const resetToken = createHash('sha256').update(token).digest('hex');
  await updateRows('users', { id: eq(student.id) }, {
    resetToken,
    resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000).toISOString()
  });
  try {
    await mailTransport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: student.email,
      subject: 'Reset your InterCollege Connect password',
      text: `An administrator requested a password reset for your account. Reset your password within one hour: ${env.clientUrl}/reset-password/${token}`,
      html: `<p>An administrator requested a password reset for your account.</p><p><a href="${env.clientUrl}/reset-password/${token}">Reset your password</a>. This link expires in one hour.</p>`
    });
  } catch (error) {
    await updateRows('users', { id: eq(student.id) }, { resetToken: null, resetTokenExpires: null });
    throw error;
  }
  await writeAudit(req, 'send_reset_email', student.id);
  res.json({ success: true, message: 'Password reset email sent.' });
});

async function getUserAssets(userId) {
  const assets = [];
  for (let offset = 0; ; offset += 500) {
    const batch = await selectRows('resources', {
      select: 'id,public_id,file_url',
      filters: { uploader_id: eq(userId) },
      order: 'created_at.asc',
      limit: 500,
      offset
    });
    assets.push(...batch);
    if (batch.length < 500) return assets;
  }
}

async function deleteStudentRecord(req, studentId) {
  const student = await findStudent(studentId, 'id,name,email,role,avatar,avatar_public_id');
  const assets = await getUserAssets(student.id);
  if (assets.some((asset) => !isSupabaseResource(asset))) {
    throw new AppError('Some older files must be migrated from their previous storage provider before this account can be deleted.', 409);
  }
  if (student.avatarPublicId && !isSupabaseAvatar(student.avatar, student.avatarPublicId)) {
    throw new AppError('The older profile image must be migrated from its previous storage provider before this account can be deleted.', 409);
  }
  for (const asset of assets) await deleteStoredResource(asset);
  if (student.avatarPublicId) await deleteStoredAvatar(student.avatar, student.avatarPublicId);
  await deleteRows('users', { id: eq(student.id) });
  await writeAudit(req, 'delete_account', student.id);
}

export const deleteAdminUser = asyncHandler(async (req, res) => {
  const student = await findStudent(req.params.id);
  if (student.id === req.user.id) throw new AppError('You cannot delete your own account from this route.', 400);
  if (String(req.body.confirmEmail).trim().toLowerCase() !== student.email.toLowerCase()) {
    throw new AppError('Confirmation email does not match the student account.', 400);
  }
  await deleteStudentRecord(req, student.id);
  res.json({ success: true, message: 'Student and associated personal data deleted.' });
});

export const bulkAdminUsers = asyncHandler(async (req, res) => {
  if (!req.body.confirmed) throw new AppError('Confirm this bulk action before continuing.', 400);
  const { action, userIds } = req.body;
  const users = await selectRows('users', {
    select: 'id,name,role,status',
    filters: { id: inList(userIds), role: eq('student') },
    limit: 50
  });
  if (users.length !== userIds.length) throw new AppError('One or more selected students no longer exist.', 404);
  if (users.some(({ id }) => id === req.user.id)) {
    throw new AppError('You cannot suspend or delete your own administrator account.', 400);
  }

  if (action === 'delete') {
    for (const user of users) await deleteStudentRecord(req, user.id);
  } else {
    for (const user of users) {
      const changes = action === 'suspend'
        ? { status: 'suspended', suspendedReason: req.body.reason.trim(), suspendedAt: new Date().toISOString(), suspendedBy: req.user.id }
        : { status: 'active', suspendedReason: null, suspendedAt: null, suspendedBy: null };
      await updateRows('users', { id: eq(user.id) }, changes);
      await writeAudit(req, action, user.id,
        action === 'suspend' ? { reason: changes.suspendedReason, bulk: true } : { bulk: true });
    }
  }
  await writeAudit(req, `bulk_${action}`, null, { userIds, count: userIds.length });
  const actionText = { delete: 'deleted', suspend: 'suspended', activate: 'activated' }[action];
  res.json({ success: true, message: `${users.length} student account${users.length === 1 ? '' : 's'} ${actionText}.` });
});

async function writeExportChunk(req, res, chunk) {
  if (req.aborted || res.destroyed) return false;
  return new Promise((resolve) => {
    const cleanup = () => {
      res.removeListener('drain', onDrain);
      res.removeListener('close', onClose);
    };
    const onDrain = () => {
      cleanup();
      resolve(true);
    };
    const onClose = () => {
      cleanup();
      resolve(false);
    };
    if (res.write(chunk)) return resolve(true);
    res.once('drain', onDrain);
    res.once('close', onClose);
  });
}

export const exportAdminUsers = asyncHandler(async (req, res) => {
  const filters = normalizedFilters(req.query);
  await writeAudit(req, 'export_users', null, { filters });
  res.set({
    'Cache-Control': 'no-store',
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="intercollege-students.csv"'
  });
  const headings = ['name', 'email', 'college', 'university', 'department', 'degree', 'academic year', 'status', 'verified', 'joined date', 'uploads', 'downloads'];
  if (!await writeExportChunk(req, res, `${headings.map(escapeCsvCell).join(',')}\r\n`)) return;
  for (let offset = 0; ; offset += 500) {
    const rows = await callRpc('get_admin_student_page', rpcFilters(filters, 500, offset));
    if (!rows.length) break;
    for (const row of rows) {
      const values = [
        row.name,
        row.email,
        row.collegeName,
        row.university,
        row.department,
        row.degree,
        row.academicYear,
        row.status,
        row.isVerified ? 'yes' : 'no',
        row.createdAt ? new Date(row.createdAt).toISOString() : '',
        row.uploadsCount,
        row.totalDownloadsReceived
      ];
      if (!await writeExportChunk(req, res, `${values.map(escapeCsvCell).join(',')}\r\n`)) return;
    }
    if (rows.length < 500) break;
  }
  res.end();
});

export const listAdminAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit } = pageParams(req.query);
  const filters = {
    ...(req.query.action ? { action: eq(req.query.action) } : {}),
    ...(req.query.adminId ? { admin_id: eq(req.query.adminId) } : {}),
    ...(req.query.targetUserId ? { target_user_id: eq(req.query.targetUserId) } : {})
  };
  if (req.query.from && req.query.to) {
    filters.and = `(created_at.gte.${req.query.from},created_at.lte.${req.query.to}T23:59:59.999Z)`;
  } else if (req.query.from) filters.created_at = `gte.${req.query.from}`;
  else if (req.query.to) filters.created_at = `lte.${req.query.to}T23:59:59.999Z`;
  const [result, total] = await Promise.all([
    selectRows('admin_audit_logs', {
      select: 'id,admin_id,action,target_user_id,details,ip_address,created_at,admin:users!admin_audit_logs_admin_id_fkey(id,name,email)',
      filters,
      order: 'created_at.desc',
      limit,
      offset: (page - 1) * limit,
      count: true
    }),
    countRows('admin_audit_logs', filters)
  ]);
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    auditLogs: result.rows,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

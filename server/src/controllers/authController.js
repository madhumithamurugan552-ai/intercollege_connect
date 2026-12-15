import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { callRpc, deleteRows, eq, insertRows, selectRows, updateRows } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getMailTransport } from '../utils/mailer.js';
import { signToken } from '../utils/token.js';
import { env } from '../config/env.js';
import { findOrCreateCollege } from '../utils/catalog.js';
import { shouldSkipEmailVerification } from '../utils/emailVerification.js';

const userSelect = [
  'id', 'name', 'email', 'role', 'university', 'department', 'degree',
  'academic_year', 'avatar', 'badge', 'theme', 'is_verified', 'status',
  'created_at', 'suspended_reason', 'college:colleges(id,name,university)'
].join(',');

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

const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const createToken = () => randomBytes(32).toString('hex');

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, college, university, department, degree, academicYear } = req.body;
  const [existing] = await selectRows('users', {
    select: 'id',
    filters: { email: eq(email.toLowerCase()) },
    limit: 1
  });
  if (existing) throw new AppError('An account with this email already exists', 409);

  const skipEmailVerification = shouldSkipEmailVerification({
    nodeEnv: env.nodeEnv,
    smtpHost: process.env.SMTP_HOST,
    smtpUser: process.env.SMTP_USER,
    smtpPassword: process.env.SMTP_PASSWORD
  });
  const mailTransport = skipEmailVerification ? null : getMailTransport();
  const collegeId = await findOrCreateCollege(college, university);
  const verificationToken = mailTransport ? createToken() : null;
  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await insertRows('users', {
    name: fullName,
    email: email.toLowerCase(),
    passwordHash,
    collegeId,
    university,
    department,
    degree,
    academicYear,
    termsAcceptedAt: new Date().toISOString(),
    isVerified: !mailTransport,
    verificationToken: verificationToken ? hashToken(verificationToken) : null,
    verificationTokenExpires: verificationToken
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : null
  });

  if (mailTransport) {
    try {
      await mailTransport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: 'Verify your InterCollege Connect account',
        text: `Welcome to InterCollege Connect. Verify your email within 24 hours: ${env.clientUrl}/verify-email/${verificationToken}`,
        html: `<p>Welcome to InterCollege Connect.</p><p><a href="${env.clientUrl}/verify-email/${verificationToken}">Verify your email address</a>. This link expires in 24 hours.</p>`
      });
    } catch (error) {
      await deleteRows('users', { id: eq(user.id) });
      throw error;
    }
  }

  res.status(201).json({
    success: true,
    requiresEmailVerification: Boolean(mailTransport),
    message: mailTransport
      ? 'Account created. Check your email for a verification link.'
      : 'Account created. You can now sign in.'
  });
});

export const login = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: `${userSelect},password_hash`,
    filters: { email: eq(req.body.email.toLowerCase()) },
    limit: 1
  });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new AppError('Email or password is incorrect', 401);
  }
  if (user.status !== 'active') {
    throw new AppError(
      user.suspendedReason
        ? `This account has been suspended. Reason: ${user.suspendedReason}`
        : 'This account has been suspended.',
      403
    );
  }
  if (!user.isVerified) throw new AppError('Please verify your email before signing in', 403);

  await callRpc('record_user_login', { targetUserId: user.id });
  res.json({ success: true, user: safeUser(user), token: signToken(user.id) });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: 'id',
    filters: {
      verification_token: eq(hashToken(req.params.token)),
      verification_token_expires: `gt.${new Date().toISOString()}`
    },
    limit: 1
  });
  if (!user) throw new AppError('This verification link is invalid or has expired', 400);

  await updateRows('users', { id: eq(user.id) }, {
    isVerified: true,
    verificationToken: null,
    verificationTokenExpires: null
  });
  res.json({ success: true, message: 'Your email is verified. You can now sign in.' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: 'id,email',
    filters: { email: eq(req.body.email.toLowerCase()) },
    limit: 1
  });
  if (user) {
    const mailTransport = getMailTransport();
    const resetToken = createToken();
    await updateRows('users', { id: eq(user.id) }, {
      resetToken: hashToken(resetToken),
      resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000).toISOString()
    });
    await mailTransport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: 'Reset your InterCollege Connect password',
      text: `Reset your password within one hour: ${env.clientUrl}/reset-password/${resetToken}`,
      html: `<p>Use the link below to reset your password. This link expires in one hour.</p><p><a href="${env.clientUrl}/reset-password/${resetToken}">Reset password</a></p>`
    });
  }
  res.json({ success: true, message: 'If an account exists for that email, a password reset link has been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const [user] = await selectRows('users', {
    select: 'id',
    filters: {
      reset_token: eq(hashToken(req.params.token)),
      reset_token_expires: `gt.${new Date().toISOString()}`
    },
    limit: 1
  });
  if (!user) throw new AppError('This password reset link is invalid or has expired', 400);

  await updateRows('users', { id: eq(user.id) }, {
    passwordHash: await bcrypt.hash(req.body.password, 12),
    resetToken: null,
    resetTokenExpires: null
  });
  res.json({ success: true, message: 'Your password has been reset. You can now sign in.' });
});

export const currentUser = asyncHandler(async (req, res) => {
  res.json({ success: true, user: safeUser(req.user) });
});

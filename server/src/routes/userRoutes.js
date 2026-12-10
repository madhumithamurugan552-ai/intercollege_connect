import { Router } from 'express';
import { body, oneOf, param } from 'express-validator';
import {
  createSupportFeedback,
  deleteMyAccount,
  getPublicProfile,
  listMyBookmarks,
  listMyRecentlyViewed,
  updatePassword,
  updateProfile,
  uploadProfileAvatar
} from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter, uploadLimiter } from '../middleware/rateLimiter.js';
import { avatarUpload } from '../middleware/avatarUpload.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const strongPassword = (field) => body(field)
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  .matches(/[a-z]/).withMessage('Password must include a lowercase letter')
  .matches(/[A-Z]/).withMessage('Password must include an uppercase letter')
  .matches(/\d/).withMessage('Password must include a number')
  .matches(/[^A-Za-z0-9]/).withMessage('Password must include a symbol');

router.put('/me', authenticate, [
  oneOf([
    body('fullName').exists(),
    body('college').exists(),
    body('university').exists(),
    body('department').exists(),
    body('degree').exists(),
    body('academicYear').exists(),
    body('theme').exists()
  ], 'Provide at least one profile field'),
  body('fullName').optional().trim().notEmpty().isLength({ max: 100 }),
  body('college').optional().trim().notEmpty().isLength({ max: 150 }),
  body('university').optional().trim().isLength({ max: 150 }),
  body('department').optional().trim().isLength({ max: 100 }),
  body('degree').optional().trim().isLength({ max: 100 }),
  body('academicYear').optional().isInt({ min: 1, max: 10 }).toInt(),
  body('theme').optional().isIn(['light', 'dark']).withMessage('Theme must be light or dark')
], validate, updateProfile);

router.put('/me/password', authenticate, authLimiter, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  strongPassword('password')
], validate, updatePassword);
router.put('/me/avatar', authenticate, uploadLimiter, avatarUpload.single('avatar'), [
  body('avatar').custom((_value, { req }) => Boolean(req.file)).withMessage('Choose an avatar image to upload')
], validate, uploadProfileAvatar);
router.get('/me/bookmarks', authenticate, listMyBookmarks);
router.get('/me/history', authenticate, listMyRecentlyViewed);
router.post('/me/feedback', authenticate, authLimiter, [
  body('category').optional().isIn(['support', 'bug', 'feedback']),
  body('subject').trim().notEmpty().isLength({ max: 150 }).withMessage('Subject must be 150 characters or fewer'),
  body('message').trim().notEmpty().isLength({ max: 5000 }).withMessage('Message must be 5,000 characters or fewer')
], validate, createSupportFeedback);
router.delete('/me', authenticate, authLimiter, [
  body('password').notEmpty().withMessage('Password is required to delete your account')
], validate, deleteMyAccount);

router.get('/:id/public', param('id').isUUID().withMessage('Invalid user ID'), validate, getPublicProfile);
router.get('/:id', param('id').isUUID().withMessage('Invalid user ID'), validate, getPublicProfile);

export default router;

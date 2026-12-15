import { Router } from 'express';
import { body, oneOf, param, query } from 'express-validator';
import {
  bulkAdminUsers,
  deleteAdminUser,
  exportAdminUsers,
  getAdminUser,
  getAdminUserStats,
  listAdminUsers,
  sendAdminUserReset,
  setAdminUserStatus,
  updateAdminUser,
  verifyAdminUser
} from '../controllers/studentAdminController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { adminLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idParam = param('id').isUUID().withMessage('Invalid student ID.');
const sortValues = ['newest', 'oldest', 'name', 'uploads', 'downloads', 'lastLogin'];

const listValidation = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('q').optional().trim().isLength({ max: 100 }),
  query('search').optional().trim().isLength({ max: 100 }),
  query('college').optional().isUUID(),
  query('university').optional().trim().isLength({ max: 150 }),
  query('department').optional().trim().isLength({ max: 100 }),
  query('degree').optional().trim().isLength({ max: 100 }),
  query('academicYear').optional().isInt({ min: 1, max: 10 }).toInt(),
  query('status').optional().isIn(['all', 'active', 'suspended']),
  query('verified').optional().isIn(['yes', 'no']),
  query('joinedFrom').optional().matches(/^\d{4}-\d{2}-\d{2}$/).isISO8601({ strict: true, strictSeparator: true }),
  query('joinedTo').optional().matches(/^\d{4}-\d{2}-\d{2}$/).isISO8601({ strict: true, strictSeparator: true }),
  query('sort').optional().isIn(sortValues),
  query('joinedTo').custom((joinedTo, { req }) => {
    if (joinedTo && req.query.joinedFrom && joinedTo < req.query.joinedFrom) {
      throw new Error('Joined-to date must be on or after joined-from date.');
    }
    return true;
  })
];

router.use(authenticate, authorize('admin'), adminLimiter);

router.get('/stats', getAdminUserStats);
router.get('/export', [
  query('format').equals('csv'),
  ...listValidation
], validate, exportAdminUsers);
router.get('/', listValidation, validate, listAdminUsers);
router.get('/:id', idParam, validate, getAdminUser);
router.put('/:id', idParam, [
  oneOf([
    body('fullName').exists(),
    body('email').exists(),
    body('collegeId').exists(),
    body('university').exists(),
    body('department').exists(),
    body('degree').exists(),
    body('academicYear').exists(),
    body('role').exists()
  ], 'Provide at least one profile field to update.'),
  body('fullName').optional().trim().notEmpty().isLength({ min: 1, max: 100 }),
  body('email').optional().trim().isEmail().normalizeEmail().isLength({ max: 254 }),
  body('collegeId').optional({ values: 'falsy' }).isUUID(),
  body('university').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('department').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  body('degree').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  body('academicYear').optional({ values: 'falsy' }).isInt({ min: 1, max: 10 }).toInt(),
  body('role').optional().isIn(['student', 'admin'])
], validate, updateAdminUser);
router.patch('/:id/status', idParam, [
  body('status').isIn(['active', 'suspended']),
  body('reason').if((value, { req }) => req.body.status === 'suspended')
    .trim().notEmpty().isLength({ max: 1000 })
], validate, setAdminUserStatus);
router.post('/:id/verify', idParam, validate, verifyAdminUser);
router.post('/:id/send-reset', idParam, validate, sendAdminUserReset);
router.delete('/:id', idParam, [
  body('confirmEmail').trim().isEmail().normalizeEmail()
], validate, deleteAdminUser);
router.post('/bulk', [
  body('action').isIn(['suspend', 'activate', 'delete']),
  body('userIds').isArray({ min: 1, max: 50 }),
  body('userIds.*').isUUID(),
  body('confirmed').isBoolean().toBoolean(),
  body('reason').if((value, { req }) => req.body.action === 'suspend')
    .trim().notEmpty().isLength({ max: 1000 })
], validate, bulkAdminUsers);

export default router;

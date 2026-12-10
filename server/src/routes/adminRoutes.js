import { Router } from 'express';
import { body, oneOf, param, query } from 'express-validator';
import {
  createAdminCategory,
  createAdminCollege,
  deactivateAdminCategory,
  deactivateAdminCollege,
  dismissAdminReport,
  getAdminOverview,
  getAdminStatistics,
  listAdminActivity,
  listAdminCategories,
  listAdminColleges,
  listAdminReports,
  listAdminStudents,
  listAdminUploads,
  removeAdminUpload,
  removeReportedResource,
  removeStudent,
  setStudentStatus,
  updateAdminCategory,
  updateAdminCollege
} from '../controllers/adminController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idParam = param('id').isUUID().withMessage('Invalid record ID');
const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
];
const searchValidation = query('q').optional().trim().isLength({ max: 100 }).withMessage('Search must be 100 characters or fewer');

router.use(authenticate, authorize('admin'));

router.get('/overview', getAdminOverview);
router.get('/statistics', getAdminStatistics);
router.get('/activity', listAdminActivity);

router.get('/students', [
  ...paginationValidation,
  searchValidation,
  query('status').optional().isIn(['all', 'active', 'suspended'])
], validate, listAdminStudents);
router.patch('/students/:id/status', idParam, body('status').isIn(['active', 'suspended']), validate, setStudentStatus);
router.delete('/students/:id', idParam, validate, removeStudent);

router.get('/colleges', [
  ...paginationValidation,
  searchValidation,
  query('status').optional().isIn(['all', 'active', 'inactive'])
], validate, listAdminColleges);
router.post('/colleges', [
  body('name').trim().notEmpty().isLength({ max: 150 }),
  body('university').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('location').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('website').optional({ values: 'falsy' }).trim().isURL({ require_protocol: true }).isLength({ max: 300 })
], validate, createAdminCollege);
router.put('/colleges/:id', idParam, [
  oneOf([
    body('name').exists(),
    body('university').exists(),
    body('location').exists(),
    body('website').exists(),
    body('isActive').exists()
  ], 'Provide at least one college field to update'),
  body('name').optional().trim().notEmpty().isLength({ max: 150 }),
  body('university').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('location').optional({ values: 'falsy' }).trim().isLength({ max: 150 }),
  body('website').optional({ values: 'falsy' }).trim().isURL({ require_protocol: true }).isLength({ max: 300 }),
  body('isActive').optional().isBoolean().toBoolean()
], validate, updateAdminCollege);
router.delete('/colleges/:id', idParam, validate, deactivateAdminCollege);

router.get('/categories', [
  ...paginationValidation,
  searchValidation,
  query('status').optional().isIn(['all', 'active', 'inactive']),
  query('type').optional().isIn(['all', 'academic', 'placement'])
], validate, listAdminCategories);
router.post('/categories', [
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('type').isIn(['academic', 'placement']),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('isFeatured').optional().isBoolean().toBoolean()
], validate, createAdminCategory);
router.put('/categories/:id', idParam, [
  oneOf([
    body('name').exists(),
    body('type').exists(),
    body('description').exists(),
    body('isFeatured').exists(),
    body('isActive').exists()
  ], 'Provide at least one category field to update'),
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('type').optional().isIn(['academic', 'placement']),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('isFeatured').optional().isBoolean().toBoolean(),
  body('isActive').optional().isBoolean().toBoolean()
], validate, updateAdminCategory);
router.delete('/categories/:id', idParam, validate, deactivateAdminCategory);

router.get('/uploads', [
  ...paginationValidation,
  searchValidation,
  query('status').optional().isIn(['all', 'active', 'removed']),
  query('category').optional().isUUID().withMessage('Invalid category ID')
], validate, listAdminUploads);
router.delete('/uploads/:id', idParam, validate, removeAdminUpload);

router.get('/reports', [
  ...paginationValidation,
  searchValidation,
  query('status').optional().isIn(['all', 'open', 'reviewed', 'dismissed'])
], validate, listAdminReports);
router.patch('/reports/:id/dismiss', idParam, validate, dismissAdminReport);
router.patch('/reports/:id/remove-resource', idParam, validate, removeReportedResource);

export default router;

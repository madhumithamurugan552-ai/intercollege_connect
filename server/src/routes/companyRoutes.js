import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createCompanyExperience,
  deleteCompanyExperience,
  getCompany,
  listCompanies,
  listCompanyExperiences,
  updateCompanySelectionProcess
} from '../controllers/companyController.js';
import { authenticate } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const slugValidation = param('slug').matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage('Invalid company slug');

const experienceValidation = [
  body('college').isUUID().withMessage('Select a valid college'),
  body('year').isInt({ min: 2000, max: new Date().getFullYear() + 1 }).withMessage('Enter a valid interview year').toInt(),
  body('role').trim().notEmpty().isLength({ max: 120 }).withMessage('Role must be 120 characters or fewer'),
  body('rounds').isArray({ min: 1, max: 12 }).withMessage('Add between 1 and 12 interview rounds'),
  body('rounds.*.title').trim().notEmpty().isLength({ max: 150 }).withMessage('Each round needs a title'),
  body('rounds.*.details').trim().notEmpty().isLength({ max: 2000 }).withMessage('Each round needs details'),
  body('summary').trim().notEmpty().isLength({ max: 4000 }).withMessage('Summary must be 4,000 characters or fewer'),
  body('tips').trim().notEmpty().isLength({ max: 3000 }).withMessage('Tips must be 3,000 characters or fewer')
];

router.get('/', [
  query('q').optional().trim().isLength({ max: 100 }).withMessage('Search must be 100 characters or fewer'),
  validate
], listCompanies);
router.get('/:slug/experiences', slugValidation,
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  validate, listCompanyExperiences);
router.post('/:slug/experiences', authenticate, slugValidation, ...experienceValidation, validate, createCompanyExperience);
router.delete('/:slug/experiences/:experienceId', authenticate, slugValidation,
  param('experienceId').isUUID().withMessage('Invalid experience ID'), validate, deleteCompanyExperience);
router.put('/:slug/selection-process', authenticate, slugValidation, authorize('admin'), [
  body('selectionProcess').isArray({ max: 20 }).withMessage('Selection process can contain up to 20 rounds'),
  body('selectionProcess.*.title').trim().notEmpty().isLength({ max: 150 }).withMessage('Each round needs a title'),
  body('selectionProcess.*.details').trim().notEmpty().isLength({ max: 2000 }).withMessage('Each round needs details'),
  validate
], updateCompanySelectionProcess);
router.get('/:slug', slugValidation, validate, getCompany);

export default router;

import { Router } from 'express';
import { body, oneOf, param, query } from 'express-validator';
import {
  bookmarkResource,
  createResource,
  createComment,
  deleteResource,
  deleteComment,
  downloadResource,
  getResource,
  getResourceFile,
  likeResource,
  listMyResources,
  listComments,
  listResources,
  previewResource,
  rateResource,
  reportResource,
  unbookmarkResource,
  unlikeResource,
  updateResource
} from '../controllers/resourceController.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { requireResourceOwner } from '../middleware/resourceAccess.js';
import { upload } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const metadataValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 180 }),
  body('description').trim().notEmpty().withMessage('Description is required').isLength({ max: 5000 }),
  body('college').isUUID().withMessage('Select a valid college'),
  body('department').trim().notEmpty().withMessage('Department is required').isLength({ max: 100 }),
  body('subject').trim().notEmpty().withMessage('Subject is required').isLength({ max: 150 }),
  body('category').isUUID().withMessage('Select a valid category'),
  body('company').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  body('academicYear').isInt({ min: 1, max: 10 }).withMessage('Select a valid academic year').toInt()
];
const resourceIdValidation = [
  param('id').isUUID().withMessage('Invalid resource ID'),
  validate
];
const exploreQueryValidation = [
  query('q').optional().trim().isLength({ max: 100 }).withMessage('Search must be 100 characters or fewer'),
  query('search').optional().trim().isLength({ max: 100 }).withMessage('Search must be 100 characters or fewer'),
  query('college').optional().trim().isLength({ max: 120 }),
  query('university').optional().trim().isLength({ max: 120 }),
  query('department').optional().trim().isLength({ max: 100 }),
  query('academicYear').optional().isInt({ min: 1, max: 10 }),
  query('subject').optional().trim().isLength({ max: 150 }),
  query('category').optional().isLength({ max: 300 }),
  query('type').optional().isIn(['academic', 'placement']),
  query('company').optional().trim().isLength({ max: 120 }),
  query('sort').optional().isIn(['newest', 'trending', 'mostDownloaded', 'topRated']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  validate
];

router.get('/mine', authenticate, listMyResources);
router.post('/', authenticate, uploadLimiter, upload.single('file'), [
  ...metadataValidation,
  body('file').custom((_value, { req }) => Boolean(req.file)).withMessage('Choose a resource file')
], validate, createResource);
router.put('/:id', authenticate, param('id').isUUID().withMessage('Invalid resource ID'), validate,
  uploadLimiter, requireResourceOwner, upload.single('file'), [
    oneOf([
      body('title').exists(),
      body('description').exists(),
      body('college').exists(),
      body('department').exists(),
      body('subject').exists(),
      body('category').exists(),
      body('company').exists(),
      body('academicYear').exists(),
      body('file').custom((_value, { req }) => Boolean(req.file))
    ], 'Provide at least one field to update'),
    body('title').optional().trim().notEmpty().isLength({ max: 180 }),
    body('description').optional().trim().notEmpty().isLength({ max: 5000 }),
    body('college').optional().isUUID().withMessage('Select a valid college'),
    body('department').optional().trim().notEmpty().isLength({ max: 100 }),
    body('subject').optional().trim().notEmpty().isLength({ max: 150 }),
    body('category').optional().isUUID().withMessage('Select a valid category'),
    body('company').optional().trim().isLength({ max: 100 }),
    body('academicYear').optional().isInt({ min: 1, max: 10 }).withMessage('Select a valid academic year').toInt()
  ], validate, updateResource);
router.delete('/:id', authenticate, param('id').isUUID().withMessage('Invalid resource ID'), validate,
  requireResourceOwner, deleteResource);
router.delete('/comments/:commentId', authenticate,
  param('commentId').isUUID().withMessage('Invalid comment ID'), validate, deleteComment);
router.get('/:id/file', resourceIdValidation, getResourceFile);
router.get('/:id/preview', resourceIdValidation, optionalAuthenticate, previewResource);
router.get('/:id/download', resourceIdValidation, authenticate, downloadResource);
router.get('/:id/comments', resourceIdValidation, listComments);
router.post('/:id/comments', resourceIdValidation, authenticate,
  body('body').trim().notEmpty().isLength({ max: 2000 }).withMessage('Comments must be 1–2000 characters'),
  validate, createComment);
router.post('/:id/like', resourceIdValidation, authenticate, likeResource);
router.delete('/:id/like', resourceIdValidation, authenticate, unlikeResource);
router.post('/:id/bookmark', resourceIdValidation, authenticate, bookmarkResource);
router.delete('/:id/bookmark', resourceIdValidation, authenticate, unbookmarkResource);
router.post('/:id/rating', resourceIdValidation, authenticate,
  body('value').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5').toInt(),
  validate, rateResource);
router.post('/:id/report', resourceIdValidation, authenticate,
  body('reason').trim().notEmpty().isLength({ max: 100 }).withMessage('Select a report reason'),
  body('details').optional().trim().isLength({ max: 2000 }),
  validate, reportResource);
router.get('/:id', resourceIdValidation, optionalAuthenticate, getResource);
router.get('/', exploreQueryValidation, optionalAuthenticate, listResources);

export default router;

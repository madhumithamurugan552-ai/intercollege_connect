import { Router } from 'express';
import { body } from 'express-validator';
import {
  currentUser,
  forgotPassword,
  login,
  register,
  resetPassword,
  verifyEmail
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post('/register', authLimiter, [
  body('fullName').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }),
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[a-z]/).withMessage('Password must include a lowercase letter')
    .matches(/[A-Z]/).withMessage('Password must include an uppercase letter')
    .matches(/\d/).withMessage('Password must include a number')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must include a symbol'),
  body('college').trim().notEmpty().withMessage('College is required').isLength({ max: 150 }),
  body('university').trim().notEmpty().withMessage('University is required').isLength({ max: 150 }),
  body('department').trim().notEmpty().withMessage('Department is required').isLength({ max: 100 }),
  body('degree').trim().notEmpty().withMessage('Degree is required').isLength({ max: 100 }),
  body('academicYear').isInt({ min: 1, max: 10 }).withMessage('Select a valid academic year'),
  body('termsAccepted').isBoolean().toBoolean().custom((accepted) => accepted === true)
    .withMessage('You must accept the Terms and Privacy Policy.')
], validate, register);

router.post('/login', authLimiter, [
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required')
], validate, login);

router.get('/verify/:token', authLimiter, verifyEmail);
router.post('/forgot-password', authLimiter, [
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail()
], validate, forgotPassword);
router.post('/reset-password/:token', authLimiter, [
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[a-z]/).withMessage('Password must include a lowercase letter')
    .matches(/[A-Z]/).withMessage('Password must include an uppercase letter')
    .matches(/\d/).withMessage('Password must include a number')
    .matches(/[^A-Za-z0-9]/).withMessage('Password must include a symbol')
], validate, resetPassword);
router.get('/me', authenticate, currentUser);

export default router;

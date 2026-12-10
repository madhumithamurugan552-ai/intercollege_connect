import { Router } from 'express';
import { getDashboard, getLeaderboard } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, getDashboard);
router.get('/leaderboard', getLeaderboard);

export default router;

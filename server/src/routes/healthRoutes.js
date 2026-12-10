import { Router } from 'express';
import { checkSupabaseConnection } from '../config/supabase.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logError } from '../utils/logger.js';

const router = Router();

router.get('/', asyncHandler(async (_req, res) => {
  try {
    await checkSupabaseConnection();
    res.json({
      success: true,
      status: 'ok',
      database: 'connected',
      provider: 'supabase',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logError('Health check could not reach Supabase', error);
    res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'disconnected',
      provider: 'supabase',
      timestamp: new Date().toISOString()
    });
  }
}));

export default router;

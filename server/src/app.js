import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import collegeRoutes from './routes/collegeRoutes.js';
import companyRoutes from './routes/companyRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import resourceRoutes from './routes/resourceRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import studentAdminRoutes from './routes/studentAdminRoutes.js';
import userRoutes from './routes/userRoutes.js';

const app = express();
const clientDistDir = path.resolve(fileURLToPath(new URL('../../client/dist', import.meta.url)));
const clientIndexPath = path.join(clientDistDir, 'index.html');
const hasClientBuild = fs.existsSync(clientIndexPath);

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", 'https:', "'unsafe-inline'"],
      fontSrc: ["'self'", 'https:', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      frameSrc: ["'self'", 'blob:'],
      connectSrc: ["'self'", 'https:'],
      objectSrc: ["'none'"]
    }
  }
}));
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(morgan(':method :status :response-time ms'));
app.use('/api', apiLimiter);

if (!hasClientBuild) {
  app.get('/', (_req, res) => res.json({ name: 'InterCollege Connect API', health: '/api/health' }));
}
app.use('/api/admin/users', studentAdminRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/colleges', collegeRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api', dashboardRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api', notFound);

if (hasClientBuild) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => res.sendFile(clientIndexPath));
} else {
  app.use(notFound);
}
app.use(errorHandler);

export default app;

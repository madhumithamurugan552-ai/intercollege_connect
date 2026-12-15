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

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(morgan(':method :status :response-time ms'));
app.use('/api', apiLimiter);

app.get('/', (_req, res) => res.json({ name: 'InterCollege Connect API', health: '/api/health' }));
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
app.use(notFound);
app.use(errorHandler);

export default app;

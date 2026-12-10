import app from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logError } from './utils/logger.js';

try {
  await connectDatabase();
  app.listen(env.port, () => {
    console.log(`InterCollege Connect API listening on http://localhost:${env.port}`);
  });
} catch (error) {
  logError('Server startup failed', error);
  process.exitCode = 1;
}

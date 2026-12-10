import bcrypt from 'bcryptjs';
import { eq, insertRows, selectRows } from '../config/supabase.js';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { slugifyCompanyName } from '../utils/companySlug.js';
import { logError } from '../utils/logger.js';

const categories = [
  ...[
    'Lecture Notes',
    'Question Papers',
    'Study Guides',
    'Syllabus',
    'Lab Manuals',
    'Assignments',
    'Projects',
    'Data Structures',
    'DBMS',
    'Operating Systems'
  ].map((name) => ({ name, type: 'academic', isActive: true, isFeatured: ['Data Structures', 'DBMS', 'Operating Systems'].includes(name) })),
  ...[
    'Interview Experiences',
    'Aptitude',
    'Coding',
    'Technical Interview',
    'HR Interview',
    'Resume & Career',
    'Company Papers',
    'Interview Questions',
    'Coding Practice'
  ].map((name) => ({ name, type: 'placement', isActive: true, isFeatured: ['Aptitude', 'Interview Questions', 'Coding Practice'].includes(name) }))
];

const colleges = [
  { name: 'College of Engineering, Guindy', university: 'Anna University', location: 'Chennai, Tamil Nadu' },
  { name: 'Madras Institute of Technology', university: 'Anna University', location: 'Chennai, Tamil Nadu' },
  { name: 'PSG College of Technology', university: 'Anna University', location: 'Coimbatore, Tamil Nadu' },
  { name: 'St. Joseph’s College of Engineering', university: 'Anna University', location: 'Chennai, Tamil Nadu' },
  { name: 'SRM Institute of Science and Technology', location: 'Kattankulathur, Tamil Nadu' },
  { name: 'Vellore Institute of Technology', location: 'Vellore, Tamil Nadu' }
];

const companies = ['TCS', 'Infosys', 'Accenture', 'Wipro', 'Cognizant', 'Zoho', 'Amazon', 'Microsoft', 'Google', 'Others'];

async function seed() {
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env before running the seed script');
  }
  if (env.adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters');
  }

  await connectDatabase();
  await Promise.all([
    insertRows('categories', categories, { select: 'id', upsertOn: 'type,name' }),
    insertRows('colleges', colleges.map((college) => ({ ...college, isActive: true })), {
      select: 'id',
      upsertOn: 'name'
    }),
    insertRows('companies', companies.map((name) => ({
      name,
      slug: slugifyCompanyName(name),
      logo: '',
      description: '',
      selectionProcess: [],
      active: true
    })), { select: 'id', upsertOn: 'slug' })
  ]);

  const email = env.adminEmail.toLowerCase();
  const [existingAdmin] = await selectRows('users', {
    select: 'id,role',
    filters: { email: eq(email) },
    limit: 1
  });
  if (!existingAdmin) {
    await insertRows('users', {
      name: env.adminName,
      email,
      passwordHash: await bcrypt.hash(env.adminPassword, 12),
      role: 'admin',
      isVerified: true
    }, { select: 'id' });
  } else if (existingAdmin.role !== 'admin') {
    throw new Error(`ADMIN_EMAIL ${email} is already registered as a non-admin user`);
  }

  console.log('Seed complete: admin, starter colleges, categories, and companies. No students or resources were created.');
}

seed().catch((error) => {
  logError('Seed failed', error);
  process.exitCode = 1;
});

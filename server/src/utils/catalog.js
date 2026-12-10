import { eq, insertRows, selectRows } from '../config/supabase.js';
import { slugifyCompanyName } from './companySlug.js';

async function findCollegeByName(name) {
  const escapedName = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const [college] = await selectRows('colleges', {
    select: 'id',
    filters: { name: `ilike."${escapedName}"` },
    limit: 1
  });
  return college;
}

export async function findOrCreateCollege(name, university) {
  const normalizedName = name.trim();
  const existing = await findCollegeByName(normalizedName);
  if (existing) return existing.id;
  const [college] = await insertRows('colleges', {
    name: normalizedName,
    university: university?.trim() || null
  });
  return college.id;
}

export async function findOrCreateCompany(name) {
  const normalizedName = name.trim();
  const escapedName = normalizedName.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const [existing] = await selectRows('companies', {
    select: 'id',
    filters: { name: `ilike."${escapedName}"` },
    limit: 1
  });
  if (existing) return existing.id;
  const [company] = await insertRows('companies', {
    name: normalizedName,
    slug: slugifyCompanyName(normalizedName)
  });
  return company.id;
}

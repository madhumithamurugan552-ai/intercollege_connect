import { callRpc, countRows, eq, safeLike, selectRows, updateRows, insertRows, deleteRows } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const sectionCategories = {
  aptitudePreparation: ['Aptitude'],
  codingQuestions: ['Coding', 'Coding Practice'],
  technicalInterviewQuestions: ['Technical Interview', 'Interview Questions'],
  hrInterviewQuestions: ['HR Interview'],
  trainingMaterials: ['Company Papers', 'Resume & Career']
};
const allSectionCategoryNames = Object.values(sectionCategories).flat();

async function findActiveCompany(slug) {
  const [company] = await selectRows('companies', {
    filters: { slug: eq(slug), active: eq(true) },
    limit: 1
  });
  if (!company) throw new AppError('Company not found.', 404);
  return company;
}

async function getSectionCounts(company) {
  const [categories, resourceCounts, experienceCount] = await Promise.all([
    selectRows('categories', {
      select: 'id,name',
      filters: { type: eq('placement'), is_active: eq(true) }
    }),
    callRpc('get_company_section_counts', { targetCompanyId: company.id }),
    countRows('experiences', { company_id: eq(company.id), status: eq('active') })
  ]);
  const categoryIdsByName = new Map(categories
    .filter(({ name }) => allSectionCategoryNames.includes(name))
    .map(({ id, name }) => [name, id]));
  const countsByCategory = new Map(resourceCounts.map(({ categoryId, resourceCount }) => [String(categoryId), Number(resourceCount)]));
  const counts = Object.fromEntries(Object.entries(sectionCategories).map(([section, names]) => [
    section,
    names.reduce((total, name) => total + (countsByCategory.get(String(categoryIdsByName.get(name))) || 0), 0)
  ]));
  const resourceCount = resourceCounts.reduce((total, item) => total + Number(item.resourceCount), 0);

  return {
    ...counts,
    interviewExperiences: experienceCount,
    selectionProcess: Array.isArray(company.selectionProcess) ? company.selectionProcess.length : 0,
    resourceCount
  };
}

export const listCompanies = asyncHandler(async (req, res) => {
  const filters = { active: eq(true) };
  if (req.query.q) filters.name = safeLike(req.query.q.trim());
  const companies = await selectRows('companies', {
    select: 'id,name,slug,logo,description,active',
    filters,
    order: 'name.asc',
    limit: 100
  });
  const counts = companies.length
    ? await callRpc('get_company_resource_counts', { companyIds: companies.map(({ id }) => id) })
    : [];
  const countsByCompany = new Map(counts.map(({ companyId, resourceCount }) => [String(companyId), Number(resourceCount)]));
  res.json({
    success: true,
    companies: companies.map((company) => ({
      ...company,
      resourceCount: countsByCompany.get(String(company.id)) || 0
    }))
  });
});

export const getCompany = asyncHandler(async (req, res) => {
  const company = await findActiveCompany(req.params.slug);
  const sectionCounts = await getSectionCounts(company);
  res.json({ success: true, company, sectionCounts });
});

export const listCompanyExperiences = asyncHandler(async (req, res) => {
  const company = await findActiveCompany(req.params.slug);
  const page = Number.parseInt(req.query.page, 10) || 1;
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filters = { company_id: eq(company.id), status: eq('active') };
  const [experiences, total] = await Promise.all([
    selectRows('experiences', {
      select: '*,author:users!experiences_author_id_fkey(id,name,avatar,department),college:colleges(id,name,university)',
      filters,
      order: 'created_at.desc',
      offset: (page - 1) * limit,
      limit
    }),
    countRows('experiences', filters)
  ]);
  res.json({
    success: true,
    experiences,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

export const createCompanyExperience = asyncHandler(async (req, res) => {
  const company = await findActiveCompany(req.params.slug);
  const [college] = await selectRows('colleges', {
    select: 'id',
    filters: { id: eq(req.body.college), is_active: eq(true) },
    limit: 1
  });
  if (!college) throw new AppError('Select an active college.', 400);

  const [created] = await insertRows('experiences', {
    companyId: company.id,
    authorId: req.user.id,
    collegeId: req.body.college,
    year: req.body.year,
    role: req.body.role,
    rounds: req.body.rounds,
    summary: req.body.summary,
    tips: req.body.tips
  });
  const [experience] = await selectRows('experiences', {
    select: '*,author:users!experiences_author_id_fkey(id,name,avatar,department),college:colleges(id,name,university)',
    filters: { id: eq(created.id) },
    limit: 1
  });
  res.status(201).json({ success: true, experience });
});

export const deleteCompanyExperience = asyncHandler(async (req, res) => {
  const company = await findActiveCompany(req.params.slug);
  const [experience] = await selectRows('experiences', {
    select: 'id,author_id',
    filters: { id: eq(req.params.experienceId), company_id: eq(company.id), status: eq('active') },
    limit: 1
  });
  if (!experience) throw new AppError('Interview experience not found.', 404);
  if (String(experience.authorId) !== String(req.user.id) && req.user.role !== 'admin') {
    throw new AppError('You can only delete your own interview experiences.', 403);
  }
  await deleteRows('experiences', { id: eq(experience.id) });
  res.json({ success: true, message: 'Interview experience deleted.' });
});

export const updateCompanySelectionProcess = asyncHandler(async (req, res) => {
  const company = await findActiveCompany(req.params.slug);
  const [updated] = await updateRows('companies', { id: eq(company.id) }, {
    selectionProcess: req.body.selectionProcess.map(({ title, details }) => ({ title, details }))
  });
  res.json({ success: true, company: updated });
});

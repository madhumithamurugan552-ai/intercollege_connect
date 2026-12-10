import { env } from '../src/config/env.js';
import cloudinary from '../src/config/cloudinary.js';
import {
  checkSupabaseConnection,
  countRows,
  deleteRows,
  inList,
  selectRows
} from '../src/config/supabase.js';

const pageSize = 1000;
const countTables = [
  'users', 'colleges', 'categories', 'companies', 'resources', 'comments',
  'bookmarks', 'ratings', 'likes', 'downloads', 'reports', 'view_history',
  'experiences', 'support_feedback'
];
const interactions = [
  { table: 'comments', userColumn: 'user_id', resourceColumn: 'resource_id' },
  { table: 'ratings', userColumn: 'user_id', resourceColumn: 'resource_id' },
  { table: 'bookmarks', userColumn: 'user_id', resourceColumn: 'resource_id' },
  { table: 'likes', userColumn: 'user_id', resourceColumn: 'resource_id' },
  { table: 'downloads', userColumn: 'user_id', resourceColumn: 'resource_id' },
  { table: 'reports', userColumn: 'reporter_id', resourceColumn: 'resource_id' },
  { table: 'view_history', userColumn: 'user_id', resourceColumn: 'resource_id' },
  { table: 'experiences', userColumn: 'author_id' },
  { table: 'support_feedback', userColumn: 'user_id' }
];
const suspiciousText = /\b(test|demo|sample|dummy|lorem)\b/i;
const suspiciousEmail = /@(example\.com|test\.com|mailinator\.com)$/i;

function rowId(row) {
  return String(row.id || row._id);
}

async function deleteByIds(table, ids) {
  for (let offset = 0; offset < ids.length; offset += 100) {
    await deleteRows(table, { id: inList(ids.slice(offset, offset + 100)) });
  }
}

async function fetchAll(table, select) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const batch = await selectRows(table, { select, order: 'id.asc', limit: pageSize, offset });
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

async function cloudinaryFileExists(publicId) {
  if (!publicId) return false;
  try {
    const asset = await cloudinary.api.resource(publicId, { resource_type: 'raw' });
    return Boolean(asset.public_id);
  } catch (error) {
    const status = error?.http_code || error?.error?.http_code;
    if (status === 404) return false;
    throw new Error(`Could not verify Cloudinary assets (HTTP ${status || 'unknown'}).`);
  }
}

async function deleteCloudinaryFile(publicId, resourceType) {
  if (!publicId) return;
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true
    });
    if (!['ok', 'not found'].includes(result.result)) {
      throw new Error('Cloudinary did not confirm asset deletion.');
    }
  } catch {
    throw new Error(`Could not delete a Cloudinary ${resourceType} asset.`);
  }
}

async function loadCandidates() {
  const [users, resources] = await Promise.all([
    fetchAll('users', 'id,name,email,role,avatar_public_id'),
    fetchAll('resources', 'id,title,uploader_id,public_id,status')
  ]);
  const fakeUsers = users.filter((user) => user.role !== 'admin'
    && (suspiciousEmail.test(user.email || '') || suspiciousText.test(user.name || '')));
  const fakeUserIds = new Set(fakeUsers.map(rowId));
  const checkedResources = [];
  for (let offset = 0; offset < resources.length; offset += 10) {
    const batch = resources.slice(offset, offset + 10);
    checkedResources.push(...await Promise.all(batch.map(async (resource) => {
      const titleLooksFake = suspiciousText.test(resource.title || '');
      const belongsToFakeUser = fakeUserIds.has(String(resource.uploaderId));
      const needsAssetCheck = resource.status === 'active' && !titleLooksFake && !belongsToFakeUser;
      const fileMissing = needsAssetCheck && !await cloudinaryFileExists(resource.publicId);
      return { resource, isFake: titleLooksFake || belongsToFakeUser || fileMissing };
    })));
  }
  const fakeResources = checkedResources.filter(({ isFake }) => isFake).map(({ resource }) => resource);
  const fakeResourceIds = new Set(fakeResources.map(rowId));
  const userIds = new Set(users.map(rowId));
  const resourceIds = new Set(resources.map(rowId));
  const orphanRows = new Map();
  const affectedRows = new Map();

  for (const descriptor of interactions) {
    const rows = await fetchAll(descriptor.table, `id,${descriptor.userColumn}${descriptor.resourceColumn ? `,${descriptor.resourceColumn}` : ''}`);
    const orphaned = rows.filter((row) => (
      !userIds.has(String(row[descriptor.userColumn]))
      || (descriptor.resourceColumn && !resourceIds.has(String(row[descriptor.resourceColumn])))
    ));
    const affected = rows.filter((row) => (
      fakeUserIds.has(String(row[descriptor.userColumn]))
      || (descriptor.resourceColumn && fakeResourceIds.has(String(row[descriptor.resourceColumn])))
    ));
    orphanRows.set(descriptor.table, orphaned);
    affectedRows.set(descriptor.table, affected);
  }

  return { users, resources, fakeUsers, fakeResources, orphanRows, affectedRows };
}

async function getCounts() {
  const entries = await Promise.all(countTables.map(async (table) => [table, await countRows(table)]));
  return Object.fromEntries(entries);
}

function projectedCounts(before, candidates) {
  const after = { ...before };
  after.users -= candidates.fakeUsers.length;
  after.resources -= candidates.fakeResources.length;
  for (const { table } of interactions) {
    const ids = new Set([
      ...(candidates.orphanRows.get(table) || []).map(rowId),
      ...(candidates.affectedRows.get(table) || []).map(rowId)
    ]);
    after[table] -= ids.size;
  }
  return after;
}

function printCounts(title, counts) {
  console.log(title);
  for (const [table, count] of Object.entries(counts)) console.log(`  ${table}: ${count}`);
}

async function run() {
  const unknownFlags = process.argv.slice(2).filter((argument) => argument.startsWith('--') && argument !== '--confirm');
  if (unknownFlags.length) throw new Error(`Unsupported flag: ${unknownFlags[0]}`);
  const confirm = process.argv.includes('--confirm');

  if (!env.supabaseUrl || !env.supabaseSecretKey) {
    throw new Error('Set Supabase credentials in server/.env before running this script.');
  }
  await checkSupabaseConnection();
  const before = await getCounts();
  const candidates = await loadCandidates();
  const orphanCount = [...candidates.orphanRows.values()].reduce((total, rows) => total + rows.length, 0);

  console.log(`Mode: ${confirm ? 'CONFIRMED CLEANUP' : 'DRY RUN (no records will be deleted)'}`);
  console.log(`Suspect student users: ${candidates.fakeUsers.length}`);
  console.log(`Suspect resources: ${candidates.fakeResources.length}`);
  console.log(`Orphaned interactions: ${orphanCount}`);
  printCounts('Counts before cleanup:', before);

  if (!confirm) {
    printCounts('Projected counts after cleanup (no changes made):', projectedCounts(before, candidates));
    console.log('Review the candidate counts and back up your Supabase project before rerunning with --confirm.');
    return;
  }

  for (const { table } of interactions) {
    const rows = new Map([
      ...(candidates.orphanRows.get(table) || []),
      ...(candidates.affectedRows.get(table) || [])
    ].map((row) => [rowId(row), row]));
    const ids = [...rows.keys()];
    await deleteByIds(table, ids);
  }

  const resourceIds = candidates.fakeResources.map(rowId);
  await deleteByIds('resources', resourceIds);

  const userIds = candidates.fakeUsers.map(rowId);
  await deleteByIds('users', userIds);

  const cleanupFailures = [];
  for (const resource of candidates.fakeResources) {
    try {
      await deleteCloudinaryFile(resource.publicId, 'raw');
    } catch {
      cleanupFailures.push(`Resource asset: ${resource.publicId || 'no public ID'}`);
    }
  }
  for (const user of candidates.fakeUsers) {
    try {
      await deleteCloudinaryFile(user.avatarPublicId, 'image');
    } catch {
      cleanupFailures.push(`User avatar asset: ${user.avatarPublicId || 'no public ID'}`);
    }
  }

  const after = await getCounts();
  printCounts('Counts after cleanup:', after);
  if (cleanupFailures.length) {
    console.error(`Cloudinary cleanup failures: ${cleanupFailures.length}`);
    console.error(cleanupFailures.join('\n'));
    throw new Error('Some Cloudinary assets could not be deleted; clean them manually using the listed Cloudinary IDs.');
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

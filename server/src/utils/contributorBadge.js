import { countRows, eq, selectRows, updateRows } from '../config/supabase.js';

export const CONTRIBUTOR_BADGE_THRESHOLDS = Object.freeze({
  bronze: 5,
  silver: 20,
  gold: 50
});

export function getContributorBadge(uploadCount) {
  if (uploadCount >= CONTRIBUTOR_BADGE_THRESHOLDS.gold) return 'Gold Contributor';
  if (uploadCount >= CONTRIBUTOR_BADGE_THRESHOLDS.silver) return 'Silver Contributor';
  if (uploadCount >= CONTRIBUTOR_BADGE_THRESHOLDS.bronze) return 'Bronze Contributor';
  return '';
}

export async function updateContributorBadge(userId) {
  const [uploadCount, user] = await Promise.all([
    countRows('resources', { uploader_id: eq(userId), status: eq('active') }),
    selectRows('users', {
      select: 'id,badge',
      filters: { id: eq(userId), role: eq('student') },
      limit: 1
    }).then(([record]) => record)
  ]);
  if (!user) return '';

  const badge = getContributorBadge(uploadCount);
  if (user.badge !== badge) await updateRows('users', { id: eq(user.id) }, { badge });
  return badge;
}

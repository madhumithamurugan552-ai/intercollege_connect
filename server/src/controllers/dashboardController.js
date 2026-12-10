import { callRpc, eq, inList, selectRows } from '../config/supabase.js';
import { addInteractions, publicUserSelect, resourceSelect } from '../utils/supabaseQueries.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function getResourcesByIds(ids) {
  if (!ids.length) return [];
  const rows = await selectRows('resources', {
    select: resourceSelect,
    filters: { id: inList(ids), status: eq('active') },
    limit: ids.length
  });
  const byId = new Map(rows.map((resource) => [String(resource.id), resource]));
  return ids.map((id) => byId.get(String(id))).filter(Boolean);
}

async function getRecentlyViewed(userId) {
  const records = await selectRows('view_history', {
    select: `viewed_at,resource:resources(${resourceSelect})`,
    filters: { user_id: eq(userId), 'resource.status': eq('active') },
    order: 'viewed_at.desc',
    limit: 30
  });
  const seen = new Set();
  return records.reduce((items, entry) => {
    const resource = entry.resource;
    if (!resource || seen.has(String(resource.id))) return items;
    seen.add(String(resource.id));
    items.push({ resource, viewedAt: entry.viewedAt });
    return items;
  }, []).slice(0, 5);
}

export const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const [profile, counts, recentlyUploaded, trendingIds, recommended, viewed, bookmarks, companyResources, experiences] = await Promise.all([
    selectRows('users', {
      select: publicUserSelect,
      filters: { id: eq(userId) },
      limit: 1
    }).then(([user]) => user),
    callRpc('get_dashboard_counts', { targetUserId: userId }).then(([result]) => result),
    selectRows('resources', {
      select: resourceSelect,
      filters: { status: eq('active') },
      order: 'created_at.desc',
      limit: 5
    }),
    callRpc('get_trending_resources', { maxRows: 5 }),
    req.user.department && req.user.academicYear
      ? selectRows('resources', {
        select: resourceSelect,
        filters: {
          status: eq('active'),
          uploader_id: `neq.${userId}`,
          department: eq(req.user.department),
          academic_year: eq(req.user.academicYear)
        },
        order: 'created_at.desc',
        limit: 5
      })
      : Promise.resolve([]),
    getRecentlyViewed(userId),
    selectRows('bookmarks', {
      select: `created_at,resource:resources(${resourceSelect})`,
      filters: { user_id: eq(userId), 'resource.status': eq('active') },
      order: 'created_at.desc',
      limit: 5
    }),
    selectRows('resources', {
      select: resourceSelect,
      filters: { status: eq('active'), company_id: 'not.is.null' },
      order: 'created_at.desc',
      limit: 5
    }),
    selectRows('experiences', {
      select: '*,company:companies(id,name,slug),author:users!experiences_author_id_fkey(id,name,avatar)',
      filters: { status: eq('active') },
      order: 'created_at.desc',
      limit: 5
    })
  ]);
  const trending = await getResourcesByIds(trendingIds.map(({ resourceId }) => resourceId));
  const savedResources = bookmarks
    .map(({ resource, createdAt }) => resource && ({ ...resource, bookmarkedByMe: true, savedAt: createdAt }))
    .filter(Boolean);

  const placementUpdates = [
    ...companyResources.map((resource) => ({
      type: 'resource',
      createdAt: resource.createdAt,
      company: resource.company,
      resource
    })),
    ...experiences.map((experience) => ({
      type: 'experience',
      createdAt: experience.createdAt,
      company: experience.company,
      experience
    }))
  ].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt)).slice(0, 5);

  const feeds = [recentlyUploaded, trending, recommended, savedResources];
  const allResources = [
    ...feeds.flat(),
    ...viewed.map(({ resource }) => resource)
  ];
  const interactionResources = await addInteractions(
    [...new Map(allResources.map((resource) => [String(resource.id), resource])).values()],
    userId
  );
  const interactedById = new Map(interactionResources.map((resource) => [String(resource.id), resource]));
  const applyInteractions = (resource) => interactedById.get(String(resource.id)) || resource;
  feeds.forEach((resources) => resources.forEach((resource, index) => {
    resources[index] = applyInteractions(resource);
  }));
  viewed.forEach((entry) => { entry.resource = applyInteractions(entry.resource); });

  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    profile,
    stats: {
      uploadedResources: Number(counts.uploadedResources),
      downloadsReceived: Number(counts.downloadsReceived),
      savedResources: Number(counts.savedResources)
    },
    recentlyUploaded,
    trending,
    recommended,
    recentlyViewed: viewed,
    savedResources,
    placementUpdates
  });
});

export const getLeaderboard = asyncHandler(async (_req, res) => {
  const contributions = await callRpc('get_contributor_stats');
  const byUploads = [...contributions].sort((a, b) => Number(b.uploads) - Number(a.uploads)
    || Number(b.downloads) - Number(a.downloads)).slice(0, 10);
  const byDownloads = [...contributions].sort((a, b) => Number(b.downloads) - Number(a.downloads)
    || Number(b.uploads) - Number(a.uploads)).slice(0, 10);
  const contributorIds = [...new Set([...byUploads, ...byDownloads].map(({ userId }) => userId))];
  const users = contributorIds.length
    ? await selectRows('users', {
      select: 'id,name,avatar,badge,college:colleges(id,name)',
      filters: { id: inList(contributorIds), role: eq('student'), status: eq('active') },
      limit: contributorIds.length
    })
    : [];
  const userById = new Map(users.map((user) => [String(user.id), user]));
  const formatEntries = (entries) => entries
    .map(({ userId, uploads, downloads }) => ({
      user: userById.get(String(userId)),
      uploads: Number(uploads),
      downloads: Number(downloads)
    }))
    .filter(({ user }) => user);

  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    leaderboard: {
      byUploads: formatEntries(byUploads),
      byDownloads: formatEntries(byDownloads)
    }
  });
});

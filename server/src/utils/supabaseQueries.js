import { eq, inList, selectRows } from '../config/supabase.js';

export const resourceSelect = [
  'id', 'title', 'description', 'college_id', 'department', 'subject',
  'category_id', 'company_id', 'academic_year', 'file_url', 'public_id',
  'file_type', 'file_size', 'uploader_id', 'download_count', 'likes_count',
  'avg_rating', 'status', 'created_at',
  'college:colleges(id,name,university)',
  'category:categories(id,name,type)',
  'company:companies(id,name,slug)',
  'uploader:users!resources_uploader_id_fkey(id,name,avatar,academic_year,college:colleges(id,name))'
].join(',');

export const publicUserSelect = [
  'id', 'name', 'email', 'role', 'university', 'department', 'degree',
  'academic_year', 'avatar', 'badge', 'theme', 'is_verified', 'status',
  'created_at', 'college:colleges(id,name,university)'
].join(',');

export async function addInteractions(resources, userId) {
  if (!resources.length) return resources;
  const ids = resources.map(({ id }) => id);
  const [likes, bookmarks] = await Promise.all([
    selectRows('likes', {
      select: 'resource_id',
      filters: { user_id: eq(userId), resource_id: inList(ids) }
    }),
    selectRows('bookmarks', {
      select: 'resource_id',
      filters: { user_id: eq(userId), resource_id: inList(ids) }
    })
  ]);
  const likedIds = new Set(likes.map(({ resourceId }) => String(resourceId)));
  const bookmarkedIds = new Set(bookmarks.map(({ resourceId }) => String(resourceId)));
  return resources.map((resource) => ({
    ...resource,
    likedByMe: likedIds.has(String(resource.id)),
    bookmarkedByMe: bookmarkedIds.has(String(resource.id))
  }));
}

export function escapeSearchTerm(value) {
  return String(value || '').replace(/[\\%_,()]/g, ' ').trim();
}

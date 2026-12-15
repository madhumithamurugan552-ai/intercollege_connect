import { env } from '../config/env.js';
import { AppError } from './AppError.js';
import { logError } from './logger.js';

const storageUrl = `${env.supabaseUrl}/storage/v1`;

function objectPath(path) {
  return String(path).split('/').map(encodeURIComponent).join('/');
}

function authHeaders() {
  return {
    apikey: env.supabaseSecretKey,
    Authorization: `Bearer ${env.supabaseSecretKey}`
  };
}

function storageError(status, details = {}) {
  const missingBucket = status === 404
    || details.statusCode === '404'
    || details.code === 'NoSuchBucket'
    || /bucket not found/i.test(details.message || '');
  logError('Supabase Storage request failed', {
    status,
    code: details.code || details.error || null
  });
  if (missingBucket) {
    return new AppError('Supabase Storage is not set up. Run the storage bucket SQL migration.', 503);
  }
  return new AppError('The file storage service could not complete the request.', status === 401 || status === 403 ? 503 : 502);
}

async function errorDetails(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export async function uploadStorageObject(bucket, path, buffer, contentType) {
  let response;
  try {
    response = await fetch(`${storageUrl}/object/${encodeURIComponent(bucket)}/${objectPath(path)}`, {
      method: 'POST',
      headers: {
        ...authHeaders(),
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'x-upsert': 'false'
      },
      body: buffer,
      signal: AbortSignal.timeout(60000)
    });
  } catch (error) {
    logError('Supabase Storage upload request failed', error);
    throw new AppError('The file storage service is currently unavailable.', 503);
  }
  if (!response.ok) {
    throw storageError(response.status, await errorDetails(response));
  }
  return {
    path,
    publicUrl: `${storageUrl}/object/public/${encodeURIComponent(bucket)}/${objectPath(path)}`
  };
}

export async function downloadStorageObject(bucket, path) {
  let response;
  try {
    response = await fetch(`${storageUrl}/object/${encodeURIComponent(bucket)}/${objectPath(path)}`, {
      headers: authHeaders(),
      signal: AbortSignal.timeout(60000)
    });
  } catch (error) {
    logError('Supabase Storage download request failed', error);
    throw new AppError('The stored resource file is currently unavailable.', 502);
  }
  if (!response.ok || !response.body) {
    throw storageError(response.status, await errorDetails(response));
  }
  return response;
}

export async function storageObjectExists(bucket, path) {
  let response;
  try {
    response = await fetch(`${storageUrl}/object/${encodeURIComponent(bucket)}/${objectPath(path)}`, {
      method: 'HEAD',
      headers: authHeaders(),
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    logError('Supabase Storage existence check failed', error);
    throw new AppError('The file storage service is currently unavailable.', 503);
  }
  if (response.status === 404) return false;
  if (!response.ok) throw storageError(response.status, await errorDetails(response));
  return true;
}

export async function deleteStorageObject(bucket, path) {
  let response;
  try {
    response = await fetch(`${storageUrl}/object/${encodeURIComponent(bucket)}`, {
      method: 'DELETE',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [path] }),
      signal: AbortSignal.timeout(30000)
    });
  } catch (error) {
    logError('Supabase Storage delete request failed', error);
    throw new AppError('The stored file could not be deleted.', 502);
  }
  if (!response.ok) {
    throw storageError(response.status, await errorDetails(response));
  }
}

export function isSupabaseResource(resource) {
  if (!resource?.id || typeof resource.fileUrl !== 'string') return false;
  try {
    const filePath = new URL(resource.fileUrl, 'http://localhost').pathname;
    return filePath === `/api/resources/${resource.id}/file`;
  } catch {
    return false;
  }
}

export async function deleteStoredResource(resource) {
  if (!isSupabaseResource(resource)) return false;
  await deleteStorageObject('resources', resource.publicId);
  return true;
}

export async function deleteStoredAvatar(avatar, publicId) {
  if (!isSupabaseAvatar(avatar, publicId)) return false;
  await deleteStorageObject('profile-avatars', publicId);
  return true;
}

export function isSupabaseAvatar(avatar, publicId) {
  return Boolean(avatar && publicId && avatar.includes('/storage/v1/object/public/profile-avatars/'));
}

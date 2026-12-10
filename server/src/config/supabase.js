import { env } from './env.js';
import { AppError } from '../utils/AppError.js';
import { logError } from '../utils/logger.js';

const apiKey = env.supabaseSecretKey;
const restUrl = env.supabaseRestUrl.replace(/\/+$/, '');

function camelizeKey(key) {
  return key.replace(/_([a-z])/g, (_match, letter) => letter.toUpperCase());
}

function normalizeRow(value) {
  if (Array.isArray(value)) return value.map(normalizeRow);
  if (!value || typeof value !== 'object') return value;
  const row = Object.fromEntries(Object.entries(value).map(([key, item]) => [
    camelizeKey(key),
    normalizeRow(item)
  ]));
  if (row.id && !row._id) row._id = row.id;
  return row;
}

function toDatabaseRecord(record) {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [
    key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
    value
  ]));
}

async function request(path, { method = 'GET', query = {}, body, prefer, count = false, range } = {}) {
  const url = new URL(`${restUrl}/${path}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }

  const headers = {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json'
  };
  if (range) {
    headers.Range = range;
    headers['Range-Unit'] = 'items';
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer || count) {
    headers.Prefer = [prefer, count && 'count=exact'].filter(Boolean).join(',');
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    logError('Supabase request failed', error);
    throw new AppError('The database service is currently unavailable.', 503);
  }

  const responseText = response.status === 204 ? '' : await response.text();
  let payload = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch (error) {
      logError('Supabase returned an invalid response', error);
      throw new AppError('The database service returned an invalid response.', 502);
    }
  }
  if (!response.ok) {
    const code = payload?.code;
    logError('Supabase request returned an error', { code });
    const status = code === '23505' ? 409
      : ['23503', '23502', '23514', '22P02'].includes(code) ? 400
        : response.status === 401 || response.status === 403 ? 503 : 500;
    const message = status === 409
      ? 'A record with these details already exists.'
      : status === 400 ? 'The submitted data is invalid.'
        : status === 503 ? 'The database service is unavailable. Check the server configuration.'
          : 'The database request failed.';
    throw new AppError(message, status);
  }

  const match = response.headers.get('content-range')?.match(/\/(\d+)$/);
  return {
    data: normalizeRow(payload),
    count: match ? Number(match[1]) : null
  };
}

export async function selectRows(table, {
  select = '*',
  filters = {},
  order,
  limit,
  offset,
  or,
  count = false
} = {}) {
  const query = { select, ...filters };
  if (order) query.order = order;
  if (limit !== undefined) query.limit = limit;
  if (offset !== undefined) query.offset = offset;
  if (or) query.or = `(${or})`;
  const result = await request(table, { query, count });
  return count ? { rows: result.data || [], count: result.count } : result.data || [];
}

export async function insertRows(table, values, { select = '*', upsertOn } = {}) {
  const query = {};
  if (upsertOn) query.on_conflict = upsertOn;
  const prefer = upsertOn
    ? 'resolution=merge-duplicates,return=representation'
    : 'return=representation';
  const { data } = await request(table, {
    method: 'POST',
    query: { ...query, select },
    body: Array.isArray(values) ? values.map(toDatabaseRecord) : toDatabaseRecord(values),
    prefer
  });
  return data || [];
}

export async function updateRows(table, filters, values, { select = '*', prefer = 'return=representation' } = {}) {
  const { data } = await request(table, {
    method: 'PATCH',
    query: { ...filters, select },
    body: toDatabaseRecord(values),
    prefer
  });
  return data || [];
}

export async function deleteRows(table, filters, { select = '*', prefer = 'return=representation' } = {}) {
  const { data } = await request(table, {
    method: 'DELETE',
    query: { ...filters, select },
    prefer
  });
  return data || [];
}

export async function countRows(table, filters = {}) {
  const { count } = await request(table, {
    query: { select: 'id', ...filters },
    count: true,
    range: '0-0'
  });
  return count ?? 0;
}

export async function callRpc(name, args = {}) {
  const { data } = await request(`rpc/${name}`, {
    method: 'POST',
    body: toDatabaseRecord(args),
    prefer: 'return=representation'
  });
  return data;
}

export async function checkSupabaseConnection() {
  await selectRows('users', { select: 'id', limit: 1 });
}

export const eq = (value) => `eq.${value}`;
export const inList = (values) => `in.(${values.join(',')})`;
export const safeLike = (value) => `ilike."*${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}*"`;
export const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value));

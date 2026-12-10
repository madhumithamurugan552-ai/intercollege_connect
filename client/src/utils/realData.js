export function numericValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatCount(value) {
  const parsed = numericValue(value);
  return parsed === null || !Number.isSafeInteger(parsed) || parsed < 0 ? '—' : parsed.toLocaleString();
}

export function formatRating(value) {
  const parsed = numericValue(value);
  return parsed === null || parsed < 0 || parsed > 5 ? '—' : parsed.toFixed(1);
}

export function adjustKnownCount(value, change) {
  const parsed = numericValue(value);
  return parsed === null || !Number.isSafeInteger(parsed) ? value : Math.max(0, parsed + change);
}

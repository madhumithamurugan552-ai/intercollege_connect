export function logError(context, error) {
  const details = { name: error?.name || 'Error' };
  if (Number.isInteger(error?.statusCode)) details.status = error.statusCode;
  if (Number.isInteger(error?.http_code)) details.status = error.http_code;
  if (typeof error?.code === 'string' && /^[A-Z0-9_-]{1,32}$/i.test(error.code)) {
    details.code = error.code;
  }
  console.error(context, details);
}

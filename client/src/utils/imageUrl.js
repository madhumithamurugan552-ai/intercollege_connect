export function optimizedImageUrl(source, width = 256) {
  if (!source) return source;
  try {
    const url = new URL(source, window.location.origin);
    if (!url.hostname.endsWith('cloudinary.com') || !url.pathname.includes('/image/upload/')) {
      return source;
    }
    url.pathname = url.pathname.replace(
      '/image/upload/',
      `/image/upload/f_auto,q_auto,w_${Math.max(32, Math.min(1200, Math.round(width)))},c_limit/`
    );
    return url.toString();
  } catch {
    return source;
  }
}

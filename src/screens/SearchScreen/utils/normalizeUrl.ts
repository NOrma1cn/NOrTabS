export const normalizeUrl = (url: any): string => {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (/^\w[\w.+-]*:\/\//.test(s)) return s;
  if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
  if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
  return s;
};

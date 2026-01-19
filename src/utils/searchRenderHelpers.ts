import { stripHtmlTags, parseDurationTextToSeconds, normalizeImageUrl, extractYear } from './searchHelpers';

export { stripHtmlTags, parseDurationTextToSeconds, normalizeImageUrl, extractYear };

export function stripEmTags(text: any): string {
  return String(text || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
}

export function normalizeUrl(url: any): string {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (/^\w[\w.+-]*:\/\//.test(s)) return s;
  if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
  if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
  return s;
}

export function parseYear(value: any): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    const n = value;
    const ms = n > 1e12 ? n : (n > 1e9 ? n * 1000 : 0);
    if (ms > 0) {
      const d = new Date(ms);
      const y = d.getFullYear();
      return y > 1900 && y < 2200 ? String(y) : '';
    }
  }
  const s = String(value || '').trim();
  if (!s) return '';
  const m = s.match(/(19\d{2}|20\d{2}|21\d{2})/);
  if (m && m[1]) return m[1];
  if (/^\d{10,13}$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) {
      const ms = s.length === 13 ? n : n * 1000;
      const d = new Date(ms);
      const y = d.getFullYear();
      return y > 1900 && y < 2200 ? String(y) : '';
    }
  }
  return '';
}

export function parseDurationTextToSecondsEx(text: any): number {
  const s = String(text || '').trim();
  if (!s) return 0;
  const parts = s.split(':').map((x) => Number(x));
  if (parts.some((x) => !Number.isFinite(x))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hh > 0 ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
}

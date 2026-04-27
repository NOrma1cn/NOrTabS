export type ImageQuality = 'low' | 'medium' | 'high';

type Variant = 'cover' | 'avatar' | 'article';

function splitQuery(url: string): { base: string; query: string } {
  const idx = url.indexOf('?');
  if (idx === -1) return { base: url, query: '' };
  return { base: url.slice(0, idx), query: url.slice(idx) };
}

function normalizeScheme(url: string): string {
  if (!url) return url;
  const trimmed = url.trim();
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice('http://'.length)}`;
  return trimmed;
}

function stripExistingTransform(url: string): string {
  const { base, query } = splitQuery(url);
  const at = base.indexOf('@');
  if (at === -1) return base + query;
  return base.slice(0, at) + query;
}

function withTransform(url: string, transform: string): string {
  if (!url) return url;
  const stripped = stripExistingTransform(url);
  const { base, query } = splitQuery(stripped);
  return `${base}${transform}${query}`;
}

function isBiliImage(url: string): boolean {
  if (!url) return false;
  return url.includes('hdslb.com/') || url.includes('bfs/') || url.includes('archive/');
}

export function getBiliImageUrlByQuality(
  url: string,
  quality: ImageQuality,
  variant: Variant = 'cover'
): string {
  const normalized = normalizeScheme(url);
  if (!isBiliImage(normalized)) return normalized;

  if (quality === 'high') return stripExistingTransform(normalized);

  if (variant === 'avatar') {
    return withTransform(normalized, quality === 'medium' ? '@160w_160h_1c.webp' : '@96w_96h_1c.webp');
  }

  if (variant === 'article') {
    // Resize without cropping, use higher resolution
    return withTransform(normalized, quality === 'medium' ? '@1024w_1024h.webp' : '@1280w_1280h.webp');
  }

  // cover (16:9-ish)
  return withTransform(normalized, quality === 'medium' ? '@720w_405h_1c.webp' : '@480w_270h_1c.webp');
}
export const extractYear = (value: any): string => {
  if (value === null || value === undefined) return '';

  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : (value > 1e9 ? value * 1000 : 0);
    if (ms > 0) {
      const d = new Date(ms);
      const y = d.getFullYear();
      if (y > 1900 && y < 2200) return String(y);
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
      if (y > 1900 && y < 2200) return String(y);
    }
  }

  return '';
};

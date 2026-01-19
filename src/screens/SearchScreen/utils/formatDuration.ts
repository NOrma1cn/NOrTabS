export const parseDurationTextToSeconds = (text: any): number => {
  const s = String(text || '').trim();
  if (!s) return 0;

  const parts = s.split(':').map((x) => Number(x));
  if (parts.some((x) => !Number.isFinite(x))) return 0;

  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
};

export const formatSeconds = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec || 0));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hh > 0 ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
};

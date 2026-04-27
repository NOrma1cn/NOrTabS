import { useEffect, useMemo, useState } from 'react';
import { fetchVideoOnlineTotal } from '../../../api/bilibili';

function normalizeOnlineText(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const trimmed = input.trim();
  if (!trimmed) return undefined;

  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return formatCount(n);
  }

  return trimmed;
}

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return String(num);
}

export function useVideoOnline(options: { aid?: number; bvid?: string; cid?: number; offline?: boolean }) {
  const { aid, bvid, cid, offline = false } = options;

  const enabled = useMemo(() => {
    if (offline) return false;
    if (!cid || cid <= 0) return false;
    if (typeof aid === 'number' && aid > 0) return true;
    if (typeof bvid === 'string' && bvid) return true;
    return false;
  }, [aid, bvid, cid, offline]);

  const [onlineTotalText, setOnlineTotalText] = useState<string | undefined>(undefined);

  useEffect(() => {
    setOnlineTotalText(undefined);
    if (!enabled || !cid) return;

    let cancelled = false;

    (async () => {
      try {
        const data = await fetchVideoOnlineTotal({ aid, bvid, cid });
        if (cancelled) return;

        const allowTotal = data?.show_switch?.total !== false;
        const allowCount = data?.show_switch?.count !== false;

        const next =
          (allowTotal ? normalizeOnlineText(data?.total) : undefined) ||
          (allowCount ? normalizeOnlineText(data?.count) : undefined);

        setOnlineTotalText(next);
      } catch (e) {
        if (!cancelled) console.warn('[useVideoOnline] fetchVideoOnlineTotal error:', e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, aid, bvid, cid]);

  return {
    onlineTotalText,
  };
}

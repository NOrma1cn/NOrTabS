import { useState, useEffect, useRef, useCallback } from 'react';
import { fetchVideoSnapshot, type VideoShotResponse } from '../../../api/bilibili';

export function useVideoshot({
  bvid,
  cid,
}: {
  bvid?: string;
  cid?: number;
}) {
  const [data, setData] = useState<VideoShotResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch videoshot data
  useEffect(() => {
    if (!bvid && !cid) return;
    let cancelled = false;

    setLoading(true);
    fetchVideoSnapshot({ bvid, cid })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          if (res && res.image && res.image.length > 0 && res.index && res.index.length > 0) {
            console.log(`[useVideoshot] Loaded: ${res.image.length} sprite sheets, ${res.index.length} total snapshots.`);
          } else {
            console.warn('[useVideoshot] No snapshot data available for this video.');
          }
        }
      })
      .catch((err) => {
        if (!cancelled) console.warn('[useVideoshot] Error:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bvid, cid]);

  const logFutureShot = useCallback((currentTime: number, duration: number) => {
    if (!data || !duration || !data.index) return;

    // Target time: 5s ahead
    const targetTime = Math.min(currentTime + 5, duration);
    
    let low = 0;
    let high = data.index.length - 1;
    let idx = -1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (data.index[mid] <= targetTime) {
        idx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    if (idx === -1) idx = 0;

    const thumbnailsPerSheet = data.img_x_len * data.img_y_len;
    const sheetIndex = Math.floor(idx / thumbnailsPerSheet);
    const indexInSheet = idx % thumbnailsPerSheet;
    
    const row = Math.floor(indexInSheet / data.img_x_len);
    const col = indexInSheet % data.img_x_len;

    const imageUrl = data.image[sheetIndex];
    
    // console.log(`[useVideoshot] Time: ${currentTime.toFixed(1)} -> Target: ${targetTime.toFixed(1)} | Shot #${idx} @ ${data.index[idx]}s | Sheet: ${sheetIndex} (${row}, ${col}) | URL: ${imageUrl?.substring(0, 40)}...`);
  }, [data]);

  return { data, loading, logFutureShot };
}
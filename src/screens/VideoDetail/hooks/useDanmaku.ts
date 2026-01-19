/**
 * 弹幕获取和配置 Hook
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchDanmakuXml } from '../../../api/bilibili';

export interface DanmakuItem {
  time: number;
  text: string;
  color: string;
  mode: number;
  size: number;
  uidHash?: string;
}

export interface DanmakuConfig {
  opacity: number;
  fontSize: number;
  area: number;
  density: number;
  blockScroll: boolean;
  blockTop: boolean;
  blockBottom: boolean;
  blockColor: boolean;
}

interface UseDanmakuOptions {
  cid?: number;
  settings: {
    danmakuOpacity?: number;
    danmakuFontSize?: number;
    danmakuArea?: number;
    danmakuDensity?: number;
    danmakuBlockScroll?: boolean;
    danmakuBlockTop?: boolean;
    danmakuBlockBottom?: boolean;
    danmakuBlockColor?: boolean;
  };
}

// 解析弹幕 XML
function parseDanmakuXml(xml: string): DanmakuItem[] {
  const items: DanmakuItem[] = [];
  const regex = /<d[^>]*p="([^"]+)"[^>]*>([\s\S]*?)<\/d>/g;
  let match;

  while ((match = regex.exec(xml)) !== null) {
    const p = match[1].split(',');
    const text = match[2];
    const time = Number(p[0]) || 0;
    const mode = Number(p[1]) || 1;
    const size = Number(p[2]) || 24;
    const colorNum = Number(p[3]) || 0xffffff;
    const uidHash = p[6] || '';
    const color = '#' + colorNum.toString(16).padStart(6, '0');

    items.push({ time, text, mode, size, color, uidHash });
  }

  return items.sort((a, b) => a.time - b.time);
}

export function useDanmaku({ cid, settings }: UseDanmakuOptions) {
  const [danmakus, setDanmakus] = useState<DanmakuItem[]>([]);
  const [showDanmaku, setShowDanmaku] = useState(true);

  // 弹幕配置
  const danmakuConfig = useMemo<DanmakuConfig>(() => ({
    opacity: settings.danmakuOpacity ?? 100,
    fontSize: settings.danmakuFontSize ?? 18,
    area: settings.danmakuArea ?? 4,
    density: settings.danmakuDensity ?? 4,
    blockScroll: settings.danmakuBlockScroll ?? false,
    blockTop: settings.danmakuBlockTop ?? false,
    blockBottom: settings.danmakuBlockBottom ?? false,
    blockColor: settings.danmakuBlockColor ?? false,
  }), [
    settings.danmakuOpacity,
    settings.danmakuFontSize,
    settings.danmakuArea,
    settings.danmakuDensity,
    settings.danmakuBlockScroll,
    settings.danmakuBlockTop,
    settings.danmakuBlockBottom,
    settings.danmakuBlockColor,
  ]);

  // 获取弹幕
  useEffect(() => {
    if (!cid) return;

    (async () => {
      try {
        const xml = await fetchDanmakuXml(cid);
        const parsed = parseDanmakuXml(xml);
        setDanmakus(parsed);
      } catch (err) {
        console.error('Failed to fetch danmaku:', err);
      }
    })();
  }, [cid]);

  // 重置弹幕
  const resetDanmaku = useCallback(() => {
    setDanmakus([]);
  }, []);

  return {
    danmakus,
    showDanmaku,
    setShowDanmaku,
    danmakuConfig,
    resetDanmaku,
  };
}

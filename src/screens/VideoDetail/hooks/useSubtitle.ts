/**
 * 字幕获取和显示 Hook
 */

import { useState, useEffect, useCallback } from 'react';
import { fetchSubtitleByUrl } from '../../../api/bilibili';
import type { SubtitleInfo } from './useVideoDetail';

export interface SubtitleLine {
  from: number;
  to: number;
  content: string;
}

interface UseSubtitleOptions {
  subtitles: SubtitleInfo[];
  bvid?: string;
}

export function useSubtitle({
  subtitles,
  bvid,
}: UseSubtitleOptions) {
  const [showSubtitle, setShowSubtitle] = useState(false);
  const [subtitleContent, setSubtitleContent] = useState<SubtitleLine[]>([]);

  // 字幕数据只在 subtitles 变化时获取一次，与开关状态无关
  useEffect(() => {
    if (!subtitles || subtitles.length === 0) {
      setSubtitleContent([]);
      return;
    }

    const firstSub = subtitles.find(s => s.subtitle_url && s.subtitle_url.length > 0);
    if (!firstSub) {
      return;
    }

    (async () => {
      try {
        const data = await fetchSubtitleByUrl(firstSub.subtitle_url, bvid);
        if (data && data.length > 0) {
          setSubtitleContent(data);
        }
      } catch (e) {
        console.error('[useSubtitle] fetch subtitle content failed:', e);
      }
    })();
  }, [subtitles, bvid]);

  // 重置字幕状态
  const resetSubtitle = useCallback(() => {
    setShowSubtitle(false);
    setSubtitleContent([]);
  }, []);

  // 获取字幕详情用于调试
  const getDebugInfo = useCallback(() => {
    return {
      showSubtitle,
      subtitlesCount: subtitles?.length || 0,
      subtitleContentLength: subtitleContent?.length || 0,
      firstSubtitle: subtitles?.[0],
    };
  }, [showSubtitle, subtitles, subtitleContent]);

  return {
    showSubtitle,
    setShowSubtitle,
    subtitleContent,
    resetSubtitle,
    getDebugInfo,
  };
}

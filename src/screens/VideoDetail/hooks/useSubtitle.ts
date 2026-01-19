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
  webReady: boolean;
  sendToWeb: (message: any) => void;
}

export function useSubtitle({
  subtitles,
  bvid,
  webReady,
  sendToWeb,
}: UseSubtitleOptions) {
  const [showSubtitle, setShowSubtitle] = useState(false);
  const [subtitleContent, setSubtitleContent] = useState<SubtitleLine[]>([]);

  // 有字幕时通知 WebView 显示 CC 按钮
  useEffect(() => {
    if (!webReady) return;
    const hasSubtitle = Array.isArray(subtitles) && subtitles.length > 0;
    console.log('[useSubtitle] subtitles available:', hasSubtitle, 'count:', subtitles?.length);
    if (hasSubtitle) {
      sendToWeb({ type: 'subtitle_available' });
    }
  }, [webReady, subtitles, sendToWeb]);

  // 字幕数据只在 subtitles 变化时获取一次，与开关状态无关
  useEffect(() => {
    if (!subtitles || subtitles.length === 0) {
      console.log('[useSubtitle] No subtitles available, clearing content');
      setSubtitleContent([]);
      return;
    }

    const firstSub = subtitles.find(s => s.subtitle_url && s.subtitle_url.length > 0);
    if (!firstSub) {
      console.warn('[useSubtitle] No valid subtitle_url found');
      return;
    }

    console.log('[useSubtitle] Fetching subtitle from:', firstSub.subtitle_url);

    (async () => {
      try {
        const data = await fetchSubtitleByUrl(firstSub.subtitle_url, bvid);
        console.log('[useSubtitle] Fetched subtitle content:', data?.length, 'lines');
        if (data && data.length > 0) {
          setSubtitleContent(data);
        }
      } catch (e) {
        console.warn('[useSubtitle] fetch subtitle content failed:', e);
      }
    })();
  }, [subtitles, bvid]);

  // showSubtitle 只控制是否发送数据给 WebView，不影响数据本身
  useEffect(() => {
    if (!webReady) return;
    console.log('[useSubtitle] showSubtitle changed:', showSubtitle, 'contentLength:', subtitleContent?.length);

    if (showSubtitle && subtitleContent.length > 0) {
      sendToWeb({ type: 'subtitle_data', payload: subtitleContent });
    } else {
      sendToWeb({ type: 'subtitle_data', payload: [] });
    }
  }, [showSubtitle, subtitleContent, webReady, sendToWeb]);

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

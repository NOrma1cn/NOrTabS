import React, { useMemo, useCallback, useRef, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { buildPlayerHtml } from './playerHtml';
import { getDanmakuEngineCode } from './PlayerDanmaku';
import { SubtitleOverlay } from './SubtitleOverlay';

interface DanmakuItem {
  time: number;
  text: string;
  color: string;
  mode: number;
  size: number;
}

interface SubtitleData {
  from: number;
  to: number;
  content: string;
}

interface FocusPlayerProps {
  playUrl: string | null;
  danmakus: DanmakuItem[];
  showDanmaku: boolean;
  onReady: () => void;
  onMessage: (data: any) => void;
  onLoadEnd: () => void;
  refererBvid?: string;
  // 字幕相关
  showSubtitle?: boolean;
  subtitleData?: SubtitleData[];
  subtitleScale?: number;
  subtitlePosition?: 'bottom' | 'top' | 'bottom-left' | 'top-left';
  subtitleMaxWidth?: number;
  onTimeUpdate?: (time: number) => void;
  // 全屏模式
  isFullscreen?: boolean;
  isAnimating?: boolean;
}

export const FocusPlayer = React.forwardRef<WebView, FocusPlayerProps>(
  ({ playUrl, danmakus, showDanmaku, onReady, onMessage, onLoadEnd, refererBvid, showSubtitle, subtitleData, subtitleScale, subtitlePosition, subtitleMaxWidth, onTimeUpdate, isFullscreen, isAnimating }, ref) => {
    const currentTimeRef = useRef(0);
    const [, setTick] = useState(0);

    // 定时更新 currentTime 状态，驱动字幕动画
    useEffect(() => {
      if (!showSubtitle) return;

      const interval = setInterval(() => {
        setTick(t => t + 1);
      }, 100);

      return () => clearInterval(interval);
    }, [showSubtitle]);

    const playerHtml = useMemo(() => {
      const escapedUrl = String(playUrl || '').replace(/"/g, '&quot;');

      // 使用模块化的 HTML 构建器
      let html = buildPlayerHtml(escapedUrl);

      // 注入外部脚本
      const scriptsInjection = `
    <script src="https://cdn.jsdelivr.net/npm/flv.js@1.6.2/dist/flv.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/dashjs@4.7.3/dist/dash.all.min.js"></script>
`;

      // 在 </head> 前插入脚本
      html = html.replace('</head>', scriptsInjection + '</head>');

      // 在 </body> 前插入 Canvas 弹幕引擎
      const danmakuCode = getDanmakuEngineCode();
      html = html.replace('</body>', `<script>${danmakuCode}</script></body>`);

      // 添加 referrer meta
      html = html.replace('<head>', '<head>\n    <meta name="referrer" content="origin" />');

      return html;
    }, [playUrl, danmakus, showDanmaku]);

    const handleWebMessage = useCallback(
      (event: any) => {
        try {
          const data =
            typeof event?.nativeEvent?.data === 'string' ? JSON.parse(event.nativeEvent.data) : null;
          if (!data) return;
          if (data.type === 'player_ready') {
            onReady();
          }
          // 更新当前播放时间
          if (data.type === 'time' && typeof data.currentTime === 'number') {
            currentTimeRef.current = data.currentTime;
            onTimeUpdate?.(data.currentTime);
          }
          onMessage(data);
        } catch {
          // ignore
        }
      },
      [onReady, onMessage, onTimeUpdate]
    );

    const webBaseUrl = useMemo(() => {
      const b = (refererBvid || '').trim();
      return b ? `https://www.bilibili.com/video/${b}` : 'https://www.bilibili.com';
    }, [refererBvid]);

    return (
      <View style={styles.container}>
        {playerHtml ? (
          <WebView
            ref={ref}
            source={{ html: playerHtml, baseUrl: webBaseUrl }}
            style={styles.webview}
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            onMessage={handleWebMessage}
            nestedScrollEnabled={false}
            bounces={false}
            scrollEnabled={false}
            scalesPageToFit={false}
            setBuiltInZoomControls={false}
            setDisplayZoomControls={false}
            userAgent={
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0 Safari/537.36'
            }
            onLoadEnd={onLoadEnd}
          />
        ) : (
          <View style={styles.fallback} />
        )}
        {/* RN 字幕叠加层 */}
        <View style={styles.subtitleContainer} pointerEvents="none">
          <SubtitleOverlay
            visible={!!showSubtitle}
            subtitles={subtitleData || []}
            currentTime={currentTimeRef.current}
            userScale={subtitleScale}
            position={subtitlePosition}
            maxWidthPercent={subtitleMaxWidth}
          />
        </View>
      </View>
    );
  }
);

FocusPlayer.displayName = 'FocusPlayer';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000',
  },
  fallback: {
    flex: 1,
    backgroundColor: '#000',
  },
  subtitleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
});

/**
 * VideoDetailScreen - 视频详情页
 * 重构版本：使用 hooks 拆分业务逻辑
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Animated, Pressable } from 'react-native';
import { WebView } from 'react-native-webview';
import ReAnimated from 'react-native-reanimated';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSettings } from '../../config/useSettings';
import { colors } from '../../theme/colors';
import type { RootStackParamList, SourceLayout } from '../../navigation/RootNavigator';
import { fetchVideoRelated } from '../../api/bilibili';
import type { VideoCard } from '../../types/video';
import Video from 'react-native-video';

// 组件
import { FocusPlayer } from './FocusPlayer';
import { Sidebar } from './Sidebar';
import { InfoBlock } from './InfoBlock';
import { RandomCommentTickerCard } from './InfoCards/RandomCommentTickerCard';
import { AmbientGlowWebView } from './AmbientGlowWebView';
import { AmbientGlow } from '../../components/player/AmbientGlow';
import { Media3Player as NativeMedia3Player } from '../../../modules/expo-media3-player';
import { Media3Player } from '../../components/player';
import type { NativePlayerRef } from '../../components/player';
import { getDashDirectUrls, type CodecPreference } from '../../utils/dashMpd';

// Hooks
import {
  useVideoDetail,
  useComments,
  useDanmaku,
  useHeartbeat,
  useSubtitle,
  useFlyAnimation,
  useDashPlayer,
  useFullscreen,
  type CommentItem,
  type PageInfo,
  type CollectionItem,
} from './hooks';

type Route = RouteProp<RootStackParamList, 'VideoDetail'>;
type Navigation = NativeStackNavigationProp<RootStackParamList, 'VideoDetail'>;

export const VideoDetailScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();
  const { width, height } = useWindowDimensions();
  const playerRef = useRef<WebView>(null);
  const nativePlayerRef = useRef<NativePlayerRef>(null);
  const { settings } = useSettings();

  // 使用原生播放器开关（临时测试用）
  const useNativePlayer = true;

  const initialVideo = route.params?.video as VideoCard | undefined;
  const sourceLayout = route.params?.sourceLayout as SourceLayout | undefined;

  // 使用 state 管理当前视频，避免 navigation.replace 导致组件卸载
  const [currentVideo, setCurrentVideo] = useState<VideoCard | undefined>(initialVideo);
  // 当路由参数变化时同步（首次进入或外部导航）
  useEffect(() => {
    if (initialVideo) {
      setCurrentVideo(initialVideo);
    }
  }, [initialVideo?.bvid, initialVideo?.aid]);

  const video = currentVideo;
  const isNarrow = width < 1200;

  // 计算播放器尺寸（需要在 useFullscreen 之前）
  const playerHeight = isNarrow ? width * 9 / 16 : (width * 0.75) * 9 / 16;
  const sidebarWidth = isNarrow ? 0 : width * 0.25;
  const playerWidth = width - sidebarWidth;
  const metadataHeight = height - playerHeight;

  // 全屏（带推挤动画）- 需要在其他依赖 toggleFullscreen 的 hooks 之前
  // 当使用原生播放器时，传入一个空的 ref，避免向 WebView 发送消息
  const {
    isFullscreen,
    isPipActive,
    isPipCompact,
    showPlayerUI,
    isAnimating,
    showSidebar,
    toggleFullscreen,
    toggleSidebar,
    enterPip,
    exitPip,
    handleFullscreenExitComplete,
    playerAnimatedStyle,
    uiInverseStyle,
    sidebarAnimatedStyle,
    metadataAnimatedStyle,
    pipContainerStyle,
    pipContentStyle,
  } = useFullscreen({
    playerRef: useNativePlayer ? { current: null } : playerRef,
    initialWidth: playerWidth,
    initialHeight: playerHeight,
    sidebarWidth,
    metadataHeight,
  });

  // Refs
  const rootRef = useRef<View>(null);
  const videoContainerRef = useRef<View>(null);
  const coverOpacity = useRef(new Animated.Value(1)).current;

  // 溢光层使用的视频帧颜色数据
  const [glowColors, setGlowColors] = useState<number[][] | null>(null);
  const [coverVisible, setCoverVisible] = useState(true);
  const [sidebarMode, setSidebarMode] = useState<'upnext' | 'desc' | 'comments' | 'music' | 'subtitle'>('upnext');
  const [musicIsPlaying, setMusicIsPlaying] = useState(false);
  const [upNext, setUpNext] = useState<VideoCard[]>([]);
  const [autoplayVisible, setAutoplayVisible] = useState(false);
  const [autoplayCountdown, setAutoplayCountdown] = useState(0);
  const autoplayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // 溢光层使用的视频 URL（从播放器同步）
  const [glowVideoUrl, setGlowVideoUrl] = useState<string | null>(null);

  // ===== Hooks =====

  // 视频详情
  const {
    detail,
    commentOid,
    pages,
    collectionTitle,
    collectionItems,
    tickerComments,
    setTickerComments,
    bgmTag,
    subtitles,
    hasSubtitle,
    merged,
    updateCid,
  } = useVideoDetail({ video });

  // DASH 播放器
  const {
    playUrl,
    qualityLabel,
    audioDebug,
    playError,
    setPlayError,
    webReady,
    setWebReady,
    mid,
    csrf,
    sendToWeb,
    buildQualityOptions,
    handleSelectQuality,
    handleActualQuality,
    handleAudioInfo,
    updateTime,
    resetPlayer,
    setVideoMuted,
    lastTimeRef,
    dashData,
    selectedQn,
    referer,
    cookieHeader,
  } = useDashPlayer({
    bvid: video?.bvid,
    cid: detail.cid,
    playerRef,
    settings,
  });

  // 弹幕
  const {
    danmakus,
    showDanmaku,
    setShowDanmaku,
    danmakuConfig,
    resetDanmaku,
  } = useDanmaku({ cid: detail.cid, settings });

  // 评论
  const {
    commentsSort,
    setCommentsSort,
    commentsHasMore,
    commentsLoadingMore,
    commentsLoading,
    commentsError,
    commentsTotal,
    pinnedComment,
    setPinnedComment,
    tickerActive,
    displayComments,
    handleLoadMoreComments,
    handleTickerActiveChange,
    resetComments,
  } = useComments({
    commentOid,
    sidebarMode,
    tickerComments,
    setTickerComments,
  });

  // 字幕
  const {
    showSubtitle,
    setShowSubtitle,
    subtitleContent,
  } = useSubtitle({
    subtitles,
    bvid: video?.bvid,
    webReady,
    sendToWeb,
  });

  // 心跳上报
  useHeartbeat({
    aid: detail.aid,
    cid: detail.cid,
    bvid: video?.bvid,
    mid,
    webReady,
    csrf,
    getCurrentTime: () => lastTimeRef.current,
  });

  // 飞入动画
  const {
    flyAnimDone,
    flyingCoverAnimStyle,
    handleRootLayout,
    forceComplete,
  } = useFlyAnimation({
    sourceLayout,
    rootRef,
    videoContainerRef,
  });

  // ===== Effects =====

  // 切换视频时重置状态
  useEffect(() => {
    setSidebarMode('upnext');
    resetComments();
    resetPlayer();
    resetDanmaku();
    setAutoplayVisible(false);
    setAutoplayCountdown(0);
  }, [video?.bvid, video?.aid]);

  // 导航离开时强制完成动画
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', forceComplete);
    return unsubscribe;
  }, [navigation, forceComplete]);

  // 音乐播放时静音视频
  useEffect(() => {
    setVideoMuted(musicIsPlaying);
  }, [musicIsPlaying, setVideoMuted]);

  // 弹幕同步到 WebView
  useEffect(() => {
    if (!webReady) return;
    sendToWeb({ type: 'danmaku', payload: danmakus });
  }, [webReady, danmakus, sendToWeb]);

  // 弹幕配置同步到 WebView
  useEffect(() => {
    if (!webReady) return;
    const engineConfig = {
      show: showDanmaku,
      opacity: (danmakuConfig.opacity ?? 100) / 100,
      scale: (danmakuConfig.fontSize ?? 18) / 25,
      area: (danmakuConfig.area ?? 4) / 4,
      density: danmakuConfig.density ?? 4,
      blockScroll: danmakuConfig.blockScroll ?? false,
      blockTop: danmakuConfig.blockTop ?? false,
      blockBottom: danmakuConfig.blockBottom ?? false,
      blockColor: danmakuConfig.blockColor ?? false,
    };
    sendToWeb({ type: 'danmaku_config', payload: engineConfig });
    if (!showDanmaku) {
      sendToWeb({ type: 'danmaku', payload: [] });
    } else if (danmakus.length > 0) {
      sendToWeb({ type: 'danmaku', payload: danmakus });
    }
  }, [webReady, showDanmaku, danmakuConfig, danmakus, sendToWeb]);

  // 获取推荐视频
  useEffect(() => {
    const bvid = video?.bvid;
    const aid = video?.aid;
    if (!bvid && !aid) return;
    (async () => {
      try {
        const res = await fetchVideoRelated({ bvid, aid });
        setUpNext(res.slice(0, 10));
      } catch (err) {
        console.error('Failed to fetch related videos:', err);
      }
    })();
  }, [video?.bvid, video?.aid]);

  // 自动播放倒计时
  useEffect(() => {
    if (!autoplayVisible) {
      if (autoplayTimerRef.current) {
        clearInterval(autoplayTimerRef.current);
        autoplayTimerRef.current = null;
      }
      return;
    }
    if (autoplayTimerRef.current) clearInterval(autoplayTimerRef.current);
    setAutoplayCountdown((prev) => (prev > 0 ? prev : 6));
    autoplayTimerRef.current = setInterval(() => {
      setAutoplayCountdown((prev) => {
        if (prev <= 1) {
          if (autoplayTimerRef.current) {
            clearInterval(autoplayTimerRef.current);
            autoplayTimerRef.current = null;
          }
          if (upNext && upNext.length > 0) {
            handleSelectUpNext(upNext[0]);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (autoplayTimerRef.current) {
        clearInterval(autoplayTimerRef.current);
        autoplayTimerRef.current = null;
      }
    };
  }, [autoplayVisible, upNext]);

  // ===== Callbacks =====

  const handlePlayerReady = useCallback(() => {
    setWebReady(true);
    Animated.timing(coverOpacity, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start(() => setCoverVisible(false));
  }, [coverOpacity, setWebReady]);

  const handleSelectUpNext = useCallback(
    (item: VideoCard) => {
      // 使用 state 切换视频，避免组件卸载导致 SurfaceView 销毁
      setCurrentVideo(item);
      resetPlayer();
      resetDanmaku();
      setCoverVisible(true);
      coverOpacity.setValue(1);
    },
    [resetPlayer, resetDanmaku, coverOpacity]
  );

  const handleSelectPage = useCallback(
    (page: PageInfo) => {
      updateCid(page.cid, page.duration);
      resetPlayer();
      resetDanmaku();
      setCoverVisible(true);
      coverOpacity.setValue(1);
    },
    [updateCid, resetPlayer, resetDanmaku, coverOpacity]
  );

  const handleSelectCollectionItem = useCallback(
    (item: CollectionItem) => {
      const target: VideoCard = {
        aid: item.aid || 0,
        bvid: item.bvid || video?.bvid || '',
        title: item.title || (video?.title || ''),
        cover: item.cover || (video?.cover || ''),
        upName: detail.upName || (video?.upName || ''),
        play: 0,
        danmaku: 0,
        duration: item.duration || detail.duration || video?.duration || 0,
        tag: detail.tag || video?.tag,
      };
      // 使用 state 切换视频，避免组件卸载导致 SurfaceView 销毁
      setCurrentVideo(target);
      resetPlayer();
      resetDanmaku();
      setCoverVisible(true);
      coverOpacity.setValue(1);
    },
    [video, detail, resetPlayer, resetDanmaku, coverOpacity]
  );

  // ===== WebView 消息处理 =====

  const handleWebMessage = useCallback((data: any) => {
    if (data?.type === 'time' && typeof data.currentTime === 'number') {
      updateTime(data.currentTime);
      setPlayError(null);
    }
    if (data?.type === 'glow_colors' && Array.isArray(data.colors)) {
      setGlowColors(data.colors);
    }
    if (data?.type === 'ended') {
      if (upNext && upNext.length > 0) {
        setAutoplayVisible(true);
        setAutoplayCountdown(6);
      }
    }
    if (data?.type === 'error') {
      setPlayError(data?.message || '播放失败');
    }
    if (data?.type === 'toggle_danmaku' && typeof data.enabled === 'boolean') {
      setShowDanmaku(data.enabled);
    }
    if (data?.type === 'toggle_subtitle' && typeof data.enabled === 'boolean') {
      setShowSubtitle(data.enabled);
    }
    if (data?.type === 'toggle_fullscreen') {
      toggleFullscreen();
    }
    if (data?.type === 'fullscreen_exit_complete') {
      handleFullscreenExitComplete();
    }
    if (data?.type === 'select_quality' && typeof data.qn === 'number') {
      handleSelectQuality(data.qn);
    }
    if (data?.type === 'quality_actual' && typeof data.qn === 'number') {
      handleActualQuality(data.qn);
    }
    if (data?.type === 'audio_actual') {
      handleAudioInfo({
        id: data.id,
        bitrate: data.bitrate,
        codec: data.codec,
      });
    }
    if (data?.type === 'wv_log') {
      console.log('[WV][' + (data.level || 'log') + ']', ...(Array.isArray(data.args) ? data.args : []));
    }
  }, [
    updateTime,
    setPlayError,
    upNext,
    setShowDanmaku,
    setShowSubtitle,
    toggleFullscreen,
    handleFullscreenExitComplete,
    handleSelectQuality,
    handleActualQuality,
    handleAudioInfo,
  ]);

  const handleWebLoadEnd = useCallback(() => {
    if (playerRef.current && danmakus.length > 0) {
      playerRef.current.postMessage(JSON.stringify({
        type: 'danmaku',
        payload: danmakus,
      }));
    }
    if (playerRef.current) {
      playerRef.current.postMessage(JSON.stringify({
        type: 'danmaku_config',
        payload: { show: showDanmaku },
      }));
    }
    const qualityOpts = buildQualityOptions();
    if (playerRef.current && qualityOpts.length > 0) {
      playerRef.current.postMessage(JSON.stringify({
        type: 'quality_options',
        payload: qualityOpts,
      }));
    }
    // 发送播放器尺寸参数
    if (playerRef.current) {
      playerRef.current.postMessage(JSON.stringify({
        type: 'init_player_size',
        width: `${playerWidth}px`,
        height: `${playerHeight}px`,
      }));
    }
  }, [danmakus, showDanmaku, buildQualityOptions, playerWidth, playerHeight]);

  // 计算视频 URL - 添加日志追踪
  const codecPref = (settings.videoCodecPreference || 'auto') as CodecPreference;
  const dashUrls = dashData ? getDashDirectUrls(dashData, selectedQn || undefined, codecPref) : null;
  const videoUrl = dashUrls?.videoUrl || undefined;

  // 追踪 videoUrl 变化
  useEffect(() => {
    if (dashUrls) {
      const codecName = dashUrls.codecid === 7 ? 'AVC/H.264' : dashUrls.codecid === 12 ? 'HEVC/H.265' : dashUrls.codecid === 13 ? 'AV1' : `unknown(${dashUrls.codecid})`;
      console.log('[VideoDetail] videoUrl changed:', videoUrl ? videoUrl.substring(0, 50) + '...' : 'undefined');
      console.log('[VideoDetail] codec:', codecName, 'qn:', dashUrls.qn, 'size:', dashUrls.width, 'x', dashUrls.height);
    }
    if (dashData && !videoUrl) {
      console.warn('[VideoDetail] dashData exists but no videoUrl found, dashData:', {
        videoCount: dashData.video?.length || 0,
        audioCount: dashData.audio?.length || 0,
        selectedQn,
      });
    }
  }, [videoUrl, dashUrls, dashData, selectedQn]);

  // ===== Render =====

  const content = (
    <View
      style={styles.viewport}
      ref={rootRef}
      onLayout={handleRootLayout}
    >
      <ReAnimated.View
        style={[styles.playerBox, playerAnimatedStyle]}
        ref={videoContainerRef}
      >
        {useNativePlayer ? (
          // 原生播放器 (Media3)
          <Media3Player
            key="media3"
            ref={nativePlayerRef}
            source={{
              uri: videoUrl || '',
              type: 'dash',
              headers: {
                Referer: referer,
                Origin: 'https://www.bilibili.com',
                Cookie: cookieHeader || '',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              },
            }}
            // 独立音频源 - 支持 DASH 分离音视频和音频喜好回退
            audioSource={dashUrls?.audioUrl ? {
              uri: dashUrls.audioUrl,
              headers: {
                Referer: referer,
                Origin: 'https://www.bilibili.com',
                Cookie: cookieHeader || '',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              },
              backupUrls: dashUrls?.audioBackupUrls || [],
            } : undefined}
            title={(video as VideoCard)?.title || ''}
            danmakus={danmakus}
            showDanmaku={showDanmaku}
            showSubtitle={showSubtitle}
            subtitleData={subtitleContent}
            hasSubtitle={hasSubtitle}
            subtitleScale={settings.subtitleScale ?? 1}
            subtitlePosition={settings.subtitlePosition}
            subtitleMaxWidth={settings.subtitleMaxWidth}
            qualityOptions={buildQualityOptions()}
            currentQuality={selectedQn || 80}
            autoPlay={true}
            uiInverseStyle={uiInverseStyle}
            showPlayerUI={showPlayerUI}
            isAnimating={isAnimating}
            glowEnabled={!settings.reduceMotion}
            containerWidth={playerWidth}
            isFullscreen={isFullscreen}
            onReady={handlePlayerReady}
            onProgress={(time) => updateTime(time)}
            onQualityChange={handleSelectQuality}
            onFullscreenChange={(fs) => toggleFullscreen()}
            onToggleSidebar={toggleSidebar}
            onToggleSubtitle={(show) => setShowSubtitle(show)}
            onCollapseToPip={enterPip}
            onGlowColors={(data) => {
              const colors = data?.nativeEvent?.colors || data?.colors;
              console.log('[VideoDetail] onGlowColors:', colors?.length || 0, 'colors', JSON.stringify(colors));
              if (colors && Array.isArray(colors)) {
                setGlowColors(colors);
              }
            }}
            onError={(err) => {
              console.error('[VideoDetail] Media3Player error:', err);
              setPlayError('播放错误');
            }}
          />
        ) : (
          // WebView 播放器
          <FocusPlayer
            ref={playerRef}
            playUrl={playUrl}
            danmakus={danmakus}
            showDanmaku={showDanmaku}
            refererBvid={video?.bvid}
            showSubtitle={showSubtitle}
            subtitleData={subtitleContent}
            subtitleScale={settings.subtitleScale ?? 1}
            subtitlePosition={settings.subtitlePosition}
            subtitleMaxWidth={settings.subtitleMaxWidth}
            onTimeUpdate={updateTime}
            onReady={handlePlayerReady}
            onMessage={handleWebMessage}
            onLoadEnd={handleWebLoadEnd}
            isFullscreen={isFullscreen}
            isAnimating={isAnimating}
          />
        )}
        <View style={styles.playerBadges} pointerEvents="none">
          {qualityLabel ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{qualityLabel}</Text>
            </View>
          ) : null}
          {audioDebug ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {audioDebug.id ? `音频${audioDebug.id}` : '音频'}
                {audioDebug.bitrateKbps ? ` · ${audioDebug.bitrateKbps}kbps` : ''}
                {audioDebug.codec ? ` · ${audioDebug.codec}` : ''}
              </Text>
            </View>
          ) : null}
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{showDanmaku ? '弹幕开' : '弹幕关'}</Text>
          </View>
          {useNativePlayer ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Media3 build 2026-01-15</Text>
            </View>
          ) : null}
        </View>
        {playError ? (
          <View style={styles.retryOverlay}>
            <Text style={styles.retryText}>播放异常，请重试</Text>
            <Pressable
              style={styles.retryBtn}
              onPress={() => setPlayError(null)}>
              <Text style={styles.retryBtnText}>重试</Text>
            </Pressable>
          </View>
        ) : null}
        {autoplayVisible && upNext && upNext.length > 0 ? (
          <View style={styles.autoplayOverlay}>
            <Text style={styles.autoplayTitle}>即将播放：{upNext[0].title}</Text>
            <Text style={styles.autoplayCountdown}>{autoplayCountdown}s</Text>
            <View style={styles.autoplayActions}>
              <Pressable style={styles.autoplayCancel} onPress={() => setAutoplayVisible(false)}>
                <Text style={styles.autoplayCancelText}>取消</Text>
              </Pressable>
              <Pressable style={styles.autoplayPlay} onPress={() => { setAutoplayVisible(false); handleSelectUpNext(upNext[0]); }}>
                <Text style={styles.autoplayPlayText}>立即播放</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {false && coverVisible && flyAnimDone && video?.cover ? (
          <Animated.Image
            source={{ uri: video?.cover }}
            style={[styles.coverOverlay, { opacity: coverOpacity }]}
            resizeMode="cover"
          />
        ) : null}
      </ReAnimated.View>

      {!isPipCompact && (
      <ReAnimated.View
        style={[
          styles.metadataBox,
          { top: playerHeight, height: height - playerHeight, width: width - sidebarWidth },
          metadataAnimatedStyle,
        ]}
        pointerEvents={isFullscreen ? 'none' : 'auto'}
      >
        {/* 溢光层 - 使用 Skia 版本 */}
        {useNativePlayer && !isFullscreen && (
        <View
          style={[
            styles.glowContainer,
            { width: width - sidebarWidth },
          ]}
        >
          <AmbientGlow colors={glowColors} reduceMotion={settings.reduceMotion} width={width - sidebarWidth} />
        </View>
        )}
        {/* WebView 播放器的辉光 */}
        {!useNativePlayer && !isFullscreen && (
        <View
          style={[
            styles.glowContainer,
            { width: width - sidebarWidth },
          ]}
        >
          <AmbientGlowWebView colors={glowColors} reduceMotion={settings.reduceMotion} />
        </View>
        )}

        {/* 内容层 */}
        <View style={styles.metadataContent}>
          <InfoBlock
            title={merged.title}
            upName={merged.upName}
            desc={merged.desc}
            tag={merged.tag}
            duration={merged.duration}
            playCount={merged.play}
            danmakuCount={merged.danmaku}
            parsedDanmakuCount={danmakus.length}
            showDanmaku={showDanmaku}
            fansCount={detail.upFans}
            onDanmakuToggle={setShowDanmaku}
            onShowInfo={() => setSidebarMode('desc')}
            onShowComments={() => setSidebarMode('comments')}
          />

          <View style={styles.tickerContainer}>
            <RandomCommentTickerCard
              comments={tickerComments}
              intervalMs={6500}
              onActiveChange={handleTickerActiveChange}
              bgmTagName={bgmTag?.tagName}
              bgmMusicId={bgmTag?.musicId}
              bgmJumpUrl={bgmTag?.jumpUrl}
              onPressMusic={() => setSidebarMode('music')}
              onPressSubtitle={() => setSidebarMode('subtitle')}
              subtitles={subtitles}
              onPress={() => {
                setPinnedComment(tickerActive ? { ...tickerActive } : null);
                setSidebarMode('comments');
              }}
            />
          </View>
        </View>
      </ReAnimated.View>
      )}

      {!isPipCompact && (
      <ReAnimated.View
        style={[
          styles.sidebarBox,
          { width: sidebarWidth },
          sidebarAnimatedStyle,
        ]}
        pointerEvents={isFullscreen ? 'none' : 'auto'}
      >
        <Sidebar
          upNext={upNext}
          onSelectVideo={handleSelectUpNext}
          primaryInfo={{
            title: merged.title,
            upName: merged.upName,
            desc: merged.desc,
            tag: merged.tag,
            duration: merged.duration,
            playCount: merged.play,
            danmakuCount: merged.danmaku,
            aid: video?.aid,
          }}
          mode={sidebarMode}
          musicAid={detail.aid || video?.aid}
          musicCid={detail.cid}
          musicTagName={bgmTag?.tagName}
          musicMusicId={bgmTag?.musicId}
            musicJumpUrl={bgmTag?.jumpUrl}
            onMusicPlayingChange={setMusicIsPlaying}
            subtitles={subtitles}
            onBackFromSubtitle={() => setSidebarMode('upnext')}
            commentOid={commentOid}
            comments={displayComments}
            commentsLoading={commentsLoading}
            commentsLoadingMore={commentsLoadingMore}
            commentsError={commentsError}
            commentsTotal={commentsTotal ?? undefined}
            commentsHasMore={commentsHasMore}
            commentsSort={commentsSort}
            onChangeCommentsSort={setCommentsSort}
            onLoadMoreComments={handleLoadMoreComments}
            onBackFromComments={() => setSidebarMode('upnext')}
            onBackFromMusic={() => setSidebarMode('upnext')}
            pages={pages}
            currentCid={detail.cid}
            onSelectPage={handleSelectPage}
            collectionTitle={collectionTitle}
            collectionItems={collectionItems}
            currentBvid={video?.bvid}
            onSelectCollectionItem={handleSelectCollectionItem}
          />
      </ReAnimated.View>
      )}

      {!flyAnimDone && video?.cover && sourceLayout && (
        <ReAnimated.Image
          source={{ uri: video?.cover }}
          style={flyingCoverAnimStyle}
          resizeMode="cover"
        />
      )}
    </View>
  );

  if (!isPipActive) {
    return content;
  }

  return (
    <View style={styles.viewport}>
      <Pressable style={styles.pipBackdrop} onPress={exitPip} />
      <ReAnimated.View style={[styles.pipClipper, pipContainerStyle]}>
        <ReAnimated.View style={pipContentStyle}>{content}</ReAnimated.View>
      </ReAnimated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    backgroundColor: colors.background,
    position: 'relative',
    // 不要 overflow: hidden，否则全屏时会裁剪
  },
  playerBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#000',
    zIndex: 10,
    overflow: 'hidden', // 防止 SurfaceView 在动画时被销毁
  },
  nativePlayerBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#000',
    zIndex: 10,
  },
  playerBoxFullscreen: {
    // 全屏时撑满整个屏幕（使用固定定位覆盖整个视口）
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
  },
  metadataBox: {
    position: 'absolute',
    left: 0,
    backgroundColor: colors.background,
    zIndex: 5, // 改为比 playerBox (10) 低，避免覆盖导致 SurfaceView 销毁
  },
  glowContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 60,
    zIndex: 1,
  },
  metadataContent: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2, // 确保内容在遮罩上面
  },
  sidebarBox: {
    position: 'absolute',
    top: 0,
    right: 0,
    height: '100%',
    backgroundColor: colors.background,
    borderLeftWidth: 1,
    borderLeftColor: '#333',
    zIndex: 5, // 改为比 playerBox (10) 低，避免覆盖导致 SurfaceView 销毁
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  playerBadges: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    columnGap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  retryOverlay: {
    position: 'absolute',
    top: '40%',
    left: '50%',
    transform: [{ translateX: -100 }],
    width: 200,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  retryText: {
    color: '#fff',
    marginBottom: 10,
    fontSize: 13,
  },
  retryBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#000',
    fontWeight: '700',
  },
  autoplayOverlay: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    maxWidth: '60%',
    backgroundColor: 'rgba(0,0,0,0.72)',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  autoplayTitle: {
    color: '#fff',
    fontSize: 13,
    marginBottom: 6,
  },
  autoplayCountdown: {
    color: colors.accent,
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 8,
  },
  autoplayActions: {
    flexDirection: 'row',
    columnGap: 10,
    justifyContent: 'flex-end',
  },
  autoplayCancel: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  autoplayCancelText: {
    color: '#fff',
  },
  autoplayPlay: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.accent,
  },
  autoplayPlayText: {
    color: '#000',
    fontWeight: '700',
  },
  tickerContainer: {
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  pipBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  pipClipper: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});

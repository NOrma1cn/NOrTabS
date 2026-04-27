import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { View, StyleSheet, useWindowDimensions, BackHandler, Platform, ScrollView, Text } from 'react-native';
import ReAnimated, {
  useAnimatedStyle,
  interpolate,
  interpolateColor,
  Extrapolation,
  runOnJS,
  useSharedValue,
  useAnimatedReaction,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { useGlobalPlayer } from '../../context/GlobalPlayerContext';
import { useSettings } from '../../config/useSettings';
import { colors } from '../../theme/colors';
import { fetchVideoRelated } from '../../api/bilibili';
import type { VideoCard } from '../../types/video';

import { Media3Player } from './Media3Player';
import { Sidebar } from '../../screens/VideoDetail/Sidebar';
import { InfoBlock } from '../../screens/VideoDetail/InfoBlock';
import { RandomCommentTickerCard } from '../../screens/VideoDetail/InfoCards/RandomCommentTickerCard';
import { PredictiveAmbientGlow } from './PredictiveAmbientGlow';

import {
  useVideoDetail,
  useComments,
  useVideoOnline,
  useDanmaku,
  useSubtitle,
  useDashPlayer,
  useFullscreen,
  useVideoshot,
} from '../../screens/VideoDetail/hooks';
import type { NativePlayerRef } from './types';
import { useResponsive } from '../../utils/responsive';

const MINI_WIDTH = 300;
const MINI_MARGIN = 16;
const SPRING_CONFIG = { damping: 20, stiffness: 150, mass: 0.8 };

export const GlobalVideoPage: React.FC = () => {
  const { status, currentVideo, expansionAnim, expand, collapse, close, openVideo } = useGlobalPlayer();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const onBackPress = () => { if (status === 'expanded') { collapse(); return true; } return false; };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [status, collapse]);

  return <ActiveGlobalVideoPage video={currentVideo} status={status} expansionAnim={expansionAnim} windowWidth={windowWidth} windowHeight={windowHeight} insets={insets} settings={settings} onExpand={expand} onCollapse={collapse} onClose={close} onOpenVideo={openVideo} />;
};

const ActiveGlobalVideoPage: React.FC<any> = ({ video, status, expansionAnim, windowWidth, windowHeight, insets, settings, onExpand, onCollapse, onClose, onOpenVideo }) => {
  const { moderateScale } = useResponsive();
  const dummyVideo: VideoCard = { aid: 0, bvid: '', title: '', cover: '', upName: '', play: 0, danmaku: 0, duration: 0 };
  const effectiveVideo = video || dummyVideo;
  const isOfflineVideo = !!effectiveVideo?.offlineSource;

  const isNarrow = windowWidth < 800; 
  const sidebarWidth = isNarrow ? 0 : moderateScale(340, 0.3); 
  const playerWidth = windowWidth - sidebarWidth;
  const playerHeight = playerWidth * 9 / 16;

  const { detail, commentOid, tickerComments, setTickerComments, subtitles, hasSubtitle, merged, bgmTag } = useVideoDetail({ video: effectiveVideo, offline: isOfflineVideo });
  const { referer, dashData, selectedQn, buildQualityOptions, handleSelectQuality, audioTrack, updateTime, cookieHeader } = useDashPlayer({ bvid: isOfflineVideo ? undefined : effectiveVideo.bvid, cid: isOfflineVideo ? undefined : detail.cid, settings });
  const { danmakus, showDanmaku, setShowDanmaku } = useDanmaku({ cid: detail.cid, settings });
  const { commentsTotal, displayComments } = useComments({ commentOid, sidebarMode: 'upnext', tickerComments, setTickerComments });
  const { onlineTotalText } = useVideoOnline({
    aid: isOfflineVideo ? undefined : (detail.aid ?? effectiveVideo.aid),
    bvid: isOfflineVideo ? undefined : effectiveVideo.bvid,
    cid: isOfflineVideo ? undefined : detail.cid,
    offline: isOfflineVideo,
  });
  const { showSubtitle, setShowSubtitle, subtitleContent } = useSubtitle({ subtitles, bvid: effectiveVideo.bvid });
  const { isFullscreen, toggleFullscreen, toggleSidebar, progress: fullscreenProgress, sidebarProgress: fullscreenSidebarProgress } = useFullscreen({ initialWidth: playerWidth, initialHeight: playerHeight });

  const [sidebarMode, setSidebarMode] = useState<'upnext' | 'desc' | 'comments' | 'music' | 'subtitle'>('upnext');
  const [upNext, setUpNext] = useState<VideoCard[]>([]);
  const glowTime = useSharedValue(0);
  const playerRef = useRef<NativePlayerRef>(null);
  const { data: videoshotData } = useVideoshot({ bvid: effectiveVideo.bvid, cid: detail.cid });

  const onOpenVideoRef = useRef(onOpenVideo);
  onOpenVideoRef.current = onOpenVideo;
  const handleSelectVideo = useCallback((v: VideoCard) => onOpenVideoRef.current(v), []);
  const handleBackFromComments = useCallback(() => setSidebarMode('upnext'), []);

  const miniXBase = windowWidth - MINI_WIDTH - MINI_MARGIN - insets.right;
  const miniYBase = windowHeight - (MINI_WIDTH * 9/16) - MINI_MARGIN - insets.bottom;
  const pipX = useSharedValue(miniXBase);
  const pipY = useSharedValue(miniYBase);
  const startDragX = useSharedValue(0);
  const startDragY = useSharedValue(0);

  useEffect(() => { if (status === 'idle') { pipX.value = miniXBase; pipY.value = miniYBase; playerRef.current?.pause(); } }, [status, miniXBase, miniYBase]);
  useEffect(() => { if (isOfflineVideo) return; if (!video?.bvid) return; (async () => { try { const res = await fetchVideoRelated({ bvid: video.bvid, aid: video.aid }); setUpNext(res.slice(0, 10)); } catch {} })(); }, [video?.bvid, isOfflineVideo]);

  // 使用 DASH 多轨道模式，让 ExoPlayer 管理画质切换，保留缓冲
  const playerSource = useMemo(() => {
    if (isOfflineVideo && effectiveVideo.offlineSource?.dashData?.video?.length) {
      const localDash = effectiveVideo.offlineSource.dashData;
      return {
        uri: localDash.video[0]?.baseUrl || '',
        type: 'dash' as const,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        dashData: localDash as any,
      };
    }

    const baseHeaders = {
      Referer: referer,
      Origin: 'https://www.bilibili.com',
      Cookie: cookieHeader || '',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    };

    if (dashData && dashData.video.length > 0) {
      // 传递完整的 DASH 数据，让 Android 端生成 MPD

      return {
        uri: dashData.video[0]?.baseUrl || '',  // 用于兼容性检查
        type: 'dash' as const,
        headers: baseHeaders,
        dashData: {
          duration: dashData.duration,
          video: dashData.video.map(v => ({
            id: v.id,
            baseUrl: v.baseUrl,
            backupUrl: v.backupUrl,
            bandwidth: v.bandwidth,
            mimeType: v.mimeType,
            codecs: v.codecs,
            width: v.width,
            height: v.height,
            frameRate: v.frameRate,
            codecid: v.codecid,
            segmentBase: v.segmentBase,
          })),
          audio: dashData.audio.map(a => ({
            id: a.id,
            baseUrl: a.baseUrl,
            backupUrl: a.backupUrl,
            bandwidth: a.bandwidth,
            mimeType: a.mimeType,
            codecs: a.codecs,
            segmentBase: a.segmentBase,
          })),
        },
      };
    }

    return { uri: '', type: 'dash' as const, headers: baseHeaders };
  }, [dashData, referer, cookieHeader, isOfflineVideo, effectiveVideo.offlineSource]);

  // DASH 模式下不需要分离的音频源
  const audioSource = undefined;

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [activeFullscreen, setActiveFullscreen] = useState(false);
  const lastP = useSharedValue(0);
  const lastExpP = useSharedValue(status === 'expanded' ? 1 : 0);

  useAnimatedReaction(
    () => ({
      p: fullscreenProgress.value,
      expP: expansionAnim.value,
    }),
    (data) => {
      const { p, expP } = data;
      
      // 处理全屏激活状态
      if (p > 0.01 && lastP.value <= 0.01) runOnJS(setActiveFullscreen)(true);
      else if (p <= 0.01 && lastP.value > 0.01) runOnJS(setActiveFullscreen)(false);
      
      // 处理过渡动画状态
      const animating = (p > 0.01 && p < 0.99) || (expP > 0.01 && expP < 0.99);
      const wasAnimating = (lastP.value > 0.01 && lastP.value < 0.99) || (lastExpP.value > 0.01 && lastExpP.value < 0.99);
      
      if (animating !== wasAnimating) runOnJS(setIsTransitioning)(animating);
      
      lastP.value = p; 
      lastExpP.value = expP;
    }
  );

  const containerStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(expansionAnim.value, [0, 0.8], ['transparent', colors.background]), top: 0, left: 0, right: 0, bottom: 0, position: 'absolute', zIndex: 9999, opacity: status === 'idle' ? 0 : 1 }));
  const playerAnimStyle = useAnimatedStyle(() => {
    const fW = interpolate(fullscreenSidebarProgress.value, [0, 1], [windowWidth, windowWidth - sidebarWidth]);
    return { width: interpolate(expansionAnim.value, [0, 1], [MINI_WIDTH, interpolate(fullscreenProgress.value, [0, 1], [playerWidth, fW])]), height: interpolate(expansionAnim.value, [0, 1], [MINI_WIDTH * 9/16, interpolate(fullscreenProgress.value, [0, 1], [playerHeight, windowHeight])]), transform: [{ translateX: interpolate(expansionAnim.value, [0, 1], [pipX.value, 0]) }, { translateY: interpolate(expansionAnim.value, [0, 1], [pipY.value, 0]) }], borderRadius: interpolate(expansionAnim.value, [0, 1], [12, 0]), position: 'absolute', zIndex: expansionAnim.value > 0.1 ? 500 : 100, overflow: 'hidden' };
  });

  const metadataAnimatedStyle = useAnimatedStyle(() => ({ opacity: interpolate(expansionAnim.value, [0.8, 1], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: interpolate(expansionAnim.value, [0, 1], [400, 0], Extrapolation.CLAMP) + interpolate(fullscreenProgress.value, [0, 1], [0, windowHeight - playerHeight]) }], pointerEvents: (expansionAnim.value > 0.8 ? 'auto' : 'none') as any }));
  const sidebarAnimatedStyle = useAnimatedStyle(() => ({ opacity: interpolate(expansionAnim.value, [0.8, 1], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: interpolate(expansionAnim.value, [0, 1], [400, 0], Extrapolation.CLAMP) }, { translateX: interpolate(fullscreenProgress.value, [0, 1], [0, interpolate(fullscreenSidebarProgress.value, [0, 1], [sidebarWidth, 0])]) }], pointerEvents: (expansionAnim.value > 0.8 ? 'auto' : 'none') as any }));
  const miniOverlayStyle = useAnimatedStyle(() => ({ opacity: interpolate(expansionAnim.value, [0, 0.2], [1, 0], Extrapolation.CLAMP), pointerEvents: (expansionAnim.value < 0.1 ? 'auto' : 'none') as any }));

  const closeTap = Gesture.Tap().onEnd(() => runOnJS(onClose)());
  const combinedGesture = Gesture.Exclusive(Gesture.Pan().enabled(status === 'mini').onStart(() => { startDragX.value = pipX.value; startDragY.value = pipY.value; }).onUpdate((e) => { pipX.value = startDragX.value + e.translationX; pipY.value = startDragY.value + e.translationY; }).onEnd((e) => { pipX.value = withSpring((pipX.value + e.velocityX * 0.1) < windowWidth / 2 ? (MINI_MARGIN + insets.left) : (windowWidth - MINI_WIDTH - MINI_MARGIN - insets.right), SPRING_CONFIG); pipY.value = withSpring(Math.max(MINI_MARGIN + insets.top, Math.min(windowHeight - (MINI_WIDTH * 9/16) - MINI_MARGIN - insets.bottom, pipY.value + e.velocityY * 0.05)), SPRING_CONFIG); }), Gesture.Tap().enabled(status === 'mini').onEnd(() => runOnJS(onExpand)()));

  const sidebarPrimaryInfo = useMemo(() => ({
    title: merged.title, upName: merged.upName, cover: merged.cover, desc: merged.desc, tag: merged.tag, duration: merged.duration, playCount: merged.play, danmakuCount: merged.danmaku, aid: detail.aid, upFans: detail.upFans, upFace: detail.upFace, upArchiveCount: detail.upArchiveCount, publishDate: detail.publishDate,
  }), [merged.title, merged.upName, merged.cover, detail.aid]);

  return (
    <ReAnimated.View style={containerStyle} pointerEvents={status === 'idle' ? 'none' : 'box-none'}>
      <ReAnimated.View style={[styles.metadataBox, { top: playerHeight, height: windowHeight - playerHeight, width: playerWidth }, metadataAnimatedStyle]}>
          <View style={[styles.glowContainer, { width: windowWidth - sidebarWidth }]}><PredictiveAmbientGlow data={videoshotData} currentTime={glowTime} duration={effectiveVideo.duration} width={windowWidth - sidebarWidth} /></View>
          <ScrollView style={styles.metadataContent} contentContainerStyle={styles.metadataScrollContent} showsVerticalScrollIndicator={false}>
             <InfoBlock aid={isOfflineVideo ? undefined : (detail.aid ?? effectiveVideo.aid)} bvid={isOfflineVideo ? undefined : effectiveVideo.bvid} title={merged.title} upName={merged.upName} upMid={detail.upMid} upFace={effectiveVideo.upFace} desc={merged.desc} tag={merged.tag} duration={merged.duration} playCount={merged.play} danmakuCount={merged.danmaku} parsedDanmakuCount={danmakus.length} showDanmaku={showDanmaku} onDanmakuToggle={setShowDanmaku} onShowInfo={() => setSidebarMode('desc')} onShowComments={() => setSidebarMode('comments')} fansCount={detail.upFans} likeCount={detail.like} coinCount={detail.coin} favCount={detail.fav} onlineTotalText={onlineTotalText} />
             <View style={styles.tickerContainer}>
               <RandomCommentTickerCard
                 comments={tickerComments}
                 commentsTotal={commentsTotal ?? 0}
                  onPress={() => setSidebarMode('comments')}
                  bgmTag={bgmTag || undefined}
                  subtitles={subtitles}
                  onPressMusic={() => setSidebarMode('music')}
                  onPressSubtitle={() => setSidebarMode('subtitle')}
                />
              </View>
          </ScrollView>
      </ReAnimated.View>
      <ReAnimated.View style={playerAnimStyle}>
        <Media3Player 
          key={effectiveVideo.bvid} 
          ref={playerRef} 
          source={playerSource} 
          poster={effectiveVideo.cover} 
          audioSource={audioSource} 
          title={effectiveVideo.title} 
          artist={effectiveVideo.upName}
          containerWidth={playerWidth} 
          isFullscreen={activeFullscreen} 
          showPlayerUI={status === 'expanded' && !isTransitioning} 
          isAnimating={isTransitioning} 
          glowEnabled={false} 
          // 弹幕配置
          danmakus={danmakus}
          showDanmaku={status === 'expanded' && showDanmaku && (settings.danmakuEnabled ?? true)} 
          danmakuOpacity={(settings.danmakuOpacity ?? 100) / 100}
          danmakuScale={(settings.danmakuFontSize ?? 18) / 25}
          danmakuArea={(settings.danmakuArea ?? 4) / 4}
          danmakuSpeed={1.0}
          danmakuDensity={settings.danmakuDensity ?? 3}
          danmakuBlockScroll={settings.danmakuBlockScroll ?? false}
          danmakuBlockTop={settings.danmakuBlockTop ?? false}
          danmakuBlockBottom={settings.danmakuBlockBottom ?? false}
          danmakuBlockColor={settings.danmakuBlockColor ?? false}
          // 字幕配置
          showSubtitle={status === 'expanded' && showSubtitle} 
          subtitleData={subtitleContent} 
          hasSubtitle={hasSubtitle} 
          subtitleScale={settings.subtitleScale ?? 1}
          subtitlePosition={settings.subtitlePosition || 'bottom'}
          subtitleMaxWidth={settings.subtitleMaxWidth ?? 90}
          subtitleFontWeight={settings.subtitleFontWeight ?? 500}
          autoPlay={true} 
          onProgress={(t) => { updateTime(t); glowTime.value = t; }} 
          onCollapseToPip={() => { if (activeFullscreen) toggleFullscreen(); onCollapse(); }} 
          onFullscreenChange={toggleFullscreen} 
          onToggleSidebar={toggleSidebar} 
          onToggleSubtitle={setShowSubtitle} 
          onQualityChange={handleSelectQuality} 
          currentQuality={selectedQn || 80} 
          qualityOptions={buildQualityOptions()} 
        />
        <GestureDetector gesture={combinedGesture}><ReAnimated.View style={[StyleSheet.absoluteFill, miniOverlayStyle]} /></GestureDetector>
        <ReAnimated.View style={[StyleSheet.absoluteFill, miniOverlayStyle]} pointerEvents="box-none"><View style={styles.miniControls}><GestureDetector gesture={closeTap}><View style={styles.closeBtn}><Ionicons name="close" size={16} color="white" /></View></GestureDetector></View></ReAnimated.View>
      </ReAnimated.View>
      <ReAnimated.View style={[styles.sidebarBox, { width: sidebarWidth, left: playerWidth }, sidebarAnimatedStyle]}>
        <Sidebar 
          mode={sidebarMode} 
          upNext={upNext} 
          onSelectVideo={handleSelectVideo} 
          comments={displayComments} 
          onBackFromComments={handleBackFromComments} 
          onClose={handleBackFromComments}
          primaryInfo={sidebarPrimaryInfo} 
          sidebarWidth={sidebarWidth} 
        />
      </ReAnimated.View>
    </ReAnimated.View>
  );
};

const styles = StyleSheet.create({
  metadataBox: { position: 'absolute', left: 0, zIndex: 5 },
  glowContainer: { position: 'absolute', top: 0, left: 0, height: 60, zIndex: 1 },
  metadataContent: { flex: 1, zIndex: 2 },
  metadataScrollContent: { paddingBottom: 20 },
  sidebarBox: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.background, zIndex: 5 },
  tickerContainer: { paddingHorizontal: 12, paddingBottom: 10 },
  miniControls: { flex: 1, alignItems: 'flex-end', padding: 4 },
  closeBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Animated, Alert } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { WebView } from 'react-native-webview';
import { colors } from '../../theme/colors';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import {
  fetchVideoDetail,
  fetchPopularVideos,
  fetchVideoPlayUrl,
  fetchVideoPlayUrlDetail,
  fetchDanmakuXml,
  fetchReplies,
  fetchUpStats,
  checkLogin,
} from '../../api/bilibili';
import type { VideoCard } from '../../types/video';
import { FocusPlayer } from './FocusPlayer';
import { Sidebar } from './Sidebar';
import { InfoBlock } from './InfoBlock';

type Route = RouteProp<RootStackParamList, 'VideoDetail'>;
type Navigation = NativeStackNavigationProp<RootStackParamList, 'VideoDetail'>;

interface DetailState {
  title: string;
  desc: string;
  upName: string;
  play: number;
  danmaku: number;
  cid?: number;
  tag?: string;
  duration?: number;
   upMid?: number;
   upFans?: number;
}

interface DanmakuItem {
  time: number;
  text: string;
  color: string;
  mode: number;
  size: number;
  uidHash?: string;
}

interface CommentItem {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  ctime: number;
  like: number;
}

export const VideoDetailScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();
  const { width, height } = useWindowDimensions();
  const webRef = useRef<WebView>(null);

  const video = route.params?.video as VideoCard | undefined;
  const isNarrow = width < 1200;

  // 状态
  const [detail, setDetail] = useState<DetailState>({
    title: video?.title || '',
    desc: '',
    upName: video?.upName || '',
    play: video?.play || 0,
    danmaku: video?.danmaku || 0,
    tag: video?.tag,
    duration: video?.duration,
    upMid: undefined,
    upFans: undefined,
  });
  const [playUrl, setPlayUrl] = useState<string>('');
  const [playUrlTried, setPlayUrlTried] = useState(false);
  const [qualities, setQualities] = useState<Array<{ qn: number; label: string }>>([]);
  const [selectedQn, setSelectedQn] = useState<number | null>(null);
  const qualityLabel = useMemo(() => {
    const qn = selectedQn;
    if (!qn) return qualities[0]?.label;
    const found = qualities.find((q) => q.qn === qn);
    return found?.label || qualities[0]?.label;
  }, [qualities, selectedQn]);
  const [isLogin, setIsLogin] = useState(false);
  const [danmakus, setDanmakus] = useState<DanmakuItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsTotal, setCommentsTotal] = useState<number | null>(null);
  const [showDanmaku, setShowDanmaku] = useState(true);
  const [webReady, setWebReady] = useState(false);
  const [upNext, setUpNext] = useState<VideoCard[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [coverVisible, setCoverVisible] = useState(true);
  const [sidebarMode, setSidebarMode] = useState<'upnext' | 'desc' | 'comments'>('upnext');
  const coverOpacity = useRef(new Animated.Value(1)).current;
  const cycleQualityRef = useRef<() => void>(() => {});

  // 当切换到新视频时，重置侧边栏模式和评论状态
  useEffect(() => {
    setSidebarMode('upnext');
    setComments([]);
    setCommentsError(null);
    setCommentsLoading(false);
    setCommentsTotal(null);
  }, [video?.bvid, video?.aid]);

  // 合并视频信息
  const merged = useMemo(
    () => ({
      title: detail.title || video?.title || '',
      desc: detail.desc || '',
      upName: detail.upName || video?.upName || '',
      play: detail.play || video?.play || 0,
      danmaku: detail.danmaku || video?.danmaku || 0,
      tag: detail.tag || video?.tag || '',
      duration: detail.duration || video?.duration || 0,
    }),
    [detail, video]
  );

  // 获取视频详情
  useEffect(() => {
    if (!video?.bvid) return;

    (async () => {
      try {
        const res = await fetchVideoDetail(video.bvid);
        if (res) {
          const ownerMid = res.owner?.mid;
          setDetail({
            title: res.title || video.title,
            desc: res.desc || '',
            upName: res.owner?.name || video.upName,
            play: res.stat?.view ?? video.play,
            danmaku: res.stat?.danmaku ?? video.danmaku,
            cid: res.pages?.[0]?.cid,
            tag: res.tname,
            duration: res.duration,
            upMid: ownerMid,
            upFans: undefined,
          });

          if (ownerMid) {
            try {
              const up = await fetchUpStats(ownerMid);
              setDetail((prev) => ({
                ...prev,
                upMid: ownerMid,
                upFans: up.fans,
              }));
            } catch (e) {
              console.error('Failed to fetch up stats:', e);
            }
          }
        }
      } catch (err) {
        console.error('Failed to fetch video detail:', err);
      }
    })();
  }, [video?.bvid]);

  // 检测登录状态
  useEffect(() => {
    (async () => {
      try {
        const nav = await checkLogin();
        setIsLogin(!!nav.isLogin);
      } catch {}
    })();
  }, []);

  // 获取播放地址（含清晰度），首次默认最高清晰度
  useEffect(() => {
    if (!video?.bvid || !detail.cid) {
      console.log('Skip fetch playUrl: bvid=', video?.bvid, 'cid=', detail.cid);
      return;
    }

    (async () => {
      try {
        const targetQn = selectedQn ?? 16;
        const res = await fetchVideoPlayUrlDetail({
          bvid: video.bvid,
          cid: detail.cid!,
          qn: targetQn,
        });
        setQualities(res.qualities || []);
        // 如果尚未选择清晰度，则默认最高（qualities 已按 qn 降序）
        if (selectedQn == null && res.qualities && res.qualities.length > 0) {
          const highest = res.qualities[0].qn;
          if (highest !== targetQn) {
            setSelectedQn(highest);
            return; // 等下个 effect 用最高清晰度重新获取 URL
          }
        }
        setSelectedQn(res.currentQn || targetQn);
        if (res.url) setPlayUrl(res.url);
      } catch (err) {
        console.error('Failed to fetch play URL detail:', err);
      } finally {
        setPlayUrlTried(true);
      }
    })();
  }, [video?.bvid, detail.cid, selectedQn]);

  // 获取弹幕
  useEffect(() => {
    if (!detail.cid) return;

    (async () => {
      try {
        const xml = await fetchDanmakuXml(detail.cid!);
        const parsed = parseDanmakuXml(xml);
        setDanmakus(parsed);
      } catch (err) {
        console.error('Failed to fetch danmaku:', err);
      }
    })();
  }, [detail.cid]);

  // 获取评论（在评论模式下加载一页）
  useEffect(() => {
    const aid = video?.aid;
    if (!aid) return;
    if (sidebarMode !== 'comments') return;

    let cancelled = false;

    (async () => {
      try {
        setCommentsLoading(true);
        setCommentsError(null);
        const data = await fetchReplies({ oid: aid, type: 1, pn: 1, ps: 20 });
        if (cancelled) return;
        const list: any[] = data?.replies || [];
        const totalCount: number =
          (data && (data.page?.count as number | undefined)) ||
          (data && (data.cursor?.all_count as number | undefined)) ||
          list.length;
        const mapped: CommentItem[] = list.map((r: any) => ({
          id: r.rpid,
          uname: r.member?.uname || '匿名用户',
          avatar: r.member?.avatar || r.member?.face || '',
          message: r.content?.message || '',
          ctime: r.ctime || 0,
          like: r.like || 0,
        }));
        setComments(mapped);
        setCommentsTotal(totalCount || mapped.length);
      } catch (e: any) {
        if (!cancelled) {
          setCommentsError(e?.message || '加载评论失败');
        }
      } finally {
        if (!cancelled) {
          setCommentsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sidebarMode, video?.aid]);

  // 获取推荐视频
  useEffect(() => {
    (async () => {
      try {
        const res = await fetchPopularVideos();
        setUpNext(res.slice(0, 10));
      } catch (err) {
        console.error('Failed to fetch popular videos:', err);
      }
    })();
  }, []);

  // 解析弹幕 XML
  const parseDanmakuXml = (xml: string): DanmakuItem[] => {
    const items: DanmakuItem[] = [];
    // 允许 <d> 上有其他属性，只要包含 p="..." 即可；文本部分允许任意内容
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
      if (items.length >= 500) break;
    }

    return items.sort((a, b) => a.time - b.time);
  };

  // WebView 消息处理
  const handleWebMessage = useCallback(
    (event: any) => {
      try {
        let data: any = null;
        if (event && typeof event?.nativeEvent?.data === 'string') {
          data = JSON.parse(event.nativeEvent.data);
        } else if (event && typeof event.type === 'string') {
          data = event;
        }
        if (!data) return;

        if (data.type === 'toggle_fullscreen') {
          setIsFullscreen((prev) => !prev);
        } else if (data.type === 'cycle_quality') {
          if (typeof cycleQualityRef.current === 'function') {
            cycleQualityRef.current();
          }
        }
      } catch {
        // ignore
      }
    },
    []
  );

  // 发送消息到 WebView
  const sendToWeb = useCallback(
    (message: any) => {
      if (!webRef.current) return;
      const payload = JSON.stringify(message).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      webRef.current.injectJavaScript(`
        (function(){
          try {
            var evt = new MessageEvent('message', { data: '${payload}' });
            window.dispatchEvent(evt);
            document.dispatchEvent(evt);
          } catch (e) {}
        })();
      `);
    },
    []
  );

  // 播放器就绪
  const handlePlayerReady = useCallback(() => {
    setWebReady(true);
    if (danmakus.length > 0) {
      sendToWeb({ type: 'danmaku', payload: danmakus });
    }
    sendToWeb({ type: 'danmaku_config', payload: { show: showDanmaku } });
    if (qualityLabel) {
      sendToWeb({ type: 'quality_label', payload: qualityLabel });
    }
  }, [danmakus, showDanmaku, sendToWeb]);

  // 将弹幕数据推送到 WebView
  useEffect(() => {
    if (!webReady || !webRef.current) return;
    sendToWeb({ type: 'danmaku', payload: danmakus });
  }, [webReady, danmakus, sendToWeb]);

  // 弹幕开关同步到 WebView
  useEffect(() => {
    if (!webReady || !webRef.current) return;
    sendToWeb({ type: 'danmaku_config', payload: { show: showDanmaku } });
    if (!showDanmaku) {
      sendToWeb({ type: 'danmaku', payload: [] });
    } else if (danmakus.length > 0) {
      sendToWeb({ type: 'danmaku', payload: danmakus });
    }
  }, [webReady, showDanmaku, danmakus, sendToWeb]);

  // 播放器加载完成
  const handlePlayerLoaded = useCallback(() => {
    Animated.timing(coverOpacity, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start(() => setCoverVisible(false));
  }, []);

  // 选择下一个视频
  const handleSelectUpNext = useCallback(
    (item: VideoCard) => {
      navigation.push('VideoDetail', { video: item });
    },
    [navigation]
  );

  // 循环切换清晰度（放在 handleWebMessage 之前，避免 TS 前置引用告警）
  const handleCycleQuality = useCallback(() => {
    if (!qualities || qualities.length === 0) return;
    const current = selectedQn ?? qualities[0].qn;
    const idx = qualities.findIndex((q) => q.qn === current);
    const next = qualities[(idx + 1) % qualities.length];

    // 简单限制：未登录时拒绝高于 720P(=64) 的选择，引导登录
    if (!isLogin && next.qn > 64) {
      Alert.alert('需要登录', '更高画质需要登录后访问，是否前往登录？', [
        { text: '取消', style: 'cancel' },
        {
          text: '去登录',
          onPress: () => navigation.navigate('Account' as any),
        },
      ]);
      return;
    }

    setSelectedQn(next.qn);
  }, [qualities, selectedQn, isLogin, navigation]);

  // 保持 ref 指向最新的切换函数
  useEffect(() => {
    cycleQualityRef.current = handleCycleQuality;
  }, [handleCycleQuality]);

  // 将清晰度标签推送到 WebView
  useEffect(() => {
    if (!webReady || !webRef.current) return;
    if (qualityLabel) sendToWeb({ type: 'quality_label', payload: qualityLabel });
  }, [webReady, qualityLabel, sendToWeb]);

  // 每次切到新视频时，重置清晰度选择，以便默认到最高画质
  useEffect(() => {
    setSelectedQn(null);
    setQualities([]);
  }, [video?.bvid, detail.cid]);

  return (
    <View style={[styles.root, isNarrow && styles.rootNarrow]}>
      <View
        style={[
          styles.mainStage,
          isNarrow && styles.mainStageNarrow,
          isFullscreen && styles.mainStageFullscreen,
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.videoContainer}>
          <FocusPlayer
            ref={webRef}
            playUrl={playUrl}
            danmakus={danmakus}
            showDanmaku={showDanmaku}
            onReady={handlePlayerReady}
            onMessage={handleWebMessage}
            onLoadEnd={handlePlayerLoaded}
          />
          {coverVisible && video?.cover ? (
            <Animated.Image
              source={{ uri: video.cover }}
              style={[styles.coverOverlay, { opacity: coverOpacity }]}
              resizeMode="cover"
            />
          ) : null}
        </View>

        {!isFullscreen && (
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
        )}
      </View>

      {!isFullscreen && (
        <View style={styles.sidebarColumn}>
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
            }}
            mode={sidebarMode}
            comments={comments}
            commentsLoading={commentsLoading}
            commentsError={commentsError}
            commentsTotal={commentsTotal ?? undefined}
            onBackFromComments={() => setSidebarMode('upnext')}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  rootNarrow: {
    flexDirection: 'column',
  },
  mainStage: {
    flex: 3,
    flexDirection: 'column',
  },
  mainStageNarrow: {
    flex: 0,
  },
  mainStageFullscreen: {
    flex: 1,
  },
  sidebarColumn: {
    flex: 1,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

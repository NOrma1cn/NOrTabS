import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Share, GestureResponderEvent } from 'react-native';
import ReAnimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, runOnJS, interpolate, withSequence } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import SmartImage from '../../components/SmartImage';
import { useResponsive } from '../../utils/responsive';
import {
  getVideoRelation,
  setVideoLike,
  addVideoCoin,
  setVideoFavorite,
  hasFavouredVideo,
  fetchUserRelationWithMe,
  followUser,
  unfollowUser,
} from '../../api/bilibili';
import { VideoActionRow } from './components/ActionButtons';
import { useGlobalIsland } from '../../context/GlobalIslandContext';
import { FolderSelector } from '../../components/GlobalIsland/FolderSelector';

interface InfoBlockProps {
  aid?: number;
  bvid?: string;
  title: string;
  upName: string;
  upMid?: number;
  desc: string;
  tag?: string;
  duration?: number;
  playCount: number;
  danmakuCount: number;
  parsedDanmakuCount: number;
  showDanmaku: boolean;
  fansCount?: number;
  upFace?: string;
  onlineTotalText?: string;
  onPressUp?: () => void;
  onDanmakuToggle: (value: boolean) => void;
  onShowInfo: () => void;
  onShowComments: () => void;
  qualityLabel?: string;
  onPressQuality?: () => void;
  likeCount?: number;
  coinCount?: number;
  favCount?: number;
}

const TIMING_CONFIG = { duration: 200 };
const ONLINE_PULSE_INTERVAL_MS = 30000;
const ONLINE_PULSE_HOLD_MS = 8000;
const ONLINE_PULSE_FADE_MS = 260;

export const InfoBlock: React.FC<InfoBlockProps> = ({
  aid,
  bvid,
  title,
  upName,
  upMid,
  desc,
  playCount,
  fansCount,
  upFace,
  onlineTotalText,
  onPressUp,
  onShowInfo,
  likeCount: initialLikeCount,
  coinCount: initialCoinCount,
  favCount: initialFavCount,
}) => {
  const { moderateScale } = useResponsive();
  const { showIsland } = useGlobalIsland();

  const responsive = {
    titleSize: moderateScale(17, 0.1),
    subtitleSize: moderateScale(12, 0.1),
    avatarSize: moderateScale(36, 0.1),
    btnHeight: moderateScale(32, 0.1),
    iconSize: moderateScale(18, 0.1),
    paddingH: moderateScale(16, 0.1),
    paddingV: moderateScale(10, 0.1),
  };

  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [coined, setCoined] = useState(false);
  const [faved, setFaved] = useState(false);
  const [localLikeCount, setLocalLikeCount] = useState<number>(initialLikeCount || 0);
  const [localCoinCount, setLocalCoinCount] = useState<number>(initialCoinCount || 0);
  const [localFavCount, setLocalFavCount] = useState<number>(initialFavCount || 0);
  const [localFansCount, setLocalFansCount] = useState<number>(fansCount || 0);
  const [likePending, setLikePending] = useState(false);
  const [coinPending, setCoinPending] = useState(false);
  const [favPending, setFavPending] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [subPending, setSubPending] = useState(false);
  
  // 0: play count, 1: online count
  const activeMetric = useSharedValue(0);

  const likeScale = useSharedValue(1);
  const coinScale = useSharedValue(1);
  const favScale = useSharedValue(1);

  const bounce = useCallback((scale: { value: number }) => { 
    'worklet'; 
    scale.value = withSequence(
      withTiming(0.8, { duration: 100 }),
      withTiming(1, { duration: 100 })
    );
  }, []);

  useEffect(() => {
    setLocalLikeCount(initialLikeCount || 0);
  }, [initialLikeCount]);

  useEffect(() => {
    setLocalCoinCount(initialCoinCount || 0);
  }, [initialCoinCount]);

  useEffect(() => {
    setLocalFavCount(initialFavCount || 0);
  }, [initialFavCount]);

  useEffect(() => {
    setLocalFansCount(fansCount || 0);
  }, [fansCount]);

  // 轮播动画逻辑
  useEffect(() => {
    if (!onlineTotalText) {
      activeMetric.value = withSpring(0);
      return;
    }

    let cancelled = false;
    let backTimeout: ReturnType<typeof setTimeout> | null = null;

    const tick = () => {
      if (cancelled) return;
      
      // 切换到在线人数 - No bounce
      activeMetric.value = withTiming(1, { duration: 300 });
      
      // 保持一段时间后切回播放量
      backTimeout = setTimeout(() => {
        if (cancelled) return;
        activeMetric.value = withTiming(0, { duration: 300 });
      }, ONLINE_PULSE_HOLD_MS);
    };

    // 初始启动
    const startTimeout = setTimeout(tick, 2000); // 稍微延迟一点开始，不要一进来就跳
    const interval = setInterval(tick, ONLINE_PULSE_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearTimeout(startTimeout);
      clearInterval(interval);
      if (backTimeout) clearTimeout(backTimeout);
    };
  }, [onlineTotalText, activeMetric]);

  const playCountText = `${formatCount(playCount)} 次观看`;
  const onlineCountText = onlineTotalText ? `在看 ${onlineTotalText}` : '';

  // Animate metric container width between playCount and onlineCount to avoid blank gaps
  const playMetricWidth = useSharedValue(0);
  const onlineMetricWidth = useSharedValue(0);
  const onlineIconSize = Math.round(responsive.subtitleSize);
  const onlineIconGap = 4;
  const metricPadding = 6;
  const fallbackCharWidth = responsive.subtitleSize * 0.62;
  const fallbackPlayWidth = Math.max(60, playCountText.length * fallbackCharWidth + metricPadding);
  const fallbackOnlineWidth = onlineCountText
    ? Math.max(60, onlineCountText.length * fallbackCharWidth + onlineIconGap + onlineIconSize + metricPadding)
    : fallbackPlayWidth;

  const metricContainerStyle = useAnimatedStyle(() => {
    const w0 = playMetricWidth.value || fallbackPlayWidth;
    const w1 = onlineMetricWidth.value || fallbackOnlineWidth;
    const w = interpolate(activeMetric.value, [0, 1], [w0, w1]);
    // Clamp to avoid layout breaking (e.g. if measurement fails and returns an extreme width)
    const clamped = Math.min(420, Math.max(1, w));
    return { width: clamped };
  });
  
  const playCountStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(activeMetric.value, [0, 0.5, 1], [1, 0, 0]),
      transform: [{ translateY: interpolate(activeMetric.value, [0, 1], [0, -15]) }],
    };
  });

  const onlineCountStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(activeMetric.value, [0, 0.5, 1], [0, 0, 1]),
      transform: [{ translateY: interpolate(activeMetric.value, [0, 1], [15, 0]) }],
    };
  });

  useEffect(() => {
    let cancelled = false;
    if (!aid) {
      setLiked(false);
      setCoined(false);
      setFaved(false);
      return;
    }

    (async () => {
      try {
        const rel = await getVideoRelation(aid);
        if (cancelled) return;

        let isFav = rel.fav;
        if (!isFav) {
          try {
            isFav = await hasFavouredVideo(aid);
          } catch (err) {
            // Ignore error
          }
        }

        if (cancelled) return;
        setLiked(rel.like);
        setCoined(rel.coin > 0);
        setFaved(isFav);
      } catch (e) {
        if (!cancelled) console.warn('[InfoBlock] fetch action status failed:', e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [aid]);

  useEffect(() => {
    let cancelled = false;
    if (!upMid) {
      setSubscribed(false);
      return;
    }

    (async () => {
      try {
        const rel = await fetchUserRelationWithMe(upMid);
        if (cancelled) return;
        setSubscribed(!!rel?.isFollowing);
      } catch (e) {
        if (!cancelled) console.warn('[InfoBlock] fetch subscribe status failed:', e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [upMid]);

  const handleSubscribePress = useCallback(async (e?: GestureResponderEvent) => {
    e?.stopPropagation?.();
    if (!upMid || subPending) return;

    const next = !subscribed;

    const doToggle = async () => {
      setSubPending(true);
      // optimistic UI
      setSubscribed(next);
      setLocalFansCount((prev) => Math.max(0, (Number(prev) || 0) + (next ? 1 : -1)));

      try {
        if (next) {
          await followUser(upMid);
          showIsland({ type: 'success', title: '关注成功', icon: 'account-plus' });
        } else {
          await unfollowUser(upMid);
          showIsland({ type: 'info', title: '已取消关注', icon: 'account-remove' });
        }
      } catch (err: any) {
        // rollback
        setSubscribed(!next);
        setLocalFansCount((prev) => Math.max(0, (Number(prev) || 0) + (next ? -1 : 1)));
        const msg = String(err?.message || err || (next ? '关注失败' : '取消关注失败'));
        if (msg.includes('需要登录')) {
          Alert.alert('需要登录', '关注/取消关注需要先登录账号。');
          return;
        }
        Alert.alert('操作失败', msg);
      } finally {
        setSubPending(false);
      }
    };

    if (!next) {
      Alert.alert('取消关注', '确定要取消关注该 UP 吗？', [
        { text: '点错了', style: 'cancel' },
        { text: '取消关注', style: 'destructive', onPress: doToggle },
      ]);
      return;
    }

    doToggle();
  }, [showIsland, subscribed, subPending, upMid]);

  const handleLikePress = useCallback(async () => {
    if (!aid || likePending) return;
    if (disliked) setDisliked(false);

    const prevLiked = liked;
    const nextLiked = !prevLiked;
    const prevCount = localLikeCount;
    const nextCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);

    setLiked(nextLiked);
    setLocalLikeCount(nextCount);
    bounce(likeScale);
    setLikePending(true);

    try {
      await setVideoLike({ aid, like: nextLiked ? 1 : 2, bvid });
      if (nextLiked) {
        showIsland({ type: 'success', title: '点赞成功', icon: 'thumb-up' });
      }
    } catch (e: any) {
      setLiked(prevLiked);
      setLocalLikeCount(prevCount);
      Alert.alert('操作失败', e?.message || '点赞失败');
    } finally {
      setLikePending(false);
    }
  }, [aid, bvid, likePending, disliked, liked, localLikeCount, bounce, likeScale, showIsland]);

  const handleCoinPress = useCallback(async () => {
    if (!aid || coinPending) return;
    bounce(coinScale);
    if (coined) {
      showIsland({ type: 'info', title: '已投过币', message: '投币后无法撤销哦' });
      return;
    }

    const prevCoined = coined;
    const prevCount = localCoinCount;
    setCoined(true);
    setLocalCoinCount(prevCount + 1);
    setCoinPending(true);

    try {
      await addVideoCoin({ aid, multiply: 1, selectLike: 0, bvid });
      showIsland({ type: 'success', title: '投币成功', icon: 'clover' });
    } catch (e: any) {
      setCoined(prevCoined);
      setLocalCoinCount(prevCount);
      Alert.alert('操作失败', e?.message || '投币失败');
    } finally {
      setCoinPending(false);
    }
  }, [aid, bvid, coinPending, coined, localCoinCount, bounce, coinScale, showIsland]);

  const handleFavPress = useCallback(async () => {
    if (!aid || favPending) return;
    const prevFaved = faved;
    const nextFaved = !prevFaved;
    const prevCount = localFavCount;
    const nextCount = nextFaved ? prevCount + 1 : Math.max(0, prevCount - 1);

    setFaved(nextFaved);
    setLocalFavCount(nextCount);
    bounce(favScale);
    setFavPending(true);

    try {
      console.log('[InfoBlock] Calling setVideoFavorite, nextFaved:', nextFaved);
      await setVideoFavorite({
        aid,
        addMediaIds: nextFaved ? [0] : [],
        delMediaIds: nextFaved ? [] : [0],
        bvid,
      });
      console.log('[InfoBlock] setVideoFavorite success, showing island');
      if (nextFaved) {
        showIsland({
          type: 'success',
          title: '收藏成功',
          message: '已存入默认收藏夹',
          actionLabel: '更换',
          renderPanel: () => (
            <FolderSelector
              aid={aid!}
              onSelected={(title) => {
                showIsland({ type: 'success', title: '已更改收藏夹', message: `已移至 ${title}` });
              }}
            />
          )
        });
        console.log('[InfoBlock] showIsland called');
      }
    } catch (e: any) {
      console.error('[InfoBlock] setVideoFavorite failed:', e);
      setFaved(prevFaved);
      setLocalFavCount(prevCount);
      Alert.alert('操作失败', e?.message || '收藏失败');
    } finally {
      setFavPending(false);
    }
  }, [aid, bvid, favPending, faved, localFavCount, bounce, favScale, showIsland]);

  const handleSharePress = useCallback(async () => {
    if (!bvid) return;
    try {
      const url = `https://www.bilibili.com/video/${bvid}`;
      await Share.share({
        message: `${title} ${url}`,
        url: url,
        title: '分享视频',
      });
    } catch (error: any) {
      console.warn('Share failed:', error.message);
    }
  }, [bvid, title]);

  return (
    <View style={[styles.container, { paddingHorizontal: responsive.paddingH, paddingVertical: responsive.paddingV }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleContent}>
          <Text style={[styles.title, { fontSize: responsive.titleSize }]} numberOfLines={1}>{title}</Text>
          <Pressable style={styles.subtitlePressable} onPress={onShowInfo}>
            <View style={styles.subtitleRow}>
              {/* Metric Ticker */}
              <ReAnimated.View style={[{ height: responsive.subtitleSize * 1.4, justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }, metricContainerStyle]}>
                {/* 播放量 */}
                <ReAnimated.Text
                  style={[styles.subtitle, { fontSize: responsive.subtitleSize, position: 'absolute', top: 0, bottom: 0, textAlignVertical: 'center' }, playCountStyle]}
                  numberOfLines={1}
                >
                  {playCountText}
                </ReAnimated.Text>
                
                {/* 在线人数 */}
                <ReAnimated.View
                  style={[{ position: 'absolute', top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center' }, onlineCountStyle]}
                >
                  <Text style={[styles.subtitle, { fontSize: responsive.subtitleSize, color: colors.accent }]} numberOfLines={1}>
                    {onlineCountText}
                  </Text>
                  {!!onlineCountText && (
                    <MaterialCommunityIcons
                      name="account-eye-outline"
                      size={onlineIconSize}
                      color={colors.accent}
                      style={{ marginLeft: onlineIconGap }}
                    />
                  )}
                </ReAnimated.View>
              </ReAnimated.View>

              <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, flexGrow: 1, minWidth: 0 }}>
                <Text
                  style={[styles.subtitle, { fontSize: responsive.subtitleSize, flexShrink: 1, minWidth: 0 }]}
                  numberOfLines={1}
                >
                  {' · '}
                  {(desc || '').replace(/\s+/g, ' ').slice(0, 40)}
                </Text>
                <Text style={[styles.moreText, { fontSize: responsive.subtitleSize }]}>...更多</Text>
              </View>
            </View>
          </Pressable>
          {/* Hidden measurement texts (do not affect layout) */}
          <View style={styles.metricMeasureBox} pointerEvents="none">
            <Text
              style={[styles.subtitle, { fontSize: responsive.subtitleSize }]}
              numberOfLines={1}
              onTextLayout={(e) => { playMetricWidth.value = (e.nativeEvent.lines?.[0]?.width || 0) + metricPadding; }}
            >
              {playCountText}
            </Text>
            {!!onlineCountText && (
              <Text
                style={[styles.subtitle, { fontSize: responsive.subtitleSize, color: colors.accent }]}
                numberOfLines={1}
                onTextLayout={(e) => {
                  const w = e.nativeEvent.lines?.[0]?.width || 0;
                  onlineMetricWidth.value = w + onlineIconGap + onlineIconSize + metricPadding;
                }}
              >
                {onlineCountText}
              </Text>
            )}
          </View>
        </View>
      </View>

      <View style={[styles.topRow, { gap: moderateScale(16, 0.1) }]}>
        <Pressable style={styles.channelSection} onPress={onPressUp}>
          <SmartImage uri={upFace || ''} variant="avatar" style={[styles.avatar, { width: responsive.avatarSize, height: responsive.avatarSize }]} />
          <View style={styles.channelInfo}>
            <Text style={[styles.channelName, { fontSize: moderateScale(13, 0.1) }]} numberOfLines={1}>{upName}</Text>
            {!!localFansCount && <Text style={[styles.subCount, { fontSize: moderateScale(10, 0.1) }]}>{formatCount(localFansCount)} 粉丝</Text>}
          </View>
          <Pressable
            style={[
              styles.btnSubscribe,
              subscribed && styles.btnSubscribed,
              subPending && { opacity: 0.6 },
              { height: moderateScale(28, 0.1), paddingHorizontal: moderateScale(12, 0.1) },
            ]}
            onPress={handleSubscribePress}
            disabled={!upMid || subPending}
          >
            <Text style={[styles.btnSubscribeText, subscribed && styles.btnSubscribedText, { fontSize: moderateScale(12, 0.1) }]}>
              {subscribed ? '已关注' : '关注'}
            </Text>
          </Pressable>
        </Pressable>

        <View style={[styles.actionsSection, { gap: moderateScale(6, 0.1) }]}>
          <VideoActionRow 
            likeCount={localLikeCount}
            coinCount={localCoinCount}
            favCount={localFavCount || 0}
            liked={liked}
            coined={coined}
            faved={faved}
            onLikePress={handleLikePress}
            onCoinPress={handleCoinPress}
            onFavPress={handleFavPress}
            onSharePress={handleSharePress}
          />
        </View>
      </View>
    </View>
  );
};

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

const styles = StyleSheet.create({
  container: { },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  titleContent: { flex: 1 },
  title: { fontWeight: '700', color: colors.textPrimary },
  subtitlePressable: { marginTop: 2, alignSelf: 'stretch' },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%' },
  subtitle: { flexShrink: 1, color: colors.textSecondary },
  moreText: { fontWeight: '700', color: colors.textPrimary, marginLeft: 4 },
  // Give it a very large width so Text measures at natural width (not constrained by parent flex width).
  metricMeasureBox: { position: 'absolute', left: -10000, top: -10000, opacity: 0 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  channelSection: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  avatar: { borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.1)', marginRight: 10 },
  channelInfo: { marginRight: 8 },
  channelName: { fontWeight: '500', color: colors.textPrimary },
  subCount: { marginTop: 1, color: colors.textSecondary },
  btnSubscribe: { borderRadius: 14, backgroundColor: '#f1f1f1', justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  btnSubscribeText: { fontWeight: '600', color: '#0f0f0f' },
  btnSubscribed: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  btnSubscribedText: { color: colors.textPrimary },
  actionsSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
});

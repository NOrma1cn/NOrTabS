import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Text,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { colors } from '../theme/colors';
import { FloatingSidebar, type FloatingTarget } from '../components/FloatingSidebar';
import { useAuth } from '../auth/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { fetchPopularVideos } from '../api/bilibili';
import { VideoCard as VideoCardType } from '../types/video';
import SmartImage from '@components/SmartImage';
import { useGlobalPlayerActions } from '../context/GlobalPlayerContext';
import { usePreloadCache } from '../context/PreloadCacheContext';

// 导入其他页面组件
import SearchScreen from './SearchScreen';
import LoginScreen from './LoginScreenV2';
import FeedScreen from './user/FeedScreen';
import FavoritesScreen from './FavoritesScreen';
import HistoryScreen from './HistoryScreen';
import SettingsScreen from './Settings';
import DownloadScreen from './DownloadScreen';

// ----------------------------------------------------------------------
// 首页内容 - 极简圆角视频网格 (Minimalist Home Content)
// ----------------------------------------------------------------------

function HomeContent() {
  const { openVideo } = useGlobalPlayerActions();
  const { getCachedHomeVideos } = usePreloadCache();
  const cachedVideos = getCachedHomeVideos();
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPopularVideos();
      setVideos(list);
    } catch {
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if ((cachedVideos?.length ?? 0) > 0) {
      setVideos(cachedVideos ?? []);
      setLoading(false);
    } else {
      load();
    }
  }, [cachedVideos, load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // 响应式列数计算
  const effectiveWidth = containerWidth > 0 ? containerWidth : windowWidth;
  const numColumns = effectiveWidth > 1200 ? 4 : effectiveWidth > 900 ? 3 : 2;

  const openVideoRef = React.useRef(openVideo);
  openVideoRef.current = openVideo;
  const handlePressVideo = useCallback((video: VideoCardType) => {
    openVideoRef.current(video);
  }, []);

  const LIST_PADDING_H = 40;
  const LIST_PADDING_V = 32;
  const COLUMN_GAP = 24;
  const ROW_GAP = 32;

  const itemWidth = useMemo(() => {
    const inner = Math.max(0, effectiveWidth - LIST_PADDING_H * 2 - COLUMN_GAP * (numColumns - 1));
    return Math.max(1, Math.floor(inner / numColumns));
  }, [effectiveWidth, numColumns]);

  const ENTER_ANIM_LIMIT = 16;

  const renderItem = useCallback(({ item, index }: ListRenderItemInfo<VideoCardType>) => {
    const isLastCol = index % numColumns === numColumns - 1;
    const delay = index < ENTER_ANIM_LIMIT ? (index % numColumns) * 50 : 0;
    return (
      <View style={{ width: itemWidth, marginRight: isLastCol ? 0 : COLUMN_GAP, marginBottom: ROW_GAP }}>
        {index < ENTER_ANIM_LIMIT ? (
          <VideoCardItemAnimated item={item} delay={delay} onPressVideo={handlePressVideo} />
        ) : (
          <VideoCardItemStatic item={item} onPressVideo={handlePressVideo} />
        )}
      </View>
    );
  }, [itemWidth, numColumns, handlePressVideo, ENTER_ANIM_LIMIT]);

  return (
    <View
      style={styles.homeRoot}
      onLayout={(e) => {
        const w = e?.nativeEvent?.layout?.width;
        if (typeof w === 'number' && Number.isFinite(w) && w > 0) setContainerWidth(w);
      }}
    >
      <FlashList
        data={videos}
        keyExtractor={(item) => item.bvid}
        renderItem={renderItem}
        numColumns={numColumns}
        contentContainerStyle={{ paddingHorizontal: LIST_PADDING_H, paddingVertical: LIST_PADDING_V }}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingTop: 40 }}>
              <ActivityIndicator color={colors.accent} />
            </View>
          ) : null
        }
      />
    </View>
  );
}

const VideoCardBody = React.memo(function VideoCardBody({
  item,
  onPressVideo,
}: {
  item: VideoCardType;
  onPressVideo: (video: VideoCardType) => void;
}) {
  const onPress = useCallback(() => {
    onPressVideo(item);
  }, [onPressVideo, item]);

  return (
    <Pressable onPress={onPress}>
      <View style={styles.coverBox}>
        <SmartImage uri={item.cover} variant="cover" style={styles.coverImage} />
        <View style={styles.durationTag}>
          <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
        </View>
      </View>
      <View style={styles.infoBox}>
        <Text style={styles.videoTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.videoMeta} numberOfLines={1}>{item.upName} · {formatCount(item.play)} 播放</Text>
      </View>
    </Pressable>
  );
});

const VideoCardItemAnimated = React.memo(function VideoCardItemAnimated({
  item,
  delay,
  onPressVideo,
}: {
  item: VideoCardType;
  delay: number;
  onPressVideo: (video: VideoCardType) => void;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(delay, withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
  }, [delay, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: interpolate(progress.value, [0, 1], [20, 0]) }],
  }));

  return (
    <Animated.View style={[styles.cardBase, animatedStyle]}>
      <VideoCardBody item={item} onPressVideo={onPressVideo} />
    </Animated.View>
  );
});

const VideoCardItemStatic = React.memo(function VideoCardItemStatic({
  item,
  onPressVideo,
}: {
  item: VideoCardType;
  onPressVideo: (video: VideoCardType) => void;
}) {
  return (
    <View style={styles.cardBase}>
      <VideoCardBody item={item} onPressVideo={onPressVideo} />
    </View>
  );
});

// ----------------------------------------------------------------------
// 主框架逻辑 (保持导航逻辑不动)
// ----------------------------------------------------------------------

function AuthRequiredScreen({ screen }: { screen: 'feed' | 'favorites' | 'history' }) {
  const { authInfo, initialized } = useAuth();
  if (!initialized) return null;
  if (!authInfo?.isLogin) return <LoginScreen />;
  switch (screen) {
    case 'feed': return <FeedScreen />;
    case 'favorites': return <FavoritesScreen />;
    case 'history': return <HistoryScreen />;
  }
}

function MusicPlaceholder() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: 24 }}>音乐模块 (占位)</Text>
    </View>
  );
}

const PANE_COMPONENTS: Record<FloatingTarget, React.FC> = {
  home: HomeContent,
  search: SearchScreen,
  music: MusicPlaceholder,
  dev: () => null,
  download: DownloadScreen,
  dynamic: () => <AuthRequiredScreen screen="feed" />,
  favorites: () => <AuthRequiredScreen screen="favorites" />,
  history: () => <AuthRequiredScreen screen="history" />,
  settings: SettingsScreen,
};

export default function MainScreen() {
  const { authInfo } = useAuth();
  const loggedIn = authInfo?.isLogin ?? false;
  const navigation = useNavigation<any>();
  const [pane, setPane] = useState<FloatingTarget>('home');
  const [displayPane, setDisplayPane] = useState<FloatingTarget>('home');
  const slideAnim = useSharedValue(1);

  const handleNavigate = useCallback((target: FloatingTarget) => {
    if (target === 'dev') {
      navigation.navigate('TestPad');
      return;
    }
    setPane(target);
  }, [navigation]);

  useEffect(() => {
    if (pane === displayPane) return;
    slideAnim.value = withTiming(0, { duration: 150 }, () => {
      runOnJS(setDisplayPane)(pane);
      slideAnim.value = withTiming(1, { duration: 200 });
    });
  }, [pane, displayPane]);

  const CurrentPaneComp = PANE_COMPONENTS[displayPane];

  return (
    <View style={styles.root}>
      <FloatingSidebar 
        activeTarget={pane} 
        onNavigate={handleNavigate} 
        loggedIn={loggedIn} 
        userFace={authInfo?.face}
      />
      <Animated.View style={[styles.mainContainer, { opacity: slideAnim }]}>
        <CurrentPaneComp />
      </Animated.View>
    </View>
  );
}

function formatDuration(s: number): string {
  const m = Math.floor(s / 60);
  const rs = s % 60;
  return `${m}:${rs.toString().padStart(2, '0')}`;
}

function formatCount(v: number): string {
  if (v >= 100000000) return (v / 100000000).toFixed(1) + '亿';
  if (v >= 10000) return (v / 10000).toFixed(1) + '万';
  return String(v ?? 0);
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#050608' },
  mainContainer: { flex: 1 },
  homeRoot: { flex: 1 },
  cardBase: { },
  coverBox: { width: '100%', aspectRatio: 16 / 9, borderRadius: 24, overflow: 'hidden', backgroundColor: '#111' },
  coverImage: { width: '100%', height: '100%' },
  durationTag: { position: 'absolute', bottom: 12, right: 12, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: 'rgba(0,0,0,0.8)', borderRadius: 6 },
  durationText: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  infoBox: { marginTop: 14, paddingHorizontal: 4 },
  videoTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, lineHeight: 22 },
  videoMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 6 },
});

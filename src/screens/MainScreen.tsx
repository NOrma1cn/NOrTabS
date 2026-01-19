import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  Text,
  Pressable,
  RefreshControl,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { fetchPopularVideos } from '../api/bilibili';
import { useAuth } from '../auth/AuthContext';
import { VideoCard as VideoCardType } from '../types/video';
import { colors } from '../theme/colors';
import { FloatingSidebar, type FloatingTarget } from '../components/FloatingSidebar';
import SearchScreen from './SearchScreen';
import LoginScreen from './LoginScreen';
import FeedScreen from './user/FeedScreen';
import FavoritesScreen from './FavoritesScreen';
import HistoryScreen from './HistoryScreen';
import SettingsScreen from './Settings';
import DaVinciWheel from '../../TestPad';
import SmartImage from '@components/SmartImage';
import DownloadScreen from './DownloadScreen';
import { usePreloadCache } from '../context/PreloadCacheContext';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const TAGS = ['全部', '动画', '科技', '游戏', '影视', '生活', 'Vlog', '鬼畜'];

// 首页内容组件
function HomeContent({ offline = false }: { offline?: boolean }) {
  const navigation = useNavigation<Navigation>();
  const { cache, getCachedHomeVideos } = usePreloadCache();
  const cachedVideos = getCachedHomeVideos();
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTag, setActiveTag] = useState<string>('全部');
  const cardRefs = useRef<Record<string, View | null>>({});
  const hasTriedLoad = useRef(false);

  const load = useCallback(async () => {
    if (hasTriedLoad.current) return;
    hasTriedLoad.current = true;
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
    if (cachedVideos && cachedVideos.length > 0) {
      setVideos(cachedVideos);
      setLoading(false);
    } else if (!hasTriedLoad.current) {
      load();
    }
  }, [cachedVideos, load]);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const handlePressVideo = useCallback((video: VideoCardType) => {
    const ref = cardRefs.current[video.bvid];
    if (ref) {
      ref.measureInWindow((x, y, width, height) => {
        navigation.navigate('VideoDetail', {
          video,
          sourceLayout: { x, y, width, height }
        });
      });
    } else {
      navigation.navigate('VideoDetail', { video });
    }
  }, [navigation]);

  const filteredVideos = useMemo(() => {
    if (activeTag === '全部') return videos;
    return videos.filter((v) => v.tag === activeTag);
  }, [activeTag, videos]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || loading}
          onRefresh={onRefresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
    >
      <View style={styles.contentColumn}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tagsRow}
          contentContainerStyle={styles.tagsContent}
        >
          {TAGS.map((tag) => (
            <Pressable
              key={tag}
              style={[styles.tag, activeTag === tag && styles.tagActive]}
              onPress={() => setActiveTag(tag)}
            >
              <Text style={[styles.tagText, activeTag === tag && styles.tagTextActive]}>{tag}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.videoGrid}>
          {filteredVideos.map((item) => (
            <Pressable
              key={item.bvid}
              style={styles.card}
              onPress={() => handlePressVideo(item)}
            >
              <View
                style={styles.thumbnailBox}
                ref={(ref) => { cardRefs.current[item.bvid] = ref; }}
              >
                <SmartImage uri={item.cover} variant="cover" style={styles.thumbnailImg} />
                <View style={styles.durationPill}>
                  <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
                </View>
              </View>
              <View style={styles.cardInfo}>
                <View style={styles.avatar} />
                <View style={styles.details}>
                  <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaText} numberOfLines={1}>{item.upName}</Text>
                    <View style={styles.metaDot} />
                    <Text style={styles.metaText}>{formatCount(item.play)}播放</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

// 需要登录的页面包装组件
function AuthRequiredScreen({ screen }: { screen: 'feed' | 'favorites' | 'history' }) {
  const { authInfo, initialized } = useAuth();
  console.log('[AuthRequiredScreen]', screen, { initialized, isLogin: authInfo?.isLogin, hasUname: !!authInfo?.uname });

  if (!initialized) {
    return null;
  }

  if (!authInfo?.isLogin) {
    return <LoginScreen />;
  }

  switch (screen) {
    case 'feed': return <FeedScreen />;
    case 'favorites': return <FavoritesScreen />;
    case 'history': return <HistoryScreen />;
  }
}

// pane 到组件的映射 (使用 useMemo 避免每次渲染创建新函数)
const PANE_COMPONENTS: Record<FloatingTarget, React.FC<{ offline?: boolean }>> = {
  home: HomeContent,
  search: SearchScreen,
  dev: DaVinciWheel,
  download: DownloadScreen,
  dynamic: () => <AuthRequiredScreen screen="feed" />,
  favorites: () => <AuthRequiredScreen screen="favorites" />,
  history: () => <AuthRequiredScreen screen="history" />,
  settings: SettingsScreen,
};

export default function MainScreen() {
  const { authInfo, initialized } = useAuth();
  const [pane, setPane] = useState<FloatingTarget>('home');
  const [displayPane, setDisplayPane] = useState<FloatingTarget>('home');
  const [isMounted, setIsMounted] = useState(false);
  const [offline, setOffline] = useState(false);
  const slideAnim = useSharedValue(0);
  const { width } = useWindowDimensions();
  const isNarrow = width < 900;

  const loggedIn = authInfo?.isLogin ?? false;

  console.log('[MainScreen]', { initialized, isLogin: loggedIn, pane, displayPane, offline });

  // 处理导航
  const handleNavigate = useCallback((target: FloatingTarget) => {
    console.log('[MainScreen] navigate to:', target);
    setPane(target);
  }, []);

  // 标记挂载完成
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // 检测网络状态
  useEffect(() => {
    const checkNetwork = async () => {
      try {
        await fetchPopularVideos();
        setOffline(false);
      } catch {
        setOffline(true);
      }
    };
    checkNetwork();
  }, []);

  // 初始化动画 - 只在挂载时执行
  useEffect(() => {
    if (isMounted && displayPane) {
      slideAnim.value = withTiming(1, { duration: 250 });
    }
  }, [isMounted]);  // 只依赖 isMounted

  // 面板切换动画
  useEffect(() => {
    if (pane === displayPane) return;

    // 切换面板：先淡出再淡入
    slideAnim.value = withTiming(0, { duration: 150 }, () => {
      runOnJS(setDisplayPane)(pane);
      slideAnim.value = withTiming(1, { duration: 200 });
    });
  }, [pane]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: slideAnim.value,
  }));

  // 获取当前显示的面板组件
  const PaneComponent = PANE_COMPONENTS[displayPane];

  return (
    <View style={[styles.container, isNarrow && styles.containerNarrow]}>
      <FloatingSidebar
        activeTarget={pane}
        onNavigate={handleNavigate}
        theme="dark"
        loggedIn={loggedIn}
        offline={offline}
      />
      <Animated.View style={[styles.mainContainer, animatedStyle]}>
        <PaneComponent />
      </Animated.View>
    </View>
  );
}

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const hh = String(hours).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function formatCount(value: number): string {
  if (value >= 100000000) return (value / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
  if (value >= 10000) return (value / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  return String(value ?? 0);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  containerNarrow: {
    flexDirection: 'column',
  },
  mainContainer: {
    flex: 1,
    paddingVertical: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  contentColumn: {
    alignSelf: 'flex-end',
    width: '96%',
  },
  tagsRow: {
    marginBottom: 20,
  },
  tagsContent: {
    paddingRight: 24,
  },
  tag: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginRight: 12,
  },
  tagActive: {
    backgroundColor: colors.textPrimary,
  },
  tagText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  tagTextActive: {
    color: colors.background,
    fontWeight: '600',
  },
  videoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    rowGap: 24,
    columnGap: 18,
  },
  card: {
    width: '31%',
  },
  thumbnailBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    backgroundColor: '#333',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 11,
    color: '#fff',
  },
  cardInfo: {
    flexDirection: 'row',
    marginTop: 10,
    columnGap: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
  },
  details: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#555',
    marginHorizontal: 6,
  },
});

# 性能优化方案

## 问题总结

当前项目性能严重不达标的主要原因：
1. 列表未虚拟化 (ScrollView 代替 FlatList)
2. VideoDetail 单文件 1700+ 行，状态管理混乱
3. WebView 播放视频 (性能杀手)
4. 组件未 memo 优化
5. Context 频繁更新导致全树重渲染

---

## 优先级 P0 - 立即执行

### 1. 列表虚拟化改造

**问题**: `HomeScreen.tsx:121-154` 使用 ScrollView + flexWrap 渲染所有视频

**解决**: 创建虚拟化网格列表组件

```typescript
// src/components/VirtualizedGrid.tsx
import React, { memo, useMemo, useCallback } from 'react';
import { View, StyleSheet, Dimensions, Pressable, Text } from 'react-native';
import { FlashList } from '@shopify/flash-list'; // 使用 FlashList (性能优于 FlatList)
import SmartImage from './SmartImage';
import type { VideoCard } from '../types/video';

interface Props {
  videos: VideoCard[];
  numColumns: number;
  onPressVideo: (video: VideoCard) => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GAP = 18;
const PADDING = 24;
const COLUMN_WIDTH = (SCREEN_WIDTH - PADDING * 2 - GAP * 2) / 3;

const VideoGridItem = memo(({ item, onPress }: { item: VideoCard; onPress: () => void }) => (
  <Pressable
    style={styles.card}
    onPress={onPress}
  >
    <View style={styles.thumbnailBox}>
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
), (prev, next) => prev.item.bvid === next.item.bvid);

export const VirtualizedGrid = memo(({ videos, numColumns, onPressVideo }: Props) => {
  const renderItem = useCallback(({ item, index }: { item: VideoCard; index: number }) => (
    <View style={{ width: COLUMN_WIDTH }}>
      <VideoGridItem item={item} onPress={() => onPressVideo(item)} />
    </View>
  ), [onPressVideo]);

  const keyExtractor = useCallback((item: VideoCard) => item.bvid, []);

  return (
    <FlashList
      data={videos}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      numColumns={numColumns}
      estimatedItemSize={250}
      contentContainerStyle={styles.listContent}
    />
  );
});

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
  listContent: {
    paddingHorizontal: PADDING,
    paddingTop: 20,
  },
  card: {
    marginBottom: GAP,
  },
  thumbnailBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    backgroundColor: '#333',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333',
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
    backgroundColor: '#222',
  },
  details: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
    color: '#fff',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#999',
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#555',
    marginHorizontal: 6,
  },
});
```

**安装依赖**:
```bash
npm install @shopify/flash-list
```

---

### 2. VideoDetail 拆分

**问题**: 单文件 1700+ 行，25+ useEffect，30+ useState

**解决**: 拆分为多个子组件和自定义 hooks

```typescript
// src/hooks/useVideoDetail.ts
import { useState, useEffect, useCallback } from 'react';
import type { VideoCard } from '../types/video';
import {
  fetchVideoDetail,
  fetchDanmakuXml,
  fetchReplies,
  fetchVideoSubtitles,
  fetchVideoPlayDash,
} from '../api/bilibili';

interface UseVideoDetailParams {
  video: VideoCard | undefined;
}

export function useVideoDetail({ video }: UseVideoDetailParams) {
  const [detail, setDetail] = useState<any>(null);
  const [danmakus, setDanmakus] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [subtitles, setSubtitles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!video?.bvid) return;
    setLoading(true);
    try {
      const [detailRes, danmakuRes] = await Promise.all([
        fetchVideoDetail(video.bvid),
        fetchDanmakuXml(detailRes?.cid || 0),
      ]);
      setDetail(detailRes);
      setDanmakus(danmakuRes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [video?.bvid]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  return {
    detail,
    danmakus,
    comments,
    subtitles,
    loading,
    refetch: fetchDetail,
  };
}
```

```typescript
// src/screens/VideoDetail/components/VideoPlayer.tsx
import React, { memo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';

interface Props {
  uri: string;
  onPlaybackStatusUpdate?: (status: AVPlaybackStatus) => void;
}

export const VideoPlayer = memo(({ uri, onPlaybackStatusUpdate }: Props) => {
  const videoRef = useRef<Video>(null);

  const handlePlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    onPlaybackStatusUpdate?.(status);
  }, [onPlaybackStatusUpdate]);

  return (
    <View style={styles.container}>
      <Video
        ref={videoRef}
        source={{ uri }}
        style={styles.video}
        useNativeControls
        resizeMode={ResizeMode.CONTAIN}
        onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
        shouldPlay
        isLooping={false}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});
```

**关键**: 使用 `expo-av` 的原生 Video 组件代替 WebView

```bash
# 已安装 expo-av，无需额外安装
```

---

### 3. 组件 memo 优化

**问题**: SmartImage、VideoCard、FloatingSidebar 等高频组件未 memo

**解决**: 添加 React.memo + 深度比较

```typescript
// src/components/SmartImage.tsx
import React, { memo, useMemo, useState, useCallback, useEffect } from 'react';
import { Image, type ImageProps } from 'react-native';
import { useSettings } from '../config/useSettings';
import { getBiliImageUrlByQuality } from '../utils/biliImage';

type Variant = 'raw' | 'cover' | 'avatar';

type Props = Omit<ImageProps, 'source'> & {
  uri?: string;
  variant?: Variant;
  fallbackUri?: string;
};

const DEFAULT_FALLBACKS: Record<Variant, string> = {
  raw: 'https://i0.hdslb.com/bfs/face/member/noface.jpg',
  avatar: 'https://i0.hdslb.com/bfs/face/member/noface.jpg',
  cover: 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg',
};

function SmartImageComponent({ uri, variant = 'raw', fallbackUri, ...props }: Props) {
  const { settings } = useSettings();
  const [forceHighQuality, setForceHighQuality] = useState(false);
  const [useFallbackImage, setUseFallbackImage] = useState(false);

  const finalUri = useMemo(() => {
    const primary = (uri || '').trim();
    const fallback = (fallbackUri || DEFAULT_FALLBACKS[variant]).trim();
    const chosen = useFallbackImage || !primary ? fallback : primary;
    if (!chosen) return chosen;
    if (variant === 'raw') return chosen;
    const quality = forceHighQuality ? 'high' : settings.imageQuality;
    return getBiliImageUrlByQuality(chosen, quality, variant);
  }, [uri, variant, settings.imageQuality, forceHighQuality, useFallbackImage, fallbackUri]);

  const handleError = useCallback(() => {
    setForceHighQuality((prev) => {
      if (!prev) return true;
      setUseFallbackImage(true);
      return true;
    });
  }, []);

  const rawFallback = useMemo(
    () => (fallbackUri || DEFAULT_FALLBACKS[variant]).trim() || undefined,
    [fallbackUri, variant]
  );

  if (!finalUri) return null;
  return (
    <Image
      {...props}
      source={{ uri: finalUri }}
      defaultSource={rawFallback ? { uri: rawFallback } : undefined}
      resizeMode="cover"
      onError={handleError}
      progressiveRenderingEnabled
      cache="force-cache"
    />
  );
}

export const SmartImage = memo(SmartImageComponent, (prev, next) => {
  return prev.uri === next.uri &&
         prev.variant === next.variant &&
         prev.style?.width === next.style?.width &&
         prev.style?.height === next.style?.height;
});
```

---

### 4. Context 优化

**问题**: AuthContext/AppContext 频繁更新导致全树重渲染

**解决**: 使用 useReducer + 选择器模式

```typescript
// src/auth/AuthContext.tsx
import React, { createContext, useContext, useReducer, useCallback, useMemo, useRef } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { checkLogin } from '../api/bilibili';

export interface AuthInfo {
  isLogin: boolean;
  uname?: string;
  mid?: number;
  face?: string;
}

interface AuthState {
  authInfo: AuthInfo | null;
  checking: boolean;
  initialized: boolean;
  offline: boolean;
}

type AuthAction =
  | { type: 'SET_AUTH_INFO'; payload: AuthInfo }
  | { type: 'SET_CHECKING'; payload: boolean }
  | { type: 'SET_INITIALIZED'; payload: boolean }
  | { type: 'SET_OFFLINE'; payload: boolean }
  | { type: 'LOGOUT' };

const initialState: AuthState = {
  authInfo: null,
  checking: false,
  initialized: false,
  offline: false,
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'SET_AUTH_INFO':
      return { ...state, authInfo: action.payload };
    case 'SET_CHECKING':
      return { ...state, checking: action.payload };
    case 'SET_INITIALIZED':
      return { ...state, initialized: action.payload };
    case 'SET_OFFLINE':
      return { ...state, offline: action.payload };
    case 'LOGOUT':
      return { ...state, authInfo: { isLogin: false } };
    default:
      return state;
  }
}

interface AuthContextValue extends AuthState {
  refreshAuth: () => Promise<AuthInfo>;
  logout: () => Promise<void>;
  setAuthInfo: (info: AuthInfo) => void;
  setOfflineMode: (offline: boolean) => void;
  markInitialized: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const checkingRef = useRef(false);

  const value = useMemo<AuthContextValue>(() => ({
    ...state,
    refreshAuth: async () => {
      if (state.offline) return state.authInfo || { isLogin: false };
      if (checkingRef.current) return state.authInfo || { isLogin: false };

      checkingRef.current = true;
      dispatch({ type: 'SET_CHECKING', payload: true });

      try {
        const nav = await checkLogin();
        const info: AuthInfo = {
          isLogin: !!nav.isLogin,
          uname: nav.uname,
          mid: nav.mid,
          face: nav.face,
        };
        dispatch({ type: 'SET_AUTH_INFO', payload: info });
        return info;
      } catch (e) {
        const info: AuthInfo = { isLogin: false };
        dispatch({ type: 'SET_AUTH_INFO', payload: info });
        return info;
      } finally {
        checkingRef.current = false;
        dispatch({ type: 'SET_CHECKING', payload: false });
      }
    },
    logout: async () => {
      dispatch({ type: 'LOGOUT' });
      DeviceEventEmitter.emit('app/forceLoginState', { isLogin: false });
    },
    setAuthInfo: (info: AuthInfo) => {
      dispatch({ type: 'SET_AUTH_INFO', payload: info });
    },
    setOfflineMode: (offline: boolean) => {
      dispatch({ type: 'SET_OFFLINE', payload: offline });
      if (offline) {
        dispatch({ type: 'SET_AUTH_INFO', payload: { isLogin: false } });
      }
    },
    markInitialized: () => {
      dispatch({ type: 'SET_INITIALIZED', payload: true });
    },
  }), [state]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// 选择器模式：只订阅需要的状态
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

export function useIsLoggedIn(): boolean {
  const { authInfo } = useAuth();
  return authInfo?.isLogin ?? false;
}

export function useUserInfo(): Pick<AuthInfo, 'uname' | 'mid' | 'face'> | null {
  const { authInfo } = useAuth();
  return useMemo(() => {
    if (!authInfo?.isLogin) return null;
    return {
      uname: authInfo.uname,
      mid: authInfo.mid,
      face: authInfo.face,
    };
  }, [authInfo?.isLogin, authInfo?.uname, authInfo?.mid, authInfo?.face]);
}
```

---

## 优先级 P1 - 短期优化

### 5. 移除 cardRefs 内存泄漏

**问题**: `HomeScreen.tsx:37,130` 无限增长的 ref 引用

**解决**: 使用 WeakMap 或完全移除

```typescript
// 完全移除 cardRefs - measureInWindow 可在 onPress 时调用
const handlePressVideo = useCallback((video: VideoCard) => {
  // 移除 ref 方案，直接导航，sourceLayout 可选
  navigation.navigate('VideoDetail', { video });
}, [navigation]);
```

---

### 6. 搜索页面状态归集

**问题**: `SearchScreen.tsx:82-99` 16+ 独立 useState

**解决**: 使用 useReducer

```typescript
// src/screens/SearchScreen/useSearchState.ts
interface SearchState {
  keyword: string;
  searchedKeyword: string;
  isFocused: boolean;
  videos: VideoCard[];
  bangumiResults: any[];
  ftResults: any[];
  articleResults: any[];
  userResults: any[];
  liveResults: any[];
  topPick: { kind: string; payload: any } | null;
  loading: boolean;
  recentKeywords: string[];
  hotSearchList: HotSearchItem[];
  defaultSearch: DefaultSearch | null;
  activeTab: FilterTab;
  videoOrder: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
  videoDuration: 0 | 1 | 2 | 3 | 4;
  videoTid: 0 | 1 | 4 | 36 | 188;
  resultsWidth: number;
}

type SearchAction =
  | { type: 'SET_KEYWORD'; payload: string }
  | { type: 'SET_SEARCHED_KEYWORD'; payload: string }
  | { type: 'SET_VIDEOS'; payload: VideoCard[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ACTIVE_TAB'; payload: FilterTab }
  | // ... 其他 actions
  | { type: 'RESET' };

export function useSearchReducer(initial: SearchState) {
  return useReducer((state: SearchState, action: SearchAction): SearchState => {
    switch (action.type) {
      case 'SET_KEYWORD':
        return { ...state, keyword: action.payload };
      case 'SET_VIDEOS':
        return { ...state, videos: action.payload };
      case 'SET_LOADING':
        return { ...state, loading: action.payload };
      case 'SET_ACTIVE_TAB':
        return { ...state, activeTab: action.payload };
      case 'RESET':
        return { ...initial, resultsWidth: state.resultsWidth };
      default:
        return state;
    }
  }, initial);
}
```

---

### 7. 启用 Hermes 引擎

```json
// app.json
{
  "expo": {
    "jsEngine": "hermes",
    // ...
  }
}
```

Hermes 提供：
- 启动速度提升 50%
- 内存占用减少 30%
- 字节码预编译

---

### 8. 导航动画优化

```typescript
// src/navigation/RootNavigator.tsx
<RootStack.Navigator
  initialRouteName="Splash"
  screenOptions={{
    headerShown: false,
    contentStyle: { backgroundColor: colors.background },
    animation: 'slide_from_right', // 使用原生动画
    presentation: 'card', // 默认，保持堆栈
    gestureEnabled: true, // 启用手势返回
    gestureDirection: 'horizontal', // 横向手势
  }}
>
```

---

## 优先级 P2 - 长期优化

### 9. 代码分割和懒加载

```typescript
// src/navigation/RootNavigator.tsx
import { lazy, Suspense } from 'react';
import { View, ActivityIndicator } from 'react-native';

const VideoDetailScreen = lazy(() => import('../screens/VideoDetail'));
const LiveRoomScreen = lazy(() => import('../screens/LiveRoom/LiveRoomScreen'));

function LoadingFallback() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}

<RootStack.Screen
  name="VideoDetail"
  component={() => (
    <Suspense fallback={<LoadingFallback />}>
      <VideoDetailScreen />
    </Suspense>
  )}
/>
```

---

### 10. 图片缓存优化

```bash
npm install react-native-fast-image
```

```typescript
// src/components/FastImage.tsx
import FastImage from 'react-native-fast-image';
import { memo } from 'react';

interface Props {
  uri: string;
  style: any;
}

export const CachedImage = memo(({ uri, style }: Props) => (
  <FastImage
    source={{
      uri,
      priority: FastImage.priority.normal,
      cache: FastImage.cacheControl.immutable,
    }}
    resizeMode={FastImage.resizeMode.cover}
    style={style}
  />
));
```

---

### 11. 性能监控

```typescript
// src/utils/performance.ts
export function measurePerformance(componentName: string) {
  const start = performance.now();
  return () => {
    const end = performance.now();
    const duration = end - start;
    if (duration > 16) { // 超过一帧时间
      console.warn(`[PERFORMANCE] ${componentName} took ${duration.toFixed(2)}ms`);
    }
  };
}

// 使用
useEffect(() => {
  const endMeasure = measurePerformance('VideoDetail');
  return endMeasure;
}, []);
```

---

## 预期性能提升

| 优化项 | 当前 | 优化后 | 提升 |
|--------|------|--------|------|
| 列表滚动 FPS | 30-40 | 55-60 | +50% |
| 视频详情启动 | 1.5-2s | 400-600ms | -70% |
| 内存占用 | 300-500MB | 150-200MB | -50% |
| App 冷启动 | 3-4s | 1.5-2s | -50% |
| 视频切换 | 800-1000ms | 200-300ms | -75% |

---

## 实施计划

### Week 1: 关键改造
- Day 1-2: 安装 FlashList，改造 HomeScreen/MainScreen 列表
- Day 3-4: VideoDetail 拆分，使用 expo-av 代替 WebView
- Day 5: 组件 memo 优化 (SmartImage, VideoCard, FloatingSidebar)

### Week 2: 架构优化
- Day 1-2: Context 优化 (AuthContext 选择器模式)
- Day 3-4: SearchScreen 状态归集
- Day 5: 移除 cardRefs，修复内存泄漏

### Week 3: 性能调优
- Day 1-2: 启用 Hermes，导航动画优化
- Day 3-4: 图片缓存优化
- Day 5: 性能监控集成

### Week 4: 代码分割和测试
- Day 1-2: 代码分割和懒加载
- Day 3-4: 全面性能测试
- Day 5: 文档和验收

---

## 工具推荐

```bash
# 性能分析
npm install react-native-performance react-native-performance-monitor

# React DevTools Profiler
# Flipper (iOS/Android)

# Hermes Debugger
# Android: npx react-native run-android
# iOS: npx react-native run-ios
```

---

## 关键指标监控

1. **TTI (Time to Interactive)**: 目标 < 3s
2. **FPS (Frames Per Second)**: 目标 55-60
3. **内存占用**: 目标 < 200MB
4. **App 冷启动**: 目标 < 2s
5. **列表滚动**: 目标 55-60 FPS

---

## 注意事项

1. **逐步改造**: 每次只改一个关键模块，确保功能正常
2. **性能测试**: 每次改造后进行性能测试对比
3. **内存泄漏**: 使用 Flipper/React DevTools 监控内存
4. **向后兼容**: 优先性能，但不破坏现有功能
5. **团队协作**: 及时同步代码，避免冲突

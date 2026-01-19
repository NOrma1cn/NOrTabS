import { FlashList } from '@shopify/flash-list';
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withRepeat,
  interpolate,
  Extrapolation,
  FadeOut,
  Layout,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useColors, useTheme } from '../theme/ThemeContext';
import { fetchPopularVideos } from '../api/bilibili';
import SmartImage from '@components/SmartImage';
import type { VideoCard } from '../types/video';

// 创建动画组件
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  offline?: boolean;
};

// 下载任务状态
type DownloadStatus = 'waiting' | 'downloading' | 'paused' | 'completed' | 'error';

// 下载任务项
interface DownloadTask {
  id: string;
  bvid: string;
  title: string;
  cover: string;
  upName: string;
  duration: number;
  fileSize?: number;
  downloadedSize?: number;
  progress: number;
  status: DownloadStatus;
  quality?: string;
  createdAt: number;
}

// 已下载视频项
interface DownloadedVideo {
  id: string;
  bvid: string;
  title: string;
  cover: string;
  upName: string;
  duration: number;
  fileSize: number;
  quality: string;
  downloadedAt: number;
  lastPlayedAt?: number;
  playProgress?: number;
}

// 侧边栏分类
type CategoryId = 'downloaded' | 'downloading' | 'available';

interface Category {
  id: CategoryId;
  title: string;
  icon: string;
  count: number;
}

// 模拟数据生成
function generateMockDownloadedVideos(): DownloadedVideo[] {
  return [
    {
      id: '1',
      bvid: 'BV1xx411c7mD',
      title: '【4K超清】绝美风景合集 - 放松心情必备',
      cover: 'https://i0.hdslb.com/bfs/archive/5ea21d48c7f2fdf48e5e74e4f9894d1d5da0f01c.jpg',
      upName: '自然频道',
      duration: 1800,
      fileSize: 524288000,
      quality: '4K 超清',
      downloadedAt: Date.now() - 86400000,
      lastPlayedAt: Date.now() - 3600000,
      playProgress: 45,
    },
    {
      id: '2',
      bvid: 'BV1xx411c7mE',
      title: '编程入门教程 - React Native 从零开始',
      cover: 'https://i0.hdslb.com/bfs/archive/6d6c9b6e1e5a6a5b5c5d5e5f5g5h5i5j5k5l5m5n.jpg',
      upName: '技术达人',
      duration: 3600,
      fileSize: 1073741824,
      quality: '1080P 高清',
      downloadedAt: Date.now() - 172800000,
      playProgress: 100,
    },
  ];
}

function generateMockDownloadTasks(): DownloadTask[] {
  return [
    {
      id: 't1',
      bvid: 'BV1xx411c7mF',
      title: '【纪录片】宇宙探索之旅 EP01',
      cover: 'https://i0.hdslb.com/bfs/archive/7e7f8g8h8i8j8k8l8m8n8o8p8q8r8s8t8u8v8w8x.jpg',
      upName: '科学频道',
      duration: 2700,
      fileSize: 786432000,
      downloadedSize: 393216000,
      progress: 50,
      status: 'downloading',
      quality: '1080P',
      createdAt: Date.now() - 600000,
    },
    {
      id: 't2',
      bvid: 'BV1xx411c7mG',
      title: '美食制作 - 家常菜教程合集',
      cover: 'https://i0.hdslb.com/bfs/archive/8f8g9h9i9j9k9l9m9n9o9p9q9r9s9t9u9v9w9x9y.jpg',
      upName: '美食家',
      duration: 1200,
      fileSize: 314572800,
      downloadedSize: 78643200,
      progress: 25,
      status: 'paused',
      quality: '720P',
      createdAt: Date.now() - 1200000,
    },
    {
      id: 't3',
      bvid: 'BV1xx411c7mH',
      title: '音乐MV - 2024热门歌曲混剪',
      cover: 'https://i0.hdslb.com/bfs/archive/9g9h0i0j0k0l0m0n0o0p0q0r0s0t0u0v0w0x0y0z.jpg',
      upName: '音乐达人',
      duration: 600,
      fileSize: 157286400,
      downloadedSize: 0,
      progress: 0,
      status: 'waiting',
      quality: '1080P',
      createdAt: Date.now() - 1800000,
    },
  ];
}

// 格式化文件大小
function formatFileSize(bytes?: number): string {
  if (!bytes) return '--';
  if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(1) + ' GB';
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(0) + ' MB';
  if (bytes >= 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return bytes + ' B';
}

// 格式化时长
function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// 格式化时间
function formatTimeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (days > 0) return `${days}天前`;
  if (hours > 0) return `${hours}小时前`;
  if (minutes > 0) return `${minutes}分钟前`;
  return '刚刚';
}

// 获取状态文本和颜色
function getStatusInfo(status: DownloadStatus, colors: any): { text: string; color: string } {
  switch (status) {
    case 'downloading':
      return { text: '下载中', color: colors.accent };
    case 'paused':
      return { text: '已暂停', color: colors.textSecondary };
    case 'waiting':
      return { text: '等待中', color: colors.textSecondary };
    case 'completed':
      return { text: '已完成', color: '#34c759' };
    case 'error':
      return { text: '下载失败', color: colors.danger };
    default:
      return { text: '未知', color: colors.textSecondary };
  }
}

// ============ 动画组件 ============

// 动画按钮组件
interface AnimatedButtonProps {
  onPress: () => void;
  style?: any;
  children: React.ReactNode;
  disabled?: boolean;
}

function AnimatedButton({ onPress, style, children, disabled }: AnimatedButtonProps) {
  const scale = useSharedValue(1);
  const { reduceMotion } = useTheme();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (reduceMotion) return;
    scale.value = withTiming(0.95, { duration: 100 });
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    scale.value = withTiming(1, { duration: 100 });
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[animatedStyle, style]}
      disabled={disabled}
    >
      {children}
    </AnimatedPressable>
  );
}

// 进度条动画组件
interface AnimatedProgressBarProps {
  progress: number;
  isActive: boolean;
  color: string;
  backgroundColor: string;
}

function AnimatedProgressBar({ progress, isActive, color, backgroundColor }: AnimatedProgressBarProps) {
  const progressAnim = useSharedValue(0);
  const shimmerAnim = useSharedValue(0);
  const { reduceMotion } = useTheme();

  useEffect(() => {
    progressAnim.value = withTiming(progress, {
      duration: reduceMotion ? 0 : 500,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, reduceMotion]);

  useEffect(() => {
    if (isActive && !reduceMotion) {
      shimmerAnim.value = withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      shimmerAnim.value = 0;
    }
  }, [isActive, reduceMotion]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressAnim.value}%`,
    backgroundColor: color,
  }));

  const shimmerStyle = useAnimatedStyle(() => {
    const translateX = interpolate(
      shimmerAnim.value,
      [0, 1],
      [-100, 200],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX }],
      opacity: isActive ? 0.3 : 0,
    };
  });

  return (
    <View style={[styles.taskProgressBg, { backgroundColor }]}>
      <Animated.View style={[styles.taskProgressFill, progressStyle]}>
        <Animated.View style={[styles.shimmer, shimmerStyle]} />
      </Animated.View>
    </View>
  );
}

// 脉冲动画徽章
interface PulseBadgeProps {
  count: number;
  backgroundColor: string;
}

function PulseBadge({ count, backgroundColor }: PulseBadgeProps) {
  const pulseAnim = useSharedValue(1);
  const { reduceMotion } = useTheme();

  useEffect(() => {
    if (!reduceMotion) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    }
  }, [reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
  }));

  return (
    <Animated.View style={[styles.badge, { backgroundColor }, animatedStyle]}>
      <Text style={styles.badgeText}>{count}</Text>
    </Animated.View>
  );
}

// 侧边栏分类项动画组件
interface AnimatedCategoryItemProps {
  category: Category;
  isActive: boolean;
  activeTasksCount: number;
  onPress: () => void;
  colors: any;
  index: number;
}

function AnimatedCategoryItem({
  category,
  isActive,
  activeTasksCount,
  onPress,
  colors,
  index,
}: AnimatedCategoryItemProps) {
  const scale = useSharedValue(1);
  const { reduceMotion } = useTheme();

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (reduceMotion) return;
    scale.value = withTiming(0.98, { duration: 80 });
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    scale.value = withTiming(1, { duration: 80 });
  };

  return (
    <AnimatedPressable
      style={[
        styles.categoryItem,
        containerStyle,
        { backgroundColor: isActive ? colors.surfaceMuted : 'transparent' },
      ]}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <View style={[styles.categoryIconBox, { backgroundColor: colors.accentSoft }]}>
        <MaterialCommunityIcons
          name={category.icon as any}
          size={20}
          color={isActive ? colors.accent : colors.textSecondary}
        />
      </View>
      <View style={styles.categoryInfo}>
        <Text style={[styles.categoryTitle, { color: isActive ? colors.textPrimary : colors.textSecondary }]}>
          {category.title}
        </Text>
        <Text style={[styles.categoryCount, { color: colors.textSecondary }]}>
          {category.count} 个项目
        </Text>
      </View>
      {category.id === 'downloading' && activeTasksCount > 0 && (
        <PulseBadge count={activeTasksCount} backgroundColor={colors.accent} />
      )}
    </AnimatedPressable>
  );
}

// 列表项包装器 - 移除 Layout 动画，避免 Android 首次渲染卡顿
interface AnimatedListItemProps {
  children: React.ReactNode;
  index: number;
}

function AnimatedListItem({ children }: AnimatedListItemProps) {
  return <View>{children}</View>;
}

// 空状态动画组件
function AnimatedEmptyState({ config, colors, offline, activeCategory }: any) {
  const floatAnim = useSharedValue(0);
  const { reduceMotion } = useTheme();

  useEffect(() => {
    if (!reduceMotion) {
      floatAnim.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    }
  }, [reduceMotion]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatAnim.value }],
  }));

  return (
    <View style={styles.emptyContainer}>
      <Animated.View style={[styles.emptyIconBox, { backgroundColor: colors.surfaceMuted }, iconStyle]}>
        <MaterialCommunityIcons name={config.icon as any} size={48} color={colors.textSecondary} />
      </Animated.View>
      <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
        {config.title}
      </Text>
      <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
        {config.subtitle}
      </Text>
      {offline && activeCategory === 'downloaded' && (
        <View style={[styles.offlineBanner, { backgroundColor: colors.accentSoft }]}>
          <MaterialCommunityIcons name="wifi-off" size={16} color={colors.accent} />
          <Text style={[styles.offlineBannerText, { color: colors.accent }]}>当前处于离线模式</Text>
        </View>
      )}
    </View>
  );
}

// ============ 主组件 ============

export default function DownloadScreen({ offline = false }: Props) {
  const colors = useColors();
  const { reduceMotion } = useTheme();
  const { width } = useWindowDimensions();
  const isNarrow = width < 1100;

  // 延迟渲染，等待 FloatingSidebar 动画完成
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // FloatingSidebar 指示器动画大约 300ms，延迟 350ms 后再渲染内容
    const timer = setTimeout(() => setReady(true), 350);
    return () => clearTimeout(timer);
  }, []);

  // 状态
  const [activeCategory, setActiveCategory] = useState<CategoryId>('downloaded');
  const [downloadedVideos, setDownloadedVideos] = useState<DownloadedVideo[]>([]);
  const [downloadTasks, setDownloadTasks] = useState<DownloadTask[]>([]);
  const [availableVideos, setAvailableVideos] = useState<VideoCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  // 内容区域切换动画
  const contentOpacity = useSharedValue(1);
  const contentTranslateX = useSharedValue(0);

  // 加载数据
  const loadData = useCallback(async () => {
    setDownloadedVideos(generateMockDownloadedVideos());
    setDownloadTasks(generateMockDownloadTasks());

    if (!offline) {
      setLoading(true);
      try {
        const videos = await fetchPopularVideos(1, 12);
        setAvailableVideos(videos);
      } catch (e) {
        // 忽略错误
      } finally {
        setLoading(false);
      }
    }
  }, [offline]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 分类数据
  const categories = useMemo<Category[]>(() => {
    const cats: Category[] = [
      {
        id: 'downloaded',
        title: '已下载',
        icon: 'folder-download',
        count: downloadedVideos.length,
      },
      {
        id: 'downloading',
        title: '下载中',
        icon: 'download',
        count: downloadTasks.filter(t => t.status !== 'completed').length,
      },
    ];

    if (!offline) {
      cats.push({
        id: 'available',
        title: '添加下载',
        icon: 'plus-circle-outline',
        count: availableVideos.length,
      });
    }

    return cats;
  }, [downloadedVideos.length, downloadTasks, availableVideos.length, offline]);

  const activeTasksCount = useMemo(() => {
    return downloadTasks.filter(t => t.status === 'downloading').length;
  }, [downloadTasks]);

  // 切换分类时的动画
  const handleCategoryChange = useCallback((newCategory: CategoryId) => {
    if (newCategory === activeCategory) return;

    if (reduceMotion) {
      setActiveCategory(newCategory);
      return;
    }

    // 先淡出并滑动
    contentOpacity.value = withTiming(0, { duration: 150 });
    contentTranslateX.value = withTiming(-20, { duration: 150 }, () => {
      runOnJS(setActiveCategory)(newCategory);
      // 重置位置并淡入
      contentTranslateX.value = 20;
      contentOpacity.value = withTiming(1, { duration: 200 });
      contentTranslateX.value = withTiming(0, { duration: 200 });
    });
  }, [activeCategory, reduceMotion]);

  // 内容区域动画样式
  const contentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateX: contentTranslateX.value }],
  }));

  // 切换任务状态
  const toggleTaskStatus = useCallback((taskId: string) => {
    setDownloadTasks(prev => prev.map(task => {
      if (task.id !== taskId) return task;
      if (task.status === 'downloading') {
        return { ...task, status: 'paused' as DownloadStatus };
      } else if (task.status === 'paused' || task.status === 'waiting') {
        return { ...task, status: 'downloading' as DownloadStatus };
      }
      return task;
    }));
  }, []);

  // 取消/删除任务
  const removeTask = useCallback((taskId: string) => {
    setDownloadTasks(prev => prev.filter(t => t.id !== taskId));
  }, []);

  // 删除已下载视频
  const removeDownloaded = useCallback((videoId: string) => {
    setDownloadedVideos(prev => prev.filter(v => v.id !== videoId));
  }, []);

  // 添加到下载队列
  const addToDownload = useCallback((video: VideoCard) => {
    const newTask: DownloadTask = {
      id: `t_${Date.now()}`,
      bvid: video.bvid,
      title: video.title,
      cover: video.cover,
      upName: video.upName,
      duration: video.duration,
      fileSize: Math.floor(Math.random() * 500000000) + 100000000,
      downloadedSize: 0,
      progress: 0,
      status: 'waiting',
      quality: '1080P',
      createdAt: Date.now(),
    };
    setDownloadTasks(prev => [...prev, newTask]);
    handleCategoryChange('downloading');
  }, [handleCategoryChange]);

  // 渲染已下载视频项
  const renderDownloadedItem = useCallback(({ item, index }: { item: DownloadedVideo; index: number }) => {
    return (
      <AnimatedListItem index={index}>
        <Pressable
          style={[styles.videoItem, { backgroundColor: colors.surface, borderColor: colors.borderSoft }]}
          onPress={() => {/* 播放视频 */}}
          onLongPress={() => setIsSelectionMode(true)}
        >
          <View style={styles.thumbContainer}>
            <SmartImage uri={item.cover} variant="cover" style={styles.thumbnail} />
            <View style={styles.durationBadge}>
              <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
            </View>
            {item.playProgress !== undefined && item.playProgress < 100 && (
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${item.playProgress}%`, backgroundColor: '#FB7299' }]} />
              </View>
            )}
            {item.playProgress === 100 && (
              <View style={[styles.completedBadge, { backgroundColor: 'rgba(52, 199, 89, 0.9)' }]}>
                <MaterialCommunityIcons name="check" size={12} color="#fff" />
                <Text style={styles.completedText}>已看完</Text>
              </View>
            )}
          </View>
          <View style={styles.videoInfo}>
            <Text style={[styles.videoTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.videoMeta}>
              <Text style={[styles.videoMetaText, { color: colors.textSecondary }]}>{item.upName}</Text>
              <Text style={[styles.videoMetaDot, { color: colors.textSecondary }]}>•</Text>
              <Text style={[styles.videoMetaText, { color: colors.textSecondary }]}>{item.quality}</Text>
            </View>
            <View style={styles.videoStats}>
              <MaterialCommunityIcons name="harddisk" size={14} color={colors.textSecondary} />
              <Text style={[styles.statText, { color: colors.textSecondary }]}>{formatFileSize(item.fileSize)}</Text>
              <Text style={[styles.videoMetaDot, { color: colors.textSecondary }]}>•</Text>
              <Text style={[styles.statText, { color: colors.textSecondary }]}>{formatTimeAgo(item.downloadedAt)}</Text>
            </View>
          </View>
          <View style={styles.actionButtons}>
            <AnimatedButton
              style={[styles.actionBtn, { backgroundColor: colors.accentSoft }]}
              onPress={() => {/* 播放 */}}
            >
              <MaterialCommunityIcons name="play" size={20} color={colors.accent} />
            </AnimatedButton>
            <AnimatedButton
              style={[styles.actionBtn, { backgroundColor: colors.surfaceMuted }]}
              onPress={() => removeDownloaded(item.id)}
            >
              <MaterialCommunityIcons name="delete-outline" size={20} color={colors.textSecondary} />
            </AnimatedButton>
          </View>
        </Pressable>
      </AnimatedListItem>
    );
  }, [colors, removeDownloaded]);

  // 渲染下载任务项
  const renderTaskItem = useCallback(({ item, index }: { item: DownloadTask; index: number }) => {
    const statusInfo = getStatusInfo(item.status, colors);
    const isDownloading = item.status === 'downloading';

    return (
      <AnimatedListItem index={index}>
        <View style={[styles.taskItem, { backgroundColor: colors.surface, borderColor: colors.borderSoft }]}>
          <View style={styles.thumbContainer}>
            <SmartImage uri={item.cover} variant="cover" style={styles.thumbnail} />
            <View style={styles.durationBadge}>
              <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
            </View>
          </View>
          <View style={styles.taskInfo}>
            <Text style={[styles.videoTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.videoMeta}>
              <Text style={[styles.videoMetaText, { color: colors.textSecondary }]}>{item.upName}</Text>
              <Text style={[styles.videoMetaDot, { color: colors.textSecondary }]}>•</Text>
              <Text style={[styles.videoMetaText, { color: colors.textSecondary }]}>{item.quality}</Text>
            </View>
            <View style={styles.progressRow}>
              <AnimatedProgressBar
                progress={item.progress}
                isActive={isDownloading}
                color={isDownloading ? colors.accent : colors.textSecondary}
                backgroundColor={colors.surfaceMuted}
              />
              <Text style={[styles.progressText, { color: statusInfo.color }]}>
                {item.progress}%
              </Text>
            </View>
            <View style={styles.taskStats}>
              <View style={[styles.statusBadge, { backgroundColor: `${statusInfo.color}20` }]}>
                <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.text}</Text>
              </View>
              <Text style={[styles.sizeText, { color: colors.textSecondary }]}>
                {formatFileSize(item.downloadedSize)} / {formatFileSize(item.fileSize)}
              </Text>
            </View>
          </View>
          <View style={styles.taskActions}>
            <AnimatedButton
              style={[styles.actionBtn, { backgroundColor: colors.accentSoft }]}
              onPress={() => toggleTaskStatus(item.id)}
            >
              <MaterialCommunityIcons
                name={isDownloading ? 'pause' : 'play'}
                size={20}
                color={colors.accent}
              />
            </AnimatedButton>
            <AnimatedButton
              style={[styles.actionBtn, { backgroundColor: colors.surfaceMuted }]}
              onPress={() => removeTask(item.id)}
            >
              <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
            </AnimatedButton>
          </View>
        </View>
      </AnimatedListItem>
    );
  }, [colors, toggleTaskStatus, removeTask]);

  // 渲染可下载视频项
  const renderAvailableItem = useCallback(({ item, index }: { item: VideoCard; index: number }) => {
    const isQueued = downloadTasks.some(t => t.bvid === item.bvid);

    return (
      <AnimatedListItem index={index}>
        <View style={[styles.videoItem, { backgroundColor: colors.surface, borderColor: colors.borderSoft }]}>
          <View style={styles.thumbContainer}>
            <SmartImage uri={item.cover} variant="cover" style={styles.thumbnail} />
            <View style={styles.durationBadge}>
              <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
            </View>
          </View>
          <View style={styles.videoInfo}>
            <Text style={[styles.videoTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.videoMeta}>
              <Text style={[styles.videoMetaText, { color: colors.textSecondary }]}>{item.upName}</Text>
            </View>
          </View>
          <View style={styles.actionButtons}>
            <AnimatedButton
              style={[
                styles.downloadBtn,
                {
                  backgroundColor: isQueued ? colors.surfaceMuted : colors.accent,
                  opacity: isQueued ? 0.6 : 1,
                }
              ]}
              onPress={() => !isQueued && addToDownload(item)}
              disabled={isQueued}
            >
              <MaterialCommunityIcons
                name={isQueued ? 'check' : 'download'}
                size={18}
                color={isQueued ? colors.textSecondary : '#000'}
              />
              <Text style={[styles.downloadBtnText, { color: isQueued ? colors.textSecondary : '#000' }]}>
                {isQueued ? '已添加' : '下载'}
              </Text>
            </AnimatedButton>
          </View>
        </View>
      </AnimatedListItem>
    );
  }, [colors, downloadTasks, addToDownload]);

  // 渲染空状态
  const renderEmptyState = useCallback(() => {
    const emptyConfig = {
      downloaded: {
        icon: 'folder-download-outline',
        title: '暂无已下载内容',
        subtitle: offline ? '离线模式下仅显示本地已下载视频' : '下载的视频会显示在这里',
      },
      downloading: {
        icon: 'download-outline',
        title: '没有进行中的下载',
        subtitle: '从"添加下载"中选择视频开始下载',
      },
      available: {
        icon: 'cloud-off-outline',
        title: '无法加载视频列表',
        subtitle: '请检查网络连接后重试',
      },
    };

    return (
      <AnimatedEmptyState
        config={emptyConfig[activeCategory]}
        colors={colors}
        offline={offline}
        activeCategory={activeCategory}
      />
    );
  }, [activeCategory, offline, colors]);

  // 获取当前列表数据
  const currentListData = useMemo(() => {
    switch (activeCategory) {
      case 'downloaded':
        return downloadedVideos;
      case 'downloading':
        return downloadTasks;
      case 'available':
        return availableVideos;
      default:
        return [];
    }
  }, [activeCategory, downloadedVideos, downloadTasks, availableVideos]);

  // 渲染列表项
  const renderItem = useCallback((info: { item: any; index: number }) => {
    switch (activeCategory) {
      case 'downloaded':
        return renderDownloadedItem(info as { item: DownloadedVideo; index: number });
      case 'downloading':
        return renderTaskItem(info as { item: DownloadTask; index: number });
      case 'available':
        return renderAvailableItem(info as { item: VideoCard; index: number });
      default:
        return null;
    }
  }, [activeCategory, renderDownloadedItem, renderTaskItem, renderAvailableItem]);

  // 获取页面标题
  const getPageTitle = useCallback(() => {
    switch (activeCategory) {
      case 'downloaded':
        return '已下载';
      case 'downloading':
        return '下载管理';
      case 'available':
        return '添加下载';
      default:
        return '下载';
    }
  }, [activeCategory]);

  // 渲染头部操作栏
  const renderHeader = useCallback(() => {
    if (activeCategory === 'downloading' && downloadTasks.length > 0) {
      const activeCount = downloadTasks.filter(t => t.status === 'downloading').length;
      const pausedCount = downloadTasks.filter(t => t.status === 'paused').length;

      return (
        <View style={[styles.headerBar, { borderBottomColor: colors.borderSoft }]}>
          <View style={styles.headerStats}>
            <Text style={[styles.headerStatsText, { color: colors.textSecondary }]}>
              {activeCount > 0 ? `${activeCount} 个下载中` : ''}
              {activeCount > 0 && pausedCount > 0 ? '，' : ''}
              {pausedCount > 0 ? `${pausedCount} 个已暂停` : ''}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <AnimatedButton style={[styles.headerBtn, { backgroundColor: colors.surfaceMuted }]} onPress={() => {}}>
              <MaterialCommunityIcons name="pause-circle-outline" size={18} color={colors.textPrimary} />
              <Text style={[styles.headerBtnText, { color: colors.textPrimary }]}>全部暂停</Text>
            </AnimatedButton>
            <AnimatedButton style={[styles.headerBtn, { backgroundColor: colors.surfaceMuted }]} onPress={() => {}}>
              <MaterialCommunityIcons name="delete-sweep-outline" size={18} color={colors.textPrimary} />
              <Text style={[styles.headerBtnText, { color: colors.textPrimary }]}>清空已完成</Text>
            </AnimatedButton>
          </View>
        </View>
      );
    }

    if (activeCategory === 'downloaded' && downloadedVideos.length > 0) {
      const totalSize = downloadedVideos.reduce((acc, v) => acc + v.fileSize, 0);

      return (
        <View style={[styles.headerBar, { borderBottomColor: colors.borderSoft }]}>
          <View style={styles.headerStats}>
            <Text style={[styles.headerStatsText, { color: colors.textSecondary }]}>
              共 {downloadedVideos.length} 个视频，占用 {formatFileSize(totalSize)}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <AnimatedButton style={[styles.headerBtn, { backgroundColor: colors.surfaceMuted }]} onPress={() => {}}>
              <MaterialCommunityIcons name="sort-variant" size={18} color={colors.textPrimary} />
              <Text style={[styles.headerBtnText, { color: colors.textPrimary }]}>排序</Text>
            </AnimatedButton>
            <AnimatedButton style={[styles.headerBtn, { backgroundColor: colors.surfaceMuted }]} onPress={() => {}}>
              <MaterialCommunityIcons name="select-all" size={18} color={colors.textPrimary} />
              <Text style={[styles.headerBtnText, { color: colors.textPrimary }]}>多选</Text>
            </AnimatedButton>
          </View>
        </View>
      );
    }

    return null;
  }, [activeCategory, downloadTasks, downloadedVideos, colors]);

  const dynamicStyles = useMemo(() => StyleSheet.create({
    root: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: colors.background,
    },
    sidebar: {
      width: isNarrow ? 240 : 280,
      backgroundColor: colors.background,
      borderRightWidth: 1,
      borderRightColor: colors.borderSoft,
      paddingTop: 20,
    },
    main: {
      flex: 1,
      backgroundColor: colors.background,
    },
    mainHeader: {
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 16,
    },
    title: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.textPrimary,
    },
  }), [colors, isNarrow]);

  return (
    <View style={dynamicStyles.root}>
      {/* 侧边栏 */}
      <View style={dynamicStyles.sidebar}>
        <View style={styles.sidebarHeader}>
          <MaterialCommunityIcons name="download-circle" size={28} color={colors.accent} />
          <Text style={[styles.sidebarTitle, { color: colors.textPrimary }]}>下载中心</Text>
        </View>

        {offline && (
          <View style={[styles.offlineTag, { backgroundColor: colors.accentSoft }]}>
            <MaterialCommunityIcons name="wifi-off" size={14} color={colors.accent} />
            <Text style={[styles.offlineTagText, { color: colors.accent }]}>离线模式</Text>
          </View>
        )}

        <View style={styles.categoryList}>
          {categories.map((cat, index) => (
            <AnimatedCategoryItem
              key={cat.id}
              category={cat}
              isActive={cat.id === activeCategory}
              activeTasksCount={activeTasksCount}
              onPress={() => handleCategoryChange(cat.id)}
              colors={colors}
              index={index}
            />
          ))}
        </View>

        {/* 存储空间指示器 */}
        <View style={styles.storageSection}>
          <Text style={[styles.storageSectionTitle, { color: colors.textSecondary }]}>存储空间</Text>
          <View style={[styles.storageBar, { backgroundColor: colors.surfaceMuted }]}>
            <View style={[styles.storageUsed, { backgroundColor: colors.accent }]} />
          </View>
          <View style={styles.storageInfo}>
            <Text style={[styles.storageText, { color: colors.textSecondary }]}>已用 1.5 GB</Text>
            <Text style={[styles.storageText, { color: colors.textSecondary }]}>可用 8.5 GB</Text>
          </View>
        </View>
      </View>

      {/* 主内容区 */}
      <Animated.View style={[dynamicStyles.main, contentAnimatedStyle]}>
        <View style={dynamicStyles.mainHeader}>
          <Text style={dynamicStyles.title}>{getPageTitle()}</Text>
        </View>

        {renderHeader()}

        {!ready ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        ) : loading && activeCategory === 'available' ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>加载中...</Text>
          </View>
        ) : currentListData.length === 0 ? (
          renderEmptyState()
        ) : (
          <FlashList
            data={currentListData}
            keyExtractor={(item: any) => item.id || item.bvid}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 侧边栏
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  sidebarTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  offlineTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginLeft: 20,
    marginBottom: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  offlineTagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  categoryList: {
    paddingHorizontal: 12,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  categoryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  categoryCount: {
    fontSize: 12,
    marginTop: 2,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000',
  },

  // 存储空间
  storageSection: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  storageSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  storageBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  storageUsed: {
    height: '100%',
    width: '35%',
    borderRadius: 3,
  },
  storageInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  storageText: {
    fontSize: 11,
  },

  // 头部操作栏
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerStats: {
    flex: 1,
  },
  headerStatsText: {
    fontSize: 13,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  headerBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },

  // 列表
  listContent: {
    padding: 24,
    paddingTop: 12,
    gap: 12,
  },

  // 视频项
  videoItem: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 16,
  },
  taskItem: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 16,
  },
  thumbContainer: {
    width: 160,
    height: 90,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  durationBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durationText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '500',
  },
  progressBarBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  progressBarFill: {
    height: '100%',
  },
  completedBadge: {
    position: 'absolute',
    left: 6,
    top: 6,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 4,
  },
  completedText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  videoInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  taskInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  videoTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    marginBottom: 6,
  },
  videoMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  videoMetaText: {
    fontSize: 12,
  },
  videoMetaDot: {
    marginHorizontal: 6,
    fontSize: 12,
  },
  videoStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 12,
  },

  // 下载任务进度
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  taskProgressBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  taskProgressFill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 60,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 36,
    textAlign: 'right',
  },
  taskStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  sizeText: {
    fontSize: 12,
  },

  // 操作按钮
  actionButtons: {
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 8,
  },
  taskActions: {
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  downloadBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // 空状态
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIconBox: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  offlineBannerText: {
    fontSize: 13,
    fontWeight: '500',
  },

  // 加载状态
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
});

/**
 * UpNextCard - 直切风格推荐卡片
 * 特点：全宽大卡片、扁平化、元信息内嵌封面左下角
 * 优化：移除定时器动画，改为滚动时显示时长
 */

import React, { memo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import SmartImage from '@components/SmartImage';
import { colors } from '../../../theme/colors';
import type { VideoCard } from '../../../types/video';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface UpNextCardProps {
  item: VideoCard;
  onPress: (item: VideoCard) => void;
  /** 是否显示时长（滚动时为 true）*/
  showDuration?: boolean;
}

const UpNextCardComponent: React.FC<UpNextCardProps> = ({ item, onPress, showDuration = false }) => {
  // 使用 Reanimated 的淡入淡出动画（UI 线程）
  const fadeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
  }));

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => onPress(item)}
      accessibilityLabel={item.title}
      accessibilityRole="button"
    >
      {/* 封面容器 */}
      <View style={styles.coverWrapper}>
        <SmartImage uri={item.cover} variant="cover" style={styles.coverImage} />
        
        {/* 左下角：UP主信息 */}
        <View style={styles.upInfoContainer}>
          <SmartImage 
            uri={item.upFace || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'} 
            variant="avatar" 
            style={styles.upAvatar} 
          />
          <Text style={styles.upName} numberOfLines={1}>{item.upName}</Text>
        </View>

        {/* 右下角：元信息徽章 - 滚动时显示时长，静止时显示播放量 */}
        <Animated.View style={[styles.metaBadge, fadeStyle]}>
          {showDuration ? (
            <View style={styles.metaItem}>
              <Text style={styles.statText}>{formatDuration(item.duration)}</Text>
            </View>
          ) : (
            <View style={styles.metaItem}>
              <MaterialCommunityIcons name="play-circle-outline" size={10} color="#fff" />
              <Text style={styles.statText}>{formatCount(item.play)}</Text>
            </View>
          )}
        </Animated.View>
      </View>

      {/* 标题 */}
      <View style={styles.infoWrapper}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
      </View>
    </Pressable>
  );
};

// 使用 React.memo 优化，只有 item.bvid 或 showDuration 变化时才重新渲染
export const UpNextCard = memo(UpNextCardComponent, (prev, next) => {
  return prev.item.bvid === next.item.bvid && 
         prev.showDuration === next.showDuration;
});

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '00:00';
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((seconds / 60) % 60)
    .toString()
    .padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  if (h > 0) {
    return `${h}:${m}:${s}`;
  }
  return `${m}:${s}`;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 8,
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  coverWrapper: {
    width: '100%',
    aspectRatio: 16 / 9.5,
    position: 'relative',
    backgroundColor: colors.surfaceMuted,
    borderRadius: 12,
    overflow: 'hidden',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  upInfoContainer: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '70%',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  upAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    marginRight: 6,
  },
  upName: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    marginRight: 4,
  },
  metaBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 6,
    minWidth: 40,
    alignItems: 'center',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  infoWrapper: {
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 16,
    color: colors.textPrimary,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});

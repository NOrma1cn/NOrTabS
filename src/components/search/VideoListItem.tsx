import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { VideoCard } from '../../types/video';
import { formatCount, formatDuration } from '../../utils/searchHelpers';

export type VideoListItemProps = {
  video: VideoCard;
  onPress: (video: VideoCard) => void;
};

/**
 * 视频列表项组件
 * 使用 React.memo 优化，仅在 video 或 onPress 变化时重渲染
 */
const VideoListItem = React.memo(function VideoListItem({ video, onPress }: VideoListItemProps) {
  // 格式化播放数和弹幕数
  const playText = formatCount(video.play);
  const danmakuText = formatCount(video.danmaku);
  const durationText = formatDuration(video.duration);

  // 构建元数据行文本
  const metaText = [playText, danmakuText, video.publishDate].filter(Boolean).join(' · ');

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => onPress(video)}
      android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
    >
      <View style={styles.thumbWrapper}>
        <SmartImage uri={video.cover} variant="cover" style={styles.thumbImg} resizeMode="cover" />
        {durationText && (
          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>{durationText}</Text>
          </View>
        )}
      </View>
      <View style={styles.infoColumn}>
        <Text style={styles.title} numberOfLines={2}>
          {video.title}
        </Text>
        <Text style={styles.metaText} numberOfLines={2}>
          {metaText}
        </Text>
        <View style={styles.tagsRow}>
          {video.tag && (
            <View style={styles.tagPill}>
              <Text style={styles.tagText} numberOfLines={1}>
                {video.tag}
              </Text>
            </View>
          )}
          <Text style={styles.upName} numberOfLines={1}>
            {video.upName}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

export default VideoListItem;

const styles = StyleSheet.create({
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    marginTop: 12,
    borderRadius: 12,
    padding: 8,
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  thumbWrapper: {
    width: 320,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    backgroundColor: '#202020',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  durationBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  durationText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#fff',
  },
  infoColumn: {
    flex: 1,
    paddingTop: 4,
    paddingLeft: 16,
    minWidth: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: '500',
    color: colors.textPrimary,
    lineHeight: 24,
    marginBottom: 6,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    opacity: 0.9,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  tagText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  upName: {
    fontSize: 13,
    color: colors.textSecondary,
    opacity: 0.8,
    flex: 1,
  },
});

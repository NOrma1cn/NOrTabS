import React, { useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import { VideoCard } from '../types/video';
import { colors } from '../theme/colors';
import SmartImage from '@components/SmartImage';
import { useReducedMotionFlag } from '../utils/motion';

interface Props {
  video: VideoCard;
  onPress: (video: VideoCard) => void;
}

export default function VideoCardRow({ video, onPress }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReducedMotionFlag();

  const handlePressIn = () => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  };

  const handlePressOut = () => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  };

  const handlePress = () => {
    onPress(video);
  };

  return (
    <Animated.View style={[styles.card, { transform: [{ scale }] }]}> 
      <Pressable android_ripple={{ color: 'rgba(255,255,255,0.06)' }} onPressIn={handlePressIn} onPressOut={handlePressOut} onPress={handlePress} style={styles.pressable}>
        <View style={styles.thumbnailContainer}>
          <SmartImage uri={video.cover} variant="cover" style={styles.thumbnail} resizeMode="cover" />
          <View style={styles.durationPill}>
            <Text style={styles.durationText}>{formatDuration(video.duration)}</Text>
          </View>
        </View>
        <View style={styles.infoContainer}>
          <Text style={styles.title} numberOfLines={2}>
            {video.title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {video.upName} · {formatCount(video.play)}播放 · {formatCount(video.danmaku)}弹幕
          </Text>
          {video.tag ? (
            <View style={styles.tagPill}>
              <Text style={styles.tagText}>{video.tag}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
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
  card: {
    marginVertical: 8,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  pressable: {
    flexDirection: 'row',
  },
  thumbnailContainer: {
    width: 260,
    aspectRatio: 16 / 9,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 12,
    color: '#fff',
  },
  infoContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  meta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  tagPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
  },
  tagText: {
    fontSize: 12,
    color: colors.accent,
  },
});

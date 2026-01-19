/**
 * 全屏左下角胶囊操作栏
 * 负责视频播放控制：快退、播放/暂停、快进、下一P
 */

import React, { memo, useCallback } from 'react';
import { View, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants';

interface CapsuleBarProps {
  isPlaying: boolean;
  isBuffering: boolean;
  onPlayPause: () => void;
  onSkipBackward: () => void;
  onSkipForward: () => void;
  onNextEpisode?: () => void;
  onResetHideTimer?: () => void;
}

export const CapsuleBar: React.FC<CapsuleBarProps> = memo(({
  isPlaying,
  isBuffering,
  onPlayPause,
  onSkipBackward,
  onSkipForward,
  onNextEpisode,
  onResetHideTimer,
}) => {
  const handlePress = useCallback((action: () => void) => {
    onResetHideTimer?.();
    action();
  }, [onResetHideTimer]);

  return (
    <View style={styles.container}>
      {/* 快退 10s */}
      <Pressable
        style={styles.button}
        onPress={() => handlePress(onSkipBackward)}
      >
        <Ionicons name="play-back" size={20} color={COLORS.TEXT_PRIMARY} />
      </Pressable>

      {/* 分隔线 */}
      <View style={styles.divider} />

      {/* 播放/暂停 */}
      <Pressable
        style={styles.playButton}
        onPress={() => handlePress(onPlayPause)}
      >
        {isBuffering ? (
          <ActivityIndicator size="small" color={COLORS.TEXT_PRIMARY} />
        ) : (
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={24}
            color={COLORS.TEXT_PRIMARY}
            style={{ marginLeft: isPlaying ? 0 : 2 }}
          />
        )}
      </Pressable>

      {/* 分隔线 */}
      <View style={styles.divider} />

      {/* 快进 10s */}
      <Pressable
        style={styles.button}
        onPress={() => handlePress(onSkipForward)}
      >
        <Ionicons name="play-forward" size={20} color={COLORS.TEXT_PRIMARY} />
      </Pressable>

      {/* 下一P（如果有） */}
      {onNextEpisode && (
        <>
          <View style={styles.divider} />
          <Pressable
            style={styles.button}
            onPress={() => handlePress(onNextEpisode)}
          >
            <Ionicons name="play-skip-forward" size={20} color={COLORS.TEXT_PRIMARY} />
          </Pressable>
        </>
      )}
    </View>
  );
});

CapsuleBar.displayName = 'CapsuleBar';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.SURFACE,
    borderRadius: 28,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
  },

  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },

  playButton: {
    width: 52,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },

  divider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.OUTLINE,
    marginHorizontal: 2,
  },
});

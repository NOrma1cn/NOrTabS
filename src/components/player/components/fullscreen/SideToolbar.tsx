/**
 * 全屏右侧工具栏
 * 垂直排列：锁定、弹幕、画质、倍速
 */

import React, { memo, useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Modal } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withTiming,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../../constants';
import type { QualityOption } from '../../types';

interface SideToolbarProps {
  isLocked: boolean;
  showDanmaku: boolean;
  currentSpeed: number;
  qualityOptions: QualityOption[];
  currentQuality: number;
  onToggleLock: () => void;
  onToggleDanmaku: () => void;
  onSpeedChange: () => void;
  onQualityChange: (qn: number) => void;
  onResetHideTimer?: () => void;
}

// 倍速显示文本
const getSpeedText = (speed: number): string => {
  if (speed === 1) return '1x';
  if (speed === 1.25) return '1.25';
  if (speed === 1.5) return '1.5';
  if (speed === 2) return '2x';
  return `${speed}x`;
};

// 画质显示文本（简短）
const getQualityText = (qn: number, options: QualityOption[]): string => {
  const option = options.find(o => o.qn === qn);
  if (!option) return '画质';
  // 简化显示
  const text = option.text;
  if (text.includes('4K')) return '4K';
  if (text.includes('1080P60')) return '1080P60';
  if (text.includes('1080P+')) return '1080+';
  if (text.includes('1080P')) return '1080P';
  if (text.includes('720P60')) return '720P60';
  if (text.includes('720P')) return '720P';
  if (text.includes('480P')) return '480P';
  if (text.includes('360P')) return '360P';
  return text.slice(0, 4);
};

export const SideToolbar: React.FC<SideToolbarProps> = memo(({
  isLocked,
  showDanmaku,
  currentSpeed,
  qualityOptions,
  currentQuality,
  onToggleLock,
  onToggleDanmaku,
  onSpeedChange,
  onQualityChange,
  onResetHideTimer,
}) => {
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  const handlePress = useCallback((action: () => void) => {
    onResetHideTimer?.();
    action();
  }, [onResetHideTimer]);

  const handleQualityPress = useCallback(() => {
    onResetHideTimer?.();
    setShowQualityMenu(true);
  }, [onResetHideTimer]);

  const handleQualitySelect = useCallback((qn: number) => {
    onQualityChange(qn);
    setShowQualityMenu(false);
  }, [onQualityChange]);

  return (
    <View style={styles.container}>
      {/* 锁定按钮 */}
      <Pressable
        style={styles.button}
        onPress={() => handlePress(onToggleLock)}
      >
        <Ionicons
          name={isLocked ? 'lock-closed' : 'lock-open-outline'}
          size={20}
          color={COLORS.TEXT_PRIMARY}
        />
      </Pressable>

      {/* 弹幕开关 */}
      <Pressable
        style={styles.button}
        onPress={() => handlePress(onToggleDanmaku)}
      >
        <MaterialCommunityIcons
          name={showDanmaku ? 'message-text' : 'message-text-outline'}
          size={20}
          color={showDanmaku ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY}
        />
      </Pressable>

      {/* 画质选择 */}
      <Pressable
        style={styles.textButton}
        onPress={handleQualityPress}
      >
        <Text style={styles.buttonText}>
          {getQualityText(currentQuality, qualityOptions)}
        </Text>
      </Pressable>

      {/* 倍速切换 */}
      <Pressable
        style={styles.textButton}
        onPress={() => handlePress(onSpeedChange)}
      >
        <Text style={[
          styles.buttonText,
          currentSpeed !== 1 && styles.buttonTextActive
        ]}>
          {getSpeedText(currentSpeed)}
        </Text>
      </Pressable>

      {/* 画质选择弹窗 */}
      <Modal
        visible={showQualityMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQualityMenu(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowQualityMenu(false)}
        >
          <View style={styles.qualityMenu}>
            {qualityOptions.map((option) => (
              <Pressable
                key={option.qn}
                style={[
                  styles.qualityItem,
                  option.qn === currentQuality && styles.qualityItemActive,
                  option.disabled && styles.qualityItemDisabled,
                ]}
                onPress={() => !option.disabled && handleQualitySelect(option.qn)}
                disabled={option.disabled}
              >
                <Text style={[
                  styles.qualityText,
                  option.qn === currentQuality && styles.qualityTextActive,
                ]}>
                  {option.text}
                </Text>
                {option.tag && (
                  <View style={[
                    styles.qualityTag,
                    option.tag === 'VIP' && styles.qualityTagVip,
                  ]}>
                    <Text style={styles.qualityTagText}>{option.tag}</Text>
                  </View>
                )}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
});

SideToolbar.displayName = 'SideToolbar';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 8,
  },

  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },

  textButton: {
    minWidth: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  buttonText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 11,
    fontWeight: '600',
  },

  buttonTextActive: {
    color: COLORS.ACCENT,
  },

  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 80,
  },

  qualityMenu: {
    backgroundColor: COLORS.SURFACE_DIM,
    borderRadius: 16,
    padding: 8,
    minWidth: 160,
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
  },

  qualityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },

  qualityItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },

  qualityItemDisabled: {
    opacity: 0.38,
  },

  qualityText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 14,
    fontWeight: '500',
  },

  qualityTextActive: {
    color: COLORS.WHITE,
  },

  qualityTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginLeft: 8,
  },

  qualityTagVip: {
    backgroundColor: 'rgba(225, 164, 255, 0.2)',
  },

  qualityTagText: {
    color: COLORS.ACCENT,
    fontSize: 10,
    fontWeight: '600',
  },
});

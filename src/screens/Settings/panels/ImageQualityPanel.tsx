import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OptionCard } from '../components';
import type { PanelProps } from '../types';
import { useSettingsPanel } from '../context';

// 本地预览图
const LOCAL_PREVIEW_IMAGES = {
  high: require('../../../../assets/settings/image-quality-high.jpg'),
  medium: require('../../../../assets/settings/image-quality-medium.jpg'),
  low: require('../../../../assets/settings/image-quality-low.jpg'),
} as const;

type ImageQuality = 'low' | 'medium' | 'high';

interface ImageQualityPanelProps extends PanelProps {
  currentQuality: ImageQuality;
  onQualityChange: (quality: ImageQuality) => void;
}

export function ImageQualityPanel({ colors, currentQuality, onQualityChange }: ImageQualityPanelProps) {
  const { reduceMotion } = useSettingsPanel();
  const styles = createStyles(colors);

  return (
    <>
      <View style={styles.previewImageWrapper}>
        <Image
          source={LOCAL_PREVIEW_IMAGES[currentQuality]}
          style={styles.previewImage}
          resizeMode="cover"
        />
      </View>

      <OptionCard
        icon={<Ionicons name="sparkles" size={24} color={colors.accent} />}
        iconBg={colors.accentSoft}
        title="高清"
        description="最佳画质，消耗更多流量"
        selected={currentQuality === 'high'}
        onPress={() => onQualityChange('high')}
        colors={colors}
        reduceMotion={reduceMotion}
      />

      <OptionCard
        icon={<Ionicons name="image" size={24} color={colors.textSecondary} />}
        iconBg={colors.surfaceMuted}
        title="标准"
        description="平衡画质与流量"
        selected={currentQuality === 'medium'}
        onPress={() => onQualityChange('medium')}
        colors={colors}
        reduceMotion={reduceMotion}
      />

      <OptionCard
        icon={<Ionicons name="leaf" size={24} color="#34c759" />}
        iconBg="rgba(52, 199, 89, 0.15)"
        title="省流量"
        description="降低画质，节省流量"
        selected={currentQuality === 'low'}
        onPress={() => onQualityChange('low')}
        colors={colors}
        reduceMotion={reduceMotion}
      />
    </>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  previewImageWrapper: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    marginBottom: 12,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
});

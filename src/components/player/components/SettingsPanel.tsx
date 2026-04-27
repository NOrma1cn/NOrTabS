/**
 * 侧边内嵌设置面板 - 支持滚动
 */

import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, TouchableWithoutFeedback, ScrollView } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import { settingsStyles as styles } from '../styles/settings';
import type { QualityOption } from '../types';

interface SettingsPanelProps {
  visible: boolean;
  activeTab: 'quality' | 'speed';
  onClose: () => void;
  // 画质
  qualityOptions: QualityOption[];
  currentQuality: number;
  onQualityChange: (qn: number) => void;
  // 倍速
  currentSpeed: number;
  onSpeedChange: (speed: number) => void;
}

const SPEED_OPTIONS = [
  { label: '2.0x', value: 2.0 },
  { label: '1.5x', value: 1.5 },
  { label: '1.25x', value: 1.25 },
  { label: '1.0x', value: 1.0 },
  { label: '0.75x', value: 0.75 },
  { label: '0.5x', value: 0.5 },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  visible,
  activeTab,
  onClose,
  qualityOptions,
  currentQuality,
  onQualityChange,
  currentSpeed,
  onSpeedChange,
}) => {
  const anim = useSharedValue(0);
  const [shouldRender, setShouldRender] = useState(visible);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      anim.value = withTiming(1, { duration: 200 });
    } else {
      anim.value = withTiming(0, { duration: 200 }, (finished) => {
        if (finished) {
          runOnJS(setShouldRender)(false);
        }
      });
    }
  }, [visible, anim]);

  const panelStyle = useAnimatedStyle(() => ({
    opacity: anim.value,
    transform: [
      { translateY: -160 },
      { translateX: interpolate(anim.value, [0, 1], [-15, 0]) }
    ],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: anim.value,
    pointerEvents: anim.value > 0 ? 'auto' : 'none',
  }));

  if (!shouldRender) return null;

  const renderQualityContent = () => (
    <View style={styles.section}>
      <View style={styles.header}><Text style={styles.title}>清晰度选择</Text></View>
      <ScrollView 
        style={styles.scrollArea} 
        contentContainerStyle={styles.qualityList}
        showsVerticalScrollIndicator={false}
      >
        {qualityOptions.map((opt) => {
          const isActive = opt.qn === currentQuality;
          return (
            <Pressable
              key={opt.qn}
              style={[
                styles.qualityBtn, 
                isActive && styles.qualityBtnActive, 
                opt.disabled && { opacity: 0.4 }
              ]}
              onPress={() => !opt.disabled && onQualityChange(opt.qn)}
            >
              <Text style={[
                styles.qualityText, 
                isActive && styles.qualityTextActive
              ]}>{opt.text}</Text>
              {opt.tag && (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>{opt.tag}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderSpeedContent = () => (
    <View style={styles.section}>
      <View style={styles.header}><Text style={styles.title}>播放倍速</Text></View>
      <ScrollView 
        style={styles.scrollArea} 
        contentContainerStyle={styles.qualityList}
        showsVerticalScrollIndicator={false}
      >
        {SPEED_OPTIONS.map((opt) => {
          const isActive = opt.value === currentSpeed;
          return (
            <Pressable
              key={opt.value}
              style={[styles.qualityBtn, isActive && styles.qualityBtnActive]}
              onPress={() => onSpeedChange(opt.value)}
            >
              <Text style={[
                styles.qualityText, 
                isActive && styles.qualityTextActive
              ]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <TouchableWithoutFeedback onPress={onClose}>
      <Animated.View style={[styles.overlay, overlayStyle]}>
        <TouchableWithoutFeedback>
          <Animated.View style={[styles.panel, panelStyle]}>
            {activeTab === 'quality' ? renderQualityContent() : renderSpeedContent()}
          </Animated.View>
        </TouchableWithoutFeedback>
      </Animated.View>
    </TouchableWithoutFeedback>
  );
};

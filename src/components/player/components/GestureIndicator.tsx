import React, { useEffect } from 'react';
import { View, TextInput } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useAnimatedProps,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import type { GestureIndicatorProps } from '../types';
import { indicatorStyles as styles } from '../styles';
import { TIMING, COLORS } from '../constants';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);
const AnimatedIonicons = Animated.createAnimatedComponent(Ionicons);

export const GestureIndicator: React.FC<GestureIndicatorProps> = ({
  type,
  value,
  seekDelta,
  visible,
}) => {
  const opacity = useSharedValue(visible ? 1 : 0);
  const valueSV = useSharedValue(0);
  const seekDeltaSV = useSharedValue(0);

  const resolvedValue = typeof value === 'number' ? valueSV : value;
  const resolvedSeekDelta = typeof seekDelta === 'number' ? seekDeltaSV : seekDelta;

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, {
      duration: TIMING.ANIMATION_DURATION * 0.75,
    });
  }, [visible, opacity]);

  useEffect(() => {
    if (typeof value === 'number') {
      valueSV.value = value;
    }
  }, [value, valueSV]);

  useEffect(() => {
    if (typeof seekDelta === 'number') {
      seekDeltaSV.value = seekDelta;
    }
  }, [seekDelta, seekDeltaSV]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  // 动态计算进度条高度
  const fillStyle = useAnimatedStyle(() => ({
    height: `${Math.round(resolvedValue.value * 100)}%`,
  }));

  // 动态更新文本Props (音量/亮度)
  const textProps = useAnimatedProps(() => ({
    text: `${Math.round(resolvedValue.value * 100)}%`,
  } as any));

  // 动态更新进度文本Props (Seek)
  const seekTextProps = useAnimatedProps(() => {
    const delta = resolvedSeekDelta?.value || 0;
    const sign = delta >= 0 ? '+' : '';
    return {
      text: `${sign}${Math.round(delta)}s`,
    } as any;
  });

  // 动态更新图标 (Seek)
  const seekIconProps = useAnimatedProps(() => ({
    name: (resolvedSeekDelta?.value || 0) >= 0 ? 'play-forward' : 'play-back',
  } as any));

  if (!type) return null;

  const renderSideIndicator = (isLeft: boolean, iconName: keyof typeof Ionicons.glyphMap) => (
    <Animated.View style={[
      styles.sideWrapper, 
      isLeft ? styles.leftWrapper : styles.rightWrapper, 
      animatedStyle
    ]}>
      <View style={styles.verticalTrack}>
        <Animated.View style={[styles.verticalFill, fillStyle]} />
      </View>
      <View style={styles.iconBox}>
        <Ionicons name={iconName} size={22} color={COLORS.TEXT_PRIMARY} />
      </View>
      <AnimatedTextInput
        style={[styles.text, { fontSize: 12, marginTop: 4, width: 40, textAlign: 'center' }]}
        animatedProps={textProps}
        editable={false}
        defaultValue=""
      />
    </Animated.View>
  );

  const renderCenterSeek = () => (
    <Animated.View style={[styles.centerSeekBox, animatedStyle]}>
      <AnimatedIonicons 
        name="play-forward"
        size={24} 
        color={COLORS.TEXT_PRIMARY} 
        animatedProps={seekIconProps}
      />
      <AnimatedTextInput
        style={styles.seekText}
        animatedProps={seekTextProps}
        editable={false}
        defaultValue=""
      />
    </Animated.View>
  );

  return (
    <View style={styles.container} pointerEvents="none">
      {type === 'brightness' && renderSideIndicator(true, 'sunny')}
      {type === 'volume' && renderSideIndicator(false, 'volume-high')}
      {type === 'seek' && renderCenterSeek()}
    </View>
  );
};

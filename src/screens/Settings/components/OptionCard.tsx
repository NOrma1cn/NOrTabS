import React, { useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { ThemeColors } from '../../../theme/ThemeContext';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface OptionCardProps {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  colors: ThemeColors;
  reduceMotion?: boolean;
}

export function OptionCard({
  icon,
  iconBg,
  title,
  description,
  selected,
  onPress,
  colors,
  reduceMotion = false,
}: OptionCardProps) {
  const scale = useSharedValue(1);
  const checkScale = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    checkScale.value = withSpring(selected ? 1 : 0, { damping: 15, stiffness: 300 });
  }, [selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
    opacity: checkScale.value,
  }));

  const handlePressIn = () => {
    if (!reduceMotion) {
      scale.value = withSpring(0.97, { damping: 15, stiffness: 400 });
    }
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const handlePress = () => {
    if (!reduceMotion) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <AnimatedPressable
      style={[
        styles.optionCard,
        selected && styles.optionCardSelected,
        animatedStyle,
      ]}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <View style={[styles.optionCardIcon, { backgroundColor: iconBg }]}>
        {icon}
      </View>
      <View style={styles.optionCardContent}>
        <Text style={styles.optionCardTitle}>{title}</Text>
        <Text style={styles.optionCardDesc}>{description}</Text>
      </View>
      <Animated.View style={[styles.optionCardCheck, checkAnimatedStyle]}>
        <Ionicons name="checkmark" size={16} color="#fff" />
      </Animated.View>
    </AnimatedPressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionCardSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  optionCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  optionCardContent: {
    flex: 1,
  },
  optionCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  optionCardDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
  },
  optionCardCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

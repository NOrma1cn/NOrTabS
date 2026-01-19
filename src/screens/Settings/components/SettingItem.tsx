import React, { useMemo, useRef, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, Animated } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { ThemeColors } from '../../../theme/ThemeContext';

// 设置图标组件
export const SettingIcon: React.FC<{
  name: string;
  size?: number;
  color: string;
}> = ({ name, size = 22, color }) => {
  const mciIcons = ['motion-outline', 'bug-outline', 'flask-outline', 'cpu-64-bit'];
  if (mciIcons.includes(name)) {
    return <MaterialCommunityIcons name={name as any} size={size} color={color} />;
  }
  return <Ionicons name={name as any} size={size} color={color} />;
};

// 扁平矩形圆角切换按钮 - 使用 RN 原生 Animated
interface FlatToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accentColor: string;
  mutedColor: string;
}

function FlatToggle({ value, onValueChange, accentColor, mutedColor }: FlatToggleProps) {
  const animValue = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animValue, {
      toValue: value ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [value, animValue]);

  const trackColor = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [mutedColor, accentColor],
  });

  const thumbTranslate = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 18],
  });

  return (
    <Pressable onPress={() => onValueChange(!value)}>
      <Animated.View style={[toggleStyles.track, { backgroundColor: trackColor }]}>
        <Animated.View style={[toggleStyles.thumb, { transform: [{ translateX: thumbTranslate }] }]} />
      </Animated.View>
    </Pressable>
  );
}

const toggleStyles = StyleSheet.create({
  track: {
    width: 44,
    height: 26,
    borderRadius: 6,
    padding: 3,
    justifyContent: 'center',
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
});

// 设置项组件
interface SettingItemProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  value?: React.ReactNode;
  onPress?: () => void;
  showArrow?: boolean;
  danger?: boolean;
  selected?: boolean;
  isLast?: boolean;
  muted?: boolean;
  colors: ThemeColors;
  reduceMotion?: boolean;
}

export function SettingItem({
  icon,
  title,
  subtitle,
  value,
  onPress,
  showArrow = true,
  danger = false,
  selected = false,
  isLast = false,
  muted = false,
  colors,
  reduceMotion = false,
}: SettingItemProps) {
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Pressable
      style={[
        styles.settingItem,
        selected && styles.settingItemSelected,
        isLast && styles.settingItemLast,
        muted && styles.settingItemMuted,
      ]}
      onPress={onPress}
      disabled={!onPress}
    >
      {selected && <View style={styles.settingItemIndicator} />}
      <View style={styles.settingItemIcon}>{icon}</View>
      <View style={styles.settingItemContent}>
        <Text style={[styles.settingItemTitle, danger && styles.dangerText]}>
          {title}
        </Text>
        {subtitle && <Text style={styles.settingItemSubtitle}>{subtitle}</Text>}
      </View>
      {value && <View style={styles.settingItemValue}>{value}</View>}
      {showArrow && onPress && (
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      )}
    </Pressable>
  );
}

// 开关设置项
interface SettingToggleProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  isLast?: boolean;
  colors: ThemeColors;
  reduceMotion?: boolean;
}

export function SettingToggle({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
  isLast = false,
  colors,
  reduceMotion = false,
}: SettingToggleProps) {
  const dynamicStyles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[dynamicStyles.settingItem, isLast && dynamicStyles.settingItemLast]}>
      <View style={dynamicStyles.settingItemIcon}>{icon}</View>
      <View style={dynamicStyles.settingItemContent}>
        <Text style={dynamicStyles.settingItemTitle}>{title}</Text>
        {subtitle && <Text style={dynamicStyles.settingItemSubtitle}>{subtitle}</Text>}
      </View>
      <FlatToggle
        value={value}
        onValueChange={onValueChange}
        accentColor={colors.accent}
        mutedColor={colors.surfaceMuted}
      />
    </View>
  );
}

// 设置分区
interface SettingSectionProps {
  title: string;
  children: React.ReactNode;
  colors: ThemeColors;
}

export function SettingSection({ title, children, colors }: SettingSectionProps) {
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>{children}</View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
    marginLeft: 0,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionContent: {
    // 移除背景和圆角，扁平化
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  settingItemLast: {
    borderBottomWidth: 0,
  },
  settingItemSelected: {
    // 移除背景色
  },
  settingItemMuted: {
    opacity: 0.6,
  },
  settingItemIndicator: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    backgroundColor: colors.accent,
  },
  settingItemIcon: {
    width: 32,
    alignItems: 'center',
  },
  settingItemContent: {
    flex: 1,
    marginLeft: 12,
  },
  settingItemTitle: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  settingItemSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  settingItemValue: {
    marginRight: 8,
  },
  dangerText: {
    color: colors.danger,
  },
});

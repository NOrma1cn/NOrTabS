import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getThemeColorsForType, type ThemeType } from '../../../theme/ThemeContext';
import { OptionCard } from '../components';
import type { PanelProps } from '../types';
import { useSettingsPanel } from '../context';
import { loadSettings, saveSettings } from '../../../config/settingsManager';

interface ThemePanelProps extends PanelProps {
  currentTheme: ThemeType;
  onThemeChange: (theme: ThemeType) => void;
}

export function ThemePanel({ colors, currentTheme, onThemeChange }: ThemePanelProps) {
  const { reduceMotion } = useSettingsPanel();
  const styles = createStyles(colors);

  return (
    <>
      {/* 主题预览卡片 */}
      <View style={styles.themePreviewRow}>
        {(['dark', 'amoled'] as const).map((t) => {
          const c = getThemeColorsForType(t);
          const selected = currentTheme === t;
          return (
            <View
              key={t}
              style={[
                styles.themeMiniCard,
                { backgroundColor: c.background, borderColor: c.borderSoft },
                selected && { borderColor: colors.accent },
              ]}
            >
              <View style={[styles.themeMiniTopBar, { backgroundColor: c.surface }]} />
              <Text style={[styles.themeMiniTitle, { color: c.textPrimary }]}>
                {t === 'amoled' ? 'AMOLED 纯黑' : '深色'}
              </Text>
              <Text style={[styles.themeMiniText, { color: c.textSecondary }]}>
                标题 / 描述 / 按钮
              </Text>
              <View style={styles.themeMiniPills}>
                <View style={[styles.themeMiniPill, { backgroundColor: c.accentSoft }]} />
                <View style={[styles.themeMiniPill, { backgroundColor: c.surfaceMuted }]} />
                <View style={[styles.themeMiniPill, { backgroundColor: c.surface }]} />
              </View>
            </View>
          );
        })}
      </View>

      {/* 主题选项 */}
      <OptionCard
        icon={<Ionicons name="moon" size={24} color="#a0a4b0" />}
        iconBg="#050608"
        title="深色"
        description="深灰背景，减少眼睛疲劳"
        selected={currentTheme === 'dark'}
        onPress={() => onThemeChange('dark')}
        colors={colors}
        reduceMotion={reduceMotion}
      />

      <OptionCard
        icon={<Ionicons name="contrast" size={24} color="#888" />}
        iconBg="#000000"
        title="AMOLED 纯黑"
        description="纯黑背景，OLED 屏幕省电"
        selected={currentTheme === 'amoled'}
        onPress={() => onThemeChange('amoled')}
        colors={colors}
        reduceMotion={reduceMotion}
      />
    </>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  themePreviewRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  themeMiniCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    overflow: 'hidden',
  },
  themeMiniTopBar: {
    height: 10,
    borderRadius: 7,
    marginBottom: 10,
  },
  themeMiniTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  themeMiniText: {
    fontSize: 11,
    marginBottom: 10,
  },
  themeMiniPills: {
    flexDirection: 'row',
    gap: 8,
  },
  themeMiniPill: {
    flex: 1,
    height: 10,
    borderRadius: 999,
  },
});

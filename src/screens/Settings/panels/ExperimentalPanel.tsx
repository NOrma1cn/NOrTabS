import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SettingItem, SettingIcon } from '../components';
import type { PanelProps } from '../types';
import { useSettingsPanel } from '../context';

export function ExperimentalPanel({ colors }: PanelProps) {
  const { pushPanel, reduceMotion } = useSettingsPanel();
  const styles = createStyles(colors);

  const openSubPanel = (id: string, title: string) => {
    pushPanel({ id, title });
  };

  return (
    <>
      <View style={styles.warningCard}>
        <Ionicons name="warning" size={20} color="#ff9500" />
        <Text style={styles.warningText}>
          实验性功能可能不稳定，随时可能变更或移除。请谨慎使用。
        </Text>
      </View>

      <View style={styles.sectionContent}>
        <SettingItem
          icon={<SettingIcon name="eye-outline" color={colors.textSecondary} />}
          title="功能预览"
          subtitle="抢先体验即将上线的新功能"
          onPress={() => openSubPanel('experimental.preview', '功能预览')}
          colors={colors}
          reduceMotion={reduceMotion}
        />
        <SettingItem
          icon={<SettingIcon name="code-slash-outline" color={colors.textSecondary} />}
          title="开发者选项"
          subtitle="高级调试和开发工具"
          onPress={() => openSubPanel('experimental.developer', '开发者选项')}
          colors={colors}
          reduceMotion={reduceMotion}
          isLast
        />
      </View>
    </>
  );
}

// 功能预览子面板
export function ExperimentalPreviewPanel({ colors }: PanelProps) {
  const styles = createStyles(colors);

  return (
    <View style={styles.emptyState}>
      <Ionicons name="telescope-outline" size={48} color={colors.textSecondary} />
      <Text style={styles.emptyTitle}>暂无预览功能</Text>
      <Text style={styles.emptySubtitle}>
        新功能开发中，敬请期待...
      </Text>
    </View>
  );
}

// 开发者选项子面板
export function ExperimentalDeveloperPanel({ colors }: PanelProps) {
  const styles = createStyles(colors);

  return (
    <View style={styles.emptyState}>
      <Ionicons name="construct-outline" size={48} color={colors.textSecondary} />
      <Text style={styles.emptyTitle}>开发者选项</Text>
      <Text style={styles.emptySubtitle}>
        高级调试功能即将推出
      </Text>
    </View>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 149, 0, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: '#ff9500',
    lineHeight: 18,
  },
  sectionContent: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    marginTop: 16,
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  emptySubtitle: {
    marginTop: 8,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

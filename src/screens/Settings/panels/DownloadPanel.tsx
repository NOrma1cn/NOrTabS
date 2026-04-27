import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { OptionCard, SettingSection, SettingToggle } from '../components';
import type { PanelProps } from '../types';
import { useSettingsPanel } from '../context';
import type { ThemeColors } from '../../../theme/ThemeContext';
import type { SettingsValues } from '../../../config/settingsManager';

type DownloadSettings = Pick<
  SettingsValues,
  'downloadWifiOnly' | 'downloadMaxConcurrent' | 'downloadRetryCount' | 'downloadStorage'
>;

interface Props extends PanelProps {
  settings: DownloadSettings;
  onSettingChange: (key: keyof DownloadSettings, value: DownloadSettings[keyof DownloadSettings]) => void;
}

export function DownloadPanel({ colors, settings, onSettingChange }: Props) {
  const { reduceMotion } = useSettingsPanel();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <SettingSection title="网络与队列" colors={colors}>
        <SettingToggle
          icon={<Ionicons name="wifi" size={22} color={colors.textSecondary} />}
          title="仅 Wi-Fi 下载"
          subtitle="移动数据下自动暂停，并在连接 Wi-Fi 后继续"
          value={!!settings.downloadWifiOnly}
          onValueChange={(v) => onSettingChange('downloadWifiOnly', v)}
          isLast
          colors={colors}
          reduceMotion={reduceMotion}
        />
      </SettingSection>

      <Text style={styles.sectionHint}>并发数越高下载越快，但更耗电/更占网络。</Text>
      <SettingSection title="同时下载" colors={colors}>
        {[1, 2, 3].map((n) => (
          <OptionCard
            key={String(n)}
            icon={<Ionicons name={n === 1 ? 'rocket-outline' : 'speedometer-outline'} size={22} color="#fff" />}
            iconBg={n === 1 ? colors.surfaceMuted : colors.accent}
            title={`${n} 个`}
            description={n === 1 ? '更省电、稳定' : n === 2 ? '平衡速度与耗电' : '更快，但更占资源'}
            selected={settings.downloadMaxConcurrent === n}
            onPress={() => onSettingChange('downloadMaxConcurrent', n as any)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
        ))}
      </SettingSection>

      <Text style={styles.sectionHint}>网络波动时会自动重试；超过次数会标记失败。</Text>
      <SettingSection title="失败重试" colors={colors}>
        {([
          { n: 0, title: '不重试', desc: '立即失败' },
          { n: 1, title: '1 次', desc: '轻度重试' },
          { n: 3, title: '3 次', desc: '默认推荐' },
          { n: 5, title: '5 次', desc: '更稳，但更久' },
        ] as const).map((opt) => (
          <OptionCard
            key={String(opt.n)}
            icon={<Ionicons name="refresh" size={22} color="#fff" />}
            iconBg={opt.n === 0 ? colors.surfaceMuted : colors.accent}
            title={opt.title}
            description={opt.desc}
            selected={settings.downloadRetryCount === opt.n}
            onPress={() => onSettingChange('downloadRetryCount', opt.n as any)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
        ))}
      </SettingSection>

      <Text style={styles.sectionHint}>切换后只影响新任务；已下载内容不会自动搬家。</Text>
      <SettingSection title="存储位置" colors={colors}>
        {([
          {
            id: 'internal' as const,
            title: '内部存储（推荐）',
            desc: '更稳定；卸载会清空',
            icon: 'phone-portrait-outline' as const,
          },
          {
            id: 'external' as const,
            title: '外部存储（应用专属）',
            desc: '更大空间；仍属于应用目录',
            icon: 'folder-outline' as const,
          },
        ]).map((opt) => (
          <OptionCard
            key={opt.id}
            icon={<Ionicons name={opt.icon} size={22} color="#fff" />}
            iconBg={opt.id === 'internal' ? colors.accent : colors.surfaceMuted}
            title={opt.title}
            description={opt.desc}
            selected={settings.downloadStorage === opt.id}
            onPress={() => onSettingChange('downloadStorage', opt.id)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
        ))}
      </SettingSection>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      paddingVertical: 12,
    },
    sectionHint: {
      marginTop: 8,
      marginBottom: 10,
      fontSize: 12,
      color: colors.textSecondary,
      opacity: 0.85,
    },
  });

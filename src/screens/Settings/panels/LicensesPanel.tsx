import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PanelProps } from '../types';

// 开源许可列表
const licenses = [
  {
    name: 'React Native',
    license: 'MIT License',
    copyright: '© Meta Platforms, Inc.',
    url: 'https://github.com/facebook/react-native',
  },
  {
    name: 'Expo',
    license: 'MIT License',
    copyright: '© Expo Technologies',
    url: 'https://github.com/expo/expo',
  },
  {
    name: 'React Navigation',
    license: 'MIT License',
    copyright: '© React Navigation Contributors',
    url: 'https://github.com/react-navigation/react-navigation',
  },
  {
    name: 'React Native Reanimated',
    license: 'MIT License',
    copyright: '© Software Mansion',
    url: 'https://github.com/software-mansion/react-native-reanimated',
  },
  {
    name: 'React Native Gesture Handler',
    license: 'MIT License',
    copyright: '© Software Mansion',
    url: 'https://github.com/software-mansion/react-native-gesture-handler',
  },
  {
    name: '@expo/vector-icons',
    license: 'MIT License',
    copyright: '© Expo Technologies & Ionic',
    url: 'https://github.com/expo/vector-icons',
  },
  {
    name: 'React Native WebView',
    license: 'MIT License',
    copyright: '© React Native Contributors',
    url: 'https://github.com/react-native-webview/react-native-webview',
  },
  {
    name: 'AsyncStorage',
    license: 'MIT License',
    copyright: '© AsyncStorage Contributors',
    url: 'https://github.com/react-native-async-storage/async-storage',
  },
  {
    name: 'pako',
    license: 'MIT & Zlib License',
    copyright: '© pako Contributors',
    url: 'https://github.com/nodeca/pako',
  },
  {
    name: 'lucide-react-native',
    license: 'ISC License',
    copyright: '© Lucide Contributors',
    url: 'https://github.com/lucide-icons/lucide',
  },
  {
    name: 'React Native Screens',
    license: 'MIT License',
    copyright: '© Software Mansion',
    url: 'https://github.com/software-mansion/react-native-screens',
  },
  {
    name: 'React Native Safe Area Context',
    license: 'MIT License',
    copyright: '© React Native Contributors',
    url: 'https://github.com/th3rdwave/react-native-safe-area-context',
  },
  {
    name: 'React Native Pager View',
    license: 'MIT License',
    copyright: '© React Native Contributors',
    url: 'https://github.com/callstack/react-native-pager-view',
  },
  {
    name: 'expo-haptics',
    license: 'MIT License',
    copyright: '© Expo Technologies',
    url: 'https://github.com/expo/expo',
  },
  {
    name: 'expo-blur',
    license: 'MIT License',
    copyright: '© Expo Technologies',
    url: 'https://github.com/expo/expo',
  },
  {
    name: 'expo-status-bar',
    license: 'MIT License',
    copyright: '© Expo Technologies',
    url: 'https://github.com/expo/expo',
  },
];

export function LicensesPanel({ colors }: PanelProps) {
  const styles = createStyles(colors);

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 说明文字 */}
      <View style={styles.introCard}>
        <Ionicons name="heart-outline" size={24} color={colors.accent} />
        <Text style={styles.introText}>
          NOrTabS 得益于以下优秀的开源项目。感谢所有为这些项目做出贡献的开发者们。
        </Text>
      </View>

      {/* 许可证列表 */}
      <View style={styles.licenseCard}>
        <Text style={styles.sectionTitle}>开源库许可</Text>
        {licenses.map((lib, index) => (
          <View
            key={lib.name}
            style={[
              styles.licenseItem,
              index === licenses.length - 1 && styles.licenseItemLast,
            ]}
          >
            <View style={styles.licenseIcon}>
              <Ionicons name="cube-outline" size={18} color={colors.accent} />
            </View>
            <View style={styles.licenseContent}>
              <Text style={styles.licenseName}>{lib.name}</Text>
              <Text style={styles.licenseType}>{lib.license}</Text>
              <Text style={styles.copyright}>{lib.copyright}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* MIT 许可证说明 */}
      <View style={styles.licenseInfoCard}>
        <Text style={styles.licenseInfoTitle}>关于 MIT 许可证</Text>
        <Text style={styles.licenseInfoText}>
          MIT 许可证是一种简短、宽松的软件许可证。它允许用户自由地使用、修改、合并、发布、分发、再许可和/或出售本软件的副本。
        </Text>
        <Text style={styles.licenseInfoText}>
          唯一的要求是必须在所有副本或实质性部分中包含版权声明和许可声明。
        </Text>
      </View>

      {/* 页脚 */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          本应用为非官方第三方客户端，与哔哩哔哩（bilibili）无关。
        </Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
  },
  introCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: `${colors.accent}10`,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  introText: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  licenseCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  licenseItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  licenseItemLast: {
    borderBottomWidth: 0,
  },
  licenseIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  licenseContent: {
    flex: 1,
  },
  licenseName: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  licenseType: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  copyright: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 4,
    opacity: 0.7,
  },
  licenseInfoCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  licenseInfoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  licenseInfoText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 8,
  },
  footer: {
    padding: 16,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});

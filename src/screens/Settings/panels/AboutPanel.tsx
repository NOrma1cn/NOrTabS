import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PanelProps } from '../types';
import * as Haptics from 'expo-haptics';

interface AboutPanelProps extends PanelProps {
  colors: any;
}

export function AboutPanel({ colors }: AboutPanelProps) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(400, width - 48);

  const handleVersionPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // 生成模拟渐变的装饰颜色
  const accentColor = colors.accent || '#4e9cff';
  const gradientColors = useMemo(() => ({
    primary: accentColor,
    secondary: `${accentColor}99`,
    tertiary: `${accentColor}66`,
  }), [accentColor]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* 顶部装饰卡片 - 模拟渐变效果 */}
      <View
        style={[
          styles.headerCard,
          { width: cardWidth, backgroundColor: gradientColors.primary },
        ]}
      >
        {/* 网格纹理效果 */}
        <View style={styles.gridOverlay}>
          {Array.from({ length: 6 }).map((_, i) => (
            <View key={i} style={[styles.gridLineH, { top: i * 40 }]} />
          ))}
          {Array.from({ length: 4 }).map((_, i) => (
            <View key={i} style={[styles.gridLineV, { left: i * (cardWidth / 3) }]} />
          ))}
        </View>

        {/* 光晕效果 */}
        <View style={[styles.glowCircle, styles.glowCircle1]} />
        <View style={[styles.glowCircle, styles.glowCircle2]} />

        {/* 应用图标 */}
        <View style={styles.iconContainer}>
          <View style={styles.appIcon}>
            <Ionicons name="logo-youtube" size={40} color="#fff" />
          </View>
        </View>

        {/* 应用名称 */}
        <Text style={styles.appName}>NOrTabS</Text>
        <Text style={styles.appSubtitle}>平板优化的 B 站客户端</Text>

        {/* 版本号 - 可点击 */}
        <Pressable
          onPress={handleVersionPress}
          style={({ pressed }) => [
            styles.versionButton,
            pressed && styles.versionButtonPressed,
          ]}
        >
          <Text style={styles.versionText}>v1.0.0</Text>
          <Ionicons
            name="information-circle-outline"
            size={14}
            color="rgba(255,255,255,0.7)"
            style={{ marginLeft: 6 }}
          />
        </Pressable>

        {/* 状态指示 */}
        <View style={styles.statusRow}>
          <View style={styles.statusBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#fff" />
            <Text style={styles.statusText}>正式版</Text>
          </View>
        </View>
      </View>

      {/* 关于说明卡片 */}
      <View style={[styles.infoCard, { width: cardWidth, backgroundColor: colors.surface }]}>
        <View style={styles.infoHeader}>
          <Ionicons name="information-circle" size={20} color={colors.accent} />
          <Text style={[styles.infoTitle, { color: colors.textPrimary }]}>关于本应用</Text>
        </View>

        <Text style={[styles.infoText, { color: colors.textPrimary }]}>
          NOrTabS 是一款专为横屏平板设备优化的哔哩哔哩第三方客户端。
        </Text>

        <Text style={[styles.infoText, { color: colors.textPrimary }]}>
          本应用基于 React Native + Expo 开发，使用了 B站公开的 API 接口，
          旨在为平板用户提供更优质的使用体验。
        </Text>

        <View style={[styles.divider, { backgroundColor: colors.borderSoft }]} />

        <View style={styles.infoRow}>
          <Ionicons name="code-slash" size={18} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>开发框架</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>React Native 0.81 + Expo 54</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="color-palette" size={18} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>主题系统</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>深色 / AMOLED 纯黑</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="phone-portrait" size={18} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>适配设备</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>横屏平板 / 折叠屏</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="git-branch" size={18} color={colors.textSecondary} />
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>开源协议</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>MIT License</Text>
        </View>
      </View>

      {/* Android 系统说明 */}
      <View style={[styles.androidCard, { width: cardWidth, backgroundColor: colors.surface }]}>
        <View style={styles.androidHeader}>
          <View style={styles.androidLogo}>
            <Ionicons name="logo-android" size={24} color="#3DDC84" />
          </View>
          <Text style={[styles.androidTitle, { color: colors.textPrimary }]}>Android 系统</Text>
        </View>

        <View style={[styles.androidInfo, { backgroundColor: `${colors.textPrimary}08` }]}>
          <View style={styles.androidRow}>
            <Text style={[styles.androidLabel, { color: colors.textSecondary }]}>版本</Text>
            <Text style={[styles.androidValue, { color: colors.textPrimary }]}>8.1.0+ (API Level 27)</Text>
          </View>
          <View style={styles.androidRow}>
            <Text style={[styles.androidLabel, { color: colors.textSecondary }]}>内核</Text>
            <Text style={[styles.androidValue, { color: colors.textPrimary }]}>React Native (Hermes)</Text>
          </View>
          <View style={styles.androidRow}>
            <Text style={[styles.androidLabel, { color: colors.textSecondary }]}>安全性</Text>
            <Text style={[styles.androidValue, { color: colors.textPrimary }]}>已通过基础安全检测</Text>
          </View>
        </View>

        <Text style={[styles.androidLegal, { color: colors.textSecondary }]}>
          Android 是 Google LLC 的商标。本应用为非官方第三方客户端，
          与哔哩哔哩（bilibili）及 Google 公司无直接关联。
        </Text>
      </View>

      {/* 隐私声明 */}
      <View style={[styles.privacyCard, { width: cardWidth, backgroundColor: colors.surface }]}>
        <View style={styles.privacyHeader}>
          <Ionicons name="shield-checkmark" size={20} color={colors.accent} />
          <Text style={[styles.privacyTitle, { color: colors.textPrimary }]}>隐私与安全</Text>
        </View>

        <Text style={[styles.privacyText, { color: colors.textSecondary }]}>
          本应用不会收集您的个人信息。所有数据（如观看历史、搜索记录等）均存储在本地设备中。
        </Text>

        <Text style={[styles.privacyText, { color: colors.textSecondary }]}>
          登录时使用的 Cookie 仅用于访问 B站官方 API，不会上传至任何第三方服务器。
        </Text>
      </View>

      {/* 免责声明 */}
      <View style={[styles.disclaimerCard, { width: cardWidth, backgroundColor: `${colors.textSecondary}08` }]}>
        <Ionicons name="alert-circle-outline" size={18} color={colors.textSecondary} />
        <Text style={[styles.disclaimerText, { color: colors.textSecondary }]}>
          免责声明：本应用仅供学习和研究使用。使用本应用产生的任何后果由用户自行承担。
          本应用与哔哩哔哩（bilibili）不存在任何形式的关联、代言或合作关系。
        </Text>
      </View>

      {/* 页脚 */}
      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>Made with love by NOrTabS Team</Text>
        <Text style={[styles.footerSubText, { color: colors.textSecondary }]}>2024-2025</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 24,
    alignItems: 'center',
    paddingBottom: 48,
  },
  // 顶部装饰卡片
  headerCard: {
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  // 网格纹理
  gridOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.06,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#fff',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: '#fff',
  },
  // 光晕效果
  glowCircle: {
    position: 'absolute',
    borderRadius: 100,
    backgroundColor: '#fff',
    opacity: 0.08,
  },
  glowCircle1: {
    width: 200,
    height: 200,
    top: -80,
    right: -60,
  },
  glowCircle2: {
    width: 150,
    height: 150,
    bottom: -40,
    left: -40,
  },
  iconContainer: {
    marginBottom: 16,
    zIndex: 1,
  },
  appIcon: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
    zIndex: 1,
  },
  appSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    textAlign: 'center',
    zIndex: 1,
  },
  versionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    zIndex: 1,
  },
  versionButtonPressed: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    transform: [{ scale: 0.98 }],
  },
  versionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    letterSpacing: 0.5,
  },
  statusRow: {
    marginTop: 12,
    zIndex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    color: '#fff',
    marginLeft: 4,
    fontWeight: '500',
  },
  // 关于说明卡片
  infoCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 8,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 10,
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    width: 80,
    marginLeft: 8,
  },
  infoValue: {
    fontSize: 14,
    flex: 1,
    textAlign: 'right',
  },
  // Android 系统卡片
  androidCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  androidHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  androidLogo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(61, 220, 132, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  androidTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 10,
  },
  androidInfo: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  androidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  androidLabel: {
    fontSize: 14,
  },
  androidValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  androidLegal: {
    fontSize: 11,
    lineHeight: 16,
  },
  // 隐私声明
  privacyCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  privacyTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 8,
  },
  privacyText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 8,
  },
  // 免责声明
  disclaimerCard: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 18,
    marginLeft: 8,
  },
  // 页脚
  footer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  footerText: {
    fontSize: 13,
  },
  footerSubText: {
    fontSize: 11,
    marginTop: 2,
  },
});

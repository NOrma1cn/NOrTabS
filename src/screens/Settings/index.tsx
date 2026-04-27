import React, { useState, useCallback, useEffect, useMemo, memo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
  StyleSheet,
  InteractionManager,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, type ThemeType, type ThemeColors } from '../../theme/ThemeContext';
import { useAuth } from '../../auth/AuthContext';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  loadSettings,
  saveSettings,
  resetSettings as resetAllSettings,
  getDefaultSettings,
  type SettingsValues,
} from '../../config/settingsManager';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { useResponsive } from '../../utils/responsive';

import { SettingsPanelProvider, useSettingsPanel } from './context';
import type { SettingsPanel } from './types';
import { useCachedSettings } from '../../context/PreloadCacheContext';

// 导入组件
import { SettingItem, SettingToggle, SettingSection, SettingIcon } from './components';

// 导入面板
import {
  ThemePanel,
  ImageQualityPanel,
  LicensesPanel,
  DecoderPanel,
  AudioQualityPanel,
  DanmakuPanel,
  SubtitlePanel,
  ExperimentalPanel,
  ExperimentalPreviewPanel,
  ExperimentalDeveloperPanel,
  AccountPanel,
  AboutPanel,
  DownloadPanel,
} from './panels';

// 面板注册表
const PANELS: Record<string, { title: string; component: React.FC<any> }> = {
  account: { title: '账户中心', component: AccountPanel },
  about: { title: '关于 NOrTabS', component: AboutPanel },
  theme: { title: '主题', component: ThemePanel },
  imageQuality: { title: '图片质量', component: ImageQualityPanel },
  licenses: { title: '开源许可', component: LicensesPanel },
  decoder: { title: '解码器', component: DecoderPanel },
  audioQuality: { title: '伴音音质', component: AudioQualityPanel },
  download: { title: '下载', component: DownloadPanel },
  danmaku: { title: '弹幕设置', component: DanmakuPanel },
  subtitle: { title: '字幕', component: SubtitlePanel },
  experimental: { title: '实验性功能', component: ExperimentalPanel },
  'experimental.preview': { title: '功能预览', component: ExperimentalPreviewPanel },
  'experimental.developer': { title: '开发者选项', component: ExperimentalDeveloperPanel },
};

// 动态样式生成器
const createStyles = (
  colors: ThemeColors,
  layout: { primaryWidth: number; isNarrow: boolean }
) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  panelsContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  primaryPanel: {
    width: layout.primaryWidth,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.isNarrow ? 12 : 16,
    paddingVertical: layout.isNarrow ? 12 : 16,
  },
  valueText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  footerText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  footerSubText: {
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 4,
    opacity: 0.6,
  },
  // 二级面板
  secondaryPanel: {
    flex: 1,
    backgroundColor: colors.background,
  },
  detailScroll: {
    flex: 1,
  },
  detailScrollContent: {
    padding: 20,
    maxWidth: 500,
    alignSelf: 'center',
    width: '100%',
  },
  detailHeader: {
    height: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  breadcrumbText: {
    fontSize: 15,
    color: undefined, 
  },
  breadcrumbSeparator: {
    fontSize: 15,
    color: undefined, 
    marginHorizontal: 6,
  },
  detailEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  detailEmptyTitle: {
    marginTop: 12,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  detailEmptySubtitle: {
    marginTop: 6,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  detailAnimated: {
    flex: 1,
  },
});

// 二级面板组件 - 使用 memo 避免不必要的重渲染
const DetailPanel = memo(function DetailPanel({
  styles,
  settings,
  updateSetting,
}: {
  styles: ReturnType<typeof createStyles>;
  settings: SettingsValues;
  updateSetting: <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => void;
}) {
  const { panelStack, popToIndex, colors, reduceMotion } = useSettingsPanel();
  const currentPanel = panelStack.length > 0 ? panelStack[panelStack.length - 1] : null;

  const slideAnim = useSharedValue(0);
  const [displayPanel, setDisplayPanel] = useState<SettingsPanel | null>(null);

  // 面板切换动画
  useEffect(() => {
    const duration = reduceMotion ? 100 : 200;
    if (currentPanel) {
      if (displayPanel && displayPanel.id !== currentPanel.id) {
        // 切换面板：先淡出再淡入
        slideAnim.value = withTiming(0, { duration: duration / 2 }, () => {
          runOnJS(setDisplayPanel)(currentPanel);
          slideAnim.value = withTiming(1, { duration });
        });
      } else if (!displayPanel) {
        // 首次打开
        setDisplayPanel(currentPanel);
        slideAnim.value = withTiming(1, { duration });
      }
    } else {
      // 关闭面板
      slideAnim.value = withTiming(0, { duration: duration / 2 });
      setTimeout(() => setDisplayPanel(null), duration / 2);
    }
  }, [currentPanel?.id]);

  const detailAnimatedStyle = useAnimatedStyle(() => ({
    opacity: slideAnim.value,
    transform: [{
      translateX: interpolate(
        slideAnim.value,
        [0, 1],
        [24, 0],
        Extrapolation.CLAMP
      ),
    }],
  }));

  // 点击面包屑导航
  const handleBreadcrumbPress = (index: number) => {
    if (!reduceMotion) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (index < panelStack.length - 1) {
      popToIndex(index);
    }
  };

  // 渲染面包屑导航
  const renderBreadcrumbs = () => {
    return panelStack.map((panel, index) => {
      const isLast = index === panelStack.length - 1;
      const title = PANELS[panel.id]?.title || panel.title;

      return (
        <View key={panel.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable
            onPress={() => handleBreadcrumbPress(index)}
          >
            <Text
              style={[
                styles.breadcrumbText,
                isLast ? { color: colors.textPrimary, fontWeight: '600' } : { color: colors.textSecondary },
              ]}
            >
              {title}
            </Text>
          </Pressable>
          {!isLast && (
            <Text style={[styles.breadcrumbSeparator, { color: colors.textSecondary }]}> / </Text>
          )}
        </View>
      );
    });
  };

  // 渲染面板内容
  const renderPanelContent = () => {
    if (!displayPanel) return null;
    const panelConfig = PANELS[displayPanel.id];
    if (!panelConfig) return null;

    const PanelComponent = panelConfig.component;

    // 根据面板类型传递不同的 props
    switch (displayPanel.id) {
      case 'theme':
        return (
          <PanelComponent
            colors={colors}
            currentTheme={settings.theme}
            onThemeChange={(theme: ThemeType) => updateSetting('theme', theme)}
          />
        );
      case 'imageQuality':
        return (
          <PanelComponent
            colors={colors}
            currentQuality={settings.imageQuality}
            onQualityChange={(q: 'low' | 'medium' | 'high') => updateSetting('imageQuality', q)}
          />
        );
      case 'decoder':
        return (
          <PanelComponent
            colors={colors}
            codecPreference={settings.videoCodecPreference || 'auto'}
            onCodecChange={(c: SettingsValues['videoCodecPreference']) => updateSetting('videoCodecPreference', c)}
          />
        );
      case 'audioQuality':
        return (
          <PanelComponent
            colors={colors}
            audioQuality={settings.audioQuality || 30280}
            onAudioQualityChange={(q: SettingsValues['audioQuality']) => updateSetting('audioQuality', q)}
          />
        );
      case 'download':
        return (
          <PanelComponent
            colors={colors}
            settings={{
              downloadWifiOnly: settings.downloadWifiOnly ?? false,
              downloadMaxConcurrent: (settings.downloadMaxConcurrent ?? 1) as any,
              downloadRetryCount: (settings.downloadRetryCount ?? 3) as any,
              downloadStorage: (settings.downloadStorage ?? 'internal') as any,
            }}
            onSettingChange={(key: string, value: any) => updateSetting(key as keyof SettingsValues, value)}
          />
        );
      case 'danmaku':
        return (
          <PanelComponent
            colors={colors}
            settings={{
              danmakuEnabled: settings.danmakuEnabled ?? true,
              danmakuOpacity: settings.danmakuOpacity ?? 100,
              danmakuFontSize: settings.danmakuFontSize ?? 18,
              danmakuDensity: settings.danmakuDensity ?? 4,
              danmakuArea: settings.danmakuArea ?? 4,
              danmakuBlockScroll: settings.danmakuBlockScroll ?? false,
              danmakuBlockTop: settings.danmakuBlockTop ?? false,
              danmakuBlockBottom: settings.danmakuBlockBottom ?? false,
              danmakuBlockColor: settings.danmakuBlockColor ?? false,
            }}
            onSettingChange={(key: string, value: any) => updateSetting(key as keyof SettingsValues, value)}
          />
        );
      case 'subtitle':
        return (
          <PanelComponent
            colors={colors}
            settings={{
              subtitleScale: settings.subtitleScale ?? 1,
              subtitlePosition: settings.subtitlePosition || 'bottom',
              subtitleMaxWidth: settings.subtitleMaxWidth ?? 90,
              subtitleFontWeight: settings.subtitleFontWeight ?? 500,
            }}
            onSettingChange={(key: string, value: any) => updateSetting(key as keyof SettingsValues, value)}
            reduceMotion={settings.reduceMotion ?? false}
          />
        );
      default:
        return <PanelComponent colors={colors} />;
    }
  };

  return (
    <View style={styles.secondaryPanel}>
      <View style={styles.detailHeader}>
        {panelStack.length > 0 ? renderBreadcrumbs() : null}
      </View>

      {!displayPanel ? (
        <View style={styles.detailEmpty}>
          <Ionicons name="options-outline" size={32} color={colors.textSecondary} />
          <Text style={styles.detailEmptyTitle}>选择一个设置项</Text>
          <Text style={styles.detailEmptySubtitle}>在左侧点击一个设置项，以查看详细选项。</Text>
        </View>
      ) : (
        <Animated.View style={[styles.detailAnimated, detailAnimatedStyle]}>
          <ScrollView
            style={styles.detailScroll}
            contentContainerStyle={[
              styles.detailScrollContent,
              displayPanel?.id === 'about' && { maxWidth: 1000 }
            ]}
            showsVerticalScrollIndicator={false}
          >
            {renderPanelContent()}
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
});

// 主菜单组件 - 使用 memo 避免不必要的重渲染
const PrimaryMenu = memo(function PrimaryMenu({
  styles,
  settings,
  updateSetting,
  authInfo,
  loggingOut,
  doLogout,
  handleResetSettings,
  offline,
  onLoginPress,
}: {
  styles: ReturnType<typeof createStyles>;
  settings: SettingsValues;
  updateSetting: <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => void;
  authInfo: { isLogin: boolean; uname?: string; mid?: number } | null;
  loggingOut: boolean;
  doLogout: () => void;
  handleResetSettings: () => void;
  offline: boolean;
  onLoginPress: () => void;
}) {
  const { openPanel, colors, reduceMotion } = useSettingsPanel();

  const openPanelById = (id: keyof typeof PANELS) => {
    if (!reduceMotion) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    const panelConfig = PANELS[id];
    if (panelConfig) {
      openPanel({ id, title: panelConfig.title });
    }
  };

  const getOptionLabel = (key: string, value: any): string => {
    if (key === 'theme') return value === 'amoled' ? 'AMOLED 纯黑' : '深色';
    if (key === 'imageQuality') {
      const labels: Record<string, string> = { low: '省流量', medium: '标准', high: '高清' };
      return labels[value] || value;
    }
    if (key === 'videoCodecPreference') {
      const labels: Record<string, string> = {
        auto: '自动',
        avc: 'AVC/H.264',
        hevc: 'HEVC/H.265',
        av1: 'AV1',
      } as any;
      return labels[value] || '自动';
    }
    if (key === 'audioQuality') {
      const labels: Record<string, string> = {
        30216: '64K',
        30232: '132K',
        30280: '192K',
      } as any;
      return labels[value] || String(value);
    }
    return value;
  };

  return (
    <View style={styles.primaryPanel}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 账户区域 */}
        <SettingSection title="账户" colors={colors}>
          <SettingItem
            icon={<Ionicons name="person-circle" size={22} color={authInfo?.isLogin ? colors.accent : colors.textSecondary} />}
            title={authInfo?.isLogin ? (authInfo.uname || '已登录用户') : '账户中心'}
            subtitle={authInfo?.isLogin ? `UID: ${authInfo.mid}` : '未登录，前往下方"登录账号"'}
            onPress={authInfo?.isLogin && !offline ? () => openPanelById('account') : undefined}
            muted={!authInfo?.isLogin || offline}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          {authInfo?.isLogin ? (
            <SettingItem
              icon={<Ionicons name="log-out-outline" size={22} color={colors.danger} />}
              title={loggingOut ? '退出中...' : '退出登录'}
              onPress={loggingOut ? undefined : doLogout}
              showArrow={false}
              danger
              isLast
              colors={colors}
              reduceMotion={reduceMotion}
            />
          ) : (
            <SettingItem
              icon={<Ionicons name="log-in-outline" size={22} color={colors.accent} />}
              title="登录账号"
              subtitle={offline ? '离线模式下不可用' : '登录后享受完整功能'}
              onPress={offline ? undefined : onLoginPress}
              muted={offline}
              isLast
              colors={colors}
              reduceMotion={reduceMotion}
            />
          )}
        </SettingSection>

        {/* 外观 */}
        <SettingSection title="外观" colors={colors}>
          <SettingItem
            icon={<SettingIcon name="moon-outline" color={colors.textSecondary} />}
            title="主题"
            subtitle="应用的整体配色方案"
            value={<Text style={styles.valueText}>{getOptionLabel('theme', settings.theme)}</Text>}
            onPress={() => openPanelById('theme')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingToggle
            icon={<SettingIcon name="motion-outline" color={colors.textSecondary} />}
            title="减少动效"
            subtitle="减少界面动画效果"
            value={settings.reduceMotion}
            onValueChange={(v) => updateSetting('reduceMotion', v)}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 播放 */}
        <SettingSection title="播放" colors={colors}>
          <SettingItem
            icon={<SettingIcon name="chatbubbles-outline" color={colors.textSecondary} />}
            title="弹幕"
            subtitle="透明度、密度、屏蔽类型等"
            onPress={() => openPanelById('danmaku')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingItem
            icon={<SettingIcon name="reader-outline" color={colors.textSecondary} />}
            title="字幕"
            subtitle="语言/样式预览"
            onPress={() => openPanelById('subtitle')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingItem
            icon={<SettingIcon name="hardware-chip-outline" color={colors.textSecondary} />}
            title="解码器"
            subtitle="视频编码优先级（AVC/HEVC/AV1）"
            value={<Text style={styles.valueText}>{getOptionLabel('videoCodecPreference', settings.videoCodecPreference)}</Text>}
            onPress={() => openPanelById('decoder')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingItem
            icon={<SettingIcon name="musical-notes-outline" color={colors.textSecondary} />}
            title="伴音音质"
            subtitle="音质代码 30216/32/80/50/51"
            value={<Text style={styles.valueText}>{getOptionLabel('audioQuality', settings.audioQuality)}</Text>}
            onPress={() => openPanelById('audioQuality')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingToggle
            icon={<SettingIcon name="flash-outline" color={colors.textSecondary} />}
            title="即时清晰度切换"
            subtitle="立即切换而非等待缓冲播放完"
            value={settings.instantQualitySwitch ?? false}
            onValueChange={(v) => updateSetting('instantQualitySwitch', v)}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 通知 */}
        <SettingSection title="通知" colors={colors}>
          <SettingToggle
            icon={<SettingIcon name="notifications-outline" color={colors.textSecondary} />}
            title="推送通知"
            subtitle="接收应用推送消息"
            value={settings.pushNotifications ?? true}
            onValueChange={(v) => updateSetting('pushNotifications' as any, v)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingToggle
            icon={<SettingIcon name="pulse-outline" color={colors.textSecondary} />}
            title="动态提醒"
            subtitle="关注用户发布新动态时提醒"
            value={settings.dynamicNotifications ?? true}
            onValueChange={(v) => updateSetting('dynamicNotifications' as any, v)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingToggle
            icon={<SettingIcon name="radio-outline" color={colors.textSecondary} />}
            title="直播提醒"
            subtitle="关注主播开播时提醒"
            value={settings.liveNotifications ?? true}
            onValueChange={(v) => updateSetting('liveNotifications' as any, v)}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 网络 */}
        <SettingSection title="网络" colors={colors}>
          <SettingItem
            icon={<SettingIcon name="image-outline" color={colors.textSecondary} />}
            title="图片质量"
            subtitle="控制加载图片的清晰度"
            value={<Text style={styles.valueText}>{getOptionLabel('imageQuality', settings.imageQuality)}</Text>}
            onPress={() => openPanelById('imageQuality')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingToggle
            icon={<SettingIcon name="wifi-outline" color={colors.textSecondary} />}
            title="仅 WiFi 高清"
            subtitle="移动网络下使用低画质"
            value={settings.wifiOnlyHD ?? false}
            onValueChange={(v) => updateSetting('wifiOnlyHD' as any, v)}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 下载 */}
        <SettingSection title="下载" colors={colors}>
          <SettingItem
            icon={<SettingIcon name="download-outline" color={colors.textSecondary} />}
            title="离线下载"
            subtitle="队列 / 并发 / 重试 / 存储位置"
            value={(
              <Text style={styles.valueText}>
                {(settings.downloadWifiOnly ?? false) ? '仅Wi-Fi' : '任意网络'} · 并发{settings.downloadMaxConcurrent ?? 1} · 重试{settings.downloadRetryCount ?? 3} · {(settings.downloadStorage ?? 'internal') === 'external' ? '外部' : '内部'}
              </Text>
            )}
            onPress={() => openPanelById('download')}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 隐私 */}
        <SettingSection title="隐私" colors={colors}>
          <SettingToggle
            icon={<SettingIcon name="time-outline" color={colors.textSecondary} />}
            title="记录观看历史"
            subtitle="保存你观看过的视频"
            value={settings.historyEnabled}
            onValueChange={(v) => updateSetting('historyEnabled', v)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingToggle
            icon={<SettingIcon name="search-outline" color={colors.textSecondary} />}
            title="记录搜索历史"
            subtitle="保存你的搜索关键词"
            value={settings.searchHistoryEnabled}
            onValueChange={(v) => updateSetting('searchHistoryEnabled', v)}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 高级 */}
        <SettingSection title="高级" colors={colors}>
          <SettingToggle
            icon={<SettingIcon name="bug-outline" color={colors.textSecondary} />}
            title="调试模式"
            subtitle="显示开发者调试信息"
            value={settings.debugMode}
            onValueChange={(v) => updateSetting('debugMode', v)}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingItem
            icon={<SettingIcon name="flask-outline" color={colors.textSecondary} />}
            title="实验性功能"
            subtitle="抢先体验测试中的新功能"
            onPress={() => openPanelById('experimental')}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 其他 */}
        <SettingSection title="其他" colors={colors}>
          <SettingItem
            icon={<Ionicons name="refresh-outline" size={22} color={colors.danger} />}
            title="重置所有设置"
            subtitle="恢复默认设置"
            onPress={handleResetSettings}
            showArrow={false}
            danger
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        {/* 关于 */}
        <SettingSection title="关于" colors={colors}>
          <SettingItem
            icon={<Ionicons name="information-circle-outline" size={22} color={colors.textSecondary} />}
            title="关于 NOrTabS"
            subtitle="版本信息、应用介绍"
            onPress={() => openPanelById('about')}
            colors={colors}
            reduceMotion={reduceMotion}
          />
          <SettingItem
            icon={<Ionicons name="document-text-outline" size={22} color={colors.textSecondary} />}
            title="开源许可"
            subtitle="第三方库声明"
            onPress={() => openPanelById('licenses')}
            isLast
            colors={colors}
            reduceMotion={reduceMotion}
          />
        </SettingSection>

        <View style={styles.footer}>
          <Text style={styles.footerText}>NOrTabS - 平板优化的 B 站客户端</Text>
          <Text style={styles.footerSubText}>本应用为非官方第三方客户端</Text>
        </View>
      </ScrollView>
    </View>
  );
});

// 主组件
export default function SettingsScreen({ offline = false }: { offline?: boolean }) {
  const { moderateScale, width: screenWidth } = useResponsive();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, setTheme, setReduceMotion, refreshFromSettings } = useTheme();
  const { authInfo, logout } = useAuth();
  const { settings: cachedSettings, isCached } = useCachedSettings();
  
  const primaryWidth = useMemo(
    () => moderateScale(300, 0.25), // Compact sidebar for settings
    [moderateScale]
  );
  
  const styles = useMemo(
    () => createStyles(colors, { primaryWidth, isNarrow: screenWidth < 768 }),
    [colors, primaryWidth, screenWidth]
  );

  const [settings, setSettings] = useState<SettingsValues>(getDefaultSettings());
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  // 加载设置
  useEffect(() => {
    if (isCached && cachedSettings) {
      setSettings(cachedSettings);
      setLoading(false);
      return;
    }

    (async () => {
      const loaded = await loadSettings();
      setSettings(loaded);
      setLoading(false);
    })();
  }, [isCached, cachedSettings]);

  // 更新设置
  const updateSetting = async <K extends keyof SettingsValues>(
    key: K,
    value: SettingsValues[K]
  ) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    await saveSettings(newSettings);

    if (key === 'theme') {
      setTheme(value as ThemeType);
    } else if (key === 'reduceMotion') {
      setReduceMotion(value as boolean);
    }
  };

  const handleResetSettings = () => {
    Alert.alert('重置设置', '确定要将所有设置恢复为默认值吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '重置',
        style: 'destructive',
        onPress: async () => {
          const defaults = await resetAllSettings();
          setSettings(defaults);
          await refreshFromSettings();
          Alert.alert('完成', '设置已重置为默认值');
        },
      },
    ]);
  };

  // 退出登录逻辑：使用全局 AuthContext 的 logout
  const doLogout = useCallback(() => {
    Alert.alert('退出登录', '确定要退出当前账号吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: async () => {
          try {
            setLoggingOut(true);
            await logout();
            Alert.alert('完成', '已退出登录');
          } catch (e) {
            Alert.alert('失败', `退出登录失败：${(e as any)?.message || e}`);
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  }, [logout]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <SettingsPanelProvider colors={colors} reduceMotion={settings.reduceMotion}>
      <View style={styles.container}>
        <View style={styles.panelsContainer}>
          <PrimaryMenu
            styles={styles}
            settings={settings}
            updateSetting={updateSetting}
            authInfo={authInfo}
            loggingOut={loggingOut}
            doLogout={doLogout}
            handleResetSettings={handleResetSettings}
            offline={offline}
            onLoginPress={() => navigation.navigate('Account')}
          />
          <DetailPanel
            styles={styles}
            settings={settings}
            updateSetting={updateSetting}
          />
        </View>
      </View>
    </SettingsPanelProvider>
  );
}

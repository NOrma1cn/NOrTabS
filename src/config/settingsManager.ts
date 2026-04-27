import { getObject, setObject, Keys } from './storage';
import { DeviceEventEmitter } from 'react-native';

// 设置存储键
const SETTINGS_STORAGE_KEY = Keys.settings;

// 设置项类型定义
export interface SelectOption {
  value: string;
  label: string;
  color?: string;
}

export interface SettingItemConfig {
  type: 'toggle' | 'select';
  default: boolean | string;
  label: string;
  description: string;
  icon: string;
  options?: SelectOption[];
}

export interface SettingsSectionConfig {
  [key: string]: SettingItemConfig;
}

export interface SettingsConfig {
  appearance: SettingsSectionConfig;
  network: SettingsSectionConfig;
  privacy: SettingsSectionConfig;
  advanced: SettingsSectionConfig;
}

// 从配置生成的静态配置（硬编码）
export const settingsConfig: SettingsConfig = {
  appearance: {
    theme: {
      type: 'select',
      default: 'dark',
      label: '主题',
      description: '应用的整体配色方案',
      icon: 'moon-outline',
      options: [
        { value: 'dark', label: '深色' },
        { value: 'amoled', label: 'AMOLED 纯黑' },
      ],
    },
    reduceMotion: {
      type: 'toggle',
      default: false,
      label: '减少动效',
      description: '减少界面动画效果，适合晕动症用户或低性能设备',
      icon: 'motion-outline',
    },
  },
  network: {
    imageQuality: {
      type: 'select',
      default: 'high',
      label: '图片质量',
      description: '控制加载图片的清晰度，低质量可节省流量',
      icon: 'image-outline',
      options: [
        { value: 'low', label: '省流量' },
        { value: 'medium', label: '标准' },
        { value: 'high', label: '高清' },
      ],
    },
  },
  privacy: {
    historyEnabled: {
      type: 'toggle',
      default: true,
      label: '记录观看历史',
      description: '保存你观看过的视频，关闭后将不再记录新的历史',
      icon: 'time-outline',
    },
    searchHistoryEnabled: {
      type: 'toggle',
      default: true,
      label: '记录搜索历史',
      description: '保存你的搜索关键词，方便快速重复搜索',
      icon: 'search-outline',
    },
  },
  advanced: {
    debugMode: {
      type: 'toggle',
      default: false,
      label: '调试模式',
      description: '显示开发者调试信息，普通用户无需开启',
      icon: 'bug-outline',
    },
    experimentalFeatures: {
      type: 'toggle',
      default: false,
      label: '实验性功能',
      description: '启用测试中的新功能，可能不稳定',
      icon: 'flask-outline',
    },
  },
};

// 设置值类型
export interface SettingsValues {
  // 外观
  theme: 'dark' | 'amoled';
  reduceMotion: boolean;
  // 播放
  decoder: 'auto' | 'hardware' | 'software';
  videoCodecPreference: 'auto' | 'avc' | 'hevc' | 'av1';
  audioQuality: 30216 | 30232 | 30280 | 30250 | 30251;
  instantQualitySwitch: boolean;
  // 弹幕
  danmakuEnabled: boolean;
  danmakuOpacity: number;      // 30-100
  danmakuFontSize: number;     // 12-32
  danmakuDensity: number;      // 1-4: 极少/一半/均匀/无限制
  danmakuArea: number;         // 1-4: 1/4到全屏
  danmakuBlockScroll: boolean;
  danmakuBlockTop: boolean;
  danmakuBlockBottom: boolean;
  danmakuBlockColor: boolean;
  // 字幕
  subtitleScale: number;       // 0.6 - 1.6 倍
  subtitlePosition: 'bottom' | 'top' | 'bottom-left' | 'top-left';
  subtitleMaxWidth: number;    // 50 - 100 百分比
  subtitleFontWeight: 300 | 400 | 500 | 600 | 700;  // 字重
  // 通知
  pushNotifications: boolean;
  dynamicNotifications: boolean;
  liveNotifications: boolean;
  // 网络
  imageQuality: 'low' | 'medium' | 'high';
  wifiOnlyHD: boolean;
  // 下载
  downloadWifiOnly: boolean;
  downloadMaxConcurrent: 1 | 2 | 3;
  downloadRetryCount: 0 | 1 | 3 | 5;
  downloadStorage: 'internal' | 'external'; // app-scoped external storage
  // 隐私
  historyEnabled: boolean;
  searchHistoryEnabled: boolean;
  // 高级
  debugMode: boolean;
  experimentalFeatures: boolean;
}

export const SETTINGS_CHANGED_EVENT = 'settings/changed';

// 默认设置值
const DEFAULT_SETTINGS: SettingsValues = {
  // 外观
  theme: 'dark',
  reduceMotion: false,
  // 播放
  decoder: 'auto',
  videoCodecPreference: 'auto',
  audioQuality: 30280,
  instantQualitySwitch: false,
  // 弹幕
  danmakuEnabled: true,
  danmakuOpacity: 100,
  danmakuFontSize: 18,  // 12-32
  danmakuDensity: 4,  // 1-4: 极少/一半/均匀/无限制
  danmakuArea: 4,     // 1-4: 1/4到全屏
  danmakuBlockScroll: false,
  danmakuBlockTop: false,
  danmakuBlockBottom: false,
  danmakuBlockColor: false,
  // 字幕
  subtitleScale: 0.8,
  subtitlePosition: 'bottom',
  subtitleMaxWidth: 90,
  subtitleFontWeight: 500,
  // 通知
  pushNotifications: true,
  dynamicNotifications: true,
  liveNotifications: true,
  // 网络
  imageQuality: 'high',
  wifiOnlyHD: false,
  // 下载
  downloadWifiOnly: false,
  downloadMaxConcurrent: 1,
  downloadRetryCount: 3,
  downloadStorage: 'internal',
  // 隐私
  historyEnabled: true,
  searchHistoryEnabled: true,
  // 高级
  debugMode: false,
  experimentalFeatures: false,
};

// 从配置生成默认值
export function getDefaultSettings(): SettingsValues {
  return { ...DEFAULT_SETTINGS };
}

// 加载设置
export async function loadSettings(): Promise<SettingsValues> {
  try {
    const stored = getObject<SettingsValues>(SETTINGS_STORAGE_KEY);
    if (stored) {
      return { ...getDefaultSettings(), ...stored };
    }
  } catch (e) {
    console.warn('Failed to load settings:', e);
  }
  return getDefaultSettings();
}

// 保存设置
export async function saveSettings(settings: SettingsValues): Promise<void> {
  try {
    setObject(SETTINGS_STORAGE_KEY, settings);
    DeviceEventEmitter.emit(SETTINGS_CHANGED_EVENT, settings);
  } catch (e) {
    console.warn('Failed to save settings:', e);
  }
}

// 更新单个设置
export async function updateSetting<K extends keyof SettingsValues>(
  key: K,
  value: SettingsValues[K],
  currentSettings: SettingsValues
): Promise<SettingsValues> {
  const next = { ...currentSettings, [key]: value };
  await saveSettings(next);
  return next;
}

// 重置设置
export async function resetSettings(): Promise<SettingsValues> {
  const defaults = getDefaultSettings();
  await saveSettings(defaults);
  return defaults;
}

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { loadSettings } from '../config/settingsManager';

// 固定的强调色（哔哩蓝）
const ACCENT_COLOR = '#4e9cff';

// 主题类型
export type ThemeType = 'dark' | 'amoled';

// 颜色定义接口
export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  accent: string;
  accentSoft: string;
  successSoft: string;
  textPrimary: string;
  textSecondary: string;
  borderSoft: string;
  danger: string;
}

// 深色主题
const darkTheme: ThemeColors = {
  background: '#050608',
  surface: '#111318',
  surfaceMuted: '#181b22',
  accent: ACCENT_COLOR,
  accentSoft: 'rgba(78, 156, 255, 0.12)',
  successSoft: 'rgba(52, 199, 89, 0.18)',
  textPrimary: '#f5f5f7',
  textSecondary: '#a0a4b0',
  borderSoft: 'rgba(255,255,255,0.06)',
  danger: '#ff4d4f',
};

// AMOLED 纯黑主题
const amoledTheme: ThemeColors = {
  background: '#000000',
  surface: '#0a0a0a',
  surfaceMuted: '#121212',
  accent: ACCENT_COLOR,
  accentSoft: 'rgba(78, 156, 255, 0.12)',
  successSoft: 'rgba(52, 199, 89, 0.18)',
  textPrimary: '#ffffff',
  textSecondary: '#888888',
  borderSoft: 'rgba(255,255,255,0.08)',
  danger: '#ff4d4f',
};

// 获取主题颜色
export function getThemeColorsForType(themeType: ThemeType): ThemeColors {
  return themeType === 'amoled' ? amoledTheme : darkTheme;
}

// 主题上下文接口
interface ThemeContextValue {
  colors: ThemeColors;
  theme: ThemeType;
  reduceMotion: boolean;
  setTheme: (theme: ThemeType) => void;
  setReduceMotion: (reduce: boolean) => void;
  refreshFromSettings: () => Promise<void>;
}

// 默认值
const defaultColors = darkTheme;

const ThemeContext = createContext<ThemeContextValue>({
  colors: defaultColors,
  theme: 'dark',
  reduceMotion: false,
  setTheme: () => {},
  setReduceMotion: () => {},
  refreshFromSettings: async () => {},
});

// Hook 用于获取主题
export function useTheme() {
  return useContext(ThemeContext);
}

// Hook 用于获取颜色（便捷方法）
export function useColors() {
  const { colors } = useContext(ThemeContext);
  return colors;
}

// 主题提供者组件
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeType>('dark');
  const [reduceMotion, setReduceMotionState] = useState(false);

  // 从设置加载主题
  const refreshFromSettings = async () => {
    try {
      const settings = await loadSettings();
      setThemeState(settings.theme === 'amoled' ? 'amoled' : 'dark');
      setReduceMotionState(settings.reduceMotion);
    } catch (e) {
      console.warn('Failed to load theme settings:', e);
    }
  };

  // 初始化时加载设置
  useEffect(() => {
    refreshFromSettings();
  }, []);

  // 计算当前颜色
  const colors = useMemo(() => {
    return getThemeColorsForType(theme);
  }, [theme]);

  const value: ThemeContextValue = useMemo(() => ({
    colors,
    theme,
    reduceMotion,
    setTheme: setThemeState,
    setReduceMotion: setReduceMotionState,
    refreshFromSettings,
  }), [colors, theme, reduceMotion]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

// 导出默认颜色（用于静态引用，如 StyleSheet）
// 注意：这是静态值，不会响应主题变化
// 动态主题请使用 useColors() hook
export const colors = defaultColors;

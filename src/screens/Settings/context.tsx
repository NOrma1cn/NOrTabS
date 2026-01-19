import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { SettingsPanel, SettingsPanelContextType } from './types';
import type { ThemeColors } from '../../theme/ThemeContext';

const SettingsPanelContext = createContext<SettingsPanelContextType | null>(null);

interface ProviderProps {
  children: React.ReactNode;
  colors: ThemeColors;
  reduceMotion: boolean;
}

export function SettingsPanelProvider({ children, colors, reduceMotion }: ProviderProps) {
  const [panelStack, setPanelStack] = useState<SettingsPanel[]>([]);

  const pushPanel = useCallback((panel: SettingsPanel) => {
    setPanelStack(prev => [...prev, panel]);
  }, []);

  const popPanel = useCallback(() => {
    setPanelStack(prev => prev.slice(0, -1));
  }, []);

  const popToIndex = useCallback((index: number) => {
    setPanelStack(prev => prev.slice(0, index + 1));
  }, []);

  const replacePanel = useCallback((panel: SettingsPanel) => {
    setPanelStack(prev => [...prev.slice(0, -1), panel]);
  }, []);

  const openPanel = useCallback((panel: SettingsPanel) => {
    // 从主菜单打开新面板时，重置栈
    setPanelStack([panel]);
  }, []);

  const value = useMemo(() => ({
    panelStack,
    pushPanel,
    popPanel,
    popToIndex,
    replacePanel,
    openPanel,
    colors,
    reduceMotion,
  }), [panelStack, pushPanel, popPanel, popToIndex, replacePanel, openPanel, colors, reduceMotion]);

  return (
    <SettingsPanelContext.Provider value={value}>
      {children}
    </SettingsPanelContext.Provider>
  );
}

export function useSettingsPanel() {
  const context = useContext(SettingsPanelContext);
  if (!context) {
    throw new Error('useSettingsPanel must be used within a SettingsPanelProvider');
  }
  return context;
}

// 获取当前激活的面板
export function useCurrentPanel(): SettingsPanel | null {
  const { panelStack } = useSettingsPanel();
  return panelStack.length > 0 ? panelStack[panelStack.length - 1] : null;
}

// 判断是否有多层面板（用于显示返回按钮）
export function useHasBackPanel(): boolean {
  const { panelStack } = useSettingsPanel();
  return panelStack.length > 1;
}

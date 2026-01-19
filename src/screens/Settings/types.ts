import type { ThemeColors } from '../../theme/ThemeContext';

export interface SettingsPanel {
  id: string;
  title: string;
}

export interface SettingsPanelContextType {
  panelStack: SettingsPanel[];
  pushPanel: (panel: SettingsPanel) => void;
  popPanel: () => void;
  popToIndex: (index: number) => void;
  replacePanel: (panel: SettingsPanel) => void;
  openPanel: (panel: SettingsPanel) => void;
  colors: ThemeColors;
  reduceMotion: boolean;
}

export interface PanelProps {
  colors: ThemeColors;
}

// 预定义的面板 ID
export type PanelId =
  | 'theme'
  | 'imageQuality'
  | 'licenses'
  | 'decoder'
  | 'experimental'
  | 'experimental.preview'
  | 'experimental.developer'
  | 'subtitle'
  | 'about';

// 面板注册表类型
export type PanelRegistry = Record<string, SettingsPanel & { component: React.FC<PanelProps> }>;

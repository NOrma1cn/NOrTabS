export interface SettingsValues {
  theme: 'dark' | 'amoled';
  reduceMotion: boolean;
  imageQuality: 'low' | 'medium' | 'high';
  historyEnabled: boolean;
  searchHistoryEnabled: boolean;
  debugMode: boolean;
  experimentalFeatures: boolean;
  // 播放相关
  danmakuEnabled?: boolean;
  danmakuOpacity?: number;
  danmakuFontSize?: number;
  danmakuDensity?: number;
  danmakuArea?: number;
  danmakuBlockScroll?: boolean;
  danmakuBlockTop?: boolean;
  danmakuBlockBottom?: boolean;
  danmakuBlockColor?: boolean;
  videoCodecPreference?: 'auto' | 'avc' | 'hevc' | 'av1';
  audioQuality?: 30216 | 30232 | 30280;
  instantQualitySwitch?: boolean;
  // 新增：字幕大小（百分比）
  subtitleScale?: number;
}

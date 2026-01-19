import React, { createContext, useContext, useState, useCallback } from 'react';

export interface AppState {
  /** 是否离线模式 */
  offline: boolean;
  /** 初始化是否完成 */
  initialized: boolean;
  /** 初始化进度 0-100 */
  initProgress: number;
  /** 初始化阶段描述 */
  initStage: string;
}

interface AppContextValue extends AppState {
  /** 设置离线状态 */
  setOffline: (offline: boolean) => void;
  /** 设置初始化完成 */
  setInitialized: (initialized: boolean) => void;
  /** 设置初始化进度 */
  setInitProgress: (progress: number, stage?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [offline, setOfflineState] = useState(false);
  const [initialized, setInitializedState] = useState(false);
  const [initProgress, setInitProgressState] = useState(0);
  const [initStage, setInitStage] = useState('准备中...');

  const setOffline = useCallback((value: boolean) => {
    setOfflineState(value);
  }, []);

  const setInitialized = useCallback((value: boolean) => {
    setInitializedState(value);
  }, []);

  const setInitProgress = useCallback((progress: number, stage?: string) => {
    setInitProgressState(progress);
    if (stage) {
      setInitStage(stage);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        offline,
        initialized,
        initProgress,
        initStage,
        setOffline,
        setInitialized,
        setInitProgress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

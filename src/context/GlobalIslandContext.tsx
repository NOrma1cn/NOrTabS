import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

export type IslandType = 'success' | 'error' | 'download' | 'info';

export interface IslandConfig {
  type: IslandType;
  title: string;
  message?: string;
  icon?: string; // MaterialCommunityIcons name
  duration?: number;
  onAction?: () => void;
  actionLabel?: string;
  // For specialized panels (like collection folder list)
  renderPanel?: () => React.ReactNode;
}

interface GlobalIslandContextType {
  showIsland: (config: IslandConfig) => void;
  hideIsland: () => void;
}

const GlobalIslandContext = createContext<GlobalIslandContextType | undefined>(undefined);

export const GlobalIslandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeIsland, setActiveIsland] = useState<IslandConfig | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const queueRef = useRef<IslandConfig[]>([]);
  const isShowingRef = useRef(false);
  const autoHideTimerRef = useRef<NodeJS.Timeout | null>(null);

  const processQueue = useCallback(() => {
    if (isShowingRef.current || queueRef.current.length === 0) return;

    const nextConfig = queueRef.current.shift()!;
    isShowingRef.current = true;
    setActiveIsland(nextConfig);
    setIsVisible(true);

    // Only auto-hide if there's no renderPanel (toast mode only)
    if (!nextConfig.renderPanel) {
      const duration = nextConfig.duration || 4000;
      autoHideTimerRef.current = setTimeout(() => {
        setIsVisible(false);
        setTimeout(() => {
          setActiveIsland(null);
          isShowingRef.current = false;
          processQueue(); // Process next in queue
        }, 600);
      }, duration);
    }
  }, []);

  const showIsland = useCallback((config: IslandConfig) => {
    queueRef.current.push(config);
    processQueue();
  }, [processQueue]);

  const hideIsland = useCallback(() => {
    // Clear auto-hide timer if exists
    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }

    setIsVisible(false);
    // Delay clearing config to allow exit animation
    setTimeout(() => {
      setActiveIsland(null);
      isShowingRef.current = false;
      processQueue(); // Process next in queue
    }, 600);
  }, [processQueue]);

  return (
    <GlobalIslandContext.Provider value={{ showIsland, hideIsland }}>
      {children}
      {activeIsland && (
        <IslandContainer 
          config={activeIsland} 
          visible={isVisible} 
          onClose={hideIsland} 
        />
      )}
    </GlobalIslandContext.Provider>
  );
};

export const useGlobalIsland = () => {
  const context = useContext(GlobalIslandContext);
  if (!context) throw new Error('useGlobalIsland must be used within GlobalIslandProvider');
  return context;
};

// --- Internal Container (UI implementation will be moved here) ---
import { DynamicIslandUI } from '../components/GlobalIsland/DynamicIslandUI';

const IslandContainer = ({ config, visible, onClose }: { config: IslandConfig, visible: boolean, onClose: () => void }) => {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <DynamicIslandUI config={config} visible={visible} onClose={onClose} />
    </View>
  );
};

import { View, StyleSheet } from 'react-native';

import React, { useEffect, useState, useCallback } from 'react';
import { StyleSheet, View, Text, StatusBar, Dimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withDelay,
  Easing,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useApp } from '../context/AppContext';
import { useAuth } from '../auth/AuthContext';
import { usePreloadCache } from '../context/PreloadCacheContext';
import {
  checkWbiNeedsRefresh,
  refreshWbiKey,
  performCookieRefresh,
  checkLogin,
} from '../api/bilibili';

const { width } = Dimensions.get('window');
const AnimatedPath = Animated.createAnimatedComponent(Path);

const LOGO_PATH = "M129.12 200L119.14 200L119.14 146.06Q119.14 145.35 119.57 144.96Q120.01 144.56 121.28 144.56L121.28 144.56L129.12 144.56Q131.49 144.56 133.87 145.07Q136.24 145.59 138.14 146.90Q140.05 148.20 141.23 150.58Q142.42 152.96 142.42 156.84L142.42 156.84Q142.42 161.19 141.23 163.88Q140.05 166.58 138.30 167.96Q136.56 169.35 134.82 169.59L134.82 169.59Q136.16 169.67 137.79 170.18Q139.41 170.70 140.88 171.92Q142.34 173.15 143.25 175.37Q144.16 177.59 144.16 181.15L144.16 181.15Q144.16 185.11 143.41 188.20Q142.66 191.29 141.27 193.51Q139.89 195.72 137.99 197.19Q136.09 198.65 133.87 199.33Q131.65 200 129.12 200L129.12 200ZM125.71 172.76L125.71 194.38L129.27 194.38Q130.78 194.38 132.09 193.66Q133.39 192.95 134.42 191.41Q135.45 189.86 136.05 187.49Q136.64 185.11 136.64 181.70L136.64 181.70Q136.64 178.62 136.13 176.83Q135.61 175.05 134.62 174.14Q133.63 173.23 132.28 172.99Q130.94 172.76 129.35 172.76L129.35 172.76L125.71 172.76ZM125.71 150.26L125.71 167.21L129.59 167.21Q131.25 167.21 132.56 166.26Q133.87 165.31 134.62 163.25Q135.37 161.19 135.37 158.02L135.37 158.02Q135.37 154.78 134.54 153.11Q133.71 151.45 132.36 150.86Q131.02 150.26 129.51 150.26L129.51 150.26L125.71 150.26ZM148.92 200L148.92 200L148.92 147.49Q148.92 145.99 149.23 145.39Q149.55 144.80 150.94 144.68Q152.32 144.56 155.49 144.56L155.49 144.56L155.49 198.73Q155.49 199.37 155.17 199.60Q154.86 199.84 153.55 199.92Q152.24 200 148.92 200ZM181.15 200L162.30 200L162.30 146.38Q162.30 145.51 162.62 145.11Q162.93 144.72 164.28 144.64Q165.63 144.56 168.80 144.56L168.80 144.56L168.80 193.98L182.42 193.98L182.42 198.73Q182.42 199.52 182.06 199.76Q181.70 200 181.15 200L181.15 200ZM187.17 200L187.17 200L187.17 147.49Q187.17 145.99 187.49 145.39Q187.80 144.80 189.19 144.68Q190.58 144.56 193.74 144.56L193.74 144.56L193.74 198.73Q193.74 199.37 193.43 199.60Q193.11 199.84 191.80 199.92Q190.50 200 187.17 200ZM223.05 200L213.07 200L213.07 146.06Q213.07 145.35 213.50 144.96Q213.94 144.56 215.21 144.56L215.21 144.56L223.05 144.56Q225.42 144.56 227.80 145.07Q230.18 145.59 232.08 146.90Q233.98 148.20 235.16 150.58Q236.35 152.96 236.35 156.84L236.35 156.84Q236.35 161.19 235.16 163.88Q233.98 166.58 232.23 167.96Q230.49 169.35 228.75 169.59L228.75 169.59Q230.10 169.67 231.72 170.18Q233.34 170.70 234.81 171.92Q236.27 173.15 237.18 175.37Q238.10 177.59 238.10 181.15L238.10 181.15Q238.10 185.11 237.34 188.20Q236.59 191.29 235.20 193.51Q233.82 195.72 231.92 197.19Q230.02 198.65 227.80 199.33Q225.58 200 223.05 200L223.05 200ZM219.64 172.76L219.64 194.38L223.21 194.38Q224.71 194.38 226.02 193.66Q227.32 192.95 228.35 191.41Q229.38 189.86 229.98 187.49Q230.57 185.11 230.57 181.70L230.57 181.70Q230.57 178.62 230.06 176.83Q229.54 175.05 228.55 174.14Q227.56 173.23 226.22 172.99Q224.87 172.76 223.28 172.76L223.28 172.76L219.64 172.76ZM219.64 150.26L219.64 167.21L223.52 167.21Q225.19 167.21 226.49 166.26Q227.80 165.31 228.55 163.25Q229.30 161.19 229.30 158.02L229.30 158.02Q229.30 154.78 228.47 153.11Q227.64 151.45 226.29 150.86Q224.95 150.26 223.44 150.26L223.44 150.26L219.64 150.26ZM242.85 200L242.85 200L242.85 147.49Q242.85 145.99 243.16 145.39Q243.48 144.80 244.87 144.68Q246.25 144.56 249.42 144.56L249.42 144.56L249.42 198.73Q249.42 199.37 249.10 199.60Q248.79 199.84 247.48 199.92Q246.17 200 242.85 200ZM275.08 200L256.23 200L256.23 146.38Q256.23 145.51 256.55 145.11Q256.87 144.72 258.21 144.64Q259.56 144.56 262.73 144.56L262.73 144.56L262.73 193.98L276.35 193.98L276.35 198.73Q276.35 199.52 275.99 199.76Q275.64 200 275.08 200L275.08 200ZM281.10 200L281.10 200L281.10 147.49Q281.10 145.99 281.42 145.39Q281.73 144.80 283.12 144.68Q284.51 144.56 287.67 144.56L287.67 144.56L287.67 198.73Q287.67 199.37 287.36 199.60Q287.04 199.84 285.73 199.92Q284.43 200 281.10 200Z";

const PATH_LENGTH = 3000;

type RootStackParamList = {
  Splash: undefined;
  Main: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

const COLORS = {
  background: '#0F0F11',
  textPrimary: '#f5f5f7',
  textSecondary: '#a0a4b0',
  progressBg: 'rgba(255, 255, 255, 0.1)',
  offlineWarning: '#ff9500',
};

export default function SplashScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { setOffline, setInitialized, setInitProgress } = useApp();
  const { setAuthInfo, setOfflineMode, markInitialized } = useAuth();
  const { preloadAll } = usePreloadCache();

  const [statusText, setStatusText] = useState('初始化中...');
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  const animation = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const containerOpacity = useSharedValue(1);

  const animatedProps = useAnimatedProps(() => {
    return {
      strokeDashoffset: interpolate(animation.value, [0, 1], [PATH_LENGTH, 0]),
      stroke: interpolate(animation.value, [0, 1], [0, 1]) > 0.5 ? '#FFFFFF' : '#dfbfbf',
    };
  });

  const textAnimatedStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  const containerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const updateProgress = useCallback((progress: number, stage: string) => {
    setStatusText(stage);
    setInitProgress(progress, stage);
  }, [setInitProgress]);

  const navigateToMain = useCallback(() => {
    containerOpacity.value = withTiming(0, { duration: 250 }, () => {
      runOnJS(navigation.replace)('Main');
    });
  }, [containerOpacity, navigation]);

  const runInitialization = useCallback(async () => {
    try {
      updateProgress(10, '读取本地缓存...');
      await new Promise(resolve => setTimeout(resolve, 200));
      updateProgress(20, '缓存读取完成');

      updateProgress(25, '检查 WBI 密钥...');
      const wbiNeedsRefresh = await checkWbiNeedsRefresh();

      if (wbiNeedsRefresh) {
        updateProgress(35, '刷新 WBI 密钥...');
        const wbiSuccess = await refreshWbiKey();

        if (!wbiSuccess) {
          console.log('[Splash] WBI refresh failed, entering offline mode');
          setIsOfflineMode(true);
          setOffline(true);
          setOfflineMode(true);
          updateProgress(100, '离线模式');
          await new Promise(resolve => setTimeout(resolve, 500));
          setInitialized(true);
          markInitialized();
          navigateToMain();
          return;
        }
      }
      updateProgress(50, 'WBI 密钥就绪');

      updateProgress(55, '检查登录状态...');
      const cookieResult = await performCookieRefresh();
      console.log('[Splash] Cookie refresh result:', cookieResult);

      switch (cookieResult) {
        case 'network_error':
          console.log('[Splash] Network error, entering offline mode');
          setIsOfflineMode(true);
          setOffline(true);
          setOfflineMode(true);
          updateProgress(100, '离线模式');
          break;

        case 'refresh_failed':
          console.log('[Splash] Cookie refresh failed, trying existing login state...');
          setOffline(false);
          setOfflineMode(false);
          updateProgress(75, '刷新失败，尝试读取登录态...');
          try {
            const userInfo = await checkLogin();
            console.log('[Splash] User info fetched after refresh_failed:', JSON.stringify(userInfo));
            if (userInfo?.isLogin) {
              setAuthInfo({
                isLogin: true,
                uname: userInfo.uname,
                mid: userInfo.mid,
                face: userInfo.face,
              });
              updateProgress(80, '登录有效');
            } else {
              setAuthInfo({ isLogin: false });
              updateProgress(80, '未登录');
            }
          } catch (e) {
            console.warn('[Splash] Failed to fetch user info after refresh_failed:', e);
            setAuthInfo({ isLogin: false });
            updateProgress(80, '未登录');
          }
          break;

        case 'not_logged_in':
          console.log('[Splash] Not logged in');
          setOffline(false);
          setOfflineMode(false);
          setAuthInfo({ isLogin: false });
          updateProgress(80, '未登录');
          break;

        case 'not_needed':
        case 'success':
          console.log('[Splash] Login valid, fetching user info...');
          setOffline(false);
          setOfflineMode(false);
          updateProgress(75, '获取用户信息...');
          try {
            const userInfo = await checkLogin();
            console.log('[Splash] User info fetched:', JSON.stringify(userInfo));
            setAuthInfo({
              isLogin: !!userInfo.isLogin,
              uname: userInfo.uname,
              mid: userInfo.mid,
              face: userInfo.face,
            });
            updateProgress(80, '登录有效');
          } catch (e) {
            console.warn('[Splash] Failed to fetch user info:', e);
            setAuthInfo({ isLogin: true });
            updateProgress(80, '登录有效');
          }
          break;
      }

      updateProgress(90, '初始化完成');
      await new Promise(resolve => setTimeout(resolve, 300));
      updateProgress(100, '准备就绪');

      await new Promise(resolve => setTimeout(resolve, 500));

      console.log('[Splash] Starting preload, offline:', isOfflineMode);
      await preloadAll(isOfflineMode);
      console.log('[Splash] Preload done, navigating to main...');

      setInitialized(true);
      markInitialized();
      navigateToMain();

    } catch (error) {
      console.error('[Splash] Initialization error:', error);
      setIsOfflineMode(true);
      setOffline(true);
      setOfflineMode(true);
      updateProgress(100, '初始化失败');
      await new Promise(resolve => setTimeout(resolve, 800));
      setInitialized(true);
      markInitialized();
      navigateToMain();
    }
  }, [updateProgress, setOffline, setOfflineMode, setAuthInfo, setInitialized, markInitialized, navigateToMain]);

  useEffect(() => {
    animation.value = withTiming(1, {
      duration: 3500,
      easing: Easing.bezier(0.42, 0, 0.58, 1),
    });

    textOpacity.value = withDelay(200, withTiming(1, { duration: 300 }));

    const timer = setTimeout(() => {
      runInitialization();
    }, 600);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View style={[styles.container, containerAnimatedStyle]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.svgContainer}>
        <Svg width="280" height="100" viewBox="110 140 185 70">
          <Path
            d={LOGO_PATH}
            fill="none"
            stroke={COLORS.progressBg}
            strokeWidth="2.5"
          />
          <AnimatedPath
            d={LOGO_PATH}
            fill="none"
            strokeWidth="2.5"
            strokeDasharray={PATH_LENGTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={animatedProps}
          />
        </Svg>
        <Animated.Text style={[styles.statusText, textAnimatedStyle]}>
          {statusText}
        </Animated.Text>
      </View>

      <Animated.View style={[styles.footer, textAnimatedStyle]}>
        <Text style={styles.versionLabel}>版本</Text>
        <Text style={styles.versionNumber}>1.0.0</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  svgContainer: {
    alignItems: 'center',
  },
  statusText: {
    marginTop: 24,
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  footer: {
    position: 'absolute',
    bottom: 60,
    alignItems: 'center',
  },
  versionLabel: {
    color: '#444',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  versionNumber: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
  },
});

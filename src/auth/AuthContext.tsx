import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { checkLogin, clearAllCredentials, performCookieRefresh } from '../api/bilibili';

export interface AuthInfo {
  isLogin: boolean;
  uname?: string;
  mid?: number;
  face?: string;
}

interface AuthContextValue {
  /** 登录信息，null 表示正在加载中 */
  authInfo: AuthInfo | null;
  /** 是否正在检查登录状态 */
  checking: boolean;
  /** 是否已完成首次检查 */
  initialized: boolean;
  /** 是否处于离线模式 */
  offline: boolean;
  /** 手动刷新登录状态（在线时调用） */
  refreshAuth: () => Promise<AuthInfo>;
  /** 退出登录 */
  logout: () => Promise<void>;
  /** 设置登录信息（登录成功后调用或从 SplashScreen 设置） */
  setAuthInfo: (info: AuthInfo) => void;
  /** 设置离线模式（从 SplashScreen 调用） */
  setOfflineMode: (offline: boolean) => void;
  /** 标记初始化完成（从 SplashScreen 调用） */
  markInitialized: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authInfo, setAuthInfoState] = useState<AuthInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [offline, setOffline] = useState(false);
  const checkingRef = useRef(false);
  const lastAutoRefreshAtRef = useRef(0);

  const refreshAuth = useCallback(async (): Promise<AuthInfo> => {
    // 离线模式下不检查
    if (offline) {
      console.log('[AuthContext] Offline mode, skip refreshAuth');
      return authInfo || { isLogin: false };
    }

    // 防止重复检查
    if (checkingRef.current) {
      return authInfo || { isLogin: false };
    }

    checkingRef.current = true;
    setChecking(true);

    try {
      const nav = await checkLogin();
      console.log('[AuthContext] checkLogin result:', JSON.stringify(nav));
      const info: AuthInfo = {
        isLogin: !!nav.isLogin,
        uname: nav.uname,
        mid: nav.mid,
        face: nav.face,
      };
      console.log('[AuthContext] Setting authInfo:', JSON.stringify(info));
      setAuthInfoState(info);
      return info;
    } catch (e) {
      console.warn('[AuthContext] checkLogin error:', e);
      const info: AuthInfo = { isLogin: false };
      setAuthInfoState(info);
      return info;
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, [authInfo, offline]);

  const logout = useCallback(async () => {
    try {
      await clearAllCredentials();
      setAuthInfoState({ isLogin: false });
      DeviceEventEmitter.emit('app/guestMode', { enabled: true });
      DeviceEventEmitter.emit('app/forceLoginState', { isLogin: false });
    } catch (e) {
      console.warn('[AuthContext] logout error:', e);
      throw e;
    }
  }, []);

  const setAuthInfo = useCallback((info: AuthInfo) => {
    setAuthInfoState((prev) => {
      // 退出登录时清空其余字段，避免残留旧头像/昵称
      if (!info.isLogin) return { isLogin: false };

      // 登录信息缺少部分字段时，保留已有数据（如 face）并覆盖最新值
      const merged = { ...(prev || {}), ...info, isLogin: true };
      return merged;
    });

    if (info.isLogin) {
      DeviceEventEmitter.emit('app/guestMode', { enabled: false });
    }
  }, []);

  const setOfflineMode = useCallback((offlineMode: boolean) => {
    setOffline(offlineMode);
    if (offlineMode) {
      // 离线模式下强制未登录
      setAuthInfoState({ isLogin: false });
    }
  }, []);

  const markInitialized = useCallback(() => {
    setInitialized(true);
  }, []);

  // 如果已登录但缺少头像信息，自动补拉一次 nav，避免 Sidebar 继续显示占位图
  const faceFetchAttempted = useRef(false);
  useEffect(() => {
    if (!authInfo?.isLogin) {
      faceFetchAttempted.current = false;
      return;
    }
    if (offline || checking || authInfo.face || faceFetchAttempted.current) return;

    faceFetchAttempted.current = true;
    refreshAuth().catch((e) => {
      console.warn('[AuthContext] face refresh failed:', e);
    });
  }, [authInfo?.isLogin, authInfo?.face, offline, checking, refreshAuth]);

  // 注意：不再在启动时自动检查登录状态
  // 初始化逻辑已移至 SplashScreen

  // 监听登录状态变化事件
  useEffect(() => {
    const subLogout = DeviceEventEmitter.addListener('auth/logout', () => {
      logout();
    });

    const subRefresh = DeviceEventEmitter.addListener('auth/refresh', () => {
      // 只在在线模式下刷新
      if (!offline) {
        refreshAuth();
      }
    });

    // 监听登录成功事件（来自登录页面）
    const subForceLogin = DeviceEventEmitter.addListener('app/forceLoginState', (data) => {
      // 登录成功后刷新用户信息
      if (data?.isLogin && !offline) {
        refreshAuth();
      }
    });

    // 监听离线模式切换
    const subOffline = DeviceEventEmitter.addListener('app/offlineMode', (data) => {
      setOfflineMode(!!data?.offline);
    });

    return () => {
      subLogout.remove();
      subRefresh.remove();
      subForceLogin.remove();
      subOffline.remove();
    };
  }, [logout, refreshAuth, offline, setOfflineMode]);

  // 自动保持登录态：在 App 回到前台时尝试刷新 Cookie（需要时才会真的刷新）
  useEffect(() => {
    if (!initialized) return;

    const AUTO_REFRESH_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6h

    const maybeAutoRefresh = async () => {
      if (offline) return;

      const now = Date.now();
      if (now - lastAutoRefreshAtRef.current < AUTO_REFRESH_MIN_INTERVAL_MS) return;
      lastAutoRefreshAtRef.current = now;

      try {
        const result = await performCookieRefresh();
        if (result === 'network_error') return;
        if (result === 'not_logged_in') {
          setAuthInfoState({ isLogin: false });
          return;
        }
        await refreshAuth();
      } catch (e) {
        // Keep existing authInfo; next resume will retry.
        console.warn('[AuthContext] auto refresh failed:', e);
      }
    };

    // Kick once after initialization as well (safe: guarded by interval + performCookieRefresh check).
    maybeAutoRefresh();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        maybeAutoRefresh();
      }
    });

    return () => {
      sub.remove();
    };
  }, [initialized, offline, refreshAuth]);

  return (
    <AuthContext.Provider
      value={{
        authInfo,
        checking,
        initialized,
        offline,
        refreshAuth,
        logout,
        setAuthInfo,
        setOfflineMode,
        markInitialized,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

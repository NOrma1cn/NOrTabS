import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, DeviceEventEmitter, Platform, NativeModules } from 'react-native';
import { colors } from '../theme/colors';
import { checkLogin } from '../api/bilibili';
import { WebView } from 'react-native-webview';

export default function AccountHome() {
  const [authInfo, setAuthInfo] = useState<{ isLogin: boolean; uname?: string; mid?: number } | null>(null);
  const [logoutDone, setLogoutDone] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [webClear, setWebClear] = useState<'idle' | 'csrf' | 'clearing' | 'done'>('idle');
  const [clearTick, setClearTick] = useState(0);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);

  const serverLogout = useCallback(async (csrf?: string) => {
    try {
      const headers: any = { Referer: 'https://www.bilibili.com', 'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0' };
      if (csrf) {
        const body = new URLSearchParams({ biliCSRF: csrf });
        const r = await fetch('https://passport.bilibili.com/x/passport-login/web/logout', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
          credentials: 'include',
          body,
        });
        const j = await r.json().catch(() => ({} as any));
        if (j && (j.code === 0 || j.status === true || j?.data?.status === true)) return true;
      }
      await fetch('https://passport.bilibili.com/login/exit/v2?gourl=https%3A%2F%2Fwww.bilibili.com', { credentials: 'include', headers });
      await fetch('https://passport.bilibili.com/login/exit?go_url=https%3A%2F%2Fwww.bilibili.com', { credentials: 'include', headers });
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleCheckAuth = useCallback(async () => {
    try {
      const nav = await checkLogin();
      setAuthInfo(nav);
    } catch (e) {
      setAuthInfo({ isLogin: false });
    }
  }, []);

  const prettyAuth = useMemo(() => {
    if (!authInfo) return '未查询';
    return JSON.stringify(authInfo, null, 2);
  }, [authInfo]);

  const doLogout = useCallback(async () => {
    setLoggingOut(true);
    setLogoutDone(null);
    try {
      setWebClear('csrf');
      setClearTick((n) => n + 1);
      return;
    } catch {
      setLogoutDone('退出请求失败');
    } finally {
      if (webClear === 'idle') setLoggingOut(false);
    }
  }, [webClear]);

  React.useEffect(() => {
    let timer: any;
    if (webClear === 'clearing') {
      timer = setTimeout(() => {
        if (webClear === 'clearing') {
          setWebClear('done');
        }
      }, 6000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [webClear, clearTick]);

  React.useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (webClear === 'done') {
        if (cancelled) return;
        setLogoutDone('已退出（服务器已清除会话），可重新登录');
        setLoggingOut(false);
        setWebClear('idle');
        return;
      }
      if (webClear === 'csrf') {
        return; // 等待 WebView 回传 CSRF
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [webClear]);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>我的主页</Text>
        <Text style={styles.subtitle}>欢迎回来！这里是用户页的第一个选项。</Text>

        <View style={styles.actionsRow}>
          <Pressable style={styles.actionBtn} onPress={handleCheckAuth}>
            <Text style={styles.actionText}>查看鉴权信息</Text>
          </Pressable>
          <Pressable style={[styles.actionBtn, styles.dangerBtn]} onPress={doLogout} disabled={loggingOut}>
            {loggingOut ? (
              <View style={styles.rowCenter}> 
                <ActivityIndicator size="small" color="#000" />
                <Text style={[styles.actionTextDark, { marginLeft: 8 }]}>正在退出…</Text>
              </View>
            ) : (
              <Text style={styles.actionTextDark}>退出登录</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            style={[styles.actionBtn, { backgroundColor: '#222' }]}
            onPress={() => {
              DeviceEventEmitter.emit('app/guestMode', { enabled: true });
              setLogoutDone('已切换为本地访客模式');
            }}
          >
            <Text style={styles.actionText}>强制本地退出（访客模式）</Text>
          </Pressable>
          <Pressable
            style={[styles.actionBtn]}
            onPress={() => {
              DeviceEventEmitter.emit('app/guestMode', { enabled: false });
              setLogoutDone('已恢复会话检测');
            }}
          >
            <Text style={styles.actionText}>恢复会话检测</Text>
          </Pressable>
        </View>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>鉴权信息</Text>
          <Text style={styles.mono}>{prettyAuth}</Text>
        </View>

        {!!logoutDone && <Text style={styles.hint}>退出结果：{logoutDone}</Text>}
      </ScrollView>
      {webClear !== 'idle' && (
        <WebView
          source={{ uri: 'https://www.bilibili.com' }}
          javaScriptEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          injectedJavaScript={`(() => {
            try {
              const phase = '${webClear}';
              if (phase === 'csrf') {
                var m = document.cookie.match(/(?:^|;\s*)bili_jct=([^;]+)/);
                var token = m ? decodeURIComponent(m[1]) : '';
                window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'csrf', token }));
                return;
              }
              if (phase === 'clearing') {
                const names = ['SESSDATA','bili_jct','DedeUserID','DedeUserID__ckMd5','sid'];
                names.forEach(n => {
                  document.cookie = n+'=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.bilibili.com';
                  document.cookie = n+'=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
                });
                setTimeout(() => { window.location.href='https://passport.bilibili.com/login/exit?go_url=https%3A%2F%2Fwww.bilibili.com'; }, 150);
                setTimeout(() => { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clear_done' })); }, 1200);
                return;
              }
            } catch (e) {
              window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clear_done' }));
            }
          })();`}
          onMessage={async (e) => {
            try {
              const data = JSON.parse(e?.nativeEvent?.data || '{}');
              if (data?.type === 'csrf') {
                const tok = (data?.token || '').trim();
                setCsrfToken(tok || null);
                await serverLogout(tok || undefined);
                (require('react-native') as typeof import('react-native')).DeviceEventEmitter.emit('app/guestMode', { enabled: true });
                setWebClear('clearing');
                setClearTick((n) => n + 1);
                return;
              }
              if (data?.type === 'clear_done') {
                setWebClear('done');
                return;
              }
            } catch {
              setWebClear('done');
            }
          }}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0.01, left: -100, top: -100 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 24,
  },
  actionsRow: {
    flexDirection: 'row',
    columnGap: 12,
    marginTop: 16,
    marginBottom: 16,
  },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  dangerBtn: {
    backgroundColor: '#FF6B6B',
    borderColor: '#FF6B6B',
  },
  actionText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  actionTextDark: {
    fontSize: 14,
    color: '#000',
    fontWeight: '600',
  },
  block: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 12,
  },
  blockTitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  mono: {
    fontFamily: 'Courier',
    color: colors.textPrimary,
  },
  hint: {
    marginTop: 10,
    color: colors.textSecondary,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
});

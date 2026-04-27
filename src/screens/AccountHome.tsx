import React, { useCallback, useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import { getString, Keys } from '../config/storage';
import { WebView } from 'react-native-webview';
import { colors } from '../theme/colors';
import { fetchUserNav, clearCookieCache, type NavData } from '../api/bilibili';
import SmartImage from '@components/SmartImage';
import { isGuestMode } from '../auth/session';
import { useAuth } from '../auth/AuthContext';

type LoadingState = 'idle' | 'loading' | 'error';

interface CookieDetails {
  SESSDATA?: string;
  bili_jct?: string;
  DedeUserID?: string;
  DedeUserID__ckMd5?: string;
  buvid3?: string;
  buvid4?: string;
  b_nut?: string;
  _uuid?: string;
  b_lsid?: string;
  buvid_fp?: string;
  raw?: string;
}

interface WbiInfo {
  mixinKey?: string;
  imgKey?: string;
  subKey?: string;
}

let cachedNav: NavData | null = null;

export default function AccountHome() {
  const { logout, authInfo } = useAuth();
  const [nav, setNav] = useState<NavData | null>(cachedNav);
  const [loadState, setLoadState] = useState<LoadingState>('idle');
  const [logoutDone, setLogoutDone] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [cookieInfo, setCookieInfo] = useState<{ sess?: string; jct?: string }>({});
  const [cookieDetails, setCookieDetails] = useState<CookieDetails>({});
  const [wbiInfo, setWbiInfo] = useState<WbiInfo>({});
  const [showFullCookie, setShowFullCookie] = useState(false);
  const [guestModeState, setGuestModeState] = useState(isGuestMode());
  const [clearingCookies, setClearingCookies] = useState(false);
  const webViewRef = useRef<WebView>(null);

  const loadNav = useCallback(async (force = false) => {
    setLogoutDone(null);
    setGuestModeState(isGuestMode());
    if (!force && cachedNav) {
      setNav(cachedNav);
      return;
    }
    setLoadState('loading');
    try {
      const res = await fetchUserNav();
      cachedNav = res.data;
      setNav(res.data);
      setLoadState('idle');
      // 保存 WBI 信息
      setWbiInfo({
        mixinKey: res.mixinKey,
        imgKey: res.imgKey,
        subKey: res.subKey,
      });

      // 从 MMKV 获取 Cookie
      let cookieMap: Record<string, string> = {};
      let rawCookie = '';

      try {
        const stored = getString(Keys.cookies);
        if (stored) {
          rawCookie = stored;
          stored.split(';').forEach((kv: string) => {
            const [k, ...rest] = kv.split('=');
            if (k.trim()) cookieMap[k.trim()] = rest.join('=');
          });
        }
      } catch {}

      setCookieInfo({ sess: cookieMap['SESSDATA'], jct: cookieMap['bili_jct'] });
      setCookieDetails({
        SESSDATA: cookieMap['SESSDATA'],
        bili_jct: cookieMap['bili_jct'],
        DedeUserID: cookieMap['DedeUserID'],
        DedeUserID__ckMd5: cookieMap['DedeUserID__ckMd5'],
        buvid3: cookieMap['buvid3'],
        buvid4: cookieMap['buvid4'],
        b_nut: cookieMap['b_nut'],
        _uuid: cookieMap['_uuid'],
        b_lsid: cookieMap['b_lsid'],
        buvid_fp: cookieMap['buvid_fp'],
        raw: rawCookie,
      });
    } catch (e) {
      setLoadState('error');
    }
  }, []);

  const doLogout = useCallback(async () => {
    setLoggingOut(true);
    setLogoutDone(null);
    try {
      // 1) 统一走全局 AuthContext.logout，确保 cookies + refresh_token 等凭证都被清理
      await logout();

      // 2) 清空本页的本地缓存，避免 UI 残留旧头像/昵称
      setCookieInfo({});
      setCookieDetails({});
      setWbiInfo({});
      cachedNav = null;
      setNav(null);

      // 3) 清空 API 层 Cookie 内存缓存（双保险）
      clearCookieCache();

      // 4) 使用 WebView 清除原生 Cookie（如 WebView 内曾登陆过）
      setClearingCookies(true);

    } catch (e: any) {
      setLogoutDone(`退出失败: ${e?.message || e}`);
      setLoggingOut(false);
    }
  }, []);

  // WebView 清除 Cookie 完成后的回调
  const handleCookieClearMessage = useCallback((event: any) => {
    try {
      const data = JSON.parse(event?.nativeEvent?.data || '{}');
      if (data.type === 'cookies_cleared') {
        // 清除状态
        setCookieInfo({});
        setCookieDetails({});
        setWbiInfo({});
        cachedNav = null;
        setNav(null);
        clearCookieCache();

        // 通知应用进入访客模式
        DeviceEventEmitter.emit('app/guestMode', { enabled: true });
        DeviceEventEmitter.emit('app/forceLoginState', { isLogin: false });

        setLogoutDone('已退出登录，所有 Cookie 已清除');
        setLoggingOut(false);
        setClearingCookies(false);
      }
    } catch {
      setLogoutDone('Cookie 清除过程出错');
      setLoggingOut(false);
      setClearingCookies(false);
    }
  }, []);

  // 超时机制：如果 WebView 5秒内没有响应，强制完成退出
  useEffect(() => {
    if (!clearingCookies) return;

    const timeout = setTimeout(() => {
      if (clearingCookies) {
        // 清除状态
        setCookieInfo({});
        setCookieDetails({});
        setWbiInfo({});
        cachedNav = null;
        setNav(null);

        // 通知应用进入访客模式
        DeviceEventEmitter.emit('app/guestMode', { enabled: true });
        DeviceEventEmitter.emit('app/forceLoginState', { isLogin: false });

        setLogoutDone('已退出登录（超时完成）');
        setLoggingOut(false);
        setClearingCookies(false);
      }
    }, 5000);

    return () => clearTimeout(timeout);
  }, [clearingCookies]);

  useEffect(() => {
    loadNav(false);
  }, [loadNav]);

  // 如果在别处触发了退出登录，确保本页面不会残留旧昵称/头像
  useEffect(() => {
    if (authInfo?.isLogin) return;
    cachedNav = null;
    setNav(null);
    setCookieInfo({});
    setCookieDetails({});
    setWbiInfo({});
  }, [authInfo?.isLogin]);

  const isLogin = !!nav?.isLogin;
  const level = nav?.level_info?.current_level ?? 0;
  const vipLabel = nav?.vip_label?.text || nav?.vip?.label?.text;
  const vipColor = nav?.vip_nickname_color || nav?.vip?.nickname_color || '#FB7299';
  const vipDueDate = nav?.vipDueDate ? new Date(nav.vipDueDate).toLocaleDateString() : undefined;
  const isAnnualVip = nav?.vip?.type === 2 || nav?.vipType === 2;
  const expCurrent = nav?.level_info?.current_exp ?? 0;
  const expNextRaw = nav?.level_info?.next_exp;
  const expNext = typeof expNextRaw === 'number' ? expNextRaw : 0;
  const expNeeded = Math.max(0, expNext - expCurrent);
  const sessMasked = cookieInfo.sess ? `${cookieInfo.sess.slice(0, 6)}...${cookieInfo.sess.slice(-4)}` : '未获取';
  const jctMasked = cookieInfo.jct ? `${cookieInfo.jct.slice(0, 4)}***` : '未获取';

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.avatarWrap}>
            <SmartImage uri={nav?.face} variant="avatar" style={styles.avatar} />
          </View>
          <View style={styles.headerMeta}>
            <Text style={styles.title}>
              {isLogin ? nav?.uname || '已登录用户' : '未登录'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {isLogin ? `UID ${nav?.mid ?? '--'}` : '请登录以查看个人中心'}
            </Text>
            {isLogin && (
              <View style={styles.tagRow}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>Lv.{level}</Text>
                </View>
                {!!vipLabel && (
                  <View style={[styles.tag, { backgroundColor: 'rgba(251,114,153,0.18)', borderColor: vipColor }]}>
                    <Text style={[styles.tagText, { color: vipColor }]}>{vipLabel}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
          <Pressable style={styles.refreshBtn} onPress={() => loadNav(true)}>
            {loadState === 'loading' ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <Text style={styles.refreshText}>刷新</Text>
            )}
          </Pressable>
        </View>

        {isLogin ? (
          <View style={styles.cardsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>硬币</Text>
              <Text style={styles.statValue}>{nav?.money ?? '--'}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>B币</Text>
              <Text style={styles.statValue}>{nav?.wallet?.bcoin_balance ?? '--'}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>经验</Text>
              <Text style={styles.statValue}>
                {nav?.level_info?.current_exp ?? '--'} / {nav?.level_info?.next_exp ?? '--'}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>当前未登录</Text>
            <Text style={styles.subtitle}>请在侧边栏点击头像或登录按钮完成登录。</Text>
          </View>
        )}

        <View style={styles.block}>
          <Text style={styles.blockTitle}>会话工具</Text>
          <Text style={styles.subtitle}>管理 Cookie 与会话状态。</Text>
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
          <Pressable
            style={[styles.actionBtn, { backgroundColor: '#4e9cff' }]}
            onPress={async () => {
              // 重新从 MMKV 读取 Cookie
              try {
                const stored = getString(Keys.cookies);
                if (stored) {
                  const map: Record<string, string> = {};
                  stored.split(';').forEach((kv: string) => {
                    const [k, ...rest] = kv.split('=');
                    if (k.trim()) map[k.trim()] = rest.join('=');
                  });
                  setCookieInfo({ sess: map['SESSDATA'], jct: map['bili_jct'] });
                  setCookieDetails({
                    SESSDATA: map['SESSDATA'],
                    bili_jct: map['bili_jct'],
                    DedeUserID: map['DedeUserID'],
                    DedeUserID__ckMd5: map['DedeUserID__ckMd5'],
                    buvid3: map['buvid3'],
                    buvid4: map['buvid4'],
                    b_nut: map['b_nut'],
                    _uuid: map['_uuid'],
                    b_lsid: map['b_lsid'],
                    buvid_fp: map['buvid_fp'],
                    raw: stored,
                  });
                  const count = Object.keys(map).length;
                  setLogoutDone(`已刷新 Cookie 显示 (${count} 个)`);
                } else {
                  setCookieInfo({});
                  setCookieDetails({});
                  setLogoutDone('MMKV 中没有 Cookie');
                }
              } catch (e: any) {
                setLogoutDone(`读取失败: ${e?.message || e}`);
              }
            }}
          >
            <Text style={styles.actionTextDark}>刷新 Cookie</Text>
          </Pressable>
        </View>

        {!!logoutDone && <Text style={styles.hint}>退出结果：{logoutDone}</Text>}

        {/* 调试信息区块 */}
        <View style={styles.debugSection}>
          <Text style={styles.sectionTitle}>🔧 调试信息</Text>

          {/* 会话状态 */}
          <View style={styles.debugCard}>
            <Text style={styles.debugCardTitle}>会话状态</Text>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>登录状态:</Text>
              <Text style={[styles.debugValue, { color: isLogin ? '#4CAF50' : '#FF5722' }]}>
                {isLogin ? '已登录' : '未登录'}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>访客模式:</Text>
              <Text style={[styles.debugValue, { color: guestModeState ? '#FF9800' : '#4CAF50' }]}>
                {guestModeState ? '是' : '否'}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>UID:</Text>
              <Text style={styles.debugValue}>{nav?.mid ?? '无'}</Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>用户名:</Text>
              <Text style={styles.debugValue}>{nav?.uname ?? '无'}</Text>
            </View>
          </View>

          {/* Cookie 信息 */}
          <View style={styles.debugCard}>
            <View style={styles.debugCardHeader}>
              <Text style={styles.debugCardTitle}>Cookie 信息</Text>
              <Pressable onPress={() => setShowFullCookie(!showFullCookie)}>
                <Text style={styles.toggleBtn}>{showFullCookie ? '隐藏完整' : '显示完整'}</Text>
              </Pressable>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>SESSDATA:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (cookieDetails.SESSDATA || '无')
                  : (cookieDetails.SESSDATA ? `${cookieDetails.SESSDATA.slice(0, 8)}...${cookieDetails.SESSDATA.slice(-6)}` : '无')}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>bili_jct (CSRF):</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (cookieDetails.bili_jct || '无')
                  : (cookieDetails.bili_jct ? `${cookieDetails.bili_jct.slice(0, 6)}...` : '无')}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>DedeUserID:</Text>
              <Text style={[styles.debugValue, styles.mono]}>{cookieDetails.DedeUserID || '无'}</Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>DedeUserID__ckMd5:</Text>
              <Text style={[styles.debugValue, styles.mono]}>{cookieDetails.DedeUserID__ckMd5 || '无'}</Text>
            </View>
            {showFullCookie && cookieDetails.raw && (
              <View style={styles.rawCookieBox}>
                <Text style={styles.debugLabel}>原始 Cookie:</Text>
                <Text style={[styles.debugValue, styles.mono, { fontSize: 10 }]} selectable>
                  {cookieDetails.raw}
                </Text>
              </View>
            )}
          </View>

          {/* 设备指纹 Cookie */}
          <View style={styles.debugCard}>
            <View style={styles.debugCardHeader}>
              <Text style={styles.debugCardTitle}>设备指纹 Cookie</Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>buvid3:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (cookieDetails.buvid3 || '无')
                  : (cookieDetails.buvid3 ? `${cookieDetails.buvid3.slice(0, 8)}...${cookieDetails.buvid3.slice(-4)}` : '无')}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>buvid4:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (cookieDetails.buvid4 || '无')
                  : (cookieDetails.buvid4 ? `${cookieDetails.buvid4.slice(0, 8)}...${cookieDetails.buvid4.slice(-4)}` : '无')}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>b_nut:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {cookieDetails.b_nut || '无'}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>_uuid:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (cookieDetails._uuid || '无')
                  : (cookieDetails._uuid ? `${cookieDetails._uuid.slice(0, 8)}...` : '无')}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>b_lsid:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {cookieDetails.b_lsid || '无'}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>buvid_fp:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (cookieDetails.buvid_fp || '无')
                  : (cookieDetails.buvid_fp ? `${cookieDetails.buvid_fp.slice(0, 8)}...${cookieDetails.buvid_fp.slice(-4)}` : '无')}
              </Text>
            </View>
          </View>

          {/* WBI 签名信息 */}
          <View style={styles.debugCard}>
            <Text style={styles.debugCardTitle}>WBI 签名信息</Text>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>imgKey:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {wbiInfo.imgKey || '无'}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>subKey:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {wbiInfo.subKey || '无'}
              </Text>
            </View>
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>mixinKey:</Text>
              <Text style={[styles.debugValue, styles.mono]} numberOfLines={1}>
                {showFullCookie
                  ? (wbiInfo.mixinKey || '无')
                  : (wbiInfo.mixinKey ? `${wbiInfo.mixinKey.slice(0, 8)}...` : '无')}
              </Text>
            </View>
          </View>

          {/* VIP 信息 */}
          {isLogin && (
            <View style={styles.debugCard}>
              <Text style={styles.debugCardTitle}>VIP 信息</Text>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>VIP 状态:</Text>
                <Text style={styles.debugValue}>{nav?.vipStatus ?? nav?.vip?.status ?? '无'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>VIP 类型:</Text>
                <Text style={styles.debugValue}>
                  {nav?.vipType ?? nav?.vip?.type ?? '无'}
                  {(nav?.vipType === 2 || nav?.vip?.type === 2) ? ' (年度大会员)' :
                   (nav?.vipType === 1 || nav?.vip?.type === 1) ? ' (月度大会员)' : ''}
                </Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>VIP 标签:</Text>
                <Text style={styles.debugValue}>{vipLabel || '无'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>到期时间:</Text>
                <Text style={styles.debugValue}>{vipDueDate || '无'}</Text>
              </View>
            </View>
          )}

          {/* 账户详情 */}
          {isLogin && (
            <View style={styles.debugCard}>
              <Text style={styles.debugCardTitle}>账户详情</Text>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>硬币:</Text>
                <Text style={styles.debugValue}>{nav?.money ?? '无'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>B币:</Text>
                <Text style={styles.debugValue}>{nav?.wallet?.bcoin_balance ?? '无'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>节操值:</Text>
                <Text style={styles.debugValue}>{nav?.moral ?? '无'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>等级:</Text>
                <Text style={styles.debugValue}>Lv.{level}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>当前经验:</Text>
                <Text style={styles.debugValue}>{expCurrent}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>升级所需:</Text>
                <Text style={styles.debugValue}>{expNeeded} (下一级: {expNext})</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>邮箱验证:</Text>
                <Text style={styles.debugValue}>{nav?.email_verified ? '是' : '否'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>手机验证:</Text>
                <Text style={styles.debugValue}>{nav?.mobile_verified ? '是' : '否'}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>硬核会员:</Text>
                <Text style={styles.debugValue}>{nav?.is_senior_member ? '是' : '否'}</Text>
              </View>
            </View>
          )}

          {/* 原始 NavData */}
          {isLogin && showFullCookie && (
            <View style={styles.debugCard}>
              <Text style={styles.debugCardTitle}>原始 NavData (JSON)</Text>
              <ScrollView horizontal style={{ maxHeight: 200 }}>
                <Text style={[styles.debugValue, styles.mono, { fontSize: 9 }]} selectable>
                  {JSON.stringify(nav, null, 2)}
                </Text>
              </ScrollView>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 用于清除原生 Cookie 的隐藏 WebView - 必须访问真实域名 */}
      {clearingCookies && (
        <WebView
          ref={webViewRef}
          source={{ uri: 'https://www.bilibili.com/favicon.ico' }}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -1000 }}
          javaScriptEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          onMessage={handleCookieClearMessage}
          onLoadEnd={() => {
            // 页面加载后清除 Cookie
            webViewRef.current?.injectJavaScript(`
              (function() {
                try {
                  // 获取所有 cookie 名称并清除
                  var cookies = document.cookie.split(';');
                  for (var i = 0; i < cookies.length; i++) {
                    var cookie = cookies[i];
                    var eqPos = cookie.indexOf('=');
                    var name = eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();
                    if (name) {
                      // 尝试多种方式清除
                      document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
                      document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.bilibili.com';
                      document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=bilibili.com';
                    }
                  }
                  // 特别清除关键 Cookie
                  var keys = ['SESSDATA', 'bili_jct', 'DedeUserID', 'DedeUserID__ckMd5'];
                  keys.forEach(function(name) {
                    document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
                    document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.bilibili.com';
                  });
                } catch(e) {}

                setTimeout(function() {
                  window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'cookies_cleared' }));
                }, 300);
              })();
              true;
            `);
          }}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarWrap: {
    width: 72,
    height: 72,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginRight: 16,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  headerMeta: {
    flex: 1,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
  },
  tagText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  refreshBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000',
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
  cardsRow: {
    flexDirection: 'row',
    columnGap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 12,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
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
  // 调试信息样式
  debugSection: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  debugCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 12,
    marginBottom: 12,
  },
  debugCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  debugCardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  debugRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  debugLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  debugValue: {
    fontSize: 12,
    color: colors.textPrimary,
    flex: 2,
    textAlign: 'right',
  },
  toggleBtn: {
    fontSize: 12,
    color: '#4e9cff',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rawCookieBox: {
    marginTop: 8,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 6,
  },
});

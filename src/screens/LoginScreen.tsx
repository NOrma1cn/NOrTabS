import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable, Image } from 'react-native';
import { colors } from '../theme/colors';
import { generateQrLogin, pollQrLoginStatus, type QrLoginStatus } from '../api/bilibili';

export default function LoginScreen() {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrcodeKey, setQrcodeKey] = useState<string | null>(null);
  const [status, setStatus] = useState<QrLoginStatus | 'idle' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const pollingRef = useRef<any>(null);

  const clearPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  const startPolling = (key: string) => {
    clearPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const s = await pollQrLoginStatus(key);
        setStatus(s);
        if (s === 'expired' || s === 'confirmed') {
          clearPolling();
        }
      } catch (e) {
        console.warn('QR poll error', e);
        setStatus('error');
        clearPolling();
      }
    }, 2500);
  };

  const loadQr = async () => {
    clearPolling();
    setStatus('idle');
    setError(null);
    setQrUrl(null);
    setQrcodeKey(null);
    try {
      const { url, qrcodeKey: key } = await generateQrLogin();
      setQrUrl(url);
      setQrcodeKey(key);
      setStatus('not_scanned');
      startPolling(key);
    } catch (e: any) {
      console.warn('QR generate error', e);
      setError(e?.message ?? '生成二维码失败');
      setStatus('error');
    }
  };

  useEffect(() => {
    loadQr();
    return () => {
      clearPolling();
    };
  }, []);

  let statusText = '';
  if (status === 'idle') statusText = '正在生成二维码…';
  else if (status === 'not_scanned') statusText = '请使用手机扫码登录';
  else if (status === 'scanned') statusText = '已扫码，等待手机上确认';
  else if (status === 'expired') statusText = '二维码已过期，请点击下方刷新';
  else if (status === 'confirmed') statusText = '登录成功，后续请求将携带登录态 Cookie';
  else if (status === 'error') statusText = '请求出错，请稍后重试或刷新二维码';

  return (
    <View style={styles.root}>
      <View style={styles.leftPane}>
        {qrUrl ? (
          <View style={styles.qrBox}>
            <Image
              style={styles.qrImage}
              source={{
                uri: `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(qrUrl)}`,
              }}
            />
          </View>
        ) : (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        )}
      </View>
      <View style={styles.rightPane}>
        <Text style={styles.title}>B 站扫码登录</Text>
        <Text style={styles.subtitle}>请使用已登录的 B 站手机 App 扫描左侧二维码完成登录。</Text>
        <View style={styles.statusBox}>
          <Text style={styles.statusText}>{statusText}</Text>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
        <Pressable style={styles.refreshButton} onPress={loadQr}>
          <Text style={styles.refreshText}>刷新二维码</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  leftPane: {
    flex: 3,
    borderRightWidth: 1,
    borderRightColor: colors.borderSoft,
  },
  rightPane: {
    flex: 2,
    paddingHorizontal: 32,
    paddingVertical: 32,
    justifyContent: 'center',
  },
  webview: {
    flex: 1,
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrImage: {
    width: 320,
    height: 320,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  statusBox: {
    paddingVertical: 12,
  },
  statusText: {
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 12,
    color: '#ff6b6b',
  },
  refreshButton: {
    marginTop: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.accent,
    alignSelf: 'flex-start',
  },
  refreshText: {
    fontSize: 14,
    color: '#000',
    fontWeight: '600',
  },
});

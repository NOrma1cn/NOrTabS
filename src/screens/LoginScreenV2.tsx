import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// Force Bundle Update
import {
  ActivityIndicator,
  DeviceEventEmitter,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { CommonActions, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { BackdropBlur, Canvas, Rect, Shader, Skia } from '@shopify/react-native-skia';

import { colors } from '../theme/colors';
import { SkiaStylizedQr } from '../components/SkiaStylizedQr';
import { Keys, getString, setString } from '../config/storage';
import {
  checkLogin,
  clearCookieCache,
  generateQrLogin,
  pollQrLoginStatusWithUrl,
  saveRefreshToken,
  type QrLoginStatus,
} from '../api/bilibili';
import type { RootStackParamList } from '../navigation/RootNavigator';

// --- Constants & Types ---
type StatusPhase = 'idle' | 'loading' | 'expired' | 'confirming' | 'success' | 'error';
type UserInfo = { uname?: string; face?: string };

const THEME = {
  primary: '#FB7299', // Pink
  secondary: '#00AEEC', // Blue
  bg: '#0a0a0a',
  surface: 'rgba(255, 255, 255, 0.03)',
  surfaceBorder: 'rgba(255, 255, 255, 0.08)',
  text: '#ffffff',
  textDim: 'rgba(255, 255, 255, 0.85)',
};

const QR_TTL_SECONDS = 180;

// --- Shader Source (SkSL) ---
// Two-color flowing gradient (domain-warped fbm)
// Ported & Optimized from MusicPlayerScreen.kt (AGSL -> SkSL)
const FLOW_SHADER_SOURCE = `
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_distortion;
uniform vec3 u_color1;
uniform vec3 u_color2;
uniform vec3 u_color3;
uniform vec3 u_color4;

vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m *= m; m *= m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
}

vec4 main(vec2 fragCoord) {
    vec2 uv = fragCoord / u_resolution.xy;
    float aspect = u_resolution.x / u_resolution.y;
    vec2 p = uv - 0.5;
    p.x *= aspect;

    // Slow down factor (adjusted for shaderTime scale)
    float time = u_time * 0.001;

    // Slow space rotation
    float angle = time * 0.2;
    float s = sin(angle);
    float c = cos(angle);
    vec2 p_rot = vec2(p.x * c - p.y * s, p.x * s + p.y * c);

    // Noise sampling
    float scale = 0.25;
    float n1 = snoise(p_rot * scale + time * 0.4);
    float n2 = snoise(p_rot * (scale * 1.2) - time * 0.3 + 15.0);
    
    vec2 distort = vec2(n1, n2) * (u_distortion * 2.8);
    vec2 p_warped = p_rot + distort;

    // Smooth mixing
    float w1 = sin(p_warped.x * 1.2 + n1 + time) * 0.5 + 0.5;
    float w2 = cos(p_warped.y * 1.2 + n2 - time * 0.6) * 0.5 + 0.5;
    
    vec3 cA = mix(u_color1, u_color2, w1);
    vec3 cB = mix(u_color3, u_color4, 1.0 - w1);
    vec3 finalColor = mix(cA, cB, w2);
    
    // Global softening
    float n3 = snoise(p * 0.08 + time * 0.1);
    finalColor = mix(finalColor, u_color1 * 0.85, n3 * 0.12);

    finalColor += vec3(0.02);
    
    float centerGlow = 1.0 - length(p * 0.9);
    finalColor += u_color2 * max(centerGlow, 0.0) * 0.07;

    return vec4(finalColor, 1.0);
}
`;

const skiaShader = Skia.RuntimeEffect.Make(FLOW_SHADER_SOURCE);

function formatCountdown(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function mergeCookieString(prev: string | undefined, patch: Record<string, string | undefined>): string {
  const map: Record<string, string> = {};
  (prev || '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((kv) => {
      const idx = kv.indexOf('=');
      if (idx <= 0) return;
      const k = kv.slice(0, idx).trim();
      const v = kv.slice(idx + 1).trim();
      if (k) map[k] = v;
    });

  Object.entries(patch).forEach(([k, v]) => {
    if (!k || !v) return;
    map[k] = v;
  });

  return Object.entries(map)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

const CornerMarkers: React.FC = () => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View style={[styles.corner, styles.cornerTL]} />
    <View style={[styles.corner, styles.cornerTR]} />
    <View style={[styles.corner, styles.cornerBL]} />
    <View style={[styles.corner, styles.cornerBR]} />
  </View>
);

export default function LoginScreenV2() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, keyof RootStackParamList>>();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 1000;

  const [phase, setPhase] = useState<StatusPhase>('loading');
  const [apiStatus, setApiStatus] = useState<QrLoginStatus>('not_scanned');
  const [error, setError] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | undefined>(undefined);
  const [secondsLeft, setSecondsLeft] = useState(QR_TTL_SECONDS);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [qrSize, setQrSize] = useState(220);

  const qrcodeKeyRef = useRef<string | null>(null);
  const pollingRef = useRef(false);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // --- Animation Values ---
  const shaderTime = useSharedValue(0);
  const qrOpacity = useSharedValue(0);
  const scanLinePos = useSharedValue(0);
  const successScale = useSharedValue(0.8);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    pollingRef.current = false;
  }, []);

  const stopScanAnim = useCallback(() => {
    cancelAnimation(scanLinePos);
    scanLinePos.value = 0;
  }, [scanLinePos]);

  const handleLoginSuccess = useCallback(async (cookies: { [k: string]: string | undefined } | undefined) => {
    const patch = {
      SESSDATA: cookies?.SESSDATA,
      bili_jct: cookies?.bili_jct,
      DedeUserID: cookies?.DedeUserID,
      DedeUserID__ckMd5: cookies?.DedeUserID__ckMd5,
    };

    const prev = getString(Keys.cookies);
    const next = mergeCookieString(prev, patch);
    if (next) {
      setString(Keys.cookies, next);
      clearCookieCache();
    }

    const refreshToken = cookies?.refresh_token;
    if (refreshToken) {
      await saveRefreshToken(refreshToken);
    }

    const nav = await checkLogin();
    if (!nav?.isLogin) {
      throw new Error('登录校验失败');
    }

    setUserInfo({ uname: nav.uname, face: nav.face });
  }, []);

  const loadQr = useCallback(async () => {
    stopPolling();
    stopScanAnim();
    setError(null);
    setUserInfo(null);
    setApiStatus('not_scanned');
    setPhase('loading');
    setSecondsLeft(QR_TTL_SECONDS);
    qrcodeKeyRef.current = null;
    qrOpacity.value = 0;
    setQrUrl(undefined);

    try {
      const { url, qrcodeKey } = await generateQrLogin();
      qrcodeKeyRef.current = qrcodeKey;
      setQrUrl(url);
      setSecondsLeft(QR_TTL_SECONDS);
      setPhase('idle');
      setApiStatus('not_scanned');

      // Countdown
      countdownTimerRef.current = setInterval(() => {
        setSecondsLeft((prev) => prev - 1);
      }, 1000);

      // Polling
      pollTimerRef.current = setInterval(async () => {
        const key = qrcodeKeyRef.current;
        if (!key) return;
        if (pollingRef.current) return;
        pollingRef.current = true;
        try {
          const res = await pollQrLoginStatusWithUrl(key);
          setApiStatus(res.status);
          if (res.status === 'expired') {
            stopPolling();
            stopScanAnim();
            setPhase('expired');
            return;
          }
          if (res.status === 'confirmed') {
            stopPolling();
            stopScanAnim();
            setPhase('confirming');
            successScale.value = withSequence(withSpring(1.0), withDelay(600, withSpring(0.95)));
            try {
              await handleLoginSuccess(res.cookies);
              // Notify AuthContext to refresh login state immediately (otherwise it only updates after app restart)
              DeviceEventEmitter.emit('app/forceLoginState', { isLogin: true });
              DeviceEventEmitter.emit('auth/refresh');
              setPhase('success');
              setTimeout(() => {
                if (navigation.canGoBack()) {
                  navigation.dispatch(CommonActions.goBack());
                } else {
                  navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Main' as any }] }));
                }
              }, 900);
            } catch (e: any) {
              setPhase('error');
              setError(String(e?.message || e || '登录失败'));
            }
            return;
          }
        } catch (e: any) {
          // 网络波动时不要立刻打断流程，先标记错误但保持二维码
          setError(String(e?.message || e || '网络错误'));
        } finally {
          pollingRef.current = false;
        }
      }, 2000);
    } catch (e: any) {
      setPhase('error');
      setError(String(e?.message || e || '获取二维码失败'));
    }
  }, [handleLoginSuccess, navigation, qrOpacity, stopPolling, stopScanAnim]);

  useEffect(() => {
    loadQr();
    return () => {
      stopPolling();
      stopScanAnim();
    };
  }, [loadQr, stopPolling, stopScanAnim]);

  // Shader Animation
  // Shader Animation
  useEffect(() => {
    // Run time essentially indefinitely (1 hour loop) to avoid jumps
    // Rate: 60000 / 3600000 = 0.0166 units/ms = 16.66 units/sec
    // Shader uses u_time * 0.001, so effectively 0.0166 units/sec internal time
    shaderTime.value = withRepeat(
        withTiming(60000, { duration: 3600000, easing: Easing.linear }), 
        -1, 
        false
    );
  }, [shaderTime]);

  // QR Fade In
  useEffect(() => {
    if (qrUrl) qrOpacity.value = withTiming(1, { duration: 500 });
  }, [qrOpacity, qrUrl]);

  // Scan Line Animation
  useEffect(() => {
    if (qrUrl && phase === 'idle') {
      scanLinePos.value = withRepeat(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }), -1, true);
    } else {
      stopScanAnim();
    }
  }, [phase, qrUrl, scanLinePos, stopScanAnim]);

  // Expire Check
  useEffect(() => {
    if (secondsLeft <= 0 && phase !== 'success' && phase !== 'confirming') {
      stopPolling(); stopScanAnim(); setPhase('expired'); setApiStatus('expired');
    }
  }, [phase, secondsLeft, stopPolling, stopScanAnim]);

  // --- Render Helpers ---
  const statusText = useMemo(() => {
    if (phase === 'loading') return '正在建立安全连接...';
    if (phase === 'confirming') return '正在验证身份...';
    if (phase === 'success') return '登录成功';
    if (phase === 'expired') return '二维码已失效';
    if (phase === 'error') return error || '连接错误';
    if (apiStatus === 'scanned') return '扫描成功，请在手机确认';
    return '请使用哔哩哔哩客户端扫码';
  }, [apiStatus, error, phase]);

  const showRefresh = phase === 'expired' || phase === 'error';

  // --- Animated Styles ---
  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(scanLinePos.value, [0, 1], [0, qrSize - 4]) }],
    opacity: qrUrl && phase === 'idle' ? 1 : 0,
  }));

  const successIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: successScale.value }],
    opacity: phase === 'success' || phase === 'confirming' ? 1 : 0,
  }));

  const qrContainerStyle = useAnimatedStyle(() => ({ opacity: qrOpacity.value }));

  // --- Shader Uniforms ---
  // RGB values normalized 0-1
  // Pink #FB7299 -> 0.984, 0.447, 0.600
  // Blue #00AEEC -> 0.000, 0.682, 0.925
  // Salmon #FF8A80 -> 1.000, 0.541, 0.502
  // Dark Navy #1A1A2E -> 0.102, 0.102, 0.180
  const uniforms = useDerivedValue(() => ({
    u_resolution: [width, height],
    u_time: shaderTime.value,
    u_distortion: 0.18, 
    u_color1: [0.984, 0.447, 0.600],
    u_color2: [0.000, 0.682, 0.925],
    u_color3: [1.000, 0.541, 0.502],
    u_color4: [0.102, 0.102, 0.180],
  }), [width, height, shaderTime]);

  return (
      <View style={styles.container}>
        {/* --- Skia Flowing Background --- */}
        <View style={StyleSheet.absoluteFill}>
          <Canvas style={{ flex: 1 }}>
            <Rect x={0} y={0} width={width} height={height}>
              <Shader source={skiaShader!} uniforms={uniforms} />
            </Rect>
            {/* Real blur (Android-friendly): blur the already-drawn shader as a backdrop */}
            <BackdropBlur blur={32}>
              <Rect x={0} y={0} width={width} height={height} color="transparent" />
            </BackdropBlur>
          </Canvas>
        </View>


      {/* --- Main Stage: Obsidian Glass Pod --- */}
      <Animated.View style={[styles.glassPanel, qrContainerStyle]}>
        <View style={[styles.panelContent, isWide ? styles.rowLayout : styles.colLayout]}>
          
          {/* Left/Top: Visual Zone (QR) */}
          <View style={styles.visualZone}>
            <View style={styles.qrContainer}>
              {/* Scanning Frame Aesthetics */}
              <View style={styles.qrFrameDecor} />
              <CornerMarkers />
              
              <View style={styles.qrArea}
                onLayout={(e) => {
                   const w = e.nativeEvent.layout.width;
                   if (w > 0) setQrSize(w);
                }}
              >
                {/* Loading State */}
                {phase === 'loading' && (
                  <View style={styles.centerOverlay}>
                    <ActivityIndicator color={THEME.primary} size="large" />
                  </View>
                )}

                {/* QR Image */}
                <Animated.View style={[styles.qrContent, { opacity: qrUrl ? 1 : 0 }]}>
                  {qrUrl && (
                    <SkiaStylizedQr
                      data={qrUrl}
                      size={qrSize}
                      padding={12}
                      style="liquid"
                      colors={[THEME.primary, THEME.secondary]}
                    />
                  )}
                </Animated.View>

                {/* Scan Line */}
                <Animated.View style={[styles.scanLine, scanStyle]}>
                  <LinearGradient
                    colors={['rgba(251,114,153,0)', 'rgba(251,114,153,1)', 'rgba(251,114,153,0)']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>

                {/* Success Overlay */}
                {(phase === 'success' || phase === 'confirming') && (
                  <View style={[styles.centerOverlay, styles.successBg]}>
                     <Animated.View style={[styles.successBadge, successIconStyle]}>
                        <Text style={styles.checkMark}>✓</Text>
                     </Animated.View>
                  </View>
                )}

                {/* Refresh Overlay */}
                {showRefresh && (
                  <Pressable style={[styles.centerOverlay, styles.refreshOverlay]} onPress={loadQr}>
                    <View style={styles.refreshBtn}>
                      <Text style={styles.refreshIcon}>↻</Text>
                    </View>
                    <Text style={styles.refreshText}>点击刷新</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          {/* Separator */}
          <View style={isWide ? styles.vSeparator : styles.hSeparator} />

          {/* Right/Bottom: Info Zone */}
          <View style={styles.infoZone}>
            <View>
              <Text style={styles.headerTitle}>登录 Bilibili</Text>
              <Text style={styles.headerSubtitle}>
                {userInfo ? `欢迎回来，${userInfo.uname}` : '扫描二维码登录'}
              </Text>
            </View>

            <View style={styles.statusSection}>
              <View style={[
                styles.statusDot, 
                (phase === 'success') && styles.dotSuccess,
                (phase === 'error' || phase === 'expired') && styles.dotError,
                (phase === 'loading' || phase === 'confirming') && styles.dotActive
              ]} />
              <Text style={styles.statusText}>{statusText}</Text>
            </View>
            
            {phase === 'idle' && (
               <Text style={styles.countdown}>二维码有效期: {formatCountdown(secondsLeft)}</Text>
            )}

            {/* User Preview */}
            {userInfo && (
              <Animated.View style={[styles.userPreview, { opacity: 1 }]}>
                 <Image source={{ uri: userInfo.face }} style={styles.avatar} />
                 <View style={{flex: 1}}>
                   <Text style={styles.username} numberOfLines={1}>{userInfo.uname}</Text>
                   <Text style={styles.uidHint}>正在跳转...</Text>
                 </View>
              </Animated.View>
            )}

            <View style={{flex: 1}} />

            {/* Back Button */}
            {route.name === 'Account' && navigation.canGoBack() && (
              <Pressable 
                style={styles.backButton} 
                onPress={() => navigation.dispatch(CommonActions.goBack())}
              >
                <Text style={styles.backText}>返回上一页</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Glass Panel
  glassPanel: {
    backgroundColor: 'rgba(15, 15, 20, 0.65)', // Obsidian glass
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    elevation: 20, // Android shadow
  },
  panelContent: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLayout: {
    flexDirection: 'row',
    gap: 40,
  },
  colLayout: {
    flexDirection: 'column',
    gap: 30,
  },

  // Zones
  visualZone: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoZone: {
    justifyContent: 'center',
    minWidth: 260,
    maxWidth: 300,
    minHeight: 260, // Match QR height roughly
  },

  // Separators
  vSeparator: {
    width: 1,
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  hSeparator: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },

  // QR aesthetics
  qrContainer: {
    width: 260,
    height: 260,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  qrFrameDecor: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: THEME.primary,
    opacity: 0.8,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
  
  qrArea: {
    width: 220,
    height: 220,
    borderRadius: 8,
    backgroundColor: '#fff',
    overflow: 'hidden',
    position: 'relative',
  },
  qrContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  
  // Overlays
  centerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  successBg: {
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  successBadge: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#52c41a',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#52c41a', shadowOpacity: 0.4, shadowRadius: 16, elevation: 8,
  },
  checkMark: { color: '#fff', fontSize: 36, fontWeight: 'bold' },
  
  refreshOverlay: {
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  refreshBtn: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: THEME.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  refreshIcon: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  refreshText: { color: '#fff', fontSize: 14, fontWeight: '600', letterSpacing: 1 },

  scanLine: {
    position: 'absolute',
    left: 0, right: 0,
    height: 3,
    zIndex: 5,
    shadowColor: THEME.primary, shadowOffset: {width:0, height:0}, shadowOpacity: 1, shadowRadius: 8, elevation: 5,
  },

  // Typography & Info
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 24,
    fontWeight: '500',
  },
  
  statusSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', marginRight: 10 },
  dotActive: { backgroundColor: THEME.secondary, shadowColor: THEME.secondary, shadowOpacity: 0.8, shadowRadius: 6 },
  dotSuccess: { backgroundColor: '#52c41a' },
  dotError: { backgroundColor: '#ff4d4f' },

  statusText: { fontSize: 15, color: '#fff', fontWeight: '600' },
  countdown: { fontSize: 13, color: 'rgba(255,255,255,0.4)', fontFamily: 'Courier', fontWeight: '600' },

  // User Preview
  userPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 12,
    borderRadius: 12,
    gap: 12,
    marginTop: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  username: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginBottom: 2 },
  uidHint: { fontSize: 12, color: THEME.primary },

  // Buttons
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 0, // Text link style
  },
  backText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
    fontWeight: '500',
  },
});

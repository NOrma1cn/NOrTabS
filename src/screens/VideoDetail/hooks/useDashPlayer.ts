/**
 * DASH 播放器 Hook
 * 负责 DASH 数据获取、画质切换、WebView 通信
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { getString, Keys } from '../../../config/storage';
import { fetchVideoPlayDash, checkLogin } from '../../../api/bilibili';
import { parseBiliDash, getDashQualities, type DashData } from '../../../utils/dashMpd';
import type { WebView } from 'react-native-webview';

interface QualityOption {
  qn: number;
  label: string;
  disabled?: boolean;
}

interface UseDashPlayerOptions {
  bvid?: string;
  cid?: number;
  playerRef: React.RefObject<WebView | null>;
  settings: {
    videoCodecPreference?: string;
    audioQuality?: number;
    instantQualitySwitch?: boolean;
  };
}

// 画质映射
function mapQualityOption(qn: number): { qn: number; text: string; tag?: string } {
  switch (qn) {
    case 127: return { qn, text: '8K 超高清', tag: 'VIP' };
    case 126: return { qn, text: '杜比视界', tag: 'VIP' };
    case 125: return { qn, text: 'HDR 真彩', tag: 'VIP' };
    case 120: return { qn, text: '4K 超清', tag: 'VIP' };
    case 116: return { qn, text: '1080P60', tag: 'VIP' };
    case 112: return { qn, text: '1080P+', tag: 'VIP' };
    case 100: return { qn, text: '智能修复', tag: 'VIP' };
    case 80: return { qn, text: '1080P', tag: 'LOGIN' };
    case 74: return { qn, text: '720P60', tag: 'LOGIN' };
    case 64: return { qn, text: '720P' };
    case 32: return { qn, text: '480P' };
    case 16: return { qn, text: '360P' };
    case 6: return { qn, text: '240P' };
    default: return { qn, text: `${qn}` };
  }
}

export function useDashPlayer({
  bvid,
  cid,
  playerRef,
  settings,
}: UseDashPlayerOptions) {
  const [playUrl, setPlayUrl] = useState<string>('');
  const [playUrlTried, setPlayUrlTried] = useState(false);
  const [cookieHeader, setCookieHeader] = useState<string>('');
  const [dashProbeDone, setDashProbeDone] = useState(true);
  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [supportFormats, setSupportFormats] = useState<QualityOption[]>([]);
  const [selectedQn, setSelectedQn] = useState<number | null>(null);
  const [actualQn, setActualQn] = useState<number | null>(null);
  const [audioDebug, setAudioDebug] = useState<{ id?: number; bitrateKbps?: number; codec?: string } | null>(null);
  const [useDash, setUseDash] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);
  const [dashData, setDashData] = useState<DashData | null>(null);
  const [webReady, setWebReady] = useState(false);
  const [isLogin, setIsLogin] = useState(false);
  const [mid, setMid] = useState<number | null>(null);
  const [csrf, setCsrf] = useState<string>('');

  const userPickedQnRef = useRef(false);
  const dashInitializedRef = useRef(false);
  const lastDashSentRef = useRef<string>('');
  const lastSwitchedQnRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const referer = useMemo(
    () => (bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com'),
    [bvid]
  );

  // 画质标签
  const qualityLabel = useMemo(() => {
    const effective = actualQn ?? selectedQn;
    if (effective && effective > 0) {
      const found = qualities.find((q) => q.qn === effective);
      return found?.label || mapQualityOption(effective).text;
    }
    return qualities.find((q) => !q.disabled)?.label;
  }, [actualQn, qualities, selectedQn]);

  // 检查登录状态
  useEffect(() => {
    (async () => {
      try {
        const nav = await checkLogin();
        setIsLogin(!!nav.isLogin);
        setMid(typeof nav.mid === 'number' ? nav.mid : null);

        const cookie = getString(Keys.cookies) || '';
        const m = cookie.match(/(?:^|;\s*)bili_jct=([^;]+)/i);
        const csrfToken = m ? decodeURIComponent(m[1]) : '';
        setCsrf(csrfToken);
        if (cookie) setCookieHeader(cookie.trim());
      } catch {}
    })();
  }, []);

  // 获取 DASH 播放数据
  useEffect(() => {
    if (!bvid || !cid) {
      console.log('[useDashPlayer] skip: bvid=', bvid, 'cid=', cid);
      return;
    }

    let cancelled = false;
    console.log('[useDashPlayer] fetching DASH for bvid=', bvid, 'cid=', cid);

    (async () => {
      try {
        const result = await fetchVideoPlayDash({
          bvid,
          cid,
          qn: 127,
          fourk: 1,
        });

        console.log('[useDashPlayer] fetchVideoPlayDash result:', {
          hasDash: !!result.dash,
          videoCount: result.dash?.video?.length || 0,
          audioCount: result.dash?.audio?.length || 0,
          supportFormats: result.supportFormats?.length || 0,
          acceptQuality: result.acceptQuality,
        });

        if (cancelled) return;

        if (result.supportFormats?.length > 0) {
          const supportQns = result.supportFormats.map((f: any) => ({
            qn: f.quality,
            label: f.new_description || f.display_desc || String(f.quality),
          }));
          setSupportFormats(supportQns);

          if (result.acceptQuality?.length > 0) {
            const acceptSet = new Set(result.acceptQuality);
            const availableSet = new Set(
              Array.isArray(result.dash?.video)
                ? result.dash!.video.map((v: any) => Number(v?.id)).filter((n: number) => Number.isFinite(n) && n > 0)
                : []
            );
            const qualitiesWithPermission = supportQns.map((q: QualityOption) => ({
              ...q,
              disabled: !acceptSet.has(q.qn) || (availableSet.size > 0 && !availableSet.has(q.qn)),
            }));
            setQualities(qualitiesWithPermission);
            const highestEnabled = qualitiesWithPermission.filter((q: QualityOption) => !q.disabled).sort((a: QualityOption, b: QualityOption) => b.qn - a.qn)[0]?.qn;
            if (highestEnabled && !userPickedQnRef.current) {
              setSelectedQn(highestEnabled);
            }
          }
        }

        if (!result.dash) {
          console.warn('[useDashPlayer] no dash data in result');
          setPlayError('该视频暂不支持 DASH 播放');
          setPlayUrlTried(true);
          setDashProbeDone(true);
          return;
        }

        const parsed = parseBiliDash(result.dash);
        console.log('[useDashPlayer] parseBiliDash result:', {
          hasParsed: !!parsed,
          videoCount: parsed?.video?.length || 0,
          audioCount: parsed?.audio?.length || 0,
        });
        if (!parsed || parsed.video.length === 0) {
          console.warn('[useDashPlayer] parsed dash has no video');
          setPlayUrlTried(true);
          setDashProbeDone(true);
          return;
        }

        setDashData(parsed);
        if (!userPickedQnRef.current) {
          const highestDash = getDashQualities(parsed)[0]?.qn || null;
          if (highestDash) {
            setSelectedQn(highestDash);
          }
        }

        setDashProbeDone(true);
        setPlayUrlTried(true);
        setActualQn(selectedQn || getDashQualities(parsed)[0]?.qn || 0);
        setUseDash(true);
        setPlayError(null);

      } catch (err) {
        console.error('[DASH] Error:', err);
        setPlayUrlTried(true);
        setDashProbeDone(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bvid, cid]);

  // 发送消息到 WebView
  const sendToWeb = useCallback((message: any) => {
    console.log('[useDashPlayer] sendToWeb called:', message?.type, 'playerRef.current:', !!playerRef.current);
    if (!playerRef.current || !message) {
      console.warn('[useDashPlayer] sendToWeb skipped: no playerRef or message');
      return;
    }
    try {
      const msgStr = JSON.stringify(message);
      console.log('[useDashPlayer] message length:', msgStr.length);

      // 对于大消息（>10KB），使用 injectJavaScript 而不是 postMessage
      // 因为 postMessage 在某些情况下会丢失大消息
      if (msgStr.length > 10000) {
        console.log('[useDashPlayer] using injectJavaScript for large message');
        // 使用 Base64 编码来避免转义问题
        const base64 = btoa(unescape(encodeURIComponent(msgStr)));
        // 直接调用 handleIncomingMessage 函数（已暴露到 window 上）
        const script = `(function(){
          try {
            var decoded = decodeURIComponent(escape(atob('${base64}')));
            // 直接调用全局的 handleIncomingMessage 函数
            if (typeof window.handleIncomingMessage === 'function') {
              window.handleIncomingMessage({ data: decoded });
            } else {
              // 如果函数不存在，尝试触发 message 事件
              var evt = new MessageEvent('message', { data: decoded });
              window.dispatchEvent(evt);
            }
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-INJECT] success, type:', JSON.parse(decoded).type] }));
            }
          } catch(e) {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'error', args: ['[WV-INJECT] error:', e.message] }));
            }
          }
        })(); true;`;
        playerRef.current.injectJavaScript(script);
        console.log('[useDashPlayer] injectJavaScript sent successfully');
      } else {
        playerRef.current.postMessage(msgStr);
        console.log('[useDashPlayer] postMessage sent successfully');
      }
    } catch (e) {
      console.warn('[WebMessage] post failed', e);
    }
  }, [playerRef]);

  // 发送 DASH 源到 WebView
  useEffect(() => {
    console.log('[useDashPlayer] sendDash effect: webReady=', webReady, 'useDash=', useDash, 'hasDashData=', !!dashData);
    if (!webReady || !useDash || !dashData) return;

    if (dashInitializedRef.current && userPickedQnRef.current) {
      console.log('[useDashPlayer] sendDash skipped: already initialized');
      return;
    }

    const enabled = qualities.filter((q) => !q.disabled).sort((a, b) => b.qn - a.qn);
    const availableIds = new Set((dashData.video || []).map((v) => v.id));
    let desired = userPickedQnRef.current
      ? (selectedQn || null)
      : (enabled[0]?.qn || null);
    if (desired && !availableIds.has(desired)) {
      const maxAvail = [...availableIds].sort((a, b) => b - a)[0];
      desired = maxAvail || desired;
    }
    if (!desired) {
      desired = getDashQualities(dashData)[0]?.qn || null;
    }

    const payload = {
      dash: {
        ...dashData,
        __preserveVideoOrder: true,
        __preserveAudioOrder: true,
      } as any,
      qn: desired ? Number(desired) : undefined,
      time: lastTimeRef.current || 0,
      codecPreference: settings.videoCodecPreference || 'auto',
      audioPreferId: settings.audioQuality || undefined,
    };

    const key = JSON.stringify({
      q: payload.qn || 0,
      t: Math.floor(payload.time || 0),
      v: dashData.video?.length || 0,
      a: dashData.audio?.length || 0,
    });
    if (lastDashSentRef.current === key) {
      console.log('[useDashPlayer] sendDash skipped: same key');
      return;
    }
    lastDashSentRef.current = key;

    console.log('[useDashPlayer] sending dash_sources to WebView:', {
      qn: payload.qn,
      videoCount: dashData.video?.length,
      audioCount: dashData.audio?.length,
    });
    sendToWeb({ type: 'dash_sources', payload });
    dashInitializedRef.current = true;

    if (payload.qn) {
      lastSwitchedQnRef.current = null;
      sendToWeb({ type: 'set_dash_quality', qn: payload.qn });
    }
  }, [webReady, useDash, dashData, selectedQn, qualities, sendToWeb, settings.videoCodecPreference, settings.audioQuality]);

  // DASH 画质切换
  useEffect(() => {
    if (!webReady || !selectedQn || !useDash) return;
    if (lastSwitchedQnRef.current === selectedQn) return;

    sendToWeb({ type: 'set_dash_quality', qn: selectedQn, instant: settings.instantQualitySwitch ?? false });
    lastSwitchedQnRef.current = selectedQn;
  }, [webReady, useDash, selectedQn, sendToWeb, settings.instantQualitySwitch]);

  // 构建画质选项
  const buildQualityOptions = useCallback(() => {
    if (supportFormats.length > 0) {
      const acceptSet = new Set(qualities.filter(q => q.disabled !== true).map(q => q.qn));
      const hasAcceptData = acceptSet.size > 0 || qualities.some(q => q.disabled !== undefined);

      return supportFormats
        .slice()
        .sort((a, b) => b.qn - a.qn)
        .map(q => ({
          qn: q.qn,
          text: q.label || mapQualityOption(q.qn).text,
          tag: mapQualityOption(q.qn).tag,
          disabled: hasAcceptData ? !acceptSet.has(q.qn) : false,
        }));
    }

    if (qualities.length > 0) {
      return qualities
        .slice()
        .sort((a, b) => b.qn - a.qn)
        .map(q => ({
          qn: q.qn,
          text: q.label || mapQualityOption(q.qn).text,
          tag: mapQualityOption(q.qn).tag,
          disabled: q.disabled === true,
        }));
    }

    return [];
  }, [qualities, supportFormats]);

  // 同步画质选项到 WebView
  useEffect(() => {
    if (!webReady) return;
    const opts = buildQualityOptions();
    if (opts.length > 0) {
      sendToWeb({ type: 'quality_options', payload: opts });
    }
  }, [webReady, buildQualityOptions, sendToWeb]);

  // 同步画质标签到 WebView
  useEffect(() => {
    if (!webReady) return;
    if (qualityLabel) sendToWeb({ type: 'quality_label', payload: qualityLabel });
  }, [webReady, qualityLabel, sendToWeb]);

  // 处理画质选择
  const handleSelectQuality = useCallback((qn: number) => {
    const acceptSet = new Set(qualities.map(q => q.qn));
    if (acceptSet.size > 0 && !acceptSet.has(qn)) return;
    userPickedQnRef.current = true;
    setSelectedQn(qn);
  }, [qualities]);

  // 处理实际画质回报
  const handleActualQuality = useCallback((qn: number) => {
    setActualQn(qn);
  }, []);

  // 处理音频信息
  const handleAudioInfo = useCallback((info: { id?: number; bitrate?: number; codec?: string }) => {
    setAudioDebug({
      id: info.id,
      bitrateKbps: info.bitrate,
      codec: info.codec,
    });
  }, []);

  // 更新播放时间
  const updateTime = useCallback((time: number) => {
    lastTimeRef.current = time;
  }, []);

  // 重置播放器状态
  const resetPlayer = useCallback(() => {
    setSelectedQn(null);
    setQualities([]);
    setSupportFormats([]);
    setUseDash(false);
    userPickedQnRef.current = false;
    setActualQn(null);
    setDashProbeDone(false);
    lastDashSentRef.current = '';
    dashInitializedRef.current = false;
    setPlayUrl('');
    setPlayUrlTried(false);
    lastTimeRef.current = 0;
    setWebReady(false);
  }, []);

  // 设置音乐播放时静音视频
  const setVideoMuted = useCallback((muted: boolean) => {
    if (!webReady) return;
    sendToWeb({ type: 'set_video_muted', muted });
  }, [webReady, sendToWeb]);

  return {
    playUrl,
    playUrlTried,
    cookieHeader,
    referer,
    dashProbeDone,
    qualities,
    selectedQn,
    actualQn,
    audioDebug,
    useDash,
    playError,
    setPlayError,
    dashData,
    webReady,
    setWebReady,
    isLogin,
    mid,
    csrf,
    qualityLabel,
    sendToWeb,
    buildQualityOptions,
    handleSelectQuality,
    handleActualQuality,
    handleAudioInfo,
    updateTime,
    resetPlayer,
    setVideoMuted,
    lastTimeRef,
  };
}

export { mapQualityOption };

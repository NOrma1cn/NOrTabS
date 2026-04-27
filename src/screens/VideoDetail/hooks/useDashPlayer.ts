/**
 * DASH 播放器 Hook（原生播放器版）
 * 负责 DASH 数据获取、画质列表/切换、Cookie/登录态信息提供。
 *
 * 注意：WebView 播放器已移除，因此不再包含任何 WebView 通信逻辑。
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { getString, Keys } from '../../../config/storage';
import { fetchVideoPlayDash, checkLogin } from '../../../api/bilibili';
import { parseBiliDash, getDashQualities, type DashData } from '../../../utils/dashMpd';

interface QualityOption {
  qn: number;
  label: string;
  disabled?: boolean;
}

export interface AudioTrackInfo {
  id?: number;
  bitrateKbps?: number;
  codec?: string;
  url?: string;
  backupUrls?: string[];
}

interface UseDashPlayerOptions {
  bvid?: string;
  cid?: number;
  settings: {
    audioQuality?: number;
  };
}

// 画质映射（用于兜底 label）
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

export function useDashPlayer({ bvid, cid, settings }: UseDashPlayerOptions) {
  const [cookieHeader, setCookieHeader] = useState<string>('');
  const [isLogin, setIsLogin] = useState(false);
  const [mid, setMid] = useState<number | null>(null);
  const [csrf, setCsrf] = useState<string>('');

  const [playError, setPlayError] = useState<string | null>(null);
  const [dashData, setDashData] = useState<DashData | null>(null);

  const [qualities, setQualities] = useState<QualityOption[]>([]);
  const [supportFormats, setSupportFormats] = useState<QualityOption[]>([]);
  const [selectedQn, setSelectedQn] = useState<number | null>(null);

  const userPickedQnRef = useRef(false);
  const lastTimeRef = useRef<number>(0);

  const referer = useMemo(
    () => (bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com'),
    [bvid]
  );

  // 检查登录状态 + cookie/csrf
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
      } catch {
        // ignore
      }
    })();
  }, []);

  // 获取 DASH 播放数据
  useEffect(() => {
    if (!bvid || !cid) {
      return;
    }

    let cancelled = false;
    setPlayError(null);

    (async () => {
      try {
        let autoSelectedQn: number | null = null;

        const result = await fetchVideoPlayDash({
          bvid,
          cid,
          qn: 127,
          fourk: 1,
        });
        if (cancelled) return;

        // supportFormats/acceptQuality 用于判断是否"可选但不可播"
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
            const withPermission = supportQns.map((q: QualityOption) => ({
              ...q,
              disabled: !acceptSet.has(q.qn) || (availableSet.size > 0 && !availableSet.has(q.qn)),
            }));
            setQualities(withPermission);

            if (!userPickedQnRef.current) {
              const highestEnabled = withPermission
                .filter((q: QualityOption) => !q.disabled)
                .sort((a: QualityOption, b: QualityOption) => b.qn - a.qn)[0]?.qn;
              if (highestEnabled) autoSelectedQn = highestEnabled;
            }
          }
        }

        if (!result.dash) {
          setDashData(null);
          setPlayError('该视频暂不支持 DASH 播放');
          return;
        }

        const parsed = parseBiliDash(result.dash);
        if (!parsed || parsed.video.length === 0) {
          setDashData(null);
          setPlayError('DASH 解析失败');
          return;
        }

        setDashData(parsed);

        if (!userPickedQnRef.current) {
          if (!autoSelectedQn) {
            autoSelectedQn = getDashQualities(parsed)[0]?.qn || null;
          }
          if (autoSelectedQn) {
            setSelectedQn(autoSelectedQn);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setDashData(null);
          setPlayError('获取播放地址失败');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bvid, cid]);

  const qualityLabel = useMemo(() => {
    const effective = selectedQn;
    if (effective && effective > 0) {
      const found = qualities.find((q) => q.qn === effective);
      return found?.label || mapQualityOption(effective).text;
    }
    return qualities.find((q) => !q.disabled)?.label;
  }, [qualities, selectedQn]);

  const buildQualityOptions = useCallback(() => {
    if (supportFormats.length > 0) {
      const acceptSet = new Set(qualities.filter((q) => q.disabled !== true).map((q) => q.qn));
      const hasAcceptData = acceptSet.size > 0 || qualities.some((q) => q.disabled !== undefined);

      return supportFormats
        .slice()
        .sort((a, b) => b.qn - a.qn)
        .map((q) => ({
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
        .map((q) => ({
          qn: q.qn,
          text: q.label || mapQualityOption(q.qn).text,
          tag: mapQualityOption(q.qn).tag,
          disabled: q.disabled === true,
        }));
    }

    return [];
  }, [qualities, supportFormats]);

  const handleSelectQuality = useCallback((qn: number) => {
    const acceptSet = new Set(qualities.map((q) => q.qn));
    if (acceptSet.size > 0 && !acceptSet.has(qn)) return;
    userPickedQnRef.current = true;
    setSelectedQn(qn);
  }, [qualities]);

  const updateTime = useCallback((time: number) => {
    lastTimeRef.current = time;
  }, []);

  const resetPlayer = useCallback(() => {
    userPickedQnRef.current = false;
    lastTimeRef.current = 0;
    setDashData(null);
    setPlayError(null);
    setSelectedQn(null);
    setQualities([]);
    setSupportFormats([]);
  }, []);

  const audioTrack = useMemo<AudioTrackInfo | null>(() => {
    if (!dashData || !dashData.audio || dashData.audio.length === 0) return null;

    const audios = dashData.audio.slice().sort((a, b) => b.bandwidth - a.bandwidth);
    const preferredId = settings.audioQuality;
    const picked = preferredId ? audios.find((a) => a.id === preferredId) : undefined;
    const selected = picked || audios[0];

    return {
      id: selected.id,
      bitrateKbps: Math.round((selected.bandwidth || 0) / 1000),
      codec: selected.codecs,
      url: selected.baseUrl,
      backupUrls: selected.backupUrl || [],
    };
  }, [dashData, settings.audioQuality]);

  return {
    cookieHeader,
    referer,

    isLogin,
    mid,
    csrf,

    playError,
    setPlayError,
    dashData,

    selectedQn,
    qualityLabel,
    buildQualityOptions,
    handleSelectQuality,

    audioTrack,

    updateTime,
    resetPlayer,
    lastTimeRef,
  };
}

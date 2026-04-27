/**
 * 播放心跳上报 Hook
 * 负责播放开始上报、定时心跳、历史记录上报
 */

import { useEffect, useRef, useCallback } from 'react';
import {
  reportPlayStart,
  reportVideoHeartbeat,
  reportWatchProgress,
} from '../../../api/bilibili';

interface UseHeartbeatOptions {
  aid?: number;
  cid?: number;
  bvid?: string;
  mid?: number | null;
  playerReady: boolean;
  csrf: string;
  getCurrentTime: () => number;
}

function genSessionId(): string {
  let out = '';
  for (let i = 0; i < 32; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

export function useHeartbeat({
  aid,
  cid,
  bvid,
  mid,
  playerReady,
  csrf,
  getCurrentTime,
}: UseHeartbeatOptions) {
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatStartTsRef = useRef(Math.floor(Date.now() / 1000));
  const playStartReportedRef = useRef(false);
  const sessionIdRef = useRef<string>(genSessionId());

  useEffect(() => {
    if (!aid || !cid || !playerReady) return;

    const ensurePlayStart = async () => {
      if (playStartReportedRef.current) return;
      try {
        await reportPlayStart({
          aid,
          cid,
          bvid,
          csrf: csrf || undefined,
        });
        playStartReportedRef.current = true;
      } catch {
        // 静默失败
      }
    };

    const sendHeartbeat = async (playTypeOverride?: number) => {
      try {
        await reportVideoHeartbeat({
          aid,
          cid,
          bvid,
          mid: mid || undefined,
          playedTime: getCurrentTime(),
          startTs: heartbeatStartTsRef.current,
          realtime: getCurrentTime(),
          type: 3,
          playType: playTypeOverride ?? 0,
          csrf: csrf || undefined,
        });
      } catch {
        // 静默失败
      }
    };

    const sendHistoryReport = async () => {
      try {
        await reportWatchProgress({
          aid,
          cid,
          progress: Math.floor(getCurrentTime()),
          csrf: csrf || undefined,
        });
      } catch {
        // 静默失败
      }
    };

    // 立即上报开始 & 首帧心跳
    ensurePlayStart().then(() => {
      sendHeartbeat(1);
      sendHistoryReport();
    });

    // 定时心跳（15s）
    heartbeatTimerRef.current = setInterval(() => {
      sendHeartbeat(0);
      sendHistoryReport();
    }, 15000);

    return () => {
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
      // 退出前发送一次
      sendHeartbeat(4);
      sendHistoryReport();
    };
  }, [playerReady, aid, cid, bvid, mid, csrf, getCurrentTime]);

  // 重置心跳状态（切换视频时调用）
  const resetHeartbeat = useCallback(() => {
    heartbeatStartTsRef.current = Math.floor(Date.now() / 1000);
    playStartReportedRef.current = false;
    sessionIdRef.current = genSessionId();
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }, []);

  return { resetHeartbeat };
}

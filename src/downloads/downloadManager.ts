import { DeviceEventEmitter, PermissionsAndroid, Platform } from 'react-native';
import type { VideoCard } from '../types/video';
import * as RNFS from 'react-native-fs';

import { loadDownloadState as loadDownloadStateImpl, saveDownloadState } from './downloadStore';
import type { DownloadState, DownloadStatus, DownloadTask, DownloadedVideoItem } from './types';

import { fetchDanmakuXml, fetchPlayerInfo, fetchVideoSubtitles, fetchSubtitleByUrl, fetchVideoDetail, fetchVideoPlayDash, getCookieHeaderForRequest } from '../api/bilibili';

// 本地 ViewPoint 类型定义
interface ViewPoint {
  title: string;
  desc?: string;
  start: number;
  end?: number;
}
import { parseBiliDash } from '../utils/dashMpd';
import { loadSettings, SETTINGS_CHANGED_EVENT, type SettingsValues } from '../config/settingsManager';
import {
  addNativeDownloadUpdateListener,
  isNativeDownloaderAvailable,
  nativeCancelDownload,
  nativeConfigureDownloader,
  nativeExportToDownloads,
  nativePauseDownload,
  nativeResumeDownload,
  nativeStartDownload,
  type NativeDownloadUpdate,
} from './nativeDownloader';

export const DOWNLOADS_CHANGED_EVENT = 'downloads/changed';

/**
 * 下载元数据（弹幕、字幕等）
 * 在视频下载完成后调用
 */
async function downloadMetadata(task: DownloadTask, dir: string): Promise<DownloadTask['metadata']> {
  const metadata: DownloadTask['metadata'] = {};

  if (!task.cid) return metadata;

  try {
    // 1. 下载弹幕 XML
    const danmakuXml = await fetchDanmakuXml(task.cid);
    if (danmakuXml && danmakuXml.length > 0) {
      const danmakuPath = `${dir}/danmaku.xml`;
      await RNFS.writeFile(danmakuPath, danmakuXml, 'utf8');
      metadata.danmakuPath = danmakuPath;
    }
  } catch (e) {
    console.warn('[downloads] 下载弹幕失败:', task.bvid, e);
  }

  try {
    // 2. 获取字幕列表并下载
    const subtitles = await fetchVideoSubtitles(task.bvid, task.cid);
    if (subtitles.length > 0) {
      const subtitlePaths: string[] = [];
      for (const sub of subtitles) {
        try {
          const content = await fetchSubtitleByUrl(sub.subtitle_url, task.bvid);
          if (content && content.length > 0) {
            const subPath = `${dir}/subtitle_${sub.id}_${sub.lan}.json`;
            await RNFS.writeFile(subPath, JSON.stringify(content), 'utf8');
            subtitlePaths.push(subPath);
          }
        } catch (e) {
          console.warn('[downloads] 下载字幕失败:', sub.id, e);
        }
      }
      if (subtitlePaths.length > 0) {
        metadata.subtitlePaths = subtitlePaths;
      }
    }
  } catch (e) {
    console.warn('[downloads] 获取字幕列表失败:', task.bvid, e);
  }

  try {
    // 3. 获取分段章节信息
    const playerInfo = await fetchPlayerInfo(task.bvid, task.cid);
    if (playerInfo.viewPoints && playerInfo.viewPoints.length > 0) {
      // 转换 ViewPoint 类型（从 API 的格式转换为本地格式）
      metadata.viewPoints = playerInfo.viewPoints.map(vp => ({
        title: vp.content || '',
        start: vp.from || 0,
        end: vp.to,
        desc: vp.team_name,
      }));
    }
  } catch (e) {
    console.warn('[downloads] 获取分段章节失败:', task.bvid, e);
  }

  try {
    // 4. 获取简介和标签（从视频详情）
    const view = await fetchVideoDetail(task.bvid);
    if (view && typeof view.desc === 'string') {
      metadata.description = view.desc;
    }
    if (view && Array.isArray((view as any).tags)) {
      metadata.tags = (view as any).tags;
    }
  } catch (e) {
    console.warn('[downloads] 获取简介标签失败:', task.bvid, e);
  }

  return metadata;
}

function computeDownloadRoot(storage: SettingsValues['downloadStorage']): string {
  if (Platform.OS === 'android' && storage === 'external' && RNFS.ExternalDirectoryPath) {
    return `${RNFS.ExternalDirectoryPath}/bili_downloads`;
  }
  return `${RNFS.DocumentDirectoryPath}/bili_downloads`;
}

async function getAvailableDiskSpace(): Promise<number | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const freeSpace = await RNFS.getFSInfo();
    return typeof freeSpace.freeSpace === 'number' ? freeSpace.freeSpace : null;
  } catch {
    return null;
  }
}

function formatFileSizeForError(bytes: number): string {
  if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(1) + ' GB';
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(0) + ' MB';
  if (bytes >= 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return bytes + ' B';
}

function dirname(absPath: string): string {
  const p = String(absPath || '');
  const i = p.lastIndexOf('/');
  if (i <= 0) return '';
  return p.slice(0, i);
}

let downloadRoot = computeDownloadRoot('internal');

let inited = false;
let state: DownloadState = { tasks: [], downloaded: [], currentSpeed: 0 };
let nativeSub: { remove: () => void } | null = null;
let autoResumeStarted = false;
let settingsSub: { remove: () => void } | null = null;

// 异步初始化状态（包含分区信息补全）
async function initDownloadState() {
  state = await loadDownloadStateImpl();
}

async function applyDownloadSettings(settings: SettingsValues) {
  downloadRoot = computeDownloadRoot(settings.downloadStorage ?? 'internal');

  try {
    const exists = await RNFS.exists(downloadRoot);
    if (!exists) await RNFS.mkdir(downloadRoot);
  } catch (e) {
    console.warn('[downloads] ensure download root failed:', e);
  }

  try {
    if (Platform.OS === 'android' && isNativeDownloaderAvailable()) {
      await nativeConfigureDownloader({
        maxConcurrent: Number(settings.downloadMaxConcurrent ?? 1),
        wifiOnly: !!settings.downloadWifiOnly,
        maxRetries: Number(settings.downloadRetryCount ?? 3),
      });
    }
  } catch (e) {
    console.warn('[downloads] configure native downloader failed:', e);
  }
}

function emitChange() {
  // Aggregate current speed (MB/s) from instSpeed of *actively downloading* tasks.
  // Note: a task can be paused from JS before native emits an update; in that case
  // instSpeed may still hold a stale positive value and must be ignored here.
  const aggSpeedBytes = state.tasks.reduce((acc, t) => {
    if (t.status !== 'downloading') return acc;
    const s = typeof t.instSpeed === 'number' && Number.isFinite(t.instSpeed) ? t.instSpeed : 0;
    return acc + s;
  }, 0);
  state.currentSpeed = aggSpeedBytes / (1024 * 1024);

  saveDownloadState(state);
  DeviceEventEmitter.emit(DOWNLOADS_CHANGED_EVENT, state);
}

function now() {
  return Date.now();
}

function safeName(input: string) {
  return String(input || '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80);
}

function toFileUri(absPath: string): string {
  if (!absPath) return '';
  return absPath.startsWith('file://') ? absPath : `file://${absPath}`;
}

function pickBestVideoTrack(videos: any[], qn: number) {
  const list = Array.isArray(videos) ? videos.slice() : [];
  if (list.length === 0) return null;

  const groups = {
    avc: list.filter((v) => v.codecid === 7),
    hevc: list.filter((v) => v.codecid === 12),
    av1: list.filter((v) => v.codecid === 13),
    other: list.filter((v) => ![7, 12, 13].includes(v.codecid)),
  } as const;

  const pickFrom = (arr: any[]) => {
    if (!arr || arr.length === 0) return null;
    const exact = arr.find((v) => Number(v.id) === Number(qn));
    if (exact) return exact;

    const sorted = arr.slice().sort((a, b) => Number(b.id) - Number(a.id));
    const below = sorted.find((v) => Number(v.id) <= Number(qn));
    return below || sorted[0];
  };

  return pickFrom(groups.avc) || pickFrom(groups.hevc) || pickFrom(groups.av1) || pickFrom(groups.other);
}

function pickBestAudioTrack(audios: any[], audioId: number) {
  const list = Array.isArray(audios) ? audios.slice() : [];
  if (list.length === 0) return null;
  const exact = list.find((a) => Number(a.id) === Number(audioId));
  if (exact) return exact;
  return list.slice().sort((a, b) => (b.bandwidth || 0) - (a.bandwidth || 0))[0];
}

async function buildHeadersForBili(bvid: string): Promise<Record<string, string>> {
  const cookie = await getCookieHeaderForRequest();
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  return {
    Referer: referer,
    Origin: 'https://www.bilibili.com',
    Cookie: cookie || '',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  };
}

async function ensurePostNotificationsPermission(options?: { request?: boolean }): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const v = Number(Platform.Version || 0);
  if (!Number.isFinite(v) || v < 33) return true;

  const shouldRequest = options?.request !== false;
  const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  try {
    const ok = await PermissionsAndroid.check(perm);
    if (ok) return true;
    if (!shouldRequest) return false;
    const res = await PermissionsAndroid.request(perm);
    return res === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    // If permission APIs fail, still attempt starting the service.
    return true;
  }
}

async function autoResumePendingDownloads() {
  if (Platform.OS !== 'android' || !isNativeDownloaderAvailable()) return;

  // Don't prompt on app launch. If notification permission is missing, we leave tasks paused.
  const hasNotifPerm = await ensurePostNotificationsPermission({ request: false });
  if (!hasNotifPerm) {
    const candidates = state.tasks.filter((t) => t.status === 'queued' || (t.status === 'paused' && t.pausedByUser === false));
    if (candidates.length === 0) return;
    state.tasks = state.tasks.map((t) => {
      if (t.status === 'queued' || (t.status === 'paused' && t.pausedByUser === false)) {
        return { ...t, status: 'paused', phase: null, error: '需要通知权限才能自动恢复下载（点击继续会弹出授权）' };
      }
      return t;
    });
    emitChange();
    return;
  }

  const candidates = state.tasks.filter((t) => t.status === 'queued' || (t.status === 'paused' && t.pausedByUser === false));
  if (candidates.length === 0) return;

  for (const t of candidates) {
    // Avoid resuming tasks the user explicitly paused.
    updateTask(t.id, { status: 'queued', phase: null, error: undefined, pausedByUser: false });
    // Prefer native resume if the service/controller is still alive; fallback to re-prepare.
    try {
      const latest = state.tasks.find((x) => x.id === t.id);
      if (latest?.videoUrl && latest.videoPath) {
        await nativeResumeDownload(t.id);
      } else {
        // Fire-and-forget; native side is single-worker so it will queue.
        prepareAndStart(t.id, { auto: true, requestNotificationPermission: false });
      }
    } catch {
      prepareAndStart(t.id, { auto: true, requestNotificationPermission: false });
    }
  }
}

function updateTask(taskId: string, patch: Partial<DownloadTask>) {
  const ts = now();
  state.tasks = state.tasks.map((t) => (t.id === taskId ? { ...t, ...patch, updatedAt: ts } : t));
  emitChange();
}

function removeTaskInternal(taskId: string) {
  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  emitChange();
}

async function ensureInit() {
  if (inited) return;
  inited = true;

  // 异步加载状态（包含分区信息补全）
  state = await loadDownloadStateImpl();

  try {
    const settings = await loadSettings();
    await applyDownloadSettings(settings);
  } catch (e) {
    console.warn('[downloads] init failed:', e);
    try {
      const exists = await RNFS.exists(downloadRoot);
      if (!exists) await RNFS.mkdir(downloadRoot);
    } catch {}
  }

  // 清理残留文件：扫描 downloadRoot，删除没有对应任务或已下载记录的目录
  await cleanupOrphanedDownloads();

  // If the app restarts mid-download, mark them paused.
  let changed = false;
  state.tasks = state.tasks.map((t) => {
    if (t.status === 'downloading') {
      changed = true;
      return { ...t, status: 'paused', phase: null, pausedByUser: false };
    }
    return t;
  });
  if (changed) emitChange();

  // Subscribe native downloader events.
  if (Platform.OS === 'android' && isNativeDownloaderAvailable() && !nativeSub) {
    nativeSub = addNativeDownloadUpdateListener(handleNativeUpdate);
  }

  // Subscribe settings changes (download settings affect queue/concurrency/policies)
  if (!settingsSub) {
    settingsSub = DeviceEventEmitter.addListener(SETTINGS_CHANGED_EVENT, (next: SettingsValues) => {
      applyDownloadSettings(next).catch((e) => console.warn('[downloads] applyDownloadSettings failed:', e));
    });
  }

  // Auto-resume tasks that weren't explicitly paused by the user.
  if (!autoResumeStarted) {
    autoResumeStarted = true;
    setTimeout(() => {
      autoResumePendingDownloads().catch((e) => console.warn('[downloads] autoResume failed:', e));
    }, 300);
  }
}

/**
 * 清理残留的下载目录。
 * 当下载中断（如崩溃、杀进程）时，可能留下未完成的任务目录。
 * 扫描 downloadRoot，删除没有对应 active task 或 downloaded 记录的目录。
 */
async function cleanupOrphanedDownloads() {
  if (!downloadRoot) return;
  try {
    const exists = await RNFS.exists(downloadRoot);
    if (!exists) return;
  } catch {
    return;
  }

  try {
    const entries = await RNFS.readDir(downloadRoot);
    const bvidSet = new Set([
      ...state.tasks.map((t) => t.bvid),
      ...state.downloaded.map((d) => d.bvid),
    ]);

    for (const entry of entries) {
      if (entry.isDirectory()) {
        // 目录名通常是 bvid（如 BV1xx...）
        const bvid = entry.name;
        if (!bvidSet.has(bvid)) {
          // 没有对应的任务或已下载记录，视为残留
          console.info('[downloads] 清理残留目录:', entry.name);
          try {
            await RNFS.unlink(entry.path); // 递归删除目录
          } catch (e) {
            console.warn('[downloads] 清理残留目录失败:', entry.path, e);
          }
        }
      }
    }
  } catch (e) {
    console.warn('[downloads] 扫描残留目录失败:', e);
  }
}

function buildDashDataFromTask(task: DownloadTask): DownloadedVideoItem['dashData'] {
  if (!task.videoPath || !task.videoTrack) {
    throw new Error('missing video track info');
  }

  const video = {
    id: task.videoTrack.id,
    baseUrl: toFileUri(task.videoPath),
    backupUrl: [],
    bandwidth: task.videoTrack.bandwidth,
    mimeType: task.videoTrack.mimeType,
    codecs: task.videoTrack.codecs,
    width: task.videoTrack.width,
    height: task.videoTrack.height,
    frameRate: task.videoTrack.frameRate,
    codecid: task.videoTrack.codecid,
    segmentBase: task.videoTrack.segmentBase,
  };

  const audio = task.audioPath && task.audioTrack
    ? [{
        id: task.audioTrack.id,
        baseUrl: toFileUri(task.audioPath),
        backupUrl: [],
        bandwidth: task.audioTrack.bandwidth,
        mimeType: task.audioTrack.mimeType,
        codecs: task.audioTrack.codecs,
        segmentBase: task.audioTrack.segmentBase,
      }]
    : [];

  return {
    duration: task.duration || 0,
    video: [video],
    audio,
  };
}

async function finalizeTaskToDownloaded(taskId: string, bytesFromNative?: number) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  // 如果任务没有 tid/tname，尝试从 API 获取
  if (task.tid === undefined || task.tid === 0) {
    try {
      const view = await fetchVideoDetail(task.bvid);
      if (view && typeof (view as any).tid === 'number') {
        task.tid = (view as any).tid;
        task.tname = (view as any).tname || (view as any).typename || '';
        console.info(`[downloads] 分区信息: ${task.bvid} tid=${task.tid} tname="${task.tname}"`);
      } else {
        console.warn(`[downloads] 未找到分区: ${task.bvid} tid=${(view as any)?.tid}`);
      }
    } catch (e) {
      console.warn('[downloads] 获取分区失败:', task.bvid, e);
    }
  }

  const dashData = buildDashDataFromTask(task);
  const bytes = typeof bytesFromNative === 'number' && bytesFromNative > 0
    ? Math.floor(bytesFromNative)
    : (typeof task.downloadedBytes === 'number' ? task.downloadedBytes : 0);
  console.info(`[downloads] 保存下载项: ${task.bvid}, tid=${task.tid}, tname=${task.tname}, bytes=${bytes}`);

  // 下载元数据（弹幕、字幕、简介等）
  const dir = task.videoPath ? task.videoPath.split('/').slice(0, -1).join('/') : '';
  let metadata: DownloadTask['metadata'] = {};
  if (dir) {
    try {
      metadata = await downloadMetadata(task, dir);
    } catch (e) {
      console.warn('[downloads] 下载元数据失败:', task.bvid, e);
    }
  }

  const downloaded: DownloadedVideoItem = {
    id: task.bvid,
    bvid: task.bvid,
    aid: task.aid,
    cid: task.cid,
    title: task.title,
    cover: task.cover,
    upName: task.upName,
    duration: task.duration,
    tid: task.tid,
    tname: task.tname,
    qn: task.qn,
    audioId: task.audioId,
    bytes,
    downloadedAt: now(),
    videoPath: task.videoPath || '',
    audioPath: task.audioPath,
    dashData,
    metadata: metadata || {},
  };

  state.downloaded = [downloaded, ...state.downloaded.filter((d) => d.bvid !== task.bvid)];
  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  emitChange();
}

function normalizeNativeStatus(input: string | undefined, fallback: DownloadStatus): DownloadStatus {
  const s = String(input || '').toLowerCase();
  switch (s) {
    case 'running':
    case 'downloading':
    case 'progress':
      return 'downloading';
    case 'waiting':
    case 'pending':
    case 'queued':
      return 'queued';
    case 'paused':
    case 'stalled':
      return 'paused';
    case 'completed':
    case 'success':
      return 'completed';
    case 'error':
    case 'failed':
      return 'error';
    default:
      return fallback;
  }
}

function handleNativeUpdate(update: NativeDownloadUpdate) {
  const task = state.tasks.find((t) => t.id === update.taskId);
  if (!task) return;

  const downloadedBytesRaw = update.downloadedBytes ?? task.downloadedBytes ?? 0;
  const totalBytesRaw = update.totalBytes ?? task.totalBytes ?? 0;
  const preallocatedBytesRaw = update.preallocatedBytes ?? task.preallocatedBytes ?? 0;
  const downloadedBytes = Number.isFinite(Number(downloadedBytesRaw)) ? Number(downloadedBytesRaw) : 0;
  const totalBytes = Number.isFinite(Number(totalBytesRaw)) ? Number(totalBytesRaw) : 0;
  const preallocatedBytes = Number.isFinite(Number(preallocatedBytesRaw)) ? Number(preallocatedBytesRaw) : 0;
  const progress =
    totalBytes > 0
      ? Math.min(100, Math.floor((downloadedBytes / totalBytes) * 100))
      : (Number.isFinite(task.progress) ? task.progress : 0);

  const status = normalizeNativeStatus(String(update.status || task.status), task.status);

  // compute instantaneous speed using previous sample
  const prevBytes = Number.isFinite(task.downloadedBytes) ? Number(task.downloadedBytes) : 0;
  const prevTs = Number.isFinite(task.updatedAt) ? Number(task.updatedAt) : task.createdAt;
  const dtSec = Math.max((now() - prevTs) / 1000, 0.001);
  const delta = downloadedBytes - prevBytes;
  const instSpeed = status === 'downloading' && delta > 0 ? delta / dtSec : 0;

  updateTask(update.taskId, {
    status,
    phase: (update.phase as any) ?? task.phase,
    downloadedBytes,
    totalBytes,
    preallocatedBytes,
    progress,
    instSpeed,
    error: update.error ? String(update.error) : undefined,
  });

  if (status === 'completed') {
    finalizeTaskToDownloaded(update.taskId, downloadedBytes);
  }
}

async function prepareAndStart(
  taskId: string,
  options?: { auto?: boolean; requestNotificationPermission?: boolean }
) {
  await ensureInit();

  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  if (task.status === 'paused') {
    // User paused before we started.
    return;
  }

  if (Platform.OS !== 'android' || !isNativeDownloaderAvailable()) {
    updateTask(taskId, { status: 'error', error: 'Native downloader not available' });
    return;
  }

  try {
    const hasNotifPerm = await ensurePostNotificationsPermission({
      request: options?.requestNotificationPermission !== false,
    });
    if (!hasNotifPerm) {
      updateTask(taskId, {
        status: options?.auto ? 'paused' : 'error',
        phase: null,
        error: '缺少通知权限，无法后台下载（请在系统设置中允许通知）',
      });
      return;
    }

    // 1) Resolve cid/aid/tid
    const view = await fetchVideoDetail(task.bvid);
    const cid = Number((view as any)?.pages?.[0]?.cid || 0) || undefined;
    const aid = Number((view as any)?.aid || 0) || undefined;
    const tidRaw = (view as any)?.tid;
    const tid = typeof tidRaw === 'number' && tidRaw > 0 ? tidRaw : undefined;
    const tname = String((view as any)?.tname || (view as any)?.typename || '');
    if (!cid) throw new Error('无法获取 cid');

    updateTask(taskId, { cid, aid, tid: tid ?? 0, tname });

    // 2) Fetch DASH
    const dashResp = await fetchVideoPlayDash({
      bvid: task.bvid,
      cid,
      qn: task.qn,
      fourk: 1,
    });

    const parsedDash = parseBiliDash(dashResp?.dash);
    if (!parsedDash || !Array.isArray(parsedDash.video) || parsedDash.video.length === 0) {
      throw new Error('DASH 数据为空');
    }

    const pickedVideo = pickBestVideoTrack(parsedDash.video as any[], task.qn);
    const pickedAudio = pickBestAudioTrack(parsedDash.audio as any[], task.audioId);
    if (!pickedVideo?.baseUrl) throw new Error('未找到可用视频轨道');

    const headers = await buildHeadersForBili(task.bvid);

    // 3) Build paths
    const dir = `${downloadRoot}/${safeName(task.bvid)}`;
    if (!(await RNFS.exists(dir))) await RNFS.mkdir(dir);

    const videoExt = String(pickedVideo.mimeType || '').includes('mp4') ? 'mp4' : 'bin';
    const audioExt = String(pickedAudio?.mimeType || '').includes('mp4') ? 'm4a' : 'bin';

    const videoPath = `${dir}/video_${safeName(String(pickedVideo.id))}_${safeName(String(pickedVideo.codecid || ''))}.${videoExt}`;
    const audioPath = pickedAudio?.baseUrl ? `${dir}/audio_${safeName(String(pickedAudio.id))}.${audioExt}` : undefined;

    const videoTrack = {
      id: Number(pickedVideo.id),
      bandwidth: Number(pickedVideo.bandwidth || 0),
      mimeType: String(pickedVideo.mimeType || pickedVideo.mime_type || 'video/mp4'),
      codecs: String(pickedVideo.codecs || ''),
      width: Number(pickedVideo.width || 0),
      height: Number(pickedVideo.height || 0),
      frameRate: pickedVideo.frameRate || pickedVideo.frame_rate,
      codecid: typeof pickedVideo.codecid === 'number' ? pickedVideo.codecid : undefined,
      segmentBase: pickedVideo.segmentBase,
    };

    const audioTrack = pickedAudio?.baseUrl
      ? {
          id: Number(pickedAudio.id),
          bandwidth: Number(pickedAudio.bandwidth || 0),
          mimeType: String(pickedAudio.mimeType || pickedAudio.mime_type || 'audio/mp4'),
          codecs: String(pickedAudio.codecs || ''),
          segmentBase: pickedAudio.segmentBase,
        }
      : undefined;

    updateTask(taskId, {
      status: 'queued',
      phase: null,
      videoUrl: pickedVideo.baseUrl,
      audioUrl: pickedAudio?.baseUrl,
      videoPath,
      audioPath,
      videoTrack,
      audioTrack,
      progress: 0,
      downloadedBytes: 0,
      totalBytes: undefined,
      error: undefined,
    });

    const latest = state.tasks.find((t) => t.id === taskId);
    if (!latest || latest.status === 'paused') return;

    await nativeStartDownload({
      taskId,
      title: task.title,
      videoUrl: pickedVideo.baseUrl,
      videoPath,
      audioUrl: pickedAudio?.baseUrl,
      audioPath,
      headers,
    });

    // Keep JS state as queued; native will emit the real status when it actually starts.
    updateTask(taskId, { status: 'queued', phase: null, pausedByUser: false, instSpeed: 0 });
  } catch (e: any) {
    updateTask(taskId, {
      status: options?.auto ? 'paused' : 'error',
      phase: null,
      pausedByUser: false,
      instSpeed: 0,
      error: String(e?.message || e || '下载失败'),
    });
  }
}

export async function getDownloadsState(): Promise<DownloadState> {
  await ensureInit();
  return state;
}

export function getDownloadsStateSync(): DownloadState {
  return state;
}

export async function enqueueDownload(video: VideoCard, options?: { qn?: number; audioId?: number }): Promise<string> {
  await ensureInit();

  const existsDownloaded = state.downloaded.some((d) => d.bvid === video.bvid);
  const existsTask = state.tasks.some((t) => t.bvid === video.bvid && t.status !== 'error');
  if (existsDownloaded || existsTask) return video.bvid;

  const qn = typeof options?.qn === 'number' ? options.qn : 80;
  const audioId = typeof options?.audioId === 'number' ? options.audioId : 30280;

  // 预检查：获取预估文件大小并检查可用空间
  try {
    const view = await fetchVideoDetail(video.bvid);
    const cid = Number((view as any)?.pages?.[0]?.cid || 0) || undefined;
    if (!cid) throw new Error('无法获取视频信息');

    const dashResp = await fetchVideoPlayDash({ bvid: video.bvid, cid, qn, fourk: 1 });
    const parsedDash = parseBiliDash(dashResp?.dash);

    if (!parsedDash || !Array.isArray(parsedDash.video)) {
      throw new Error('无法获取视频资源');
    }

    // 估算视频 + 音频总大小
    let estimatedBytes = 0;
    const pickedVideo = pickBestVideoTrack(parsedDash.video as any[], qn);
    const pickedAudio = pickBestAudioTrack(parsedDash.audio as any[], audioId);
    if (pickedVideo?.bandwidth) {
      estimatedBytes += Math.ceil((pickedVideo.bandwidth * (video.duration || 600)) / 8);
    }
    if (pickedAudio?.bandwidth) {
      estimatedBytes += Math.ceil((pickedAudio.bandwidth * (video.duration || 600)) / 8);
    }

    // 至少预留 20% 缓冲
    const requiredSpace = Math.ceil(estimatedBytes * 1.2);

    // 获取可用空间
    const freeSpace = await getAvailableDiskSpace();
    if (freeSpace !== null && freeSpace < requiredSpace) {
      throw new Error(`存储空间不足，需要约 ${formatFileSizeForError(requiredSpace)}，可用 ${formatFileSizeForError(freeSpace)}`);
    }
  } catch (e: any) {
    // 如果是空间不足错误，直接抛出；其他错误（如网络问题）可以忽略，让后续下载处理
    if (e.message?.includes('空间不足')) {
      throw e;
    }
    console.warn('[downloads] 预检查跳过:', e.message);
  }

  const task: DownloadTask = {
    id: `dl_${video.bvid}_${now()}`,
    bvid: video.bvid,
    aid: video.aid,
    title: video.title,
    cover: video.cover,
    upName: video.upName,
    duration: video.duration,
    qn,
    audioId,
    status: 'queued',
    phase: null,
    progress: 0,
    createdAt: now(),
    updatedAt: now(),
  };

  state.tasks = [task, ...state.tasks];
  emitChange();

  // Fire-and-forget
  prepareAndStart(task.id);

  return task.id;
}

export async function pauseDownload(taskId: string): Promise<void> {
  await ensureInit();
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  try {
    if (Platform.OS === 'android' && isNativeDownloaderAvailable()) {
      await nativePauseDownload(taskId);
    }
  } catch (e) {
    console.warn('[downloads] pause failed:', e);
  }

  updateTask(taskId, { status: 'paused', phase: null, pausedByUser: true, instSpeed: 0 });
}

export async function resumeDownload(taskId: string): Promise<void> {
  await ensureInit();
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  if (Platform.OS !== 'android' || !isNativeDownloaderAvailable()) {
    updateTask(taskId, { status: 'error', error: 'Native downloader not available' });
    return;
  }

  const hasNotifPerm = await ensurePostNotificationsPermission();
  if (!hasNotifPerm) {
    updateTask(taskId, { status: 'error', error: '缺少通知权限，无法后台下载（请在系统设置中允许通知）' });
    return;
  }

  // If already prepared, native resume will continue. Otherwise, prepare again.
  if (task.videoUrl && task.videoPath) {
    try {
      await nativeResumeDownload(taskId);
      updateTask(taskId, { status: 'queued', phase: null, error: undefined, pausedByUser: false, instSpeed: 0 });
    } catch (e: any) {
      updateTask(taskId, { status: 'error', error: String(e?.message || e || 'resume failed') });
    }
    return;
  }

  updateTask(taskId, { status: 'queued', phase: null, error: undefined, pausedByUser: false });
  prepareAndStart(taskId);
}

export async function removeTask(taskId: string): Promise<void> {
  await ensureInit();
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;

  try {
    if (Platform.OS === 'android' && isNativeDownloaderAvailable()) {
      await nativeCancelDownload(taskId, true);
    }
  } catch {}

  // Cleanup local files (best-effort)
  const parentDir = dirname(task.videoPath || '') || dirname(task.audioPath || '');
  if (parentDir) {
    try {
      if (await RNFS.exists(parentDir)) await RNFS.unlink(parentDir);
    } catch {}
  } else {
    try {
      if (task.videoPath && (await RNFS.exists(task.videoPath))) await RNFS.unlink(task.videoPath);
    } catch {}
    try {
      if (task.audioPath && (await RNFS.exists(task.audioPath))) await RNFS.unlink(task.audioPath);
    } catch {}
  }

  removeTaskInternal(taskId);
}

export async function removeDownloaded(bvid: string): Promise<void> {
  await ensureInit();
  const item = state.downloaded.find((d) => d.bvid === bvid);
  if (!item) return;

  const parentDir = dirname(item.videoPath || '') || dirname(item.audioPath || '');
  if (parentDir) {
    try {
      if (await RNFS.exists(parentDir)) await RNFS.unlink(parentDir);
    } catch {}
  } else {
    try {
      if (item.videoPath && (await RNFS.exists(item.videoPath))) await RNFS.unlink(item.videoPath);
    } catch {}

    try {
      if (item.audioPath && (await RNFS.exists(item.audioPath))) await RNFS.unlink(item.audioPath);
    } catch {}
  }

  state.downloaded = state.downloaded.filter((d) => d.bvid !== bvid);
  emitChange();
}

export async function exportDownloaded(bvid: string): Promise<{ videoUri: string; audioUri?: string }> {
  await ensureInit();

  if (Platform.OS !== 'android' || !isNativeDownloaderAvailable()) {
    throw new Error('export only supported on Android native downloader');
  }

  const item = state.downloaded.find((d) => d.bvid === bvid);
  if (!item) throw new Error('not found');
  if (!item.videoPath) throw new Error('missing file');

  const videoExt = item.videoPath.includes('.') ? item.videoPath.split('.').pop() : 'mp4';
  const videoName = `${safeName(item.title || item.bvid)}_${safeName(item.bvid)}.${safeName(String(videoExt || 'mp4'))}`;
  const videoUri = await nativeExportToDownloads({
    srcPath: item.videoPath,
    displayName: videoName,
    mimeType: 'video/mp4',
  });

  let audioUri: string | undefined;
  if (item.audioPath) {
    const audioExt = item.audioPath.includes('.') ? item.audioPath.split('.').pop() : 'm4a';
    const audioName = `${safeName(item.title || item.bvid)}_${safeName(item.bvid)}.${safeName(String(audioExt || 'm4a'))}`;
    audioUri = await nativeExportToDownloads({
      srcPath: item.audioPath,
      displayName: audioName,
      mimeType: 'audio/mp4',
    });
  }

  return { videoUri, audioUri };
}

export function downloadedToVideoCard(item: DownloadedVideoItem): VideoCard {
  return {
    aid: item.aid || 0,
    bvid: item.bvid,
    title: item.title,
    cover: item.cover,
    upName: item.upName,
    play: 0,
    danmaku: 0,
    duration: item.duration,
    offlineSource: {
      qn: item.qn,
      audioId: item.audioId,
      bytes: item.bytes,
      downloadedAt: item.downloadedAt,
      videoPath: toFileUri(item.videoPath),
      audioPath: item.audioPath ? toFileUri(item.audioPath) : undefined,
      dashData: item.dashData,
    },
  };
}

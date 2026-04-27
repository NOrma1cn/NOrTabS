import { requireOptionalNativeModule } from 'expo-modules-core';

const NativeDownloader = requireOptionalNativeModule<any>('ExpoNativeDownloader');

export const NATIVE_DOWNLOAD_UPDATE_EVENT = 'ExpoNativeDownloader.onUpdate' as const;

export type NativeDownloadUpdate = {
  taskId: string;
  status: 'queued' | 'downloading' | 'paused' | 'completed' | 'error' | 'cancelled' | string;
  phase?: 'video' | 'audio' | string | null;
  downloadedBytes?: number;
  totalBytes?: number;
  preallocatedBytes?: number;
  error?: string | null;
};

export function isNativeDownloaderAvailable(): boolean {
  return !!NativeDownloader;
}

export function addNativeDownloadUpdateListener(listener: (u: NativeDownloadUpdate) => void) {
  if (!NativeDownloader?.addListener) return { remove: () => {} };
  return NativeDownloader.addListener(NATIVE_DOWNLOAD_UPDATE_EVENT, (payload: any) => {
    // 移除调试日志
    listener(payload as NativeDownloadUpdate);
  });
}

export async function nativeStartDownload(options: {
  taskId: string;
  title: string;
  videoUrl: string;
  videoPath: string;
  audioUrl?: string;
  audioPath?: string;
  headers: Record<string, string>;
}) {
  if (!NativeDownloader) throw new Error('Native downloader not available');
  return NativeDownloader.start(
    options.taskId,
    options.title,
    options.videoUrl,
    options.videoPath,
    options.audioUrl ?? null,
    options.audioPath ?? null,
    options.headers
  );
}

export async function nativePauseDownload(taskId: string) {
  if (!NativeDownloader) throw new Error('Native downloader not available');
  return NativeDownloader.pause(taskId);
}

export async function nativeResumeDownload(taskId: string) {
  if (!NativeDownloader) throw new Error('Native downloader not available');
  return NativeDownloader.resume(taskId);
}

export async function nativeCancelDownload(taskId: string, deleteFiles: boolean) {
  if (!NativeDownloader) throw new Error('Native downloader not available');
  return NativeDownloader.cancel(taskId, deleteFiles);
}

export async function nativeConfigureDownloader(config: {
  maxConcurrent: number;
  wifiOnly: boolean;
  maxRetries: number;
}) {
  if (!NativeDownloader) return;
  if (typeof NativeDownloader.configure !== 'function') return;
  return NativeDownloader.configure(
    Number(config.maxConcurrent || 1),
    !!config.wifiOnly,
    Number.isFinite(config.maxRetries) ? Number(config.maxRetries) : 3
  );
}

export async function nativeExportToDownloads(options: {
  srcPath: string;
  displayName: string;
  mimeType?: string;
}): Promise<string> {
  if (!NativeDownloader) throw new Error('Native downloader not available');
  if (typeof NativeDownloader.exportToDownloads !== 'function') {
    throw new Error('exportToDownloads not supported');
  }
  return NativeDownloader.exportToDownloads(options.srcPath, options.displayName, options.mimeType ?? null);
}

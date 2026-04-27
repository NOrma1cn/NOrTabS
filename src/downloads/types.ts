export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'completed' | 'error';

export type DownloadPhase = 'video' | 'audio' | 'finalizing' | null;

export interface DownloadTask {
  id: string;
  bvid: string;
  aid?: number;
  cid?: number;
  title: string;
  cover: string;
  upName: string;
  duration: number;

  // 分区信息
  tid?: number;
  tname?: string;  // 分区名称，如"动画"、"音乐"、"番剧"等

  qn: number;
  audioId: number;

  status: DownloadStatus;
  phase: DownloadPhase;

  totalBytes?: number;
  downloadedBytes?: number;
  preallocatedBytes?: number; // 已预分配但未下载的空间
  progress: number; // 0..100

  videoUrl?: string;
  audioUrl?: string;
  videoPath?: string; // local absolute path
  audioPath?: string; // local absolute path

  // track metadata (needed to build local dashData after completion)
  videoTrack?: {
    id: number;
    bandwidth: number;
    mimeType: string;
    codecs: string;
    width: number;
    height: number;
    frameRate?: string;
    codecid?: number;
    segmentBase?: {
      initialization?: string;
      indexRange?: string;
    };
  };
  audioTrack?: {
    id: number;
    bandwidth: number;
    mimeType: string;
    codecs: string;
    segmentBase?: {
      initialization?: string;
      indexRange?: string;
    };
  };

  // react-native-fs job state
  currentJobId?: number;

  // If true, the task was explicitly paused by the user (should not auto-resume on launch).
  pausedByUser?: boolean;

  error?: string;
  createdAt: number;
  updatedAt: number;

  // instantaneous speed (bytes/sec) computed on last native update; optional
  instSpeed?: number;

  // metadata for offline playback
  metadata?: {
    danmakuPath?: string;      // 弹幕 XML 文件路径
    subtitlePaths?: string[];  // 字幕 JSON 文件路径列表
    description?: string;      // 视频简介
    tags?: string[];           // 标签
    viewPoints?: ViewPoint[];  // 分段章节信息
  };
}

export interface ViewPoint {
  title: string;
  desc?: string;
  start: number; // seconds
  end?: number;
}

export interface DownloadedVideoItem {
  id: string; // usually bvid
  bvid: string;
  aid?: number;
  cid?: number;
  title: string;
  cover: string;
  upName: string;
  duration: number;

  // 分区信息
  tid?: number;
  tname?: string;

  qn: number;
  audioId: number;

  bytes: number;
  downloadedAt: number;

  // local absolute paths
  videoPath: string;
  audioPath?: string;

  // Playback dashData referencing file:// URIs
  dashData: {
    duration: number;
    video: Array<{
      id: number;
      baseUrl: string;
      backupUrl?: string[];
      bandwidth: number;
      mimeType: string;
      codecs: string;
      width: number;
      height: number;
      frameRate?: string;
      codecid?: number;
      segmentBase?: {
        initialization?: string;
        indexRange?: string;
      };
    }>;
    audio: Array<{
      id: number;
      baseUrl: string;
      backupUrl?: string[];
      bandwidth: number;
      mimeType: string;
      codecs: string;
      segmentBase?: {
        initialization?: string;
        indexRange?: string;
      };
    }>;
  };

  // metadata for offline playback
  metadata: {
    danmakuPath?: string;      // 弹幕 XML 文件路径
    subtitlePaths?: string[];  // 字幕 JSON 文件路径列表
    description?: string;      // 视频简介
    tags?: string[];           // 标签
    viewPoints?: ViewPoint[];  // 分段章节信息
  };
}

export interface DownloadState {
  tasks: DownloadTask[];
  downloaded: DownloadedVideoItem[];
  currentSpeed?: number; // MB/s aggregate instantaneous speed
}

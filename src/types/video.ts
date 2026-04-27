export interface VideoCard {
  aid: number;
  bvid: string;
  title: string;
  cover: string;
  upName: string;
  upMid?: number;
  upFace?: string;
  play: number;
  danmaku: number;
  duration: number; // 秒
  tag?: string;
  publishDate?: string; // 发布日期
  /**
   * 离线下载后用于本地播放的数据（MVP：仅支持单一画质轨道）
   * - dashData 里 baseUrl 会被替换为 file:// 本地文件路径
   */
  offlineSource?: {
    qn: number;
    audioId: number;
    bytes?: number;
    downloadedAt: number;
    videoPath: string; // file://...
    audioPath?: string; // file://...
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
  };
}

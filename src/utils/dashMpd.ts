/**
 * DASH MPD 生成器
 * 将 B站返回的 DASH 数据转换为标准 MPD manifest
 */

export interface DashVideoTrack {
  id: number;           // 清晰度 qn
  baseUrl: string;      // 视频流 URL
  backupUrl?: string[]; // 备用 URL
  bandwidth: number;    // 带宽 (bps)
  mimeType: string;     // 如 video/mp4
  codecs: string;       // 如 avc1.640032
  width: number;
  height: number;
  frameRate: string;    // 如 "30.000"
  codecid: number;      // 7=AVC, 12=HEVC, 13=AV1
  sar?: string;         // Sample Aspect Ratio
  segmentBase?: {
    initialization: string;  // 如 "0-999"
    indexRange: string;      // 如 "1000-1999"
  };
}

export interface DashAudioTrack {
  id: number;           // 音质代码 30216/30232/30280
  baseUrl: string;
  backupUrl?: string[];
  bandwidth: number;
  mimeType: string;     // 如 audio/mp4
  codecs: string;       // 如 mp4a.40.2
  codecid: number;
  segmentBase?: {
    initialization: string;
    indexRange: string;
  };
}

export interface DashData {
  duration: number;     // 秒
  minBufferTime?: number;
  video: DashVideoTrack[];
  audio: DashAudioTrack[];
}

/**
 * 生成 MPD XML
 */
export function generateMpd(dash: DashData): string {
  const duration = dash.duration || 0;
  const minBufferTime = dash.minBufferTime || 1.5;

  // 格式化 ISO 8601 持续时间
  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = (seconds % 60).toFixed(3);
    if (h > 0) {
      return `PT${h}H${m}M${s}S`;
    } else if (m > 0) {
      return `PT${m}M${s}S`;
    }
    return `PT${s}S`;
  };

  // 按 codec 分组视频轨道
  const videoByCodec: Record<string, DashVideoTrack[]> = {};
  (dash.video || []).forEach(v => {
    const codecKey = v.codecid === 7 ? 'avc' : v.codecid === 12 ? 'hevc' : v.codecid === 13 ? 'av1' : 'other';
    if (!videoByCodec[codecKey]) videoByCodec[codecKey] = [];
    videoByCodec[codecKey].push(v);
  });

  // 优先选择 AVC (兼容性最好)，然后 HEVC，最后 AV1
  const codecPriority = ['avc', 'hevc', 'av1', 'other'];
  let selectedVideos: DashVideoTrack[] = [];
  for (const codec of codecPriority) {
    if (videoByCodec[codec] && videoByCodec[codec].length > 0) {
      selectedVideos = videoByCodec[codec];
      break;
    }
  }

  // 选择最高音质的音轨
  const audios = (dash.audio || []).sort((a, b) => b.bandwidth - a.bandwidth);
  const selectedAudio = audios[0];

  // 生成视频 AdaptationSet
  const videoRepresentations = selectedVideos
    .sort((a, b) => b.bandwidth - a.bandwidth)
    .map((v, idx) => {
      const segBase = v.segmentBase;
      return `
      <Representation id="video_${idx}" bandwidth="${v.bandwidth}" codecs="${v.codecs}"
                      mimeType="${v.mimeType}" width="${v.width}" height="${v.height}"
                      frameRate="${v.frameRate}" sar="${v.sar || '1:1'}">
        <BaseURL>${escapeXml(v.baseUrl)}</BaseURL>
        ${segBase ? `
        <SegmentBase indexRange="${segBase.indexRange}">
          <Initialization range="${segBase.initialization}"/>
        </SegmentBase>` : ''}
      </Representation>`;
    })
    .join('\n');

  // 生成音频 AdaptationSet
  let audioRepresentation = '';
  if (selectedAudio) {
    const segBase = selectedAudio.segmentBase;
    audioRepresentation = `
    <AdaptationSet contentType="audio" mimeType="${selectedAudio.mimeType}" lang="und">
      <Representation id="audio_0" bandwidth="${selectedAudio.bandwidth}" codecs="${selectedAudio.codecs}">
        <BaseURL>${escapeXml(selectedAudio.baseUrl)}</BaseURL>
        ${segBase ? `
        <SegmentBase indexRange="${segBase.indexRange}">
          <Initialization range="${segBase.initialization}"/>
        </SegmentBase>` : ''}
      </Representation>
    </AdaptationSet>`;
  }

  const mpd = `<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011"
     profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"
     type="static"
     mediaPresentationDuration="${formatDuration(duration)}"
     minBufferTime="${formatDuration(minBufferTime)}">
  <Period duration="${formatDuration(duration)}">
    <AdaptationSet contentType="video" mimeType="${selectedVideos[0]?.mimeType || 'video/mp4'}">
      ${videoRepresentations}
    </AdaptationSet>
    ${audioRepresentation}
  </Period>
</MPD>`;

  return mpd.trim();
}

/**
 * 将 B站 API 返回的 dash 数据转换为标准格式
 */
export function parseBiliDash(biliDash: any): DashData | null {
  if (!biliDash) return null;

  const video: DashVideoTrack[] = (biliDash.video || []).map((v: any) => ({
    id: v.id,
    baseUrl: v.baseUrl || v.base_url,
    backupUrl: v.backupUrl || v.backup_url,
    bandwidth: v.bandwidth,
    mimeType: v.mimeType || v.mime_type || 'video/mp4',
    codecs: v.codecs,
    width: v.width,
    height: v.height,
    frameRate: v.frameRate || v.frame_rate || '30',
    codecid: v.codecid,
    sar: v.sar,
    segmentBase: v.SegmentBase || v.segment_base ? {
      initialization: (v.SegmentBase || v.segment_base)?.Initialization || (v.SegmentBase || v.segment_base)?.initialization,
      indexRange: (v.SegmentBase || v.segment_base)?.indexRange || (v.SegmentBase || v.segment_base)?.index_range,
    } : undefined,
  }));

  const audio: DashAudioTrack[] = (biliDash.audio || []).map((a: any) => ({
    id: a.id,
    baseUrl: a.baseUrl || a.base_url,
    backupUrl: a.backupUrl || a.backup_url,
    bandwidth: a.bandwidth,
    mimeType: a.mimeType || a.mime_type || 'audio/mp4',
    codecs: a.codecs,
    codecid: a.codecid || 0,
    segmentBase: a.SegmentBase || a.segment_base ? {
      initialization: (a.SegmentBase || a.segment_base)?.Initialization || (a.SegmentBase || a.segment_base)?.initialization,
      indexRange: (a.SegmentBase || a.segment_base)?.indexRange || (a.SegmentBase || a.segment_base)?.index_range,
    } : undefined,
  }));

  return {
    duration: biliDash.duration || 0,
    minBufferTime: biliDash.minBufferTime || biliDash.min_buffer_time || 1.5,
    video,
    audio,
  };
}

/**
 * 编码器偏好类型
 */
export type CodecPreference = 'auto' | 'avc' | 'hevc' | 'av1';

/**
 * 获取指定清晰度的视频和音频直链
 * 用于不支持 MPD 的播放器回退方案
 *
 * @param dash DASH 数据
 * @param targetQn 目标清晰度
 * @param codecPreference 编码器偏好（auto=自动选最佳兼容性, avc/hevc/av1=用户偏好）
 */
export function getDashDirectUrls(
  dash: DashData,
  targetQn?: number,
  codecPreference: CodecPreference = 'auto'
): {
  videoUrl: string | null;
  videoBackupUrls: string[];
  audioUrl: string | null;
  audioBackupUrls: string[];
  width: number;
  height: number;
  qn: number;
  codecid: number;
} {
  const allVideos = [...(dash.video || [])];

  if (allVideos.length === 0) {
    console.warn('[getDashDirectUrls] No video tracks available');
    return {
      videoUrl: null,
      videoBackupUrls: [],
      audioUrl: null,
      audioBackupUrls: [],
      width: 0,
      height: 0,
      qn: 0,
      codecid: 0,
    };
  }

  // 按编码器分组
  const avcVideos = allVideos.filter(v => v.codecid === 7);
  const hevcVideos = allVideos.filter(v => v.codecid === 12);
  const av1Videos = allVideos.filter(v => v.codecid === 13);

  // 根据用户偏好选择编码器，带回退机制
  let videos: DashVideoTrack[] = [];

  const tryCodecs = (priority: number[]): DashVideoTrack[] => {
    for (const codecid of priority) {
      const filtered = codecid === 7 ? avcVideos : codecid === 12 ? hevcVideos : av1Videos;
      if (filtered.length > 0) {
        console.log(`[getDashDirectUrls] Using codec ${codecid === 7 ? 'AVC' : codecid === 12 ? 'HEVC' : 'AV1'} (${filtered.length} tracks)`);
        return filtered;
      }
    }
    // 所有偏好都没有，使用全部可用
    console.log('[getDashDirectUrls] Fallback to all available videos');
    return allVideos;
  };

  switch (codecPreference) {
    case 'avc':
      // 用户偏好 AVC → 回退到 HEVC → AV1 → 全部
      videos = tryCodecs([7, 12, 13]);
      break;
    case 'hevc':
      // 用户偏好 HEVC → 回退到 AVC → AV1 → 全部
      videos = tryCodecs([12, 7, 13]);
      break;
    case 'av1':
      // 用户偏好 AV1 → 回退到 HEVC → AVC → 全部
      videos = tryCodecs([13, 12, 7]);
      break;
    case 'auto':
    default:
      // 自动模式：优先 AVC（兼容性最好）→ HEVC → AV1 → 全部
      videos = tryCodecs([7, 12, 13]);
      break;
  }

  // 按 bandwidth 降序排列
  const sortedVideos = videos.sort((a, b) => b.bandwidth - a.bandwidth);

  // 查找目标清晰度或最高清晰度
  let selectedVideo = sortedVideos[0];
  if (targetQn) {
    const found = sortedVideos.find(v => v.id === targetQn);
    if (found) {
      selectedVideo = found;
    } else {
      // 如果目标清晰度不存在于当前编码器，尝试找最接近的
      const sorted = sortedVideos.slice().sort((a, b) =>
        Math.abs(a.id - targetQn) - Math.abs(b.id - targetQn)
      );
      if (sorted.length > 0) {
        selectedVideo = sorted[0];
        console.log(`[getDashDirectUrls] Target qn ${targetQn} not found, using closest: ${selectedVideo.id}`);
      }
    }
  }

  // 选择最高音质
  const sortedAudios = [...(dash.audio || [])].sort((a, b) => b.bandwidth - a.bandwidth);
  const selectedAudio = sortedAudios[0];

  return {
    videoUrl: selectedVideo?.baseUrl || null,
    videoBackupUrls: selectedVideo?.backupUrl || [],
    audioUrl: selectedAudio?.baseUrl || null,
    audioBackupUrls: selectedAudio?.backupUrl || [],
    width: selectedVideo?.width || 0,
    height: selectedVideo?.height || 0,
    qn: selectedVideo?.id || 0,
    codecid: selectedVideo?.codecid || 0,
  };
}

/**
 * 从 DASH 数据中提取可用的清晰度列表
 */
export function getDashQualities(dash: DashData): Array<{ qn: number; label: string; width: number; height: number }> {
  const qnMap: Record<number, string> = {
    127: '8K 超高清',
    126: '杜比视界',
    125: 'HDR 真彩',
    120: '4K 超清',
    116: '1080P 60帧',
    112: '1080P+ 高码率',
    80: '1080P 高清',
    74: '720P 60帧',
    64: '720P 高清',
    32: '480P 清晰',
    16: '360P 流畅',
  };

  // 去重（同一 qn 可能有多个编码）
  const seen = new Set<number>();
  const qualities: Array<{ qn: number; label: string; width: number; height: number }> = [];

  (dash.video || [])
    .sort((a, b) => b.id - a.id)
    .forEach(v => {
      if (!seen.has(v.id)) {
        seen.add(v.id);
        qualities.push({
          qn: v.id,
          label: qnMap[v.id] || `${v.height}P`,
          width: v.width,
          height: v.height,
        });
      }
    });

  return qualities;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

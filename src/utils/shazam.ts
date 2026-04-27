/**
 * Shazam 音乐识别工具
 * 历史上这里用过 AudD.io 的免 Key 调用方式，但 AudD 官方目前更偏向 token/试用额度模式。
 * 这个文件保留为 TestPad/实验用途：请不要把“无限免费/按 IP 永久限流”当作稳定前提。
 */

export interface AudDResponse {
  status: 'success' | 'error';
  result?: {
    artist: string;
    title: string;
    album?: string;
    release_date?: string;
    label?: string;
    timecode?: string;
    song_link?: string;
    apple_music?: {
      previews?: Array<{ url: string }>;
      artwork?: { url: string };
    };
    spotify?: {
      album?: { images?: Array<{ url: string }> };
      external_urls?: { spotify: string };
    };
  };
  error?: {
    error_code: number;
    error_message: string;
  };
}

/**
 * 从 B站音频流识别歌曲（下载片段后识别）
 * @param audioUrl B站音频流 URL
 * @param startTime 开始时间（秒），默认从头开始
 */
export async function recognizeFromBilibiliAudio(
  audioUrl: string,
  startTime: number = 0
): Promise<AudDResponse> {
  try {
    console.log('[AudD] 下载 B站音频片段:', audioUrl.substring(0, 50) + '...');

    // 下载音频片段（前 2MB，对于纯音频流通常包含大量数据，足以容错）
    const response = await fetch(audioUrl, {
      headers: {
        'Range': 'bytes=0-2000000',
        'Referer': 'https://www.bilibili.com',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`下载失败: ${response.status}`);
    }

    const blob = await response.blob();
    console.log('[AudD] 下载完成，大小:', blob.size, 'bytes');

    // 转换为 base64
    const base64 = await blobToBase64(blob);

    // 调用 AudD API
    const API_URL = 'https://api.audd.io/';
    const formData = new FormData();
    formData.append('audio', base64);
    formData.append('return', 'apple_music,spotify');
    formData.append('api_token', 'test');

    const audDResponse = await fetch(API_URL, {
      method: 'POST',
      body: formData,
    });

    console.log('[AudD] API response status:', audDResponse.status);
    if (!audDResponse.ok) {
      const text = await audDResponse.text();
      console.error('[AudD] API Error Body:', text.substring(0, 200)); // Truncate error
      throw new Error(`API 请求失败: ${audDResponse.status}`);
    }

    const result: AudDResponse = await audDResponse.json();
    console.log('[AudD] API result status:', result.status);
    if (result.status === 'error') {
       console.log('[AudD] Error details:', JSON.stringify(result.error));
    } else {
       console.log('[AudD] Success result (title):', result.result?.title);
    }
    return result;
  } catch (error) {
    console.error('[AudD] 识别失败:', error);
    return {
      status: 'error',
      error: {
        error_code: -1,
        error_message: error instanceof Error ? error.message : '未知错误',
      },
    };
  }
}

/**
 * 从音频 URL 识别歌曲（使用 AudD.io 免费 API）
 * @param audioUrl 音频文件 URL
 * @param startTime 开始时间（秒），默认从头开始
 */
export async function recognizeFromUrl(
  audioUrl: string,
  startTime: number = 0
): Promise<AudDResponse> {
  try {
    console.log('[AudD] 识别音频:', audioUrl);

    // 如果是 B站音频流，使用特殊处理
    if (audioUrl.includes('bilivideo.') || audioUrl.includes('.edge.')) {
      return await recognizeFromBilibiliAudio(audioUrl, startTime);
    }

    // AudD.io 免费 API endpoint
    const API_URL = 'https://api.audd.io/';

    // 构建请求参数
    const formData = new FormData();
    formData.append('url', audioUrl);
    formData.append('return', 'apple_music,spotify');
    formData.append('api_token', 'test');

    const response = await fetch(API_URL, {
      method: 'POST',
      body: formData,
    });

    console.log('[AudD] (Url) API response status:', response.status);
    if (!response.ok) {
      const text = await response.text();
      console.error('[AudD] (Url) API Error Body:', text.substring(0, 200));
      throw new Error(`API 请求失败: ${response.status}`);
    }

    const result: AudDResponse = await response.json();
    console.log('[AudD] (Url) API result status:', result.status);
    return result;
  } catch (error) {
    console.error('[AudD] 识别失败:', error);
    return {
      status: 'error',
      error: {
        error_code: -1,
        error_message: error instanceof Error ? error.message : '未知错误',
      },
    };
  }
}

/**
 * 从本地音频文件识别（通过 base64）
 * @param audioBase64 音频文件的 base64 编码
 */
export async function recognizeFromBase64(audioBase64: string): Promise<AudDResponse> {
  try {
    const API_URL = 'https://api.audd.io/';

    const formData = new FormData();
    formData.append('audio', audioBase64);
    formData.append('return', 'apple_music,spotify');
    formData.append('api_token', 'test');

    const response = await fetch(API_URL, {
      method: 'POST',
      body: formData,
    });

    console.log('[AudD] (Base64) API response status:', response.status);
    if (!response.ok) {
      const text = await response.text();
      console.error('[AudD] (Base64) API Error Body:', text.substring(0, 200));
      throw new Error(`API 请求失败: ${response.status}`);
    }

    const result: AudDResponse = await response.json();
    console.log('[AudD] (Base64) API result status:', result.status);
    return result;
  } catch (error) {
    console.error('[AudD] 识别失败:', error);
    return {
      status: 'error',
      error: {
        error_code: -1,
        error_message: error instanceof Error ? error.message : '未知错误',
      },
    };
  }
}

/**
 * 格式化识别结果
 */
export function formatRecognitionResult(response: AudDResponse): {
  success: boolean;
  title?: string;
  artist?: string;
  album?: string;
  cover?: string;
  link?: string;
  message?: string;
} {
  if (response.status === 'error') {
    return {
      success: false,
      message: response.error?.error_message || '识别失败',
    };
  }

  if (!response.result) {
    return {
      success: false,
      message: '未识别到歌曲',
    };
  }

  const { result } = response;
  const cover =
    result.spotify?.album?.images?.[0]?.url ||
    result.apple_music?.artwork?.url ||
    '';

  const link =
    result.spotify?.external_urls?.spotify ||
    result.song_link ||
    '';

  return {
    success: true,
    title: result.title,
    artist: result.artist,
    album: result.album,
    cover,
    link,
  };
}

/**
 * 将 Blob 转换为 base64
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

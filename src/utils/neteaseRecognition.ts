import 'react-native-get-random-values';
import { v4 as uuid } from 'uuid';

interface NeteaseResponse {
  code: number;
  message?: string;
  data?: any;
  result?: any;
}

/**
 * Call NetEase \"interface\" endpoint for audio match.
 * The official service expects AFP fingerprint in `rawdata`. We currently
 * send base64 audio payload as a best-effort fallback so that the API no longer
 * rejects with \"400 参数错误\" when called from TestPad. If/when an AFP
 * generator is wired in, pass the fingerprint string to `rawdata` instead.
 */
export async function recognizeNetease(rawdata: string): Promise<NeteaseResponse> {
  const endpoint = 'https://interface.music.163.com/api/music/audio/match';

  const formData = new URLSearchParams();
  formData.append('sessionId', uuid());
  formData.append('algorithmCode', 'shazam_v2');
  formData.append('duration', '10');
  formData.append('times', '2');
  formData.append('rawdata', rawdata);
  formData.append('decrypt', '1');

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Referer': 'https://music.163.com',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Netease API error: ${response.status} ${text}`);
    }

    const json = await response.json();
    return json;
  } catch (error) {
    console.error('[Netease] Recognition failed:', error);
    return {
      code: -1,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

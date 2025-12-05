// Bilibili API 封装：基于 https://github.com/SocialSisterYi/bilibili-API-collect 文档
import type { VideoCard } from '../types/video';

const BASE_URL = 'https://api.bilibili.com';
const PASSPORT_BASE_URL = 'https://passport.bilibili.com';

async function request<T>(path: string, params: Record<string, any> = {}): Promise<T> {
  const url = new URL(BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });

  const res = await fetch(url.toString(), {
    credentials: 'include',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
    },
  });

  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status}`);
  }

  const json = await res.json();
  return json as T;
}

async function passportRequest<T>(path: string, params: Record<string, any> = {}): Promise<T> {
  const url = new URL(PASSPORT_BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });

  const res = await fetch(url.toString(), {
    credentials: 'include',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
    },
  });

  if (!res.ok) {
    throw new Error(`Bilibili Passport API error: ${res.status}`);
  }

  const json = await res.json();
  return json as T;
}

// 热门视频列表：https://github.com/SocialSisterYi/bilibili-API-collect/blob/master/docs/video_ranking/popular.md
export interface PopularVideoItem {
  aid: number;
  bvid: string;
  title: string;
  pic: string;
  owner: { mid: number; name: string; face: string };
  stat: { view: number; like: number; danmaku: number; reply: number };
  tname: string;
  duration: number;
  short_link_v2?: string;
}

interface PopularResponse {
  code: number;
  message: string;
  ttl: number;
  data: {
    list: PopularVideoItem[];
  };
}

export async function fetchPopularVideos(page = 1, pageSize = 30): Promise<VideoCard[]> {
  const json = await request<PopularResponse>('/x/web-interface/popular', {
    pn: page,
    ps: pageSize,
  });

  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load popular videos');
  }

  return json.data.list.map((item) => ({
    aid: item.aid,
    bvid: item.bvid,
    title: item.title,
    cover: normalizePic(item.pic),
    upName: item.owner?.name ?? '',
    play: item.stat?.view ?? 0,
    danmaku: item.stat?.danmaku ?? 0,
    duration: item.duration,
    tag: item.tname,
  }));
}

// 视频详情：https://github.com/SocialSisterYi/bilibili-API-collect/blob/master/docs/video/info.md
interface VideoDetailResponse {
  code: number;
  message: string;
  ttl: number;
  data: {
    View: {
      aid: number;
      bvid: string;
      title: string;
      desc: string;
      pic: string;
      owner: { mid: number; name: string; face: string };
      stat: { view: number; like: number; danmaku: number; reply: number }; 
      duration: number;
      tname: string;
      pages: { cid: number; page: number; part: string }[];
    };
  };
}

export async function fetchVideoDetail(bvid?: string, aid?: number) {
  const json = await request<VideoDetailResponse>('/x/web-interface/view/detail', {
    bvid,
    aid,
  });

  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load video detail');
  }

  return json.data.View;
}

// 搜索视频（简化版，未做复杂签名，仅适配公开接口，如果后续 B 站更改规则可能需要调整）：
// https://github.com/SocialSisterYi/bilibili-API-collect/blob/master/docs/search/search_type.md
interface SearchResultItem {
  aid: number;
  bvid: string;
  title: string;
  pic: string;
  duration: string;
  author: string;
  play: number;
  danmaku: number;
}

interface SearchResponse {
  code: number;
  message: string;
  data: {
    result?: SearchResultItem[];
  };
}

export async function searchVideos(keyword: string): Promise<VideoCard[]> {
  if (!keyword.trim()) return [];

  const json = await request<SearchResponse>('/x/web-interface/search/type', {
    search_type: 'video',
    keyword,
    page: 1,
  });

  if (json.code !== 0) {
    throw new Error(json.message || 'Search failed');
  }

  const list = json.data.result ?? [];
  return list.map((item) => ({
    aid: item.aid,
    bvid: item.bvid,
    title: item.title.replace(/<em class="keyword">|<\/em>/g, ''),
    cover: normalizePic(item.pic),
    upName: item.author,
    play: item.play,
    danmaku: item.danmaku,
    duration: parseDuration(item.duration),
    tag: '',
  }));
}

// 播放地址解析（非番剧）：https://github.com/7rikka/bilibili-api-docs/blob/main/video/playurl_web.md
// 这里只封装常用字段，优先使用 durl[0].url 直接播放
interface PlayUrlDurlItem {
  url: string;
  backup_url?: string[];
}

interface PlayUrlResponse {
  code: number;
  message: string;
  ttl: number;
  data?: {
    durl?: PlayUrlDurlItem[];
  };
}

export async function fetchVideoPlayUrl(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number; // 清晰度，默认 16（360P，游客可用），后续可根据登录态再调高
}): Promise<string | null> {
  const { bvid, aid, cid, qn = 16 } = options;

  const json = await request<PlayUrlResponse>('/x/player/playurl', {
    bvid,
    avid: aid,
    cid,
    qn,
    fnver: 0,
    fnval: 0, // 仅请求传统 flv/mp4，便于 HTML5 直接播放
    platform: 'html5',
    fourk: 0,
  });

  if (json.code !== 0) {
    console.warn('playurl error', json.message);
    return null;
  }

  const durl = json.data?.durl;
  if (!durl || durl.length === 0) {
    console.warn('playurl returned no durl', JSON.stringify(json));
    return null;
  }

  const primary = durl[0];
  return primary.url || primary.backup_url?.[0] || null;
}

// 扫码登录：生成二维码 + 轮询状态
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/login/login_action/QR.html

interface QrGenerateResponse {
  code: number;
  message: string;
  ttl: number;
  data: {
    url: string;
    qrcode_key: string;
  };
}

export async function generateQrLogin(): Promise<{ url: string; qrcodeKey: string }> {
  const json = await passportRequest<QrGenerateResponse>('/x/passport-login/web/qrcode/generate');

  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to generate QR login');
  }

  return { url: json.data.url, qrcodeKey: json.data.qrcode_key };
}

interface QrPollResponse {
  code: number;
  message: string;
  ttl: number;
  data: {
    code: number; // -4 未扫描, -5 已扫码未确认, -2 过期, 0 成功
    message: string;
  };
}

export type QrLoginStatus = 'not_scanned' | 'scanned' | 'expired' | 'confirmed';

export async function pollQrLoginStatus(qrcodeKey: string): Promise<QrLoginStatus> {
  const json = await passportRequest<QrPollResponse>('/x/passport-login/web/qrcode/poll', {
    qrcode_key: qrcodeKey,
  });

  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to poll QR login');
  }

  const statusCode = json.data.code;

  if (statusCode === 0) return 'confirmed';
  if (statusCode === -5) return 'scanned';
  if (statusCode === -2) return 'expired';
  // -4 或其它视为未扫描/等待
  return 'not_scanned';
}

function parseDuration(str: string): number {
  const parts = str.split(':').map((v) => Number(v) || 0);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
}

function normalizePic(pic: string): string {
  if (!pic) return '';
  if (pic.startsWith('https://')) return pic;
  if (pic.startsWith('http://')) return pic.replace('http://', 'https://');
  if (pic.startsWith('//')) return `https:${pic}`;
  return `https://${pic}`;
}

// Bilibili API 封装：基�?https://github.com/SocialSisterYi/bilibili-API-collect 文档
import type { VideoCard } from '../types/video';
import pako from 'pako';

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

async function requestText(path: string, params: Record<string, any> = {}): Promise<string> {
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

  const text = await res.text();
  return text;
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

export async function fetchVideoTags(aid: number): Promise<
  Array<{
    tag_id: number;
    tag_name: string;
    music_id?: string;
    tag_type?: string;
    jump_url?: string;
  }>
> {
  // 优先使用 view/detail，因为部分视频的听歌识曲（bgm）标签出现在 data.Tags 中
  try {
    const json = await request<any>('/x/web-interface/view/detail', { aid });
    if (json.code === 0) {
      const tags = json?.data?.Tags ?? json?.data?.tags;
      if (Array.isArray(tags)) return tags;
    }
  } catch {}

  // 回退：通用视频标签
  const json2 = await request<any>('/x/tag/archive/tags', { aid });
  if (json2.code !== 0) {
    throw new Error(json2.message || 'Failed to load video tags');
  }
  const data = json2.data;
  return Array.isArray(data) ? data : [];
}

// 搜索视频（简化版，未做复杂签名，仅适配公开接口，如果后�?B 站更改规则可能需要调整）�?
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
    accept_quality?: number[];
    accept_description?: string[];
    quality?: number;
    support_formats?: Array<{
      quality: number; // qn 值，�?112, 80, 64, 32, 16
      format?: string;
      new_description?: string; // �?1080P 高码�?/ 1080P / 720P �?
      display_desc?: string; // 有的返回此字�?
    }>;
    dash?: {
      duration?: number;
      minBufferTime?: number;
      video?: Array<{
        id?: number; // qn
        baseUrl?: string;
        base_url?: string;
        bandwidth?: number;
        width?: number;
        height?: number;
        codecs?: string;
      }>;
      audio?: Array<{
        id?: number;
        baseUrl?: string;
        base_url?: string;
        bandwidth?: number;
        codecs?: string;
      }>;
    };
  };
}

export async function fetchVideoPlayUrl(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number; // 清晰度，默认 16�?60P，游客可用），后续可根据登录态再调高
}): Promise<string | null> {
  const { bvid, aid, cid, qn = 16 } = options;

  const json = await request<PlayUrlResponse>('/x/player/playurl', {
    bvid,
    avid: aid,
    cid,
    qn,
    fnver: 0,
    fnval: 0, // 仅请求传�?flv/mp4，便�?HTML5 直接播放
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

// 获取播放地址 + 可用清晰度列�?
export async function fetchVideoPlayUrlDetail(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number;
}): Promise<{
  url: string | null;
  qualities: { qn: number; label: string }[];
  currentQn: number;
}> {
  const { bvid, aid, cid, qn = 16 } = options;
  const json = await request<PlayUrlResponse>('/x/player/playurl', {
    bvid,
    avid: aid,
    cid,
    qn,
    fnver: 0,
    fnval: 0,
    platform: 'html5',
    fourk: 1,
    high_quality: 1,
  });

  if (json.code !== 0) {
    return { url: null, qualities: [], currentQn: qn };
  }

  const durl = json.data?.durl || [];
  const primary = durl[0];
  const url = primary ? (primary.url || primary.backup_url?.[0] || null) : null;

  // 构造清晰度列表
  const support = json.data?.support_formats || [];
  let qualities: { qn: number; label: string }[] = [];
  if (support && support.length > 0) {
    qualities = support.map((f) => ({
      qn: f.quality,
      label: (f.new_description || f.display_desc || String(f.quality)).replace(/\s+/g, ' '),
    }));
  } else {
    const list = json.data?.accept_quality || [];
    const desc = json.data?.accept_description || [];
    qualities = list.map((v, i) => ({ qn: v, label: desc[i] || String(v) }));
  }

  // 去重并按 qn 降序排列（通常数值越大清晰度越高�?
  const seen = new Set<number>();
  qualities = qualities
    .filter((q) => (seen.has(q.qn) ? false : (seen.add(q.qn), true)))
    .sort((a, b) => b.qn - a.qn);

  const currentQn = json.data?.quality || qn;
  return { url, qualities, currentQn };
}

// 获取 DASH 源（video/audio 列表），用于�?WebView 侧生成虚�?MPD �?dash.js
export async function fetchVideoPlayDash(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number;
  fourk?: 0 | 1;
}): Promise<PlayUrlResponse['data'] extends { dash?: infer D } ? D | null : any | null> {
  const { bvid, aid, cid, qn = 16, fourk = 1 } = options;
  const json = await request<PlayUrlResponse>('/x/player/playurl', {
    bvid,
    avid: aid,
    cid,
    qn,
    fnver: 0,
    fnval: 16, // DASH（MP4）
    platform: 'html5',
    fourk,
    high_quality: 1,
  });
  if ((json as any)?.code !== 0) return null;
  return (json as any)?.data?.dash || null;
}

// 获取 DASH 音频流直链（m4s）。用于“听歌识曲”伪播放：优先平台 pc + fnval=4048
export async function fetchVideoPlayDashAudioUrl(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number;
}): Promise<string | null> {
  const { bvid, aid, cid, qn = 80 } = options;
  const json = await request<PlayUrlResponse>('/x/player/playurl', {
    bvid,
    avid: aid,
    cid,
    qn,
    fnver: 0,
    fnval: 4048,
    platform: 'pc',
    fourk: 1,
    high_quality: 1,
  });
  if ((json as any)?.code !== 0) return null;
  const audio = (json as any)?.data?.dash?.audio;
  if (!Array.isArray(audio) || audio.length === 0) return null;

  // 选择最高音质：优先 bandwidth 最大（通常对应 192K 或更高），其次按 id 降序
  const sorted = [...audio].sort((a: any, b: any) => {
    const bwA = typeof a?.bandwidth === 'number' ? a.bandwidth : -1;
    const bwB = typeof b?.bandwidth === 'number' ? b.bandwidth : -1;
    if (bwA !== bwB) return bwB - bwA;
    const idA = typeof a?.id === 'number' ? a.id : -1;
    const idB = typeof b?.id === 'number' ? b.id : -1;
    return idB - idA;
  });

  const best = sorted[0];
  return best?.baseUrl || best?.base_url || best?.backupUrl?.[0] || best?.backup_url?.[0] || null;
}

export async function fetchBgmDetail(musicId: string): Promise<any | null> {
  const mid = String(musicId || '').trim();
  if (!mid) return null;
  const json = await request<any>('/x/copyright-music-publicity/bgm/detail', {
    music_id: mid,
  });
  if (json.code !== 0) return null;
  return json.data || null;
}

export async function fetchBgmRecommendList(musicId: string): Promise<any[]> {
  const mid = String(musicId || '').trim();
  if (!mid) return [];
  const json = await request<any>('/x/copyright-music-publicity/bgm/recommend_list', {
    music_id: mid,
  });
  if (json.code !== 0) return [];
  const list = json?.data?.list;
  return Array.isArray(list) ? list : [];
}

// 弹幕 XML（传统接口）：https://github.com/SocialSisterYi/bilibili-API-collect/blob/master/docs/danmaku/dm_xml.md
// 提示：XML 体积可能很大，调用端应限制展示长度或分页使用新版分片接口
export async function fetchDanmakuXml(cid: number): Promise<string> {
  if (!cid) throw new Error('cid is required');
  // 使用传统弹幕 XML 接口：comment 服务器按 cid 提供完整 XML
  const url = `https://comment.bilibili.com/${cid}.xml`;

  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
    },
  });

  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status}`);
  }

  // 兼容两种情况�?
  // 1）fetch 已根�?Content-Encoding 自动解压，buf 已经�?XML 文本�?
  // 2）buf 仍为 deflate/raw-deflate 压缩数据，需要手动解压�?
  const buf = await res.arrayBuffer();
  const raw = new Uint8Array(buf);

  const decodeUtf8 = (bytes: Uint8Array): string => {
    if (typeof TextDecoder !== 'undefined') {
      const decoder = new TextDecoder('utf-8');
      return decoder.decode(bytes);
    }
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      out += String.fromCharCode(bytes[i]);
    }
    try {
      return decodeURIComponent(escape(out));
    } catch {
      return out;
    }
  };

  // 先直接按 UTF-8 解一次，看是否已经是 XML
  const directText = decodeUtf8(raw);
  if (directText.includes('<d ') || directText.includes('<i>') || directText.includes('<?xml')) {
    return directText;
  }

  // 若直接解码看起来不像 XML，再尝试解压（优�?raw deflate，再退回带 zlib 头的 deflate�?
  try {
    let inflated: Uint8Array;
    try {
      inflated = pako.inflateRaw(raw) as Uint8Array;
    } catch (eRaw) {
      inflated = pako.inflate(raw) as Uint8Array;
    }
    return decodeUtf8(inflated);
  } catch (e) {
    console.warn('fetchDanmakuXml inflate failed, fallback to directText', e);
    return directText;
  }
}

// 弹幕发送（需登录 + csrf=bili_jct�?
export async function sendDanmaku(options: {
  cid: number;
  aid?: number;
  bvid?: string;
  msg: string;
  color?: number; // 默认白色 16777215
  fontsize?: number; // 25
  mode?: number; // 1 滚动
  csrf: string;
}): Promise<boolean> {
  const { cid, aid, bvid, msg, color = 16777215, fontsize = 25, mode = 1, csrf } = options;
  if (!csrf) throw new Error('csrf (bili_jct) is required');
  if (!cid) throw new Error('cid is required');

  const body = new URLSearchParams({
    cid: String(cid),
    type: '1',
    oid: String(aid || ''),
    bvid: bvid || '',
    msg,
    fontsize: String(fontsize),
    color: String(color),
    pool: '0',
    rnd: String(Math.floor(Date.now() / 1000)),
    mode: String(mode),
    csrf,
  });

  const res = await fetch(BASE_URL + '/x/v2/dm/post', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
    },
    credentials: 'include',
    body,
  });

  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to send danmaku');
  }
  return true;
}

// 评论列表（视�?type=1，oid �?aid�?
export async function fetchReplies(options: {
  oid: number;
  type?: number;
  pn?: number;
  ps?: number;
  sort?: number;
  nohot?: number;
}) {
  const { oid, type = 1, pn = 1, ps = 20, sort, nohot } = options;
  const safePs = Math.max(1, Math.min(ps, 20));
  const json = await request<any>('/x/v2/reply', { oid, type, pn, ps: safePs, sort, nohot });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load replies');
  }
  return json.data;
}

export async function fetchHotReplies(options: { oid: number; type?: number; pn?: number; ps?: number }) {
  const { oid, type = 1, pn = 1, ps = 10 } = options;
  const safePs = Math.max(1, Math.min(ps, 20));
  const json = await request<any>('/x/v2/reply/hot', { oid, type, pn, ps: safePs });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load hot replies');
  }
  return json.data;
}

export async function fetchReplyReplies(options: {
  oid: number;
  root: number;
  type?: number;
  pn?: number;
  ps?: number;
  parent?: number;
}) {
  const { oid, root, type = 1, pn = 1, ps = 20, parent } = options;
  const safePs = Math.max(1, Math.min(ps, 20));
  const json = await request<any>('/x/v2/reply/reply', { oid, type, root, pn, ps: safePs, parent });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load reply replies');
  }
  return json.data;
}

// 发表评论（需登录 + csrf=bili_jct�?
export async function postReply(options: {
  oid: number; // aid
  type?: number; // 1 视频
  message: string;
  root?: number;
  parent?: number;
  csrf: string;
}): Promise<boolean> {
  const { oid, type = 1, message, root, parent, csrf } = options;
  if (!csrf) throw new Error('csrf (bili_jct) is required');
  if (!oid) throw new Error('oid (aid) is required');
  if (!message.trim()) throw new Error('message is required');

  const body = new URLSearchParams({
    oid: String(oid),
    type: String(type),
    message,
    plat: '1',
    csrf,
  });
  if (root) body.append('root', String(root));
  if (parent) body.append('parent', String(parent));

  const res = await fetch(BASE_URL + '/x/v2/reply/add', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
    },
    credentials: 'include',
    body,
  });
  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to post reply');
  }
  return true;
}

// 历史记录（需登录�?
export async function fetchHistory(pn = 1, ps = 20, debug: boolean = false) {
  try {
    const json = await request<any>('/x/v2/history', { pn, ps, type: 'archive' });
    try { if (debug) console.log('[fetchHistory v2]', { pn, ps, code: json?.code, msg: json?.message, count: json?.data?.list?.length }); } catch {}
    if (json.code === 0) {
      return json.data?.list ?? [];
    }
  } catch (e) {
    try { if (debug) console.log('[fetchHistory v2] error', e); } catch {}
  }
  // Fallback: web cursor API for first page only
  if (pn === 1) {
    try {
      const web = await request<any>('/x/web-interface/history/cursor', { business: 'archive', ps, max: 0, view_at: 0 });
      try { if (debug) console.log('[fetchHistory web-cursor]', { ps, code: web?.code, msg: web?.message, count: web?.data?.list?.length }); } catch {}
      if (web?.code === 0) return web?.data?.list ?? [];
    } catch (e2) {
      try { if (debug) console.log('[fetchHistory web-cursor] error', e2); } catch {}
    }
    // second fallback: some docs use `type=archive`
    try {
      const web2 = await request<any>('/x/web-interface/history/cursor', { type: 'archive', ps, max: 0, view_at: 0 });
      try { if (debug) console.log('[fetchHistory web-cursor type]', { ps, code: web2?.code, msg: web2?.message, count: web2?.data?.list?.length }); } catch {}
      if (web2?.code === 0) return web2?.data?.list ?? [];
    } catch (e3) {
      try { if (debug) console.log('[fetchHistory web-cursor type] error', e3); } catch {}
    }
  }
  // Return empty if all attempts fail
  return [];
}

// 清空历史（需登录 + csrf�?
export async function clearHistory(csrf: string): Promise<boolean> {
  if (!csrf) throw new Error('csrf (bili_jct) is required');
  const body = new URLSearchParams({ csrf });
  const res = await fetch(BASE_URL + '/x/v2/history/clear', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
    },
    credentials: 'include',
    body,
  });
  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to clear history');
  }
  return true;
}

// 音频搜索/详情/播放
export interface AudioItem {
  id: number;
  sid: number;
  title: string;
  author: string;
  cover: string;
}

export async function searchAudio(keyword: string, page = 1, pageSize = 10): Promise<AudioItem[]> {
  if (!keyword.trim()) return [];
  const json = await request<any>('/audio/music-service-c/s', {
    kw: keyword,
    pn: page,
    ps: pageSize,
  });
  if (json.code !== 0) throw new Error(json.msg || json.message || 'Audio search failed');
  const list = json.data?.result ?? [];
  return list.map((item: any) => ({
    id: item.id,
    sid: item.id,
    title: item.title,
    author: item.author,
    cover: normalizePic(item.cover || item.pic),
  }));
}

export async function fetchAudioInfo(sid: number) {
  const json = await request<any>('/audio/music-service-c/music/info', { sid });
  if (json.code !== 0) throw new Error(json.msg || json.message || 'Audio info failed');
  return json.data;
}

export async function fetchAudioPlayUrl(sid: number): Promise<string | null> {
  const json = await request<any>('/audio/music-service-c/url', { sid });
  if (json.code !== 0) throw new Error(json.msg || json.message || 'Audio url failed');
  const url = json.data?.cdns?.[0];
  return url || null;
}

// 扫码登录：生成二维码 + 轮询状�?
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
    code: number; // -4 未扫�? -5 已扫码未确认, -2 过期, 0 成功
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

// 返回状态并�?confirmed 时带上用于落登录 Cookie 的跳�?URL
export async function pollQrLoginStatusWithUrl(qrcodeKey: string): Promise<{ status: QrLoginStatus; confirmUrl?: string }> {
  const json = await passportRequest<QrPollResponse & { data: QrPollResponse['data'] & { url?: string } }>('/x/passport-login/web/qrcode/poll', {
    qrcode_key: qrcodeKey,
  });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to poll QR login');
  }
  const statusCode = json.data.code;
  if (statusCode === 0) return { status: 'confirmed', confirmUrl: (json as any)?.data?.url };
  if (statusCode === -5) return { status: 'scanned' };
  if (statusCode === -2) return { status: 'expired' };
  return { status: 'not_scanned' };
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

// ===================== 关注列表 / 动态流 =====================
export interface FollowingItem {
  mid: number;
  uname: string;
  face: string;
  sign?: string;
}

// 关注列表（需登录）：/x/relation/followings?vmid=&pn=&ps=&order=desc
export async function fetchFollowings(vmid: number, pn = 1, ps = 50): Promise<FollowingItem[]> {
  if (!vmid) return [];
  const json = await request<any>('/x/relation/followings', { vmid, pn, ps, order: 'desc' });
  try { console.log('[fetchFollowings] code', json?.code, 'count', json?.data?.list?.length); } catch {}
  if (json.code !== 0) {
    try { console.log('[fetchFollowings] code!=0', json?.message); } catch {}
    return [];
  }
  const list = json.data?.list || [];
  try { console.log('[fetchFollowings] list length', list.length); } catch {}
  return list.map((it: any) => ({ mid: it.mid, uname: it.uname, face: normalizePic(it.face), sign: it.sign }));
}

// 用户稿件列表（按时间）：/x/space/arc/search?mid=&pn=&ps=&order=pubdate
export async function fetchSpaceVideos(mid: number, pn = 1, ps = 30): Promise<VideoCard[]> {
  if (!mid) return [];
  // 某些环境下需�?space.bilibili.com 作为 Referer 才会返回数据
  const url = new URL(BASE_URL + '/x/space/arc/search');
  url.searchParams.set('mid', String(mid));
  url.searchParams.set('pn', String(pn));
  url.searchParams.set('ps', String(ps));
  url.searchParams.set('order', 'pubdate');
  try {
    console.log('[fetchSpaceVideos] request', { mid, pn, ps, href: url.toString() });
  } catch {}
  const res = await fetch(url.toString(), {
    credentials: 'include',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': `https://space.bilibili.com/${mid}`,
    },
  });
  try {
    console.log('[fetchSpaceVideos] response', { ok: res.ok, status: res.status });
  } catch {}
  if (!res.ok) {
    try { console.log('[fetchSpaceVideos] not ok, status', res.status); } catch {}
    try {
      const fb = await fetchDynamicSpace(mid);
      try { console.log('[fetchSpaceVideos] fallback(space feed) size', fb.items.length); } catch {}
      return fb.items;
    } catch {
      return [];
    }
  }
  const json = await res.json();
  try { console.log('[fetchSpaceVideos] json.code', json?.code, 'count', json?.data?.list?.vlist?.length); } catch {}
  if (json.code !== 0) {
    try { console.log('[fetchSpaceVideos] code!=0', json?.message); } catch {}
    try {
      const fb = await fetchDynamicSpace(mid);
      try { console.log('[fetchSpaceVideos] fallback(space feed) size', fb.items.length); } catch {}
      return fb.items;
    } catch {
      return [];
    }
  }
  const vlist: any[] = json.data?.list?.vlist || [];
  try { console.log('[fetchSpaceVideos] vlist length', vlist.length); } catch {}
  if (!vlist.length) {
    try {
      const fb = await fetchDynamicSpace(mid);
      try { console.log('[fetchSpaceVideos] fallback(space feed) size (empty vlist)', fb.items.length); } catch {}
      return fb.items;
    } catch {}
  }
  return vlist.map((v) => ({
    aid: v.aid || 0,
    bvid: v.bvid,
    title: v.title,
    cover: normalizePic(v.pic),
    upName: v.author || '',
    play: v.play || 0,
    danmaku: v.video_review || 0,
    duration: parseDuration(String(v.length) || '0:00'),
    tag: '',
  }));
}

// 全部动态（聚合流，仅取视频动态）/x/polymer/web-dynamic/v1/feed/all
export async function fetchDynamicAll(offset?: string): Promise<{ items: VideoCard[]; nextOffset?: string }> {
  const json = await request<any>('/x/polymer/web-dynamic/v1/feed/all', {
    timezone_offset: new Date().getTimezoneOffset() * -1,
    offset,
  });
  if (json.code !== 0) return { items: [], nextOffset: undefined };
  const items: any[] = json.data?.items || [];
  const videos: VideoCard[] = [];
  for (const it of items) {
    const major = it?.modules?.module_dynamic?.major;
    const author = it?.modules?.module_author;
    const archive = major?.archive; // 视频
    if (archive && archive.bvid) {
      videos.push({
        aid: 0,
        bvid: archive.bvid,
        title: archive.title || '',
        cover: normalizePic(archive.cover || archive.pic || ''),
        upName: author?.name || '',
        play: 0,
        danmaku: 0,
        duration: Number(archive?.duration) || 0,
        tag: '',
      });
    }
  }
  const nextOffset = json.data?.offset || undefined;
  return { items: videos, nextOffset };
}

// 指定 UP 的动态空间（兜底）：/x/polymer/web-dynamic/v1/feed/space
export async function fetchDynamicSpace(hostMid: number, offset?: string): Promise<{ items: VideoCard[]; nextOffset?: string }> {
  const json = await request<any>('/x/polymer/web-dynamic/v1/feed/space', {
    timezone_offset: new Date().getTimezoneOffset() * -1,
    offset,
    host_mid: hostMid,
  });
  if (json.code !== 0) return { items: [], nextOffset: undefined };
  const items: any[] = json.data?.items || [];
  const videos: VideoCard[] = [];
  for (const it of items) {
    const major = it?.modules?.module_dynamic?.major;
    const author = it?.modules?.module_author;
    const archive = major?.archive; // 视频
    if (archive && archive.bvid) {
      videos.push({
        aid: 0,
        bvid: archive.bvid,
        title: archive.title || '',
        cover: normalizePic(archive.cover || archive.pic || ''),
        upName: author?.name || '',
        play: 0,
        danmaku: 0,
        duration: Number(archive?.duration) || 0,
        tag: '',
      });
    }
  }
  const nextOffset = json.data?.offset || undefined;
  return { items: videos, nextOffset };
}

interface UpCardResponse {
  code: number;
  message: string;
  ttl: number;
  data: {
    card?: {
      mid: number;
      fans?: number;
    };
  };
}

export async function fetchUpStats(mid: number): Promise<{ fans: number }> {
  const json = await request<UpCardResponse>('/x/web-interface/card', { mid });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load up stats');
  }
  const fans = json.data?.card?.fans ?? 0;
  return { fans };
}

// 检测登录状态：/x/web-interface/nav
export async function checkLogin(): Promise<{
  isLogin: boolean;
  uname?: string;
  mid?: number;
  face?: string;
  vipStatus?: number;
  vipType?: number;
  vipLabel?: string;
}> {
  const json = await request<any>('/x/web-interface/nav', { ts: Date.now() });
  if (json.code !== 0) {
    return { isLogin: false };
  }
  const data = json.data || {};
  const vip = data.vip || {};
  const vipType = typeof data.vipType === 'number' ? data.vipType : (typeof vip.type === 'number' ? vip.type : undefined);
  const vipStatus = typeof data.vipStatus === 'number' ? data.vipStatus : (typeof vip.status === 'number' ? vip.status : undefined);
  const vipLabel = (data.vip_label && data.vip_label.text) || (vip.label && vip.label.text) || undefined;
  return { isLogin: !!data.isLogin, uname: data.uname, mid: data.mid, face: data?.face, vipStatus, vipType, vipLabel };
}

export async function logout(csrf: string): Promise<boolean> {
  try {
    const url = new URL(PASSPORT_BASE_URL + '/x/passport-login/web/logout').toString();
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
        'Referer': 'https://www.bilibili.com',
      },
      body: new URLSearchParams({ biliCSRF: csrf }),
    });
    const r1 = await res.json();
    if ((r1 && (r1.code === 0 || r1.status === true)) || r1?.data?.status === true) return true;
  } catch {}
  try {
    const r2 = await passportRequest<any>('/login/exit/v2', { biliCSRF: csrf, gourl: 'https://www.bilibili.com' });
    if (r2 && (r2.code === 0 || r2.status === true)) return true;
  } catch {}
  try {
    const r3 = await passportRequest<any>('/login/exit', { biliCSRF: csrf, go_url: 'https://www.bilibili.com' });
    if (r3 && (r3.code === 0 || r3.status === true)) return true;
  } catch {}
  return false;
}

// ===================== 收藏�?/ 稍后再看 =====================
export interface FavFolderItem {
  id: number;
  fid?: number;
  mid?: number;
  title: string;
  media_count?: number;
  cover?: string;
  attr?: number;
  fav_state?: number;
}

interface FavFolderListResp {
  code: number;
  message?: string;
  data?: { list?: any[] } | any[];
}

export async function fetchFavFolders(upMid: number): Promise<FavFolderItem[]> {
  if (!upMid) return [];
  const json = await request<FavFolderListResp>('/x/v3/fav/folder/created/list-all', { up_mid: upMid });
  if ((json as any)?.code !== 0) return [];
  const list = (json as any)?.data?.list ?? (Array.isArray((json as any)?.data) ? (json as any)?.data : []);
  return (list || []).map((it: any) => ({
    id: Number(it?.id ?? it?.media_id ?? it?.fid ?? 0),
    fid: Number(it?.fid ?? it?.id ?? 0),
    mid: Number(it?.mid ?? 0),
    title: String(it?.title ?? it?.name ?? ''),
    media_count: Number(it?.media_count ?? it?.count ?? 0),
    cover: normalizePic(String(it?.cover || it?.cover_url || '')),
    attr: Number(it?.attr ?? 0),
    fav_state: Number(it?.fav_state ?? 0),
  })).filter((x: FavFolderItem) => x.id > 0);
}

interface FavResourceListResp {
  code: number;
  message?: string;
  data?: { medias?: any[] } | { list?: any[] } | any;
}

export async function fetchFavResources(mediaId: number, pn = 1, ps = 20): Promise<VideoCard[]> {
  if (!mediaId) return [];
  const json = await request<FavResourceListResp>('/x/v3/fav/resource/list', { media_id: mediaId, pn, ps, order: 'mtime', platform: 'web' });
  if ((json as any)?.code !== 0) return [];
  const arr = (json as any)?.data?.medias ?? (json as any)?.data?.list ?? [];
  const list: any[] = Array.isArray(arr) ? arr : [];
  return list
    .filter((it) => it && (it.bvid || it.id))
    .map((it) => ({
      aid: Number(it?.id || it?.aid || 0),
      bvid: String(it?.bvid || ''),
      title: String(it?.title || ''),
      cover: normalizePic(String(it?.cover || it?.pic || '')),
      upName: String(it?.upper?.name || it?.upper?.uname || it?.uname || ''),
      play: Number(it?.cnt_info?.play ?? it?.stat?.view ?? 0),
      danmaku: Number(it?.cnt_info?.danmaku ?? it?.stat?.danmaku ?? 0),
      duration: Number(it?.duration ?? 0),
      tag: '',
    }));
}

// 包装版：同时返回 hasMore（优先使�?data.has_more 字段；若无则用长度判断）
export async function fetchFavResourcesPage(mediaId: number, pn: number, ps: number): Promise<{ list: VideoCard[]; hasMore: boolean }>; export async function fetchFavResourcesPage(mediaId: number, pn = 1, ps = 20): Promise<{ list: VideoCard[]; hasMore: boolean }> {
  if (!mediaId) return { list: [], hasMore: false };
  const json = await request<FavResourceListResp>('/x/v3/fav/resource/list', { media_id: mediaId, pn, ps, order: 'mtime', platform: 'web' });
  if ((json as any)?.code !== 0) return { list: [], hasMore: false };
  const data: any = (json as any)?.data ?? {};
  const arr = data?.medias ?? data?.list ?? [];
  const raw: any[] = Array.isArray(arr) ? arr : [];
  const list: VideoCard[] = raw
    .filter((it) => it && (it.bvid || it.id))
    .map((it) => ({
      aid: Number(it?.id || it?.aid || 0),
      bvid: String(it?.bvid || ''),
      title: String(it?.title || ''),
      cover: normalizePic(String(it?.cover || it?.pic || '')),
      upName: String(it?.upper?.name || it?.upper?.uname || it?.uname || ''),
      play: Number(it?.cnt_info?.play ?? it?.stat?.view ?? 0),
      danmaku: Number(it?.cnt_info?.danmaku ?? it?.stat?.danmaku ?? 0),
      duration: Number(it?.duration ?? 0),
      tag: '',
    }));
  const hasMoreField = (data?.has_more ?? data?.hasMore ?? data?.has_more_v2);
  const hasMoreByField = typeof hasMoreField !== 'undefined' ? Boolean(Number(hasMoreField)) : undefined;
  // 有些情况下服务端 has_more=0 但仍恰好返回满页数据，允许再拉一页以避免过早停止
  const hasMore = (hasMoreByField === undefined ? (list.length >= ps) : (hasMoreByField || list.length >= ps));
  return { list, hasMore };
}

interface ToViewResp {
  code: number;
  message?: string;
  data?: { list?: any[] } | any;
}

export async function fetchToViewList(): Promise<VideoCard[]> {
  const json = await request<ToViewResp>('/x/v2/history/toview', { ts: Date.now() });
  if ((json as any)?.code !== 0) return [];
  const arr = (json as any)?.data?.list ?? [];
  const list: any[] = Array.isArray(arr) ? arr : [];
  return list.map((it) => ({
    aid: Number(it?.aid || 0),
    bvid: String(it?.bvid || ''),
    title: String(it?.title || it?.name || ''),
    cover: normalizePic(String(it?.pic || it?.cover || '')),
    upName: String(it?.owner?.name || it?.author || ''),
    play: Number(it?.stat?.view ?? it?.play ?? 0),
    danmaku: Number(it?.stat?.danmaku ?? 0),
    duration: Number(it?.duration ?? 0),
    tag: '',
  }));
}


export async function fetchVideoRelated(options: { bvid?: string; aid?: number; }): Promise<VideoCard[]> {
  const { bvid, aid } = options || {} as any;
  const params: any = {};
  if (bvid) params.bvid = bvid;
  if (aid) params.aid = aid;
  const json: any = await request<any>('/x/web-interface/archive/related', params);
  if (!json || json.code !== 0) return [];
  const list: any[] = Array.isArray(json.data) ? json.data : [];
  return list.map((it: any) => ({
    aid: Number(it.aid) || 0,
    bvid: it.bvid || '',
    title: it.title || '',
    cover: (typeof it.pic === 'string' && it.pic.startsWith('http')) ? it.pic : (typeof it.pic === 'string' ? `https:${it.pic}` : ''),
    upName: (it.owner && it.owner.name) || '',
    play: (it.stat && typeof it.stat.view === 'number') ? it.stat.view : 0,
    danmaku: (it.stat && typeof it.stat.danmaku === 'number') ? it.stat.danmaku : 0,
    duration: typeof it.duration === 'number' ? it.duration : 0,
    tag: it.tname || undefined,
  })).filter(v => v.aid && v.bvid);
}

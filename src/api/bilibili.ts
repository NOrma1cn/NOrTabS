// Bilibili API 封装：基于 https://github.com/SocialSisterYi/bilibili-API-collect 文档
import type { VideoCard } from '../types/video';
import pako from 'pako';
import forge from 'node-forge';
import { getString, setString, remove, Keys } from '../config/storage';

const BASE_URL = 'https://api.bilibili.com';
const PASSPORT_BASE_URL = 'https://passport.bilibili.com';
const LIVE_BASE_URL = 'https://api.live.bilibili.com';
const PASSPORT_TV_BASE_URL = 'https://passport.bilibili.com';
const TV_APP_KEY = '4409e2ce8ffd12b8';
const TV_APP_SEC = '59b43e04ad6965f34319062b478f83dd';

// Cookie 缓存，避免每次请求都读取 AsyncStorage
let cookieCache: string | null = null;
let cookieCacheTime = 0;
const COOKIE_CACHE_TTL = 5000; // 5秒缓存

function parseCookieString(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  const map: Record<string, string> = {};
  raw.split(';').forEach((kv) => {
    const [k, ...rest] = kv.split('=');
    if (k && rest.length >= 1) {
      map[k.trim()] = rest.join('=');
    }
  });
  return map;
}

function stringifyCookieMap(map: Record<string, string>): string {
  return Object.entries(map)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function randomHex(len: number) {
  let out = '';
  const alphabet = 'abcdef0123456789';
  for (let i = 0; i < len; i++) {
    out += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return out;
}

function buildUuidFromBuvid(buvid3?: string) {
  if (buvid3 && buvid3.length >= 8) {
    return `${buvid3.replace(/-/g, '')}infoc`;
  }
  return `${randomHex(32)}infoc`;
}

// 请求前确保设备指纹类 Cookie 补齐（buvid3 / buvid4 / b_nut / _uuid / b_lsid）
async function ensureDeviceCookies(map: Record<string, string>): Promise<Record<string, string>> {
  const hasBuvid3 = !!map['buvid3'];
  const hasBNut = !!map['b_nut'];
  const hasBuvid4 = !!map['buvid4'];
  if (hasBuvid3 && hasBNut && hasBuvid4) {
    // 设备指纹齐全
    if (!map['_uuid']) map['_uuid'] = buildUuidFromBuvid(map['buvid3']);
    if (!map['b_lsid']) map['b_lsid'] = `${randomHex(32)}`;
    if (!map['b_nut']) map['b_nut'] = String(Math.round(Date.now() / 1000));
    return map;
  }

  try {
    const res = await fetch('https://api.bilibili.com/x/frontend/finger/spi', {
      credentials: 'omit',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.bilibili.com',
      },
    });
    if (res.ok) {
      const json = await res.json();
      const data = json?.data;
      if (data) {
        if (data.b_3) map['buvid3'] = data.b_3;
        if (data.b_4) map['buvid4'] = data.b_4;
        if (data.b_nut) map['b_nut'] = String(data.b_nut);
        if (data.b_n) map['b_nut'] = String(data.b_n);
        if (data.b_l) map['b_lsid'] = data.b_l;
        // buvid_fp 可能在 b_fp 字段，格式随版本而变
        if (typeof data.b_fp === 'string') {
          map['buvid_fp'] = data.b_fp;
        } else if (data.b_fp?.val) {
          map['buvid_fp'] = data.b_fp.val;
        }
        if (!map['_uuid']) map['_uuid'] = buildUuidFromBuvid(data.b_3);
        if (!map['b_lsid']) map['b_lsid'] = `${randomHex(32)}`;
      }
    }
  } catch {
    // 静默失败，保持已有 cookie
  }
  if (!map['b_nut']) {
    // 回退使用当前时间戳，避免缺失触发风控
    map['b_nut'] = String(Math.round(Date.now() / 1000));
  }
  if (!map['buvid_fp']) {
    // 回退生成一份随机 fp，格式对齐浏览器 32 位 hex
    map['buvid_fp'] = randomHex(32);
  }
  return map;
}

// 获取保存的 Cookie（自动补齐指纹）
async function getSavedCookie(): Promise<string> {
  const now = Date.now();
  if (cookieCache !== null && now - cookieCacheTime < COOKIE_CACHE_TTL) {
    return cookieCache;
  }
  try {
    const stored = getString(Keys.cookies);
    let map = parseCookieString(stored);
    map = await ensureDeviceCookies(map);
    const finalCookie = stringifyCookieMap(map);
    cookieCache = finalCookie;
    cookieCacheTime = now;
    // 回写持久层，确保后续请求也带指纹
    setString(Keys.cookies, finalCookie);
    return finalCookie;
  } catch {
    return '';
  }
}

// 提供给外部模块（如离线下载）复用的 Cookie Header（已补齐设备指纹）
export async function getCookieHeaderForRequest(): Promise<string> {
  return getSavedCookie();
}

// 获取 URL 编码后的 Cookie（某些接口需要）
async function getSavedCookieEncoded(): Promise<string> {
  const raw = await getSavedCookie();
  if (!raw) return '';

  // 解析每个 cookie 并对值进行 URL 编码
  return raw.split(';').map(part => {
    const [key, ...valueParts] = part.split('=');
    const value = valueParts.join('=');
    if (!key || !value) return part;
    // 对值进行编码（特别是 SESSDATA 中的逗号）
    return `${key.trim()}=${encodeURIComponent(value.trim())}`;
  }).join('; ');
}

// 清除 Cookie 缓存（退出登录时调用）
export function clearCookieCache() {
  cookieCache = null;
  cookieCacheTime = 0;
}

type WbiCache = {
  mixinKey: string;
  date: string; // YYYY-MM-DD 格式，按天缓存
};

let wbiCache: WbiCache | null = null;

// 获取当前日期字符串 (YYYY-MM-DD)
function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// 从 MMKV 加载 WBI 缓存
async function loadWbiCache(): Promise<WbiCache | null> {
  try {
    const key = getString(Keys.wbiKey);
    const date = getString(Keys.wbiDate);
    if (key && date) {
      return { mixinKey: key, date };
    }
  } catch (e) {
  }
  return null;
}

// 保存 WBI 缓存到 MMKV
async function saveWbiCache(cache: WbiCache): Promise<void> {
  try {
    setString(Keys.wbiKey, cache.mixinKey);
    setString(Keys.wbiDate, cache.date);
  } catch (e) {
  }
}

function md5(input: string): string {
  const rotateLeft = (lValue: number, iShiftBits: number) => (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
  const addUnsigned = (lX: number, lY: number) => {
    const lX4 = lX & 0x40000000;
    const lY4 = lY & 0x40000000;
    const lX8 = lX & 0x80000000;
    const lY8 = lY & 0x80000000;
    const lResult = (lX & 0x3fffffff) + (lY & 0x3fffffff);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) {
      if (lResult & 0x40000000) return lResult ^ 0xc0000000 ^ lX8 ^ lY8;
      return lResult ^ 0x40000000 ^ lX8 ^ lY8;
    }
    return lResult ^ lX8 ^ lY8;
  };

  const F = (x: number, y: number, z: number) => (x & y) | (~x & z);
  const G = (x: number, y: number, z: number) => (x & z) | (y & ~z);
  const H = (x: number, y: number, z: number) => x ^ y ^ z;
  const I = (x: number, y: number, z: number) => y ^ (x | ~z);

  const FF = (a: number, b: number, c: number, d: number, x: number, s: number, ac: number) => {
    a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  };
  const GG = (a: number, b: number, c: number, d: number, x: number, s: number, ac: number) => {
    a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  };
  const HH = (a: number, b: number, c: number, d: number, x: number, s: number, ac: number) => {
    a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  };
  const II = (a: number, b: number, c: number, d: number, x: number, s: number, ac: number) => {
    a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  };

  const convertToWordArray = (str: string) => {
    const lWordCount: number[] = [];
    const lMessageLength = str.length;
    let lNumberOfWordsTempOne = lMessageLength + 8;
    const lNumberOfWordsTempTwo = (lNumberOfWordsTempOne - (lNumberOfWordsTempOne % 64)) / 64;
    const lNumberOfWords = (lNumberOfWordsTempTwo + 1) * 16;
    let lBytePosition = 0;
    let lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCountIndex = (lByteCount - (lByteCount % 4)) / 4;
      lBytePosition = (lByteCount % 4) * 8;
      lWordCount[lWordCountIndex] = lWordCount[lWordCountIndex] | (str.charCodeAt(lByteCount) << lBytePosition);
      lByteCount++;
    }
    const lWordCountIndex = (lByteCount - (lByteCount % 4)) / 4;
    lBytePosition = (lByteCount % 4) * 8;
    lWordCount[lWordCountIndex] = lWordCount[lWordCountIndex] | (0x80 << lBytePosition);
    lWordCount[lNumberOfWords - 2] = lMessageLength << 3;
    lWordCount[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordCount;
  };

  const wordToHex = (lValue: number) => {
    let wordToHexValue = '';
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const wordToHexValueTemp = '0' + lByte.toString(16);
      wordToHexValue += wordToHexValueTemp.substr(wordToHexValueTemp.length - 2, 2);
    }
    return wordToHexValue;
  };

  const x = convertToWordArray(input);
  let a = 0x67452301;
  let b = 0xefcdab89;
  let c = 0x98badcfe;
  let d = 0x10325476;

  for (let k = 0; k < x.length; k += 16) {
    const AA = a;
    const BB = b;
    const CC = c;
    const DD = d;
    a = FF(a, b, c, d, x[k + 0], 7, 0xd76aa478);
    d = FF(d, a, b, c, x[k + 1], 12, 0xe8c7b756);
    c = FF(c, d, a, b, x[k + 2], 17, 0x242070db);
    b = FF(b, c, d, a, x[k + 3], 22, 0xc1bdceee);
    a = FF(a, b, c, d, x[k + 4], 7, 0xf57c0faf);
    d = FF(d, a, b, c, x[k + 5], 12, 0x4787c62a);
    c = FF(c, d, a, b, x[k + 6], 17, 0xa8304613);
    b = FF(b, c, d, a, x[k + 7], 22, 0xfd469501);
    a = FF(a, b, c, d, x[k + 8], 7, 0x698098d8);
    d = FF(d, a, b, c, x[k + 9], 12, 0x8b44f7af);
    c = FF(c, d, a, b, x[k + 10], 17, 0xffff5bb1);
    b = FF(b, c, d, a, x[k + 11], 22, 0x895cd7be);
    a = FF(a, b, c, d, x[k + 12], 7, 0x6b901122);
    d = FF(d, a, b, c, x[k + 13], 12, 0xfd987193);
    c = FF(c, d, a, b, x[k + 14], 17, 0xa679438e);
    b = FF(b, c, d, a, x[k + 15], 22, 0x49b40821);

    a = GG(a, b, c, d, x[k + 1], 5, 0xf61e2562);
    d = GG(d, a, b, c, x[k + 6], 9, 0xc040b340);
    c = GG(c, d, a, b, x[k + 11], 14, 0x265e5a51);
    b = GG(b, c, d, a, x[k + 0], 20, 0xe9b6c7aa);
    a = GG(a, b, c, d, x[k + 5], 5, 0xd62f105d);
    d = GG(d, a, b, c, x[k + 10], 9, 0x02441453);
    c = GG(c, d, a, b, x[k + 15], 14, 0xd8a1e681);
    b = GG(b, c, d, a, x[k + 4], 20, 0xe7d3fbc8);
    a = GG(a, b, c, d, x[k + 9], 5, 0x21e1cde6);
    d = GG(d, a, b, c, x[k + 14], 9, 0xc33707d6);
    c = GG(c, d, a, b, x[k + 3], 14, 0xf4d50d87);
    b = GG(b, c, d, a, x[k + 8], 20, 0x455a14ed);
    a = GG(a, b, c, d, x[k + 13], 5, 0xa9e3e905);
    d = GG(d, a, b, c, x[k + 2], 9, 0xfcefa3f8);
    c = GG(c, d, a, b, x[k + 7], 14, 0x676f02d9);
    b = GG(b, c, d, a, x[k + 12], 20, 0x8d2a4c8a);

    a = HH(a, b, c, d, x[k + 5], 4, 0xfffa3942);
    d = HH(d, a, b, c, x[k + 8], 11, 0x8771f681);
    c = HH(c, d, a, b, x[k + 11], 16, 0x6d9d6122);
    b = HH(b, c, d, a, x[k + 14], 23, 0xfde5380c);
    a = HH(a, b, c, d, x[k + 1], 4, 0xa4beea44);
    d = HH(d, a, b, c, x[k + 4], 11, 0x4bdecfa9);
    c = HH(c, d, a, b, x[k + 7], 16, 0xf6bb4b60);
    b = HH(b, c, d, a, x[k + 10], 23, 0xbebfbc70);
    a = HH(a, b, c, d, x[k + 13], 4, 0x289b7ec6);
    d = HH(d, a, b, c, x[k + 0], 11, 0xeaa127fa);
    c = HH(c, d, a, b, x[k + 3], 16, 0xd4ef3085);
    b = HH(b, c, d, a, x[k + 6], 23, 0x04881d05);
    a = HH(a, b, c, d, x[k + 9], 4, 0xd9d4d039);
    d = HH(d, a, b, c, x[k + 12], 11, 0xe6db99e5);
    c = HH(c, d, a, b, x[k + 15], 16, 0x1fa27cf8);
    b = HH(b, c, d, a, x[k + 2], 23, 0xc4ac5665);

    a = II(a, b, c, d, x[k + 0], 6, 0xf4292244);
    d = II(d, a, b, c, x[k + 7], 10, 0x432aff97);
    c = II(c, d, a, b, x[k + 14], 15, 0xab9423a7);
    b = II(b, c, d, a, x[k + 5], 21, 0xfc93a039);
    a = II(a, b, c, d, x[k + 12], 6, 0x655b59c3);
    d = II(d, a, b, c, x[k + 3], 10, 0x8f0ccc92);
    c = II(c, d, a, b, x[k + 10], 15, 0xffeff47d);
    b = II(b, c, d, a, x[k + 1], 21, 0x85845dd1);
    a = II(a, b, c, d, x[k + 8], 6, 0x6fa87e4f);
    d = II(d, a, b, c, x[k + 15], 10, 0xfe2ce6e0);
    c = II(c, d, a, b, x[k + 6], 15, 0xa3014314);
    b = II(b, c, d, a, x[k + 13], 21, 0x4e0811a1);
    a = II(a, b, c, d, x[k + 4], 6, 0xf7537e82);
    d = II(d, a, b, c, x[k + 11], 10, 0xbd3af235);
    c = II(c, d, a, b, x[k + 2], 15, 0x2ad7d2bb);
    b = II(b, c, d, a, x[k + 9], 21, 0xeb86d391);

    a = addUnsigned(a, AA);
    b = addUnsigned(b, BB);
    c = addUnsigned(c, CC);
    d = addUnsigned(d, DD);
  }

  return (wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)).toLowerCase();
}

function getWbiKeyFromUrl(url: string): string {
  const u = String(url || '');
  const m = u.match(/\/([^\/]+)\.(png|jpg|jpeg|webp)(\?.*)?$/i);
  return m?.[1] || '';
}

function buildWbiMixinKey(imgKey: string, subKey: string): string {
  const mixinKeyEncTab = [
    46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41,
    13, 37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34,
    44, 52,
  ];
  const origin = (imgKey + subKey).split('');
  let out = '';
  for (let i = 0; i < mixinKeyEncTab.length; i++) out += origin[mixinKeyEncTab[i]] || '';
  return out.slice(0, 32);
}

async function getWbiMixinKey(forceRefresh = false): Promise<string> {
  const today = getTodayDateString();

  // 如果内存缓存为空，先尝试从 AsyncStorage 加载
  if (!wbiCache) {
    wbiCache = await loadWbiCache();
  }

  // 检查是否需要刷新（跨天或强制刷新）
  if (!forceRefresh && wbiCache && wbiCache.date === today) {
    return wbiCache.mixinKey;
  }

  try {
    const nav = await request<any>('/x/web-interface/nav', { ts: Date.now() });
    const imgUrl = nav?.data?.wbi_img?.img_url;
    const subUrl = nav?.data?.wbi_img?.sub_url;
    if (!imgUrl || !subUrl) {
      return wbiCache?.mixinKey || '';
    }
    const imgKey = getWbiKeyFromUrl(imgUrl);
    const subKey = getWbiKeyFromUrl(subUrl);
    const mixinKey = buildWbiMixinKey(imgKey, subKey);
    wbiCache = { mixinKey, date: today };
    // 持久化到 AsyncStorage
    await saveWbiCache(wbiCache);
    return mixinKey;
  } catch (err) {
    return wbiCache?.mixinKey || '';
  }
}

/**
 * 检查 WBI 密钥是否需要刷新（跨天检查）
 * 返回 true 表示需要刷新
 */
export async function checkWbiNeedsRefresh(): Promise<boolean> {
  const today = getTodayDateString();
  if (!wbiCache) {
    wbiCache = await loadWbiCache();
  }
  return !wbiCache || wbiCache.date !== today;
}

/**
 * 刷新 WBI 密钥（启动时调用）
 * 成功返回 true，失败返回 false（表示应进入离线模式）
 */
export async function refreshWbiKey(): Promise<boolean> {
  try {
    const key = await getWbiMixinKey(true);
    return !!key;
  } catch (e) {
    return false;
  }
}

// 预热 WBI key（应用启动时调用）
export function warmupWbiKey() {
  getWbiMixinKey().catch(() => {});
}

function sanitizeWbiValue(v: any): string {
  return String(v ?? '').replace(/[!'()*]/g, '');
}

function encodeWbiParams(params: Record<string, any>): string {
  const keys = Object.keys(params).sort();
  return keys
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(sanitizeWbiValue(params[k])).replace(/[!'()*]/g, '')}`)
    .join('&');
}

async function buildWbiSignedUrl(
  pathOrUrl: string,
  params: Record<string, any>,
  forceRefreshMixin = false
): Promise<{
  url: string;
  wts: number;
  wRid: string;
}> {
  const mixinKey = await getWbiMixinKey(forceRefreshMixin);
  const wts = Math.floor(Date.now() / 1000);
  const signedParams: Record<string, any> = { ...params, wts };
  const keys = Object.keys(signedParams).sort();
  const query = keys
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(sanitizeWbiValue(signedParams[k]))}`)
    .join('&');
  const wRid = md5(query + mixinKey);
  const base = pathOrUrl.startsWith('http') ? pathOrUrl : `${BASE_URL}${pathOrUrl}`;
  return {
    url: `${base}?${query}&w_rid=${encodeURIComponent(wRid)}`,
    wts,
    wRid,
  };
}

async function fetchJsonWithWbi(
  pathOrUrl: string,
  params: Record<string, any>,
  referer?: string
): Promise<{
  json: any;
  finalUrl: string;
  wts: number;
  wRid: string;
}> {
  // 使用 URL 编码后的 Cookie，避免 SESSDATA 中逗号触发 412
  const cookie = await getSavedCookieEncoded();

  // 尝试三次：使用缓存 key + cookie -> 刷新 key + cookie -> 刷新 key 不带 cookie
  const attempts: Array<{ refreshMixin: boolean; withCookie: boolean }> = [
    { refreshMixin: false, withCookie: true },
    { refreshMixin: true, withCookie: true },
    { refreshMixin: true, withCookie: false },
  ];
  let lastError: Error | null = null;
  let firstSuccessWithoutCookie: { json: any; finalUrl: string; wts: number; wRid: string } | null = null;

  for (const [index, attempt] of attempts.entries()) {
    const { url, wts, wRid } = await buildWbiSignedUrl(pathOrUrl, params, attempt.refreshMixin);
    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': referer || 'https://www.bilibili.com',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Origin': 'https://www.bilibili.com',
    };
    if (attempt.withCookie && cookie) {
      headers['Cookie'] = cookie;
    }

    try {
      const res = await fetch(url, { credentials: 'omit', headers });
      if (res.status === 412) {
        wbiCache = null; // 强制下次重新拉取 wbi_img
        lastError = new Error(`Bilibili WBI API error: ${res.status}`);
        continue;
      }
      if (!res.ok) {
        throw new Error(`Bilibili WBI API error: ${res.status}`);
      }
      const json = await res.json();
      // 如果是无 Cookie 的成功，而我们有 Cookie，可在必要时再尝试一次带 Cookie 获取更完整数据
      if (!attempt.withCookie && cookie) {
        firstSuccessWithoutCookie = { json, finalUrl: url, wts, wRid };
        // 继续循环尝试后续（此时没有后续），后面在循环外决定是否用带 Cookie 再试
        break;
      }
      return { json, finalUrl: url, wts, wRid };
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      wbiCache = null; // 避免缓存坏数据
    }
  }

  // 如果只在无 Cookie 情况下成功，并且有 Cookie，可再尝试一次"刷新 key + Cookie"获取登录数据
  if (firstSuccessWithoutCookie && cookie) {
    try {
      const { url, wts, wRid } = await buildWbiSignedUrl(pathOrUrl, params, true);
      const headers: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': referer || 'https://www.bilibili.com',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Origin': 'https://www.bilibili.com',
        ...(cookie ? { Cookie: cookie } : {}),
      };
      const res = await fetch(url, { credentials: 'omit', headers });
      if (res.status !== 412 && res.ok) {
        const json = await res.json();
        return { json, finalUrl: url, wts, wRid };
      }
    } catch (e) {
      // keep guest data on error
    }
    return firstSuccessWithoutCookie;
  }

  throw lastError || new Error('Bilibili WBI API error: unknown');
}

async function requestWbi<T>(path: string, params: Record<string, any> = {}): Promise<T> {
  const mixinKey = await getWbiMixinKey();
  const wts = Math.floor(Date.now() / 1000);
  const signedParams: Record<string, any> = { ...params, wts };

  const keys = Object.keys(signedParams).sort();
  const query = keys
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(sanitizeWbiValue(signedParams[k]))}`)
    .join('&');
  const wRid = md5(query + mixinKey);
  const finalParams = { ...signedParams, w_rid: wRid };
  return request<T>(path, finalParams);
}

// 对任意参数集进行 WBI 签名（用于需要自定义 fetch 的 POST 表单场景）
async function signWithWbi(params: Record<string, any>) {
  const mixinKey = await getWbiMixinKey();
  const wts = Math.floor(Date.now() / 1000);
  const merged: Record<string, any> = { ...params, wts };
  const keys = Object.keys(merged).sort();
  const query = keys
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(sanitizeWbiValue(merged[k]))}`)
    .join('&');
  const w_rid = md5(query + mixinKey);
  return { wts, w_rid };
}

export type BiliEmojiMap = Record<string, string>;

async function request<T>(path: string, params: Record<string, any> = {}, customHeaders?: Record<string, string>): Promise<T> {
  const url = new URL(BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });
  const cookie = await getSavedCookie();
  const res = await fetch(url.toString(), {
    credentials: 'omit', // avoid使用原生cookie jar，完全依赖手动Cookie头
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
      ...customHeaders,
    },
  });

  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status}`);
  }

  const json = await res.json();
  return json as T;
}

async function requestLive<T>(path: string, params: Record<string, any> = {}): Promise<T> {
  const url = new URL(LIVE_BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });
  const cookie = await getSavedCookie();
  const res = await fetch(url.toString(), {
    credentials: 'omit',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://live.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
  });

  if (!res.ok) {
    throw new Error(`Bilibili LIVE API error: ${res.status}`);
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
  const cookie = await getSavedCookie();
  const res = await fetch(url.toString(), {
    credentials: 'omit',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
  });

  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status}`);
  }

  const text = await res.text();
  return text;
}

function getCsrfFromCookie(cookie: string): string {
  if (!cookie) return '';
  const map = parseCookieString(cookie);
  return map['bili_jct'] || '';
}

async function requireCsrfAndCookie(): Promise<{ cookie: string; csrf: string }> {
  const cookie = await getSavedCookie();
  const csrf = getCsrfFromCookie(cookie);
  if (!cookie || !csrf) {
    throw new Error('需要登录（缺少 Cookie 或 bili_jct）');
  }
  return { cookie, csrf };
}

async function requestPostForm<T>(
  path: string,
  body: URLSearchParams,
  options?: {
    referer?: string;
    userAgent?: string;
    origin?: string;
  }
): Promise<T> {
  const cookie = await getSavedCookie();
  const res = await fetch(BASE_URL + path, {
    method: 'POST',
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent':
        options?.userAgent ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': options?.referer || 'https://www.bilibili.com',
      'Origin': options?.origin || 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status}`);
  }
  return (await res.json()) as T;
}

async function requestPlayurl(params: Record<string, any>, referer?: string): Promise<any> {
  const url = new URL(BASE_URL + '/x/player/playurl');
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });
  const cookie = await getSavedCookie();
  const headers: Record<string, string> = {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
    'Referer': referer || 'https://www.bilibili.com',
    ...(cookie ? { 'Cookie': cookie } : {}),
  };
  const res = await fetch(url.toString(), {
    credentials: 'omit',
    headers,
  });
  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status}`);
  }
  return res.json();
}

async function passportRequest<T>(path: string, params: Record<string, any> = {}, signal?: AbortSignal): Promise<T> {
  const url = new URL(PASSPORT_BASE_URL + path);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });
  const cookie = await getSavedCookie();
  const res = await fetch(url.toString(), {
    signal,
    credentials: 'omit',
    headers: {
      // 使用 PC UA，QR 登录接口对 UA 较敏感
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      'Accept': 'application/json, text/plain, */*',
      ...(cookie ? { 'Cookie': cookie } : {}),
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
  const pn = Math.max(1, page);
  const ps = Math.max(1, Math.min(pageSize, 50));
  const json = await request<PopularResponse>('/x/web-interface/popular', { pn, ps });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load popular videos');
  }
  const list = json.data?.list || [];

  return list.map((v) => ({
    aid: v.aid,
    bvid: v.bvid,
    title: v.title,
    cover: normalizePic(v.pic),
    upName: v.owner?.name || '',
    upMid: v.owner?.mid,
    upFace: v.owner?.face ? normalizePic(v.owner.face) : undefined,
    play: typeof v.stat?.view === 'number' ? v.stat.view : 0,
    danmaku: typeof v.stat?.danmaku === 'number' ? v.stat.danmaku : 0,
    duration: typeof v.duration === 'number' ? v.duration : 0,
    tag: v.tname || '',
  }));
}

export async function fetchEmojiMap(business: 'reply' | 'dynamic' | 'chat' | string = 'reply'): Promise<BiliEmojiMap> {
  const json = await request<any>('/x/emote/user/panel/web', { business });
  if (!json || json.code !== 0) return {};
  const pkgs = json?.data?.packages;
  const map: BiliEmojiMap = {};
  if (Array.isArray(pkgs)) {
    pkgs.forEach((p: any) => {
      const ems = p?.emote;
      if (!Array.isArray(ems)) return;
      ems.forEach((e: any) => {
        const t = e?.text;
        const u = e?.url;
        if (typeof t === 'string' && t.startsWith('[') && t.endsWith(']') && typeof u === 'string' && u) {
          map[t] = u;
        }
        const alias = e?.meta?.alias;
        if (typeof alias === 'string' && alias) {
          const at = `[${alias}]`;
          if (!map[at] && typeof u === 'string' && u) map[at] = u;
        }
      });
    });
  }
  return map;
}

export async function fetchArticleDetail(cvId: number): Promise<
  | {
      id: number;
      title: string;
      bannerUrl?: string;
      authorName?: string;
      authorMid?: number;
      authorFace?: string;
      publishTime?: number;
      stats?: { view: number; like: number; reply: number; favorite: number; coin: number; share: number };
      like?: boolean;
      favorite?: boolean;
      coin?: number;
      attention?: boolean;
      pre?: number;
      next?: number;
      inList?: boolean;
      listId?: number;
      categoryName?: string;
      content: string;
    }
  | null
> {
  const id = Number(cvId);
  if (!Number.isFinite(id) || id <= 0) return null;

  const infoJson = await request<any>('/x/article/viewinfo', { id });
  if (!infoJson || infoJson.code !== 0) return null;
  const info = infoJson.data || {};

  const viewJson = await request<any>('/x/article/view', { id });
  if (!viewJson || viewJson.code !== 0) return null;
  const view = viewJson.data || {};

  const title = String(info?.title || view?.title || '').trim();
  const bannerUrl = normalizePic(String(info?.banner_url || info?.bannerUrl || view?.banner_url || view?.bannerUrl || '')) || undefined;

  const authorName = String(info?.author_name || view?.author_name || view?.authorName || info?.authorName || info?.author?.name || view?.author?.name || '').trim() || undefined;
  const authorMidRaw = info?.mid ?? view?.mid ?? info?.author_mid ?? view?.author_mid ?? info?.author?.mid ?? view?.author?.mid;
  const authorMid = typeof authorMidRaw === 'number' ? authorMidRaw : (typeof authorMidRaw === 'string' ? Number(authorMidRaw) : undefined);
  const authorFace = (() => {
    const u = String(info?.author_face || view?.author_face || view?.authorFace || info?.authorFace || info?.author?.face || view?.author?.face || '').trim();
    return u ? normalizePic(u) : undefined;
  })();

  const publishRaw = info?.publish_time ?? info?.pub_time ?? info?.ctime ?? view?.publish_time ?? view?.pub_time ?? view?.ctime;
  const publishTime = typeof publishRaw === 'number' ? publishRaw : (typeof publishRaw === 'string' && /^\d{10,13}$/.test(publishRaw) ? Number(publishRaw) : undefined);

  const stat = info?.stats || view?.stats || {};
  const stats = {
    view: Number(stat?.view ?? stat?.views ?? 0) || 0,
    like: Number(stat?.like ?? stat?.likes ?? 0) || 0,
    reply: Number(stat?.reply ?? stat?.reply_count ?? stat?.comment ?? stat?.comments ?? 0) || 0,
    favorite: Number(stat?.favorite ?? stat?.fav ?? 0) || 0,
    coin: Number(stat?.coin ?? 0) || 0,
    share: Number(stat?.share ?? 0) || 0,
  };

  const like = typeof info?.like === 'number' ? info.like > 0 : typeof view?.like === 'number' ? view.like > 0 : undefined;
  const favorite = typeof info?.favorite === 'boolean' ? info.favorite : typeof view?.favorite === 'boolean' ? view.favorite : undefined;
  const coin = typeof info?.coin === 'number' ? info.coin : typeof view?.coin === 'number' ? view.coin : undefined;
  const attention = typeof info?.attention === 'boolean' ? info.attention : typeof view?.attention === 'boolean' ? view.attention : undefined;

  const preRaw = info?.pre ?? view?.pre;
  const nextRaw = info?.next ?? view?.next;
  const pre = typeof preRaw === 'number' ? preRaw : typeof preRaw === 'string' ? Number(preRaw) : undefined;
  const next = typeof nextRaw === 'number' ? nextRaw : typeof nextRaw === 'string' ? Number(nextRaw) : undefined;
  const inList = typeof info?.in_list === 'boolean' ? info.in_list : typeof view?.in_list === 'boolean' ? view.in_list : undefined;
  const listIdRaw =
    info?.list?.id ??
    view?.list?.id ??
    info?.list_id ??
    view?.list_id ??
    info?.readlist_id ??
    view?.readlist_id;
  const listId = typeof listIdRaw === 'number' ? listIdRaw : typeof listIdRaw === 'string' ? Number(listIdRaw) : undefined;
  const categoryName =
    String(info?.category?.name || view?.category?.name || info?.category_name || view?.category_name || info?.categoryName || view?.categoryName || '')
      .trim() || undefined;

  const rawContent = String(view?.content || view?.article_content || '').trim();
  const content = rawContent.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  if (!title || !content) return null;

  return {
    id,
    title,
    bannerUrl,
    authorName,
    authorMid: Number.isFinite(authorMid as any) ? (authorMid as number) : undefined,
    authorFace,
    publishTime: typeof publishTime === 'number' && Number.isFinite(publishTime) ? publishTime : undefined,
    stats,
    like,
    favorite,
    coin: typeof coin === 'number' && Number.isFinite(coin) ? coin : undefined,
    attention,
    pre: typeof pre === 'number' && Number.isFinite(pre) && pre > 0 ? pre : undefined,
    next: typeof next === 'number' && Number.isFinite(next) && next > 0 ? next : undefined,
    inList,
    listId: typeof listId === 'number' && Number.isFinite(listId) && listId > 0 ? listId : undefined,
    categoryName,
    content,
  };
}

export type ArticleReadList = {
  list: {
    id: number;
    mid?: number;
    name: string;
    imageUrl?: string;
    summary?: string;
    updateTime?: number;
    publishTime?: number;
    articlesCount?: number;
  };
  author?: {
    mid: number;
    name: string;
    face?: string;
  };
  articles: Array<{ id: number; title: string; publishTime?: number; imageUrl?: string }>;
};

export async function fetchArticleReadList(listId: number): Promise<ArticleReadList | null> {
  const id = Number(listId);
  if (!Number.isFinite(id) || id <= 0) return null;
  const json = await request<any>('/x/article/list/web/articles', { id });
  if (!json || json.code !== 0) return null;
  const data = json.data || {};
  const list = data?.list || {};
  const author = data?.author || undefined;
  const articlesRaw: any[] = Array.isArray(data?.articles) ? data.articles : [];
  const articles = articlesRaw
    .map((a: any) => {
      const aid = typeof a?.id === 'number' ? a.id : typeof a?.id === 'string' ? Number(a.id) : 0;
      if (!(aid > 0)) return null;
      const title = String(a?.title || '').trim();
      const publishTime = typeof a?.publish_time === 'number' ? a.publish_time : typeof a?.publish_time === 'string' ? Number(a.publish_time) : undefined;
      const imageUrl = (() => {
        const u = Array.isArray(a?.image_urls) && a.image_urls.length ? String(a.image_urls[0] || '').trim() : '';
        return u ? normalizePic(u) : undefined;
      })();
      return {
        id: aid,
        title: title || `cv${aid}`,
        publishTime: typeof publishTime === 'number' && Number.isFinite(publishTime) ? publishTime : undefined,
        imageUrl,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const listMidRaw = list?.mid;
  const listMid = typeof listMidRaw === 'number' ? listMidRaw : typeof listMidRaw === 'string' ? Number(listMidRaw) : undefined;
  const listIdValue = typeof list?.id === 'number' ? list.id : typeof list?.id === 'string' ? Number(list.id) : id;
  const listName = String(list?.name || '').trim() || `文集 ${listIdValue}`;
  const listImageUrl = String(list?.image_url || list?.imageUrl || '').trim();
  const listSummary = String(list?.summary || '').trim() || undefined;
  const updateTime = typeof list?.update_time === 'number' ? list.update_time : typeof list?.update_time === 'string' ? Number(list.update_time) : undefined;
  const publishTime = typeof list?.publish_time === 'number' ? list.publish_time : typeof list?.publish_time === 'string' ? Number(list.publish_time) : undefined;
  const articlesCount = typeof list?.articles_count === 'number' ? list.articles_count : typeof list?.articles_count === 'string' ? Number(list.articles_count) : undefined;

  const authorMid = typeof author?.mid === 'number' ? author.mid : typeof author?.mid === 'string' ? Number(author.mid) : undefined;
  const authorName = String(author?.name || '').trim();
  const authorFace = String(author?.face || '').trim();

  return {
    list: {
      id: typeof listIdValue === 'number' && Number.isFinite(listIdValue) ? listIdValue : id,
      mid: typeof listMid === 'number' && Number.isFinite(listMid) ? listMid : undefined,
      name: listName,
      imageUrl: listImageUrl ? normalizePic(listImageUrl) : undefined,
      summary: listSummary,
      updateTime: typeof updateTime === 'number' && Number.isFinite(updateTime) ? updateTime : undefined,
      publishTime: typeof publishTime === 'number' && Number.isFinite(publishTime) ? publishTime : undefined,
      articlesCount: typeof articlesCount === 'number' && Number.isFinite(articlesCount) ? articlesCount : undefined,
    },
    author:
      typeof authorMid === 'number' && Number.isFinite(authorMid) && authorMid > 0
        ? {
            mid: authorMid,
            name: authorName || `UID ${authorMid}`,
            face: authorFace ? normalizePic(authorFace) : undefined,
          }
        : undefined,
    articles,
  };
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
      tid: number;       // 分区 ID
      typename: string;  // 分区名称
      title: string;
      desc: string;
      pic: string;
      owner: { mid: number; name: string; face: string };
      stat: { view: number; like: number; danmaku: number; reply: number; coin?: number; favorite?: number };
      duration: number;
      tname: string;
      pages: { cid: number; page: number; part: string }[];
      subtitle?: {
        allow_submit: boolean;
        list: Array<{
          id: number;
          lan: string;
          lan_doc: string;
          is_lock: boolean;
          subtitle_url: string;
          author_mid?: number;
        }>;
      };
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

// 视频在线播放人数：https://github.com/SocialSisterYi/bilibili-API-collect/blob/master/docs/video/online.md
interface VideoOnlineTotalResponse {
  code: number;
  message: string;
  ttl: number;
  data: {
    total: string; // e.g. "9.4万+"
    count: string; // e.g. "50953"
    show_switch?: {
      total?: boolean;
      count?: boolean;
    };
  };
}

export async function fetchVideoOnlineTotal(options: { aid?: number; bvid?: string; cid: number }) {
  const { aid, bvid, cid } = options;
  const referer =
    (typeof bvid === 'string' && bvid ? `https://www.bilibili.com/video/${bvid}` : undefined) ||
    (typeof aid === 'number' && aid > 0 ? `https://www.bilibili.com/video/av${aid}` : undefined) ||
    'https://www.bilibili.com';

  const json = await request<VideoOnlineTotalResponse>(
    '/x/player/online/total',
    { aid, bvid, cid },
    { Referer: referer }
  );

  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load video online total');
  }

  return json.data;
}

// ===================== 视频动作（点赞 / 投币 / 收藏 / 三连 / 分享） =====================
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/video/action.html

type BiliBaseResponse<T = any> = {
  code: number;
  message?: string;
  ttl?: number;
  data?: T;
};

export async function hasLikedVideo(aid: number): Promise<boolean> {
  const json = await request<BiliBaseResponse<number>>('/x/web-interface/archive/has/like', { aid });
  if (json.code === -101) return false;
  if (json.code !== 0) throw new Error(json.message || 'Failed to check like status');
  return Number(json.data) === 1;
}

export async function getVideoRelation(aid: number): Promise<{ like: boolean; coin: number; fav: boolean }> {
  // 必须带 Referer，否则可能返回未登录状态
  const json = await request<BiliBaseResponse<{
    like: number | boolean;
    coin: number;
    favorite: number | boolean;
    attention: boolean;
  }>>('/x/web-interface/archive/relation', { aid }, {
    'Referer': `https://www.bilibili.com/video/av${aid}`
  });

  if (json.code === -101) return { like: false, coin: 0, fav: false };
  if (json.code !== 0) throw new Error(json.message || 'Failed to get video relation');

  return {
    like: json.data?.like === 1 || json.data?.like === true,
    coin: json.data?.coin || 0,
    fav: json.data?.favorite === 1 || json.data?.favorite === true,
  };
}

export async function setVideoLike(options: { aid: number; like: 1 | 2; bvid?: string }): Promise<void> {
  const { aid, like, bvid } = options;
  const { csrf } = await requireCsrfAndCookie();
  const body = new URLSearchParams({
    aid: String(aid),
    like: String(like),
    csrf,
  });

  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = await requestPostForm<BiliBaseResponse>(`/x/web-interface/archive/like`, body, { referer });
  if (json.code !== 0) {
    throw new Error(json.message || `Failed to set like (code=${json.code})`);
  }
}

export async function getVideoCoinStatus(aid: number): Promise<number> {
  const json = await request<BiliBaseResponse<{ multiply: number }>>('/x/web-interface/archive/coins', { aid });
  if (json.code === -101) return 0;
  if (json.code !== 0) throw new Error(json.message || 'Failed to get coin status');
  return typeof json.data?.multiply === 'number' ? json.data.multiply : 0;
}

export async function addVideoCoin(options: { aid: number; multiply?: 1 | 2; selectLike?: 0 | 1; bvid?: string }): Promise<void> {
  const { aid, multiply = 1, selectLike = 0, bvid } = options;
  const { csrf } = await requireCsrfAndCookie();
  const body = new URLSearchParams({
    aid: String(aid),
    multiply: String(multiply),
    select_like: String(selectLike),
    csrf,
  });

  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = await requestPostForm<BiliBaseResponse>(`/x/web-interface/coin/add`, body, { referer });
  if (json.code !== 0) {
    throw new Error(json.message || `Failed to add coin (code=${json.code})`);
  }
}

export async function hasFavouredVideo(aid: number): Promise<boolean> {
  const json = await request<BiliBaseResponse<number>>('/x/v2/fav/video/favoured', { aid });
  if (json.code === -101) return false;
  if (json.code !== 0) throw new Error(json.message || 'Failed to check favourite status');
  return Number(json.data) === 1;
}

export async function setVideoFavorite(options: {
  aid: number;
  addMediaIds?: number[];
  delMediaIds?: number[];
  bvid?: string;
}): Promise<void> {
  const { aid, addMediaIds = [], delMediaIds = [], bvid } = options;
  const { csrf } = await requireCsrfAndCookie();

  const body = new URLSearchParams({
    rid: String(aid),
    type: '2',
    csrf,
  });
  if (addMediaIds.length > 0) body.append('add_media_ids', addMediaIds.join(','));
  if (delMediaIds.length > 0) body.append('del_media_ids', delMediaIds.join(','));

  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = await requestPostForm<BiliBaseResponse>(`/x/v3/fav/resource/deal`, body, { referer });
  if (json.code !== 0) {
    throw new Error(json.message || `Failed to set favourite (code=${json.code})`);
  }
}

export async function fetchUserFolders(mid: number): Promise<Array<{ id: number; title: string; count: number }>> {
  const json = await request<BiliBaseResponse<{ list: Array<any> }>>('/x/v3/fav/folder/created/list-all', { up_mid: mid });
  if (json.code !== 0) throw new Error(json.message || 'Failed to fetch folders');
  return (json.data?.list || []).map(f => ({
    id: f.id,
    title: f.title,
    count: f.media_count || 0
  }));
}

export async function updateVideoFavorite(options: {
  aid: number;
  addIds?: number[];
  delIds?: number[];
}): Promise<void> {
  const { aid, addIds = [], delIds = [] } = options;
  const { csrf } = await requireCsrfAndCookie();
  const body = new URLSearchParams({
    rid: String(aid),
    type: '2',
    csrf,
  });
  if (addIds.length > 0) body.append('add_media_ids', addIds.join(','));
  if (delIds.length > 0) body.append('del_media_ids', delIds.join(','));

  const json = await requestPostForm<BiliBaseResponse>(`/x/v3/fav/resource/deal`, body);
  if (json.code !== 0) throw new Error(json.message || 'Failed to update favorite');
}

export async function tripleVideo(options: { aid: number; bvid?: string }): Promise<void> {
  const { aid, bvid } = options;
  const { csrf } = await requireCsrfAndCookie();
  const body = new URLSearchParams({
    aid: String(aid),
    csrf,
  });

  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = await requestPostForm<BiliBaseResponse>(`/x/web-interface/archive/like/triple`, body, { referer });
  if (json.code !== 0) {
    throw new Error(json.message || `Failed to triple (code=${json.code})`);
  }
}

export async function shareVideo(options: { aid: number; bvid?: string }): Promise<void> {
  const { aid, bvid } = options;
  const { csrf } = await requireCsrfAndCookie();
  const body = new URLSearchParams({
    aid: String(aid),
    csrf,
  });

  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = await requestPostForm<BiliBaseResponse>(`/x/web-interface/share/add`, body, { referer });
  if (json.code !== 0) {
    throw new Error(json.message || `Failed to share (code=${json.code})`);
  }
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

export async function fetchVideoTagsWithCid(aid: number, cid: number): Promise<
  Array<{
    tag_id: number;
    tag_name: string;
    music_id?: string;
    tag_type?: string;
    jump_url?: string;
  }>
> {
  // 使用新版 Tag 接口，支持获取分P的 BGM 信息
  // https://socialsisteryi.github.io/bilibili-API-collect/docs/video/tags.html
  try {
    const json = await request<any>('/x/web-interface/view/detail/tag', { aid, cid });
    if (json.code === 0) {
      const tags = json?.data;
      if (Array.isArray(tags)) return tags;
    }
  } catch (e) {
  }
  return [];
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
  mid?: number;
  upic?: string;
  play: number;
  video_review?: number;
  danmaku?: number;
  typename?: string;
}

interface SearchResponse {
  code: number;
  message: string;
  data: {
    result?: SearchResultItem[];
  };
}

function stripSearchTitle(t: string) {
  return String(t || '')
    .replace(/<em\s+class=\"keyword\">/g, '')
    .replace(/<em\s+class="keyword">/g, '')
    .replace(/<em\s+class=keyword>/g, '')
    .replace(/<\/em>/g, '');
}

export async function searchByType<T = any>(
  keyword: string,
  options: {
    searchType: string;
    page?: number;
    order?: string;
    duration?: number;
    tids?: number;
    // 用户搜索参数
    order_sort?: number;
    user_type?: number;
    // 专栏搜索参数
    category_id?: number;
  }
): Promise<T[]> {
  if (!keyword.trim()) return [];
  const searchType = options.searchType;
  const page = typeof options?.page === 'number' && options.page > 0 ? options.page : 1;
  const params: Record<string, any> = {
    search_type: searchType,
    keyword,
    page,
  };

  // 视频搜索参数
  if (searchType === 'video') {
    if (options?.order) params.order = options.order;
    if (typeof options?.duration === 'number') params.duration = options.duration;
    if (typeof options?.tids === 'number' && options.tids > 0) params.tids = options.tids;
  }

  // 用户搜索参数
  if (searchType === 'bili_user') {
    if (options?.order) params.order = options.order;
    if (typeof options?.order_sort === 'number') params.order_sort = options.order_sort;
    if (typeof options?.user_type === 'number' && options.user_type > 0) params.user_type = options.user_type;
  }

  // 直播搜索参数
  if (searchType === 'live_room') {
    if (options?.order) params.order = options.order;
  }

  // 专栏搜索参数
  if (searchType === 'article') {
    if (options?.order) params.order = options.order;
    if (typeof options?.category_id === 'number' && options.category_id > 0) params.category_id = options.category_id;
  }

  const json = await requestWbi<any>('/x/web-interface/wbi/search/type', params);
  if (json.code !== 0) {
    throw new Error(json.message || 'Search failed');
  }
  const list = (json?.data?.result ?? []) as T[];
  return Array.isArray(list) ? list : [];
}

export async function searchVideos(
  keyword: string,
  options?: {
    searchType?: 'video' | string;
    page?: number;
    order?: string;
    duration?: number;
    tids?: number;
  }
): Promise<VideoCard[]> {
  if (!keyword.trim()) return [];

  const searchType = options?.searchType || 'video';
  const page = typeof options?.page === 'number' && options.page > 0 ? options.page : 1;
  const params: Record<string, any> = {
    search_type: searchType,
    keyword,
    page,
  };

  if (searchType === 'video') {
    if (options?.order) params.order = options.order;
    if (typeof options?.duration === 'number') params.duration = options.duration;
    if (typeof options?.tids === 'number' && options.tids > 0) params.tids = options.tids;
  }

  const json = await requestWbi<SearchResponse>('/x/web-interface/wbi/search/type', params);

  if (json.code !== 0) {
    throw new Error(json.message || 'Search failed');
  }

  const list = json.data.result ?? [];
  return list.map((item) => ({
    aid: item.aid,
    bvid: item.bvid,
    title: stripSearchTitle(item.title),
    cover: normalizePic(item.pic),
    upName: item.author,
    upMid: item.mid,
    upFace: item.upic ? normalizePic(item.upic) : undefined,
    play: item.play,
    danmaku: (typeof item.video_review === 'number' ? item.video_review : item.danmaku) || 0,
    duration: parseDuration(item.duration),
    tag: item.typename || '',
  }));
}

export async function fetchLiveRoomInit(id: number): Promise<
  | {
      room_id: number;
      short_id: number;
      uid: number;
      live_status: number;
      is_portrait: boolean;
    }
  | null
> {
  const rid = Number(id);
  if (!Number.isFinite(rid) || rid <= 0) return null;
  const json = await requestLive<any>('/room/v1/Room/room_init', { id: rid });
  if (!json || json.code !== 0) return null;
  const d = json.data || {};
  return {
    room_id: Number(d.room_id) || rid,
    short_id: Number(d.short_id) || 0,
    uid: Number(d.uid) || 0,
    live_status: Number(d.live_status) || 0,
    is_portrait: !!d.is_portrait,
  };
}

export async function fetchLiveRoomInfo(roomId: number): Promise<any | null> {
  const rid = Number(roomId);
  if (!Number.isFinite(rid) || rid <= 0) return null;
  const json = await requestLive<any>('/room/v1/Room/get_info', { room_id: rid });
  if (!json || json.code !== 0) return null;
  return json.data || null;
}

export async function fetchLiveDanmuInfo(roomId: number): Promise<
  | {
      token: string;
      hostList: Array<{ host: string; port?: number; ws_port?: number; wss_port?: number }>;
    }
  | null
> {
  const rid = Number(roomId);
  if (!Number.isFinite(rid) || rid <= 0) return null;
  const json = await requestLive<any>('/xlive/web-room/v1/index/getDanmuInfo', { id: rid });
  if (!json || json.code !== 0) return null;
  const token = String(json?.data?.token || '').trim();
  const hostListRaw = json?.data?.host_list;
  const hostList = Array.isArray(hostListRaw)
    ? hostListRaw
        .map((h: any) => ({
          host: String(h?.host || '').trim(),
          port: typeof h?.port === 'number' ? h.port : undefined,
          ws_port: typeof h?.ws_port === 'number' ? h.ws_port : undefined,
          wss_port: typeof h?.wss_port === 'number' ? h.wss_port : undefined,
        }))
        .filter((h: any) => !!h.host)
    : [];
  if (!token || hostList.length === 0) return null;
  return { token, hostList };
}

export async function fetchLivePlayUrl(options: {
  roomId: number;
  qn?: number;
  platform?: 'web' | 'h5';
}): Promise<
  | {
      url: string;
      acceptQuality: number[];
      currentQuality?: number;
      qualities?: Array<{ qn: number; desc: string }>;
    }
  | null
> {
  const rid = Number(options.roomId);
  if (!Number.isFinite(rid) || rid <= 0) return null;
  const qn = typeof options.qn === 'number' && options.qn > 0 ? options.qn : 10000;
  const platform = options.platform || 'web';

  const json = await requestLive<any>('/xlive/web-room/v2/index/getRoomPlayInfo', {
    room_id: rid,
    qn,
    protocol: '0,1',
    format: '0,1,2',
    codec: '0,1',
    platform,
  });
  if (!json || json.code !== 0) return null;

  const playurl = json?.data?.playurl_info?.playurl;
  const streamList = Array.isArray(playurl?.stream) ? playurl.stream : [];

  type Candidate = {
    url: string;
    protocol?: string;
    format?: string;
    codec?: string;
    acceptQn?: number[];
    currentQn?: number;
  };
  const candidates: Candidate[] = [];

  for (const s of streamList) {
    const formats = Array.isArray(s?.format) ? s.format : [];
    for (const f of formats) {
      const codecs = Array.isArray(f?.codec) ? f.codec : [];
      for (const c of codecs) {
        const acceptQnFromCodec = Array.isArray(c?.accept_qn)
          ? c.accept_qn.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
          : Array.isArray(c?.accept_quality)
            ? c.accept_quality.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
            : Array.isArray(f?.accept_qn)
              ? f.accept_qn.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
              : Array.isArray(f?.accept_quality)
                ? f.accept_quality.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
                : Array.isArray(s?.accept_qn)
                  ? s.accept_qn.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
                  : Array.isArray(s?.accept_quality)
                    ? s.accept_quality.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
                    : undefined;

        const currentQnFromCodec =
          typeof c?.current_qn === 'number'
            ? c.current_qn
            : typeof c?.qn === 'number'
              ? c.qn
              : typeof f?.current_qn === 'number'
                ? f.current_qn
                : typeof f?.qn === 'number'
                  ? f.qn
                  : typeof s?.current_qn === 'number'
                    ? s.current_qn
                    : typeof s?.qn === 'number'
                      ? s.qn
                      : undefined;

        const baseUrl = String(c?.base_url || c?.baseUrl || '').trim();
        const urlInfo = Array.isArray(c?.url_info) ? c.url_info : Array.isArray(c?.urlInfo) ? c.urlInfo : [];
        for (const ui of urlInfo) {
          const host = String(ui?.host || '').trim();
          const extra = String(ui?.extra || '').trim();
          const url = `${host}${baseUrl}${extra}`.replace(/\\u0026/g, '&');
          if (!url) continue;
          candidates.push({
            url,
            protocol: String(s?.protocol_name || s?.protocolName || ''),
            format: String(f?.format_name || f?.formatName || ''),
            codec: String(c?.codec_name || c?.codecName || ''),
            acceptQn: acceptQnFromCodec,
            currentQn: typeof currentQnFromCodec === 'number' && Number.isFinite(currentQnFromCodec) && currentQnFromCodec > 0 ? currentQnFromCodec : undefined,
          });
        }
      }
    }
  }

  const pick = (pref: { protocol?: RegExp; format?: RegExp; codec?: RegExp }) =>
    candidates.find((c) => {
      if (pref.protocol && !pref.protocol.test(String(c.protocol || ''))) return false;
      if (pref.format && !pref.format.test(String(c.format || ''))) return false;
      if (pref.codec && !pref.codec.test(String(c.codec || ''))) return false;
      return true;
    });

  const chosen =
    pick({ protocol: /http_hls/i, format: /fmp4/i }) ||
    pick({ protocol: /http_hls/i, format: /ts/i }) ||
    pick({ protocol: /http_stream/i, format: /flv/i }) ||
    candidates[0];

  const acceptQuality = Array.isArray(chosen?.acceptQn) && chosen.acceptQn.length
    ? chosen.acceptQn
    : Array.isArray(playurl?.accept_qn)
      ? playurl.accept_qn.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n))
      : Array.isArray(playurl?.accept_quality)
        ? playurl.accept_quality.map((x: any) => Number(x)).filter((n: number) => Number.isFinite(n))
        : [];

  const gQnDesc = Array.isArray(playurl?.g_qn_desc)
    ? playurl.g_qn_desc
        .map((it: any) => ({ qn: Number(it?.qn), desc: String(it?.desc || it?.name || it?.qn || '') }))
        .filter((it: any) => Number.isFinite(it.qn) && it.qn > 0 && !!String(it.desc || '').trim())
    : [];

  const acceptSet = new Set<number>(acceptQuality.filter((n: number) => Number.isFinite(n) && n > 0));
  const gMap = new Map<number, string>();
  for (const it of gQnDesc) {
    if (!gMap.has(it.qn)) gMap.set(it.qn, it.desc);
  }

  const fallbackDesc = (v: number) => {
    const m: Record<number, string> = {
      10000: '原画',
      400: '蓝光',
      250: '超清',
      150: '高清',
      80: '流畅',
    };
    return m[v] || String(v);
  };

  const currentQuality =
    typeof chosen?.currentQn === 'number'
      ? chosen.currentQn
      : typeof playurl?.qn === 'number'
        ? playurl.qn
        : typeof playurl?.current_qn === 'number'
          ? playurl.current_qn
          : typeof playurl?.current_quality === 'number'
            ? playurl.current_quality
            : undefined;

  const pickQnList = () => {
    if (acceptSet.size > 0) return Array.from(acceptSet);
    if (gMap.size > 0) return Array.from(gMap.keys());
    return [] as number[];
  };

  const mergedQn = pickQnList();
  const cq = typeof currentQuality === 'number' && Number.isFinite(currentQuality) && currentQuality > 0 ? currentQuality : undefined;
  const rq = typeof qn === 'number' && Number.isFinite(qn) && qn > 0 ? qn : undefined;

  if (cq && !mergedQn.includes(cq)) mergedQn.unshift(cq);
  else if (!cq && rq && !mergedQn.includes(rq)) mergedQn.unshift(rq);

  const uniq: number[] = [];
  for (const v of mergedQn) {
    if (!Number.isFinite(v) || v <= 0) continue;
    if (!uniq.includes(v)) uniq.push(v);
  }
  uniq.sort((a, b) => b - a);

  const qualities = uniq.map((v) => ({ qn: v, desc: gMap.get(v) || fallbackDesc(v) }));

  const url = chosen?.url ? String(chosen.url).trim() : '';
  if (!url) return null;

  return {
    url,
    acceptQuality,
    currentQuality,
    qualities,
  };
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

  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = (await requestPlayurl(
    {
      bvid,
      avid: aid,
      cid,
      qn,
      fnver: 0,
      fnval: 0, // 仅请求传统 durl
      platform: 'pc',
      fourk: 0,
      high_quality: 1,
    },
    referer
  )) as PlayUrlResponse;

  if (json.code !== 0) {
    return null;
  }

  const durl = json.data?.durl;
  if (!durl || durl.length === 0) {
    return null;
  }

  const primary = durl[0];
  return primary.url || primary.backup_url?.[0] || null;
}

// 获取播放地址 + 可用清晰度列表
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
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = (await requestPlayurl(
    {
      bvid,
      avid: aid,
      cid,
      qn,
      fnver: 0,
      fnval: 0,
      platform: 'pc',
      fourk: 1,
      high_quality: 1,
    },
    referer
  )) as PlayUrlResponse;


  if (json.code !== 0) {
    try {
    } catch {}
    return { url: null, qualities: [], currentQn: qn };
  }

  const durl = json.data?.durl || [];
  const primary = durl[0];
  const url = primary ? (primary.url || primary.backup_url?.[0] || null) : null;

  // 使用 accept_quality 作为实际可用的清晰度列表（这是用户真正能播放的）
  // support_formats 包含所有理论支持的清晰度，但用户可能没有权限
  const acceptList = json.data?.accept_quality || [];
  const acceptDesc = json.data?.accept_description || [];

  let qualities: { qn: number; label: string }[] = [];
  if (acceptList.length > 0) {
    qualities = acceptList.map((v, i) => ({ qn: v, label: acceptDesc[i] || String(v) }));
  }

  // 去重并按 qn 降序排列（通常数值越大清晰度越高）
  const seen = new Set<number>();
  qualities = qualities
    .filter((q) => (seen.has(q.qn) ? false : (seen.add(q.qn), true)))
    .sort((a, b) => b.qn - a.qn);

  // console.log('[playurl][detail] parsed qualities (from accept_quality):', qualities.length, qualities);

  const currentQn = json.data?.quality || qn;
  return {
    url,
    qualities,
    currentQn,
    accept_quality: (json as any)?.data?.accept_quality,
    accept_description: (json as any)?.data?.accept_description,
    rawQuality: (json as any)?.data?.quality,
  } as any;
}

/**
 * 获取适用于原生播放器的视频流 URL
 * 使用 platform=html5 来跳过防盗链验证，可以直接用 video 标签或原生播放器播放
 * 注意：html5 模式仅支持 MP4 格式，清晰度受限（最高 1080P 需要 high_quality=1）
 */
export async function fetchVideoPlayUrlForNative(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number;
}): Promise<{
  url: string | null;
  qualities: { qn: number; label: string }[];
  currentQn: number;
}> {
  const { bvid, aid, cid, qn = 64 } = options;
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';

  // 使用 platform=html5 来获取无防盗链的 MP4 流
  // fnval=1 表示 MP4 格式
  // high_quality=1 可以获取 1080P
  const json = (await requestPlayurl(
    {
      bvid,
      avid: aid,
      cid,
      qn,
      fnver: 0,
      fnval: 1, // MP4 格式
      platform: 'html5', // 关键：使用 html5 模式跳过防盗链
      fourk: 0,
      high_quality: 1, // 允许获取高清
    },
    referer
  )) as PlayUrlResponse;

  // console.log('[fetchVideoPlayUrlForNative] response:', {
  //   code: (json as any)?.code,
  //   message: (json as any)?.message,
  //   quality: (json as any)?.data?.quality,
  //   hasDurl: !!((json as any)?.data?.durl?.length),
  // });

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

  // 去重并按 qn 降序排列
  const seen = new Set<number>();
  qualities = qualities
    .filter((q) => (seen.has(q.qn) ? false : (seen.add(q.qn), true)))
    .sort((a, b) => b.qn - a.qn);

  const currentQn = json.data?.quality || qn;

  // console.log('[fetchVideoPlayUrlForNative] result:', {
  //   hasUrl: !!url,
  //   urlPrefix: url ? url.substring(0, 60) + '...' : 'none',
  //   currentQn,
  //   qualitiesCount: qualities.length,
  // });

  return { url, qualities, currentQn };
}

// 获取 DASH 源（video/audio 列表），用于原生播放器
// fnval=4048 可以获取所有可用 DASH 流（包括 4K、HDR、杜比等）
export async function fetchVideoPlayDash(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number;
  fourk?: 0 | 1;
}): Promise<{
  dash: any | null;
  acceptQuality: number[];
  supportFormats: Array<{ quality: number; new_description: string; display_desc: string; codecs?: string[] }>;
}> {
  const { bvid, aid, cid, qn = 80, fourk = 1 } = options;
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';

  // fnval=4048 = 16(DASH) | 64(HDR) | 128(4K) | 256(杜比音频) | 512(杜比视界) | 1024(8K) | 2048(AV1)
  const json = (await requestPlayurl(
    {
      bvid,
      avid: aid,
      cid,
      qn,
      fnver: 0,
      fnval: 4048, // 获取所有可用 DASH 流
      platform: 'pc',
      fourk,
      high_quality: 1,
    },
    referer
  )) as PlayUrlResponse;

  if ((json as any)?.code !== 0) {
    return { dash: null, acceptQuality: [], supportFormats: [] };
  }

  const data = (json as any)?.data;
  return {
    dash: data?.dash || null,
    acceptQuality: data?.accept_quality || [],
    supportFormats: data?.support_formats || [],
  };
}

// 获取 DASH 音频流直链（m4s）。用于“听歌识曲”伪播放：优先平台 pc + fnval=4048
export async function fetchVideoPlayDashAudioUrl(options: {
  bvid?: string;
  aid?: number;
  cid: number;
  qn?: number;
}): Promise<string | null> {
  const { bvid, aid, cid, qn = 80 } = options;
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
  const json = (await requestPlayurl(
    {
      bvid,
      avid: aid,
      cid,
      qn,
      fnver: 0,
      fnval: 4048,
      platform: 'pc',
      fourk: 1,
      high_quality: 1,
    },
    referer
  )) as PlayUrlResponse;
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

// 开始播放点击上报（计入播放量）
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/video/report.html
export async function reportPlayStart(options: {
  aid: number | string;
  cid?: number | string;
  bvid?: string;
  csrf?: string;
}): Promise<boolean> {
  const { aid, cid, bvid = '', csrf } = options;

  const aidNum = typeof aid === 'string' ? parseInt(aid, 10) : aid;
  const cidNum = cid ? (typeof cid === 'string' ? parseInt(cid as string, 10) : cid) : undefined;

  const cookie = await getSavedCookie();
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';

  const body = new URLSearchParams();
  body.append('aid', String(aidNum));
  if (cidNum) body.append('cid', String(cidNum));
  if (csrf) body.append('csrf', csrf);

  const url = `${BASE_URL}/x/click-interface/click/web/h5`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': referer,
    'Origin': 'https://www.bilibili.com',
  };
  if (cookie) headers['Cookie'] = cookie;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: body.toString(),
  });

  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(`PlayStart code=${json.code} msg=${json.message || ''}`.trim());
  }
  return true;
}

// 心跳上报（观看进度 + 播放量）
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/video/report.html
export async function reportVideoHeartbeat(options: {
  aid: number | string;
  cid: number | string;
  bvid?: string;
  mid?: number | string;
  playedTime: number;
  startTs: number;
  realtime?: number;
  type?: number;
  playType?: number;
  csrf?: string;
}): Promise<boolean> {
  const {
    aid,
    cid,
    bvid = '',
    mid,
    playedTime,
    startTs,
    realtime,
    type = 3,
    playType = 0,
    csrf,
  } = options;

  const aidNum = typeof aid === 'string' ? parseInt(aid, 10) : aid;
  const cidNum = typeof cid === 'string' ? parseInt(cid, 10) : cid;
  const midNum = mid ? (typeof mid === 'string' ? parseInt(mid, 10) : mid) : undefined;

  const cookie = await getSavedCookie();
  const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';

  const body = new URLSearchParams();
  if (midNum) body.append('mid', String(midNum));
  body.append('aid', String(aidNum));
  if (bvid) body.append('bvid', bvid);
  body.append('cid', String(cidNum));
  body.append('played_time', String(Math.max(0, Math.floor(playedTime))));
  body.append('realtime', String(Math.max(0, Math.floor(realtime ?? playedTime))));
  body.append('start_ts', String(Math.floor(startTs)));
  body.append('type', String(type));
  body.append('dt', '2');
  body.append('play_type', String(playType));
  if (csrf) body.append('csrf', csrf);

  const url = `${BASE_URL}/x/click-interface/web/heartbeat`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': referer,
    'Origin': 'https://www.bilibili.com',
  };
  if (cookie) headers['Cookie'] = cookie;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: body.toString(),
  });

  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(`Heartbeat code=${json.code} msg=${json.message || ''}`.trim());
  }
  return true;
}

// 上报观看进度（双端）- 用于记录历史
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/video/report.html
// URL: https://api.bilibili.com/x/v2/history/report
export async function reportWatchProgress(options: {
  aid: number | string;
  cid: number | string;
  progress?: number; // 观看进度（秒），默认0
  csrf?: string;
}): Promise<boolean> {
  const { aid, cid, progress = 0, csrf } = options;

  const aidStr = String(aid);
  const cidStr = String(cid);

  // 使用 URL 编码后的 Cookie（SESSDATA 中的逗号需要编码）
  const cookie = await getSavedCookieEncoded();

  // 构建请求体
  const bodyStr = `aid=${aidStr}&cid=${cidStr}&progress=${Math.max(0, Math.floor(progress))}&platform=android${csrf ? `&csrf=${csrf}` : ''}`;

  // 显式设置所有 headers
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': String(bodyStr.length),
    'User-Agent': 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    'Referer': 'https://www.bilibili.com',
    'Origin': 'https://www.bilibili.com',
  };
  if (cookie) {
    headers['Cookie'] = cookie;
  }

  const res = await fetch(BASE_URL + '/x/v2/history/report', {
    method: 'POST',
    headers,
    body: bodyStr,
    credentials: 'omit',
  });

  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(`WatchProgress code=${json.code} msg=${json.message || ''}`.trim());
  }
  return true;
}

// 视频快照 (Videoshot)：获取视频全长缩略图拼图信息
// https://socialsisteryi.github.io/bilibili-API-collect/docs/video/snapshot.html
export interface VideoShotResponse {
  pvdata: string;
  img_x_len: number;
  img_y_len: number;
  img_x_size: number;
  img_y_size: number;
  image: string[];
  index: number[];
}

export async function fetchVideoSnapshot(options: {
  bvid?: string;
  aid?: number;
  cid?: number;
}): Promise<VideoShotResponse | null> {
  const { bvid, aid, cid } = options;
  const params: Record<string, any> = { index: 1 };
  if (bvid) params.bvid = bvid;
  if (aid) params.aid = aid;
  if (cid) params.cid = cid;

  const json = await request<any>('/x/player/videoshot', params);
  if (json.code !== 0) return null;
  return json.data || null;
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

export async function fetchBgmCriticismCard(musicId: string): Promise<any | null> {
  const mid = String(musicId || '').trim();
  if (!mid) return null;
  const json = await request<any>('/x/copyright-music-publicity/bgm/music/criticism/card', {
    music_id: mid,
  });
  if (json.code !== 0) return null;
  return json.data || null;
}

export async function fetchBgmCriticismCardExtend(options: {
  musicId: string;
  next?: number;
  mode?: number;
}): Promise<any | null> {
  const mid = String(options?.musicId || '').trim();
  if (!mid) return null;
  const { next, mode } = options;
  const json = await request<any>('/x/copyright-music-publicity/bgm/music/criticism/card_extend', {
    music_id: mid,
    next,
    mode,
  });
  if (json.code !== 0) return null;
  return json.data || null;
}

export async function fetchBgmCriticismUpList(options: {
  musicId: string;
  pn?: number;
  ps?: number;
}): Promise<any | null> {
  const mid = String(options?.musicId || '').trim();
  if (!mid) return null;
  const { pn = 1, ps = 20 } = options;
  const safePs = Math.max(1, Math.min(ps, 20));
  const json = await request<any>('/x/copyright-music-publicity/bgm/music/criticism/up_list', {
    music_id: mid,
    pn,
    ps: safePs,
  });
  if (json.code !== 0) return null;
  return json.data || null;
}

export async function fetchBgmCriticismDownList(options: {
  musicId: string;
  pn?: number;
  ps?: number;
}): Promise<any | null> {
  const mid = String(options?.musicId || '').trim();
  if (!mid) return null;
  const { pn = 1, ps = 20 } = options;
  const safePs = Math.max(1, Math.min(ps, 20));
  const json = await request<any>('/x/copyright-music-publicity/bgm/music/criticism/down_list', {
    music_id: mid,
    pn,
    ps: safePs,
  });
  if (json.code !== 0) return null;
  return json.data || null;
}

// 弹幕 XML（传统接口）：https://github.com/SocialSisterYi/bilibili-API-collect/blob/master/docs/danmaku/dm_xml.md
// 提示：XML 体积可能很大，调用端应限制展示长度或分页使用新版分片接口
export async function fetchDanmakuXml(cid: number): Promise<string> {
  if (!cid) throw new Error('cid is required');
  // 使用传统弹幕 XML 接口：comment 服务器按 cid 提供完整 XML
  const url = `https://comment.bilibili.com/${cid}.xml`;

  const cookie = await getSavedCookie();
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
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

  const cookie = await getSavedCookie();
  const res = await fetch(BASE_URL + '/x/v2/dm/post', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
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

  const cookie = await getSavedCookie();
  const res = await fetch(BASE_URL + '/x/v2/reply/add', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    body,
  });
  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to post reply');
  }
  return true;
}

// 历史记录（需登录）
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/historytoview/history.html
// type: all=全部 archive=视频 live=直播 article=文章
export async function fetchHistory(pn = 1, ps = 20, type: 'all' | 'archive' | 'live' | 'article' = 'all') {
  // 优先使用 web cursor API（支持所有类型）
  try {
    const web = await request<any>('/x/web-interface/history/cursor', {
      type,
      ps,
      max: 0,
      view_at: 0,
    });
    if (web?.code === 0) {
      return web?.data?.list ?? [];
    }
  } catch {}

  // Fallback: v2 API (只支持 archive)
  if (type === 'archive' || type === 'all') {
    try {
      const json = await request<any>('/x/v2/history', { pn, ps, type: 'archive' });
      if (json.code === 0) {
        return json.data?.list ?? [];
      }
    } catch {}
  }

  return [];
}

// 删除单条历史记录（需登录 + csrf）
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/historytoview/history.html
// kid 格式: archive_{aid} / live_{roomid} / article_{cvid} / pgc_{epid}
export async function deleteHistoryItem(kid: string, csrf: string): Promise<boolean> {
  if (!csrf) throw new Error('csrf (bili_jct) is required');
  if (!kid) throw new Error('kid is required');
  const cookie = await getSavedCookie();
  const bodyStr = `kid=${encodeURIComponent(kid)}&csrf=${encodeURIComponent(csrf)}`;
  const res = await fetch(BASE_URL + '/x/v2/history/delete', {
    method: 'POST',
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    body: bodyStr,
  });
  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to delete history item');
  }
  return true;
}

// 清空历史（需登录 + csrf）
export async function clearHistory(csrf: string): Promise<boolean> {
  if (!csrf) throw new Error('csrf (bili_jct) is required');
  const cookie = await getSavedCookie();
  const body = new URLSearchParams({ csrf });
  const res = await fetch(BASE_URL + '/x/v2/history/clear', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    body,
  });
  const json = await res.json();
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to clear history');
  }
  return true;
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

export async function generateQrLogin(signal?: AbortSignal): Promise<{ url: string; qrcodeKey: string }> {
  const json = await passportRequest<QrGenerateResponse>('/x/passport-login/web/qrcode/generate', {}, signal);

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
    url: string;
    refresh_token: string;
    timestamp: number;
    code: number; // 0：成功 86038：二维码已失效 86090：已扫码未确认 86101：未扫码
    message: string;
  };
}

export type QrLoginStatus = 'not_scanned' | 'scanned' | 'expired' | 'confirmed';

export async function pollQrLoginStatus(qrcodeKey: string): Promise<QrLoginStatus> {
  const json = await passportRequest<QrPollResponse>('/x/passport-login/web/qrcode/poll', {
    qrcode_key: qrcodeKey,
  });

  // 外层 code 应该是 0
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to poll QR login');
  }

  // 根据文档，状态码在 data.code 中
  const statusCode = json.data.code;

  if (statusCode === 0) return 'confirmed';
  if (statusCode === 86090) return 'scanned'; // 已扫码未确认
  if (statusCode === 86038) return 'expired'; // 二维码已失效
  if (statusCode === 86101) return 'not_scanned'; // 未扫码
  // 其他情况视为未扫码
  return 'not_scanned';
}

// 返回状态并在 confirmed 时带上用于落登录 Cookie 的跳转 URL 和解析出的 Cookie
export async function pollQrLoginStatusWithUrl(qrcodeKey: string): Promise<{
  status: QrLoginStatus;
  confirmUrl?: string;
  cookies?: {
    SESSDATA?: string;
    bili_jct?: string;
    DedeUserID?: string;
    DedeUserID__ckMd5?: string;
    refresh_token?: string;
  };
}> {
  const json = await passportRequest<QrPollResponse>('/x/passport-login/web/qrcode/poll', {
    qrcode_key: qrcodeKey,
  });

  // 外层 code 应该是 0
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to poll QR login');
  }

  // 根据文档，状态码在 data.code 中
  const statusCode = json.data.code;

  if (statusCode === 0) {
    // 登录成功
    const confirmUrl = json.data?.url || '';
    const refreshToken = json.data?.refresh_token || '';

    // 从 URL 中解析 Cookie 参数
    let cookies: {
      SESSDATA?: string;
      bili_jct?: string;
      DedeUserID?: string;
      DedeUserID__ckMd5?: string;
      refresh_token?: string;
    } | undefined;

    if (confirmUrl) {
      try {
        const url = new URL(confirmUrl);
        const sessdata = url.searchParams.get('SESSDATA');
        const biliJct = url.searchParams.get('bili_jct');
        const dedeUserId = url.searchParams.get('DedeUserID');
        const dedeUserIdCkMd5 = url.searchParams.get('DedeUserID__ckMd5');

        if (sessdata || biliJct) {
          cookies = {
            SESSDATA: sessdata || undefined,
            bili_jct: biliJct || undefined,
            DedeUserID: dedeUserId || undefined,
            DedeUserID__ckMd5: dedeUserIdCkMd5 || undefined,
            refresh_token: refreshToken || undefined,
          };
        }
      } catch {
        // URL 解析失败，忽略
      }
    }

    return { status: 'confirmed', confirmUrl, cookies };
  }

  if (statusCode === 86090) return { status: 'scanned' }; // 已扫码未确认
  if (statusCode === 86038) return { status: 'expired' }; // 二维码已失效
  if (statusCode === 86101) return { status: 'not_scanned' }; // 未扫码

  // 其他情况视为未扫码
  return { status: 'not_scanned' };
}

// ==================== TV 端二维码登录 ====================

interface TvQrGenerateRes {
  code: number;
  message: string;
  data?: {
    url?: string;
    auth_code?: string;
  };
}

interface TvQrPollRes {
  code: number;
  message: string;
  data?: {
    code?: number; // 0 成功 -2 过期 -3 二维码失效 -4 未扫码 -5 已扫码未确认
    message?: string;
    cookie_info?: {
      cookies?: Array<{ name: string; value: string }>;
      domains?: string[];
    };
    sso?: string[];
  };
}

function tvSign(params: Record<string, any>): string {
  const keys = Object.keys(params).sort();
  const qs = keys.map((k) => `${k}=${params[k]}`).join('&');
  return md5(qs + TV_APP_SEC);
}

export async function generateTvQrLogin(signal?: AbortSignal): Promise<{ url: string; authCode: string }> {
  const params: Record<string, any> = {
    appkey: TV_APP_KEY,
    local_id: 0,
    ts: Math.floor(Date.now() / 1000),
  };
  const sign = tvSign(params);
  const body = new URLSearchParams({ ...params, sign }).toString();

  const res = await fetch(`${PASSPORT_TV_BASE_URL}/x/passport-tv-login/qrcode/auth_code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal,
    credentials: 'omit',
  });
  const json = (await res.json()) as TvQrGenerateRes;
  if (json.code !== 0 || !json.data?.url || !json.data?.auth_code) {
    throw new Error(json.message || 'TV二维码获取失败');
  }
  return { url: json.data.url, authCode: json.data.auth_code };
}

export async function pollTvQrLoginStatus(authCode: string, signal?: AbortSignal): Promise<{
  status: QrLoginStatus;
  cookies?: {
    SESSDATA?: string;
    bili_jct?: string;
    DedeUserID?: string;
    DedeUserID__ckMd5?: string;
  };
  sso?: string[];
}> {
  const params: Record<string, any> = {
    appkey: TV_APP_KEY,
    auth_code: authCode,
    local_id: 0,
    ts: Math.floor(Date.now() / 1000),
  };
  const sign = tvSign(params);
  const body = new URLSearchParams({ ...params, sign }).toString();

  const res = await fetch(`${PASSPORT_TV_BASE_URL}/x/passport-tv-login/qrcode/poll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal,
    credentials: 'omit',
  });

  const json = (await res.json()) as TvQrPollRes;
  if (json.code !== 0) {
    throw new Error(json.message || 'TV二维码轮询失败');
  }

  const code = json.data?.code;
  if (code === -5) return { status: 'scanned' };
  if (code === -2 || code === -3) return { status: 'expired' };
  if (code !== 0) return { status: 'not_scanned' };

  const cookieInfo = json.data?.cookie_info?.cookies || [];
  const cookieMap: Record<string, string> = {};
  cookieInfo.forEach((c) => {
    if (c?.name && c?.value) cookieMap[c.name] = c.value;
  });

  const cookies = {
    SESSDATA: cookieMap['SESSDATA'],
    bili_jct: cookieMap['bili_jct'],
    DedeUserID: cookieMap['DedeUserID'],
    DedeUserID__ckMd5: cookieMap['DedeUserID__ckMd5'],
  };

  return { status: 'confirmed', cookies, sso: json.data?.sso };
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
  if (!pic || pic.trim() === '') return '';
  const trimmed = pic.trim();

  // 处理 B站特殊格式：https://bfs/xxx (需要插入域名)
  if (trimmed.startsWith('https://bfs/') || trimmed.startsWith('https://archive/')) {
    return trimmed.replace('https://', 'https://i0.hdslb.com/');
  }

  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('http://')) return trimmed.replace('http://', 'https://');
  if (trimmed.startsWith('//')) return `https:${trimmed}`;

  // 处理 bfs/ 开头的路径
  if (trimmed.startsWith('bfs/') || trimmed.startsWith('archive/')) {
    return `https://i0.hdslb.com/${trimmed}`;
  }

  return `https://${trimmed}`;
}

// ===================== 关注列表 / 动态流 =====================
export interface FollowingItem {
  mid: number;
  uname: string;
  face: string;
  sign?: string;
}

export type UserSpaceInfo = {
  mid: number;
  name: string;
  face: string;
  topPhoto?: string;
  sign?: string;
  sex?: string;
  level?: number;
  officialTitle?: string;
};

export type UserRelationStat = {
  following: number;
  follower: number;
  likes?: number; // 获赞总数
  // 与当前登录账号的关系（需要登录；未登录/失败时可能为 undefined）
  isFollowing?: boolean;
  isFollowedBy?: boolean;
  isMutual?: boolean;
};

export type UserRelationWithMe = {
  mid: number;
  attribute: number;
  beAttribute?: number;
  isFollowing: boolean;
  isFollowedBy: boolean;
  isMutual: boolean;
};

// 获取我与目标用户的关注关系（需登录）：/x/space/acc/relation?mid=
export async function fetchUserRelationWithMe(mid: number): Promise<UserRelationWithMe | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;

  // 这个接口在未登录时通常会返回 -101，因此这里直接软失败
  try {
    const json = await request<any>(
      '/x/space/acc/relation',
      { mid: m },
      {
        // 该接口对 Referer/UA 更敏感，使用空间页 Referer 能显著降低 412 风控概率
        'Referer': `https://space.bilibili.com/${m}`,
        'Origin': 'https://space.bilibili.com',
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
      }
    );
    if (!json || json.code !== 0) return null;
    const d = json.data || {};
    // 注意：该接口返回的 relation / be_relation 含义与字面不一致，按文档：
    // - be_relation: 本用户对于目标用户
    // - relation: 目标用户对于本用户
    const myToTarget = Number(d.be_relation?.attribute ?? 0) || 0;
    const targetToMe = Number(d.relation?.attribute ?? 0) || 0;
    // attribute：1=悄悄关注, 2=关注, 6=互粉…（按位判断，兼容悄悄关注）
    const isFollowing = (myToTarget & 2) === 2 || (myToTarget & 1) === 1;
    const isFollowedBy = (targetToMe & 2) === 2 || (targetToMe & 1) === 1;
    const isMutual = isFollowing && isFollowedBy;
    return { mid: m, attribute: myToTarget, beAttribute: targetToMe, isFollowing, isFollowedBy, isMutual };
  } catch {
    return null;
  }
}

async function setUserFollow(fid: number, follow: boolean): Promise<boolean> {
  const f = Number(fid);
  if (!Number.isFinite(f) || f <= 0) throw new Error('fid 无效');

  const { csrf } = await requireCsrfAndCookie();
  const body = new URLSearchParams({
    fid: String(f),
    act: follow ? '1' : '2',
    re_src: '11',
    csrf,
  });

  const json = await requestPostForm<any>('/x/relation/modify', body, {
    referer: `https://space.bilibili.com/${f}`,
    origin: 'https://space.bilibili.com',
  });
  if (!json || json.code !== 0) {
    throw new Error(json?.message || (follow ? '关注失败' : '取消关注失败'));
  }
  return true;
}

// 关注用户（需登录）：POST /x/relation/modify act=1
export async function followUser(mid: number): Promise<boolean> {
  return setUserFollow(mid, true);
}

// 取消关注（需登录）：POST /x/relation/modify act=2
export async function unfollowUser(mid: number): Promise<boolean> {
  return setUserFollow(mid, false);
}

// 关注列表（需登录）：/x/relation/followings?vmid=&pn=&ps=&order=desc
export async function fetchFollowings(vmid: number, pn = 1, ps = 50): Promise<FollowingItem[]> {
  if (!vmid) return [];
  const json = await request<any>('/x/relation/followings', { vmid, pn, ps, order: 'desc' });
  if (json.code !== 0) {
    return [];
  }
  const list = json.data?.list || [];
  return list.map((it: any) => ({ mid: it.mid, uname: it.uname, face: normalizePic(it.face), sign: it.sign }));
}

// 用户稿件列表（按时间）
// 优先使用 WBI 签名接口，失败时 fallback 到动态空间接口
export async function fetchSpaceVideos(mid: number, pn = 1, ps = 30): Promise<VideoCard[]> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return [];

  // 方法1: 尝试 WBI 签名接口（最完整的数据）
  try {
    const json = await requestWbi<any>('/x/space/wbi/arc/search', { mid: m, pn, ps, order: 'pubdate' });
    if (json?.code === 0 && json?.data?.list?.vlist?.length > 0) {
      const vlist: any[] = json.data.list.vlist;
      return vlist.map((v) => ({
        aid: Number(v.aid) || 0,
        bvid: String(v.bvid || ''),
        title: String(v.title || ''),
        cover: normalizePic(String(v.pic || '')),
        upName: String(v.author || ''),
        upMid: m,
        play: Number(v.play || 0),
        danmaku: Number(v.video_review || v.danmaku || 0),
        duration: parseDuration(String(v.length || '0:00')),
        tag: String(v.tname || ''),
        publishDate: v.pubdate ? new Date(v.pubdate * 1000).toLocaleDateString('zh-CN') : '',
      })).filter((v, index, arr) => {
        // 确保至少保留一些视频，不要全部过滤掉
        if (index === 0 && !v.bvid && arr.length > 1) return true;
        return v.bvid || v.aid > 0;
      });
    }
  } catch (e) {
  }

  // 方法2: 普通 Web 接口（不需要签名）
  try {
    const url = new URL(BASE_URL + '/x/space/arc/search');
    url.searchParams.set('mid', String(m));
    url.searchParams.set('pn', String(pn));
    url.searchParams.set('ps', String(ps));
    url.searchParams.set('order', 'pubdate');

    const cookie = await getSavedCookie();
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
        'Referer': `https://space.bilibili.com/${m}`,
        ...(cookie ? { 'Cookie': cookie } : {}),
      },
    });

    if (res.ok) {
      const json = await res.json();
      if (json?.code === 0 && json?.data?.list?.vlist?.length > 0) {
        const vlist: any[] = json.data.list.vlist;
        return vlist.map((v) => ({
          aid: Number(v.aid) || 0,
          bvid: String(v.bvid || ''),
        title: String(v.title || ''),
        cover: normalizePic(String(v.pic || '')),
        upName: String(v.author || ''),
        upMid: m,
        play: Number(v.play || 0),
        danmaku: Number(v.video_review || v.danmaku || 0),
        duration: parseDuration(String(v.length || '0:00')),
        tag: String(v.tname || ''),
        publishDate: v.pubdate ? new Date(v.pubdate * 1000).toLocaleDateString('zh-CN') : '',
        })).filter((v, index, arr) => {
          // 确保至少保留一些视频，不要全部过滤掉
          if (index === 0 && !v.bvid && arr.length > 1) return true;
          return v.bvid || v.aid > 0;
        });
      }
    }
  } catch (e) {
  }

  // 方法3: Fallback 到动态空间接口（数据不完整，可能缺少 aid）
  try {
    const fb = await fetchDynamicSpace(m);
    // 尝试补全 aid（通过视频详情接口）
    const itemsWithAid = await Promise.all(
      fb.items.slice(0, 30).map(async (item) => {
        if (item.aid > 0) return item;
        // 如果没有 aid，尝试通过 bvid 获取视频详情
        try {
          const detail = await fetchVideoDetail(item.bvid);
          return {
            ...item,
            aid: detail.aid || 0,
            duration: detail.duration || item.duration,
            play: detail.stat?.view || item.play,
            danmaku: detail.stat?.danmaku || item.danmaku,
          };
        } catch {
          return item;
        }
      })
    );
    return itemsWithAid;
  } catch (e) {
    return [];
  }
}

// 用户空间信息：优先使用 WBI 签名接口，回退到普通接口
export async function fetchUserSpaceInfo(mid: number): Promise<UserSpaceInfo | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;

  // 尝试使用 WBI 签名接口（返回更完整的信息）
  try {
    const wbiJson = await requestWbi<any>('/x/space/wbi/acc/info', { mid: m });
    if (wbiJson?.code === 0 && wbiJson?.data) {
      const d = wbiJson.data;
      const name = String(d?.name || '').trim();
      const face = normalizePic(String(d?.face || ''));
      const topPhotoRaw = String(d?.top_photo || '').trim();
      const topPhoto = topPhotoRaw ? normalizePic(topPhotoRaw) : undefined;
      const sign = String(d?.sign || '').trim() || undefined;
      const sex = String(d?.sex || '').trim() || undefined;
      const level = typeof d?.level === 'number' ? d.level : undefined;
      const official = d?.official;
      const officialTitle = official?.title ? String(official.title).trim() : undefined;
      return {
        mid: m,
        name: name || `UID ${m}`,
        face,
        topPhoto,
        sign,
        sex,
        level,
        officialTitle,
      };
    }
  } catch (e) {
  }

  // 回退到普通 API
  const json = await request<any>('/x/space/acc/info', { mid: m });
  if (json?.code === 0 && json?.data) {
    const d = json.data || {};
    const name = String(d?.name || d?.uname || '').trim();
    const face = normalizePic(String(d?.face || d?.avatar || ''));
    const topPhotoRaw = String(
      d?.top_photo ||
      d?.topPhoto ||
      d?.space?.l_img ||
      d?.space?.lImg ||
      d?.images?.background ||
      d?.cover ||
      ''
    ).trim();
    const topPhoto = topPhotoRaw ? normalizePic(topPhotoRaw) : undefined;
    const sign = String(d?.sign || '').trim() || undefined;
    const sex = String(d?.sex || '').trim() || undefined;
    const level = typeof d?.level === 'number' ? d.level : (typeof d?.level === 'string' ? Number(d.level) : undefined);
    const officialTitle =
      String(d?.official?.title || d?.official?.desc || d?.official_verify?.desc || d?.official_verify?.title || '').trim() || undefined;
    return {
      mid: m,
      name: name || `UID ${m}`,
      face,
      topPhoto,
      sign,
      sex,
      level: typeof level === 'number' && Number.isFinite(level) ? level : undefined,
      officialTitle,
    };
  }

  // Fallback: 从动态流获取基本用户信息
  try {
    const dynamicJson = await request<any>('/x/polymer/web-dynamic/v1/feed/space', {
      timezone_offset: new Date().getTimezoneOffset() * -1,
      host_mid: m,
    });
    const items = dynamicJson?.data?.items || [];
    if (items.length > 0) {
      const author = items[0]?.modules?.module_author;
      if (author?.name) {
        return {
          mid: m,
          name: author.name,
          face: normalizePic(author?.face || ''),
          topPhoto: undefined,
          sign: author?.sign || undefined,
          sex: author?.sex || undefined,
          level: undefined,
          officialTitle: author?.official?.title || undefined,
        };
      }
    }
  } catch (e) {
  }

  return null;
}

export async function fetchUserRelationStat(mid: number): Promise<UserRelationStat | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;
  const json = await request<any>('/x/relation/stat', { vmid: m });
  if (!json || json.code !== 0) return null;
  const d = json.data || {};

  // 尝试补充 “与我关系”（关注/被关注/互关），不影响主流程
  let withMe: UserRelationWithMe | null = null;
  try {
    withMe = await fetchUserRelationWithMe(m);
  } catch {}

  // 获赞数不在 relation/stat 接口中，从用户详情接口获取
  let likes: number | undefined = undefined;
  try {
    const spaceJson = await requestWbi<any>('/x/space/wbi/acc/info', { mid: m });
    if (spaceJson?.code === 0 && spaceJson?.data) {
      likes = Number(spaceJson.data.like ?? 0) || undefined;
    }
  } catch {}
  return {
    following: Number(d?.following ?? 0) || 0,
    follower: Number(d?.follower ?? 0) || 0,
    likes,
    ...(withMe
      ? {
          isFollowing: withMe.isFollowing,
          isFollowedBy: withMe.isFollowedBy,
          isMutual: withMe.isMutual,
        }
      : {}),
  };
}

// 获取用户置顶视频：/x/space/top/arc
export async function fetchTopVideo(mid: number): Promise<VideoCard | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;
  const json = await request<any>('/x/space/top/arc', { vmid: m });
  if (!json || json.code !== 0) return null;

  const list = json.data?.list?.arc;
  if (!list || list.length === 0) return null;

  const first = list[0];
  return {
    aid: first.aid || 0,
    bvid: first.bvid || '',
    title: first.title || '',
    cover: normalizePic(first.pic || first.cover || ''),
    upName: first.author || '',
    play: first.stat?.view || 0,
    danmaku: first.stat?.danmaku || 0,
    duration: parseDuration(String(first.length || '0:00')),
    tag: '',
  };
}

// 获取用户代表作列表：/x/space/masterpiece
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/space.html#%E6%9F%A5%E8%AF%A2%E7%94%A8%E6%88%B7%E4%BB%A3%E8%A1%A8%E4%BD%9C%E8%A7%86%E9%A2%91%E5%88%97%E8%A1%A8
export async function fetchMasterpieceVideos(mid: number, ps = 10): Promise<VideoCard[]> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return [];
  const json = await request<any>('/x/space/masterpiece', { vmid: m, ps });
  if (!json || json.code !== 0) return [];

  // data 直接是数组，最多3个代表作
  const list: any[] = Array.isArray(json.data) ? json.data : [];
  return list.map((item: any) => ({
    aid: Number(item.aid) || 0,
    bvid: String(item.bvid || ''),
    title: String(item.title || ''),
    cover: normalizePic(String(item.pic || '')),
    upName: String(item.author || item.owner?.name || ''),
    play: Number(item.stat?.view || 0),
    danmaku: Number(item.stat?.danmaku || 0),
    duration: parseDuration(String(item.length || '0:00')),
    tag: String(item.tname || ''),
  })).filter(v => v.bvid);
}

// 获取用户空间公告：/x/space/notice
export async function fetchSpaceNotice(mid: number): Promise<{ notice: string } | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;
  const json = await request<any>('/x/space/notice', { vmid: m });
  if (!json || json.code !== 0) return null;

  return {
    notice: String(json.data?.notice || '').trim() || '',
  };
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
    const upMid = Number(author?.mid);
    const normalizedUpMid = Number.isFinite(upMid) && upMid > 0 ? upMid : undefined;
    const archive = major?.archive; // 视频
    if (archive && archive.bvid) {
      const coverPic =
        normalizePic(archive.cover || archive.pic || '') ||
        'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg';
      const upFace =
        normalizePic(author?.face || author?.face_url || '') ||
        'https://i0.hdslb.com/bfs/face/member/noface.jpg';
      videos.push({
        aid: 0,
        bvid: archive.bvid,
        title: archive.title || '',
        cover: coverPic,
        upName: author?.name || '',
        upMid: normalizedUpMid,
        upFace,
        play: 0,
        danmaku: 0,
        duration: Number(archive?.duration) || 0,
        tag: '',
        publishDate: archive?.pubdate ? new Date(archive.pubdate * 1000).toLocaleDateString('zh-CN') : '',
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
    const upMid = Number(author?.mid);
    const normalizedUpMid = Number.isFinite(upMid) && upMid > 0 ? upMid : undefined;
    const archive = major?.archive; // 视频
    if (archive && archive.bvid) {
      const coverPic =
        normalizePic(archive.cover || archive.pic || '') ||
        'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg';
      const upFace =
        normalizePic(author?.face || author?.face_url || '') ||
        'https://i0.hdslb.com/bfs/face/member/noface.jpg';
      videos.push({
        aid: 0,
        bvid: archive.bvid,
        title: archive.title || '',
        cover: coverPic,
        upName: author?.name || '',
        upMid: normalizedUpMid,
        upFace,
        play: 0,
        danmaku: 0,
        duration: Number(archive?.duration) || 0,
        tag: '',
        publishDate: archive?.pubdate ? new Date(archive.pubdate * 1000).toLocaleDateString('zh-CN') : '',
      });
    }
  }
  const nextOffset = json.data?.offset || undefined;
  return { items: videos, nextOffset };
}

// 获取原始动态数据（用于动态卡片展示）
export async function fetchDynamicSpaceRaw(hostMid: number, offset?: string): Promise<{ items: any[]; nextOffset?: string }> {
  const json = await request<any>('/x/polymer/web-dynamic/v1/feed/space', {
    timezone_offset: new Date().getTimezoneOffset() * -1,
    offset,
    host_mid: hostMid,
  });
  if (json.code !== 0) return { items: [], nextOffset: undefined };
  const items: any[] = json.data?.items || [];
  const nextOffset = json.data?.offset || undefined;
  return { items, nextOffset };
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

export async function fetchUpStats(mid: number): Promise<{ fans: number; name?: string; face?: string; archiveCount?: number }> {
  const json = await request<UpCardResponse>('/x/web-interface/card', { mid });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load up stats');
  }
  const card = json.data?.card as any;
  return { 
    fans: card?.fans ?? 0,
    name: card?.name,
    face: card?.face ? normalizePic(card.face) : undefined,
    archiveCount: (json.data as any)?.archive_count,
  };
}

// 检测登录状态：/x/web-interface/nav
export interface NavVip {
  status?: number;
  type?: number;
  label?: { text?: string; label_theme?: string; path?: string };
  nickname_color?: string;
}

export interface NavLevelInfo {
  current_level?: number;
  current_min?: number;
  current_exp?: number;
  next_exp?: number | string;
}

export interface NavWallet {
  bcoin_balance?: number;
  coupon_balance?: number;
  coupon_due_time?: number;
  mid?: number;
}

export interface NavData {
  isLogin?: boolean;
  uname?: string;
  mid?: number;
  face?: string;
  email_verified?: number;
  mobile_verified?: number;
  money?: number;
  moral?: number;
  level_info?: NavLevelInfo;
  official?: any;
  pendant?: any;
  scores?: number;
  vipStatus?: number;
  vipType?: number;
  vip?: NavVip;
  vip_label?: NavVip['label'];
  vip_nickname_color?: string;
  vip_avatar_subscript?: number;
  vip_pay_type?: number;
  vip_theme_type?: number;
  vipDueDate?: number;
  wallet?: NavWallet;
  has_shop?: boolean;
  shop_url?: string;
  allowance_count?: number;
  answer_status?: number;
  is_senior_member?: number;
  wbi_img?: { img_url?: string; sub_url?: string };
}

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
  console.log('[checkLogin] API response:', JSON.stringify(json));
  if (json.code !== 0) {
    return { isLogin: false };
  }
  const data = json.data || {};
  console.log('[checkLogin] data.isLogin:', data.isLogin, 'data.mid:', data.mid);
  const vip = data.vip || {};
  const vipType = typeof data.vipType === 'number' ? data.vipType : (typeof vip.type === 'number' ? vip.type : undefined);
  const vipStatus = typeof data.vipStatus === 'number' ? data.vipStatus : (typeof vip.status === 'number' ? vip.status : undefined);
  const vipLabel = (data.vip_label && data.vip_label.text) || (vip.label && vip.label.text) || undefined;
  const faceRaw = typeof data.face === 'string' ? data.face.trim() : '';
  const face = faceRaw ? normalizePic(faceRaw) : undefined;
  return { isLogin: !!data.isLogin, uname: data.uname, mid: data.mid, face, vipStatus, vipType, vipLabel };
}

export async function fetchUserNav(): Promise<{
  data: NavData;
  mixinKey: string;
  imgKey: string;
  subKey: string;
}> {
  const now = Date.now();
  const nav = await request<any>('/x/web-interface/nav', { ts: now });
  if (nav.code !== 0) {
    throw new Error(nav.message || 'Failed to fetch nav');
  }
  const imgUrl = nav?.data?.wbi_img?.img_url;
  const subUrl = nav?.data?.wbi_img?.sub_url;
  const imgKey = getWbiKeyFromUrl(imgUrl);
  const subKey = getWbiKeyFromUrl(subUrl);
  const mixinKey = buildWbiMixinKey(imgKey, subKey);
  return { data: nav.data as NavData, mixinKey, imgKey, subKey };
}

export async function logout(csrf: string): Promise<boolean> {
  try {
    const cookie = await getSavedCookie();
    const url = new URL(PASSPORT_BASE_URL + '/x/passport-login/web/logout').toString();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
        'Referer': 'https://www.bilibili.com',
        ...(cookie ? { 'Cookie': cookie } : {}),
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
    cover: normalizePic(it.pic),
    upName: (it.owner && it.owner.name) || '',
    upMid: (it.owner && it.owner.mid) || undefined,
    upFace: (it.owner && it.owner.face) ? normalizePic(it.owner.face) : undefined,
    play: (it.stat && typeof it.stat.view === 'number') ? it.stat.view : 0,
    danmaku: (it.stat && typeof it.stat.danmaku === 'number') ? it.stat.danmaku : 0,
    duration: typeof it.duration === 'number' ? it.duration : 0,
    tag: it.tname || undefined,
  })).filter(v => v.aid && v.bvid);
}

// ===================== 用户空间扩展API =====================

// 专栏文章类型
export interface SpaceArticleItem {
  id: number;
  title: string;
  summary: string;
  bannerUrl?: string;
  publishTime: number;
  stats: {
    view: number;
    favorite: number;
    like: number;
    reply: number;
    coin: number;
  };
  categories: Array<{ id: number; name: string }>;
  words: number;
}

// 查询用户投稿专栏明细：/x/space/wbi/article
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/space.html#%E6%9F%A5%E8%AF%A2%E7%94%A8%E6%88%B7%E6%8A%95%E7%A8%BF%E4%B8%93%E6%A0%8F%E6%98%8E%E7%BB%86
export async function fetchSpaceArticles(mid: number, pn = 1, ps = 30, sort: 'publish_time' | 'view' | 'fav' = 'publish_time'): Promise<{ list: SpaceArticleItem[]; total: number }> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return { list: [], total: 0 };

  try {
    const json = await requestWbi<any>('/x/space/wbi/article', { mid: m, pn, ps, sort });
    if (json.code !== 0) {
      return { list: [], total: 0 };
    }

    const articles: any[] = json.data?.articles || [];
    const list = articles.map((a: any) => ({
      id: Number(a.id) || 0,
      title: String(a.title || '').trim(),
      summary: String(a.summary || '').trim(),
      bannerUrl: a.banner_url ? normalizePic(a.banner_url) : undefined,
      publishTime: Number(a.publish_time || a.ctime || 0),
      stats: {
        view: Number(a.stats?.view || 0),
        favorite: Number(a.stats?.favorite || 0),
        like: Number(a.stats?.like || 0),
        reply: Number(a.stats?.reply || 0),
        coin: Number(a.stats?.coin || 0),
      },
      categories: Array.isArray(a.categories) ? a.categories.map((c: any) => ({
        id: Number(c.id) || 0,
        name: String(c.name || '').trim(),
      })) : [],
      words: Number(a.words || 0),
    })).filter((item: SpaceArticleItem) => item.id > 0 && item.title);

    return {
      list,
      total: Number(json.data?.count || 0),
    };
  } catch (e) {
    return { list: [], total: 0 };
  }
}

// 专栏文集类型
export interface ArticleListItem {
  id: number;
  mid: number;
  name: string;
  imageUrl?: string;
  words: number;
  read: number;
  articlesCount: number;
  updateTime: number;
}

// 查询用户专栏文集明细：/x/article/up/lists
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/space.html#%E6%9F%A5%E8%AF%A2%E7%94%A8%E6%88%B7%E4%B8%93%E6%A0%8F%E6%96%87%E9%9B%86%E6%98%8E%E7%BB%86
export async function fetchArticleLists(mid: number, sort = 0): Promise<ArticleListItem[]> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return [];

  try {
    const json = await request<any>('/x/article/up/lists', { mid: m, sort });
    if (json.code !== 0) return [];

    const lists: any[] = json.data?.lists || [];
    return lists.map((item: any) => ({
      id: Number(item.id) || 0,
      mid: Number(item.mid) || 0,
      name: String(item.name || '').trim(),
      imageUrl: item.image_url ? normalizePic(item.image_url) : undefined,
      words: Number(item.words || 0),
      read: Number(item.read || 0),
      articlesCount: Number(item.articles_count || 0),
      updateTime: Number(item.update_time || 0),
    })).filter((item: ArticleListItem) => item.id > 0 && item.name);
  } catch (e) {
    return [];
  }
}

// 查询用户最近投币视频（Web）：/x/space/coin/video
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/space.html#%E6%9F%A5%E8%AF%A2%E7%94%A8%E6%88%B7%E6%9C%80%E8%BF%91%E6%8A%95%E5%B8%81%E8%A7%86%E9%A2%91-web
export async function fetchCoinVideos(vmid: number): Promise<VideoCard[]> {
  const m = Number(vmid);
  if (!Number.isFinite(m) || m <= 0) return [];

  try {
    const json = await request<any>('/x/space/coin/video', { vmid: m });
    if (json.code !== 0 || !json.data) return [];

    const list: any[] = Array.isArray(json.data) ? json.data : [];
    return list.map((v: any) => ({
      aid: Number(v.aid) || 0,
      bvid: String(v.bvid || ''),
      title: String(v.title || ''),
      cover: normalizePic(String(v.pic || '')),
      upName: String(v.owner?.name || v.author || ''),
      play: Number(v.stat?.view || 0),
      danmaku: Number(v.stat?.danmaku || 0),
      duration: parseDuration(String(v.length || '0:00')),
      tag: String(v.tname || ''),
    })).filter((v: VideoCard) => v.bvid);
  } catch (e) {
    return [];
  }
}

// 查询用户最近点赞视频（Web）：/x/space/like/video
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/space.html#%E6%9F%A5%E8%AF%A2%E7%94%A8%E6%88%B7%E6%9C%80%E8%BF%91%E7%82%B9%E8%B5%9E%E8%A7%86%E9%A2%91-web
export async function fetchLikeVideos(vmid: number): Promise<VideoCard[]> {
  const m = Number(vmid);
  if (!Number.isFinite(m) || m <= 0) return [];

  try {
    const json = await request<any>('/x/space/like/video', { vmid: m });
    if (json.code !== 0 || !json.data?.list) return [];

    const list: any[] = Array.isArray(json.data.list) ? json.data.list : [];
    return list.map((v: any) => ({
      aid: Number(v.aid) || 0,
      bvid: String(v.bvid || ''),
      title: String(v.title || ''),
      cover: normalizePic(String(v.pic || '')),
      upName: String(v.owner?.name || v.author || ''),
      play: Number(v.stat?.view || 0),
      danmaku: Number(v.stat?.danmaku || 0),
      duration: parseDuration(String(v.length || '0:00')),
      tag: String(v.tname || ''),
    })).filter((v: VideoCard) => v.bvid);
  } catch (e) {
    return [];
  }
}

// 空间设置类型（隐私权限和布局）
export interface SpaceSettings {
  privacy: {
    bangumi: number;
    bbq: number;
    channel: number;
    coinsVideo: number;
    comic: number;
    dressUp: number;
    favVideo: number;
    groups: number;
    likesVideo: number;
    playedGame: number;
    tags: number;
    userInfo: number;
  };
  indexOrder: Array<{ id: number; name: string }>;
  toutou: {
    sid: number;
    sImg?: string;
    lImg?: string;
  } | null;
}

// 查询空间设置：http://space.bilibili.com/ajax/settings/getSettings
// 文档：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/space.html#%E6%9F%A5%E8%AF%A2%E7%A9%BA%E9%97%B4%E8%AE%BE%E7%BD%AE
export async function fetchSpaceSettings(mid: number): Promise<SpaceSettings | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;

  try {
    // 使用 space 子域名
    const cookie = await getSavedCookie();
    const url = `https://space.bilibili.com/ajax/settings/getSettings?mid=${m}`;
    const res = await fetch(url, {
      credentials: 'omit',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0',
        'Referer': `https://space.bilibili.com/${m}`,
        ...(cookie ? { 'Cookie': cookie } : {}),
      },
    });

    if (!res.ok) return null;
    const json = await res.json();

    if (!json.status || !json.data) return null;
    const d = json.data;

    return {
      privacy: {
        bangumi: Number(d.privacy?.bangumi ?? 0),
        bbq: Number(d.privacy?.bbq ?? 0),
        channel: Number(d.privacy?.channel ?? 0),
        coinsVideo: Number(d.privacy?.coins_video ?? 0),
        comic: Number(d.privacy?.comic ?? 0),
        dressUp: Number(d.privacy?.dress_up ?? 0),
        favVideo: Number(d.privacy?.fav_video ?? 0),
        groups: Number(d.privacy?.groups ?? 0),
        likesVideo: Number(d.privacy?.likes_video ?? 0),
        playedGame: Number(d.privacy?.played_game ?? 0),
        tags: Number(d.privacy?.tags ?? 0),
        userInfo: Number(d.privacy?.user_info ?? 0),
      },
      indexOrder: Array.isArray(d.index_order) ? d.index_order.map((item: any) => ({
        id: Number(item.id) || 0,
        name: String(item.name || ''),
      })) : [],
      toutou: d.toutu ? {
        sid: Number(d.toutu.sid) || 0,
        sImg: d.toutu.s_img ? normalizePic(`http://i0.hdslb.com/${d.toutu.s_img}`) : undefined,
        lImg: d.toutu.l_img ? normalizePic(`http://i0.hdslb.com/${d.toutu.l_img}`) : undefined,
      } : null,
    };
  } catch (e) {
    return null;
  }
}

// 视频合集/系列类型
export interface VideoCollectionItem {
  id: number;
  title: string;
  cover?: string;
  intro?: string;
  epCount: number;
  stat: {
    view: number;
    danmaku: number;
    reply: number;
    favorite: number;
    coin: number;
    like: number;
    share: number;
  };
  mid: number;
}

// 查询用户投稿视频明细中的合集信息
// 从 /x/space/wbi/arc/search 响应中的 meta 字段提取
export async function fetchSpaceCollections(mid: number, pn = 1, ps = 30): Promise<{ list: VideoCollectionItem[]; total: number }> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return { list: [], total: 0 };

  try {
    const json = await requestWbi<any>('/x/space/wbi/arc/search', { mid: m, pn, ps });

    if (json.code !== 0) {
      return { list: [], total: 0 };
    }

    const vlist: any[] = json.data?.list?.vlist || [];
    const collectionMap = new Map<number, VideoCollectionItem>();

    for (const v of vlist) {
      const meta = v?.meta;
      if (!meta || !meta.id || meta.season_id === 0) continue;

      const seasonId = Number(meta.season_id) || Number(meta.id);
      if (collectionMap.has(seasonId)) continue;

      collectionMap.set(seasonId, {
        id: seasonId,
        title: String(meta.title || '').trim(),
        cover: meta.cover ? normalizePic(meta.cover) : undefined,
        intro: meta.intro ? String(meta.intro).trim() : undefined,
        epCount: Number(meta.ep_count || 0),
        stat: {
          view: Number(meta.stat?.view || 0),
          danmaku: Number(meta.stat?.danmaku || 0),
          reply: Number(meta.stat?.reply || 0),
          favorite: Number(meta.stat?.favorite || 0),
          coin: Number(meta.stat?.coin || 0),
          like: Number(meta.stat?.like || 0),
          share: Number(meta.stat?.share || 0),
        },
        mid: Number(meta.mid || 0),
      });
    }

    const list = Array.from(collectionMap.values()).filter(c => c.id > 0 && c.title);
    return {
      list,
      total: list.length,
    };
  } catch (e) {
    return { list: [], total: 0 };
  }
}

// 认证角色类型扩展
export interface OfficialRoleInfo {
  type: number; // -1: 无, 0: 个人认证, 1: 机构认证
  desc?: string;
  title?: string;
  role?: number; // 角色类型：0普通用户，1知名UP主，2官方认证等
  name?: string; // 角色名称
}

// 从用户空间信息中提取认证角色信息
// 文档参考：https://socialsisteryi.github.io/bilibili-API-collect/docs/user/official_role.html
export async function fetchOfficialRole(mid: number): Promise<OfficialRoleInfo | null> {
  const m = Number(mid);
  if (!Number.isFinite(m) || m <= 0) return null;

  try {
    // 使用 WBI 签名接口获取用户信息
    const json = await requestWbi<any>('/x/space/wbi/acc/info', { mid: m });
    if (json.code !== 0 || !json.data) {
      return null;
    }

    const official = json.data.official;
    const vip = json.data.vip;

    return {
      type: Number(official?.type ?? -1),
      desc: official?.desc ? String(official.desc).trim() : undefined,
      title: official?.title ? String(official.title).trim() : undefined,
      role: official?.role !== undefined ? Number(official.role) : undefined,
      name: official?.name ? String(official.name).trim() : undefined,
    };
  } catch (e) {
    return null;
  }
}

// 热搜词条类型
export interface HotSearchItem {
  keyword: string;
  show_name: string;
  icon?: string;
}

// 获取热搜列表
export async function getSearchHotwords(limit = 10): Promise<HotSearchItem[]> {
  try {
    const json = await requestWbi<any>('/x/web-interface/wbi/search/square', { limit });
    if (json.code !== 0 || !json.data?.trending?.list) {
      return [];
    }
    return json.data.trending.list.map((item: any) => ({
      keyword: String(item.keyword || '').trim(),
      show_name: String(item.show_name || '').trim(),
      icon: item.icon ? String(item.icon).trim() : undefined,
    })).filter((item: HotSearchItem) => item.keyword);
  } catch (e) {
    return [];
  }
}

// 默认搜索内容类型
export interface DefaultSearch {
  show_name: string;
  url?: string;
}

// 获取默认搜索内容
export async function getSearchDefault(): Promise<DefaultSearch | null> {
  try {
    const json = await requestWbi<any>('/x/web-interface/wbi/search/default', {});
    if (json.code !== 0 || !json.data) {
      return null;
    }
    return {
      show_name: String(json.data.show_name || '').trim(),
      url: json.data.url ? String(json.data.url).trim() : undefined,
    };
  } catch (e) {
    return null;
  }
}

// 获取番剧/影视播放地址
export async function getBangumiPlayUrl(params: { ep_id?: number; cid?: number; qn?: number }): Promise<string | null> {
  try {
    const json = await request<any>('/pgc/player/web/playurl', {
      ...params,
      fnval: 16,
      fnver: 0,
      fourk: 1,
    });

    if (json.code !== 0 || !json.result) {
      return null;
    }

    const result = json.result;

    // 优先使用dash格式
    if (result.dash?.video?.length > 0) {
      return result.dash.video[0].baseUrl || result.dash.video[0].base_url || null;
    }

    // 降级使用durl格式
    if (result.durl?.length > 0) {
      return result.durl[0].url || null;
    }

    return null;
  } catch (e) {
    return null;
  }
}

// ==================== 番剧详情 API ====================

// 番剧剧集信息
export interface BangumiEpisode {
  id: number; // epid
  aid: number;
  bvid: string;
  cid: number;
  cover: string;
  title: string;
  long_title: string;
  badge: string;
  badge_info?: {
    bg_color: string;
    text: string;
  };
  duration: number;
  pub_time: number;
  link: string;
  share_url: string;
}

// 番剧季信息（同系列其他季）
export interface BangumiSeason {
  season_id: number;
  media_id: number;
  season_title: string;
  cover: string;
  badge: string;
  badge_info?: {
    bg_color: string;
    text: string;
  };
  new_ep?: {
    id: number;
    index_show: string;
  };
}

// 番剧花絮/PV等
export interface BangumiSection {
  id: number;
  title: string;
  type: number; // 0正片 1PV&其他 2OP&ED
  episodes: BangumiEpisode[];
}

// 评分信息
export interface BangumiRating {
  score: number;
  count: number;
}

// 发布信息
export interface BangumiPublish {
  is_finish: number; // 0未完结 1已完结
  is_started: number;
  pub_time: string;
  pub_time_show: string;
}

// 统计数据
export interface BangumiStat {
  coins: number;
  danmakus: number;
  favorites: number;
  likes: number;
  reply: number;
  share: number;
  views: number;
}

// UP主信息
export interface BangumiUpInfo {
  mid: number;
  uname: string;
  avatar: string;
  follower: number;
}

// 番剧详情
export interface BangumiDetail {
  season_id: number;
  media_id: number;
  season_title: string;
  title: string;
  cover: string;
  square_cover: string;
  evaluate: string; // 简介
  subtitle: string; // 副标题
  type: number; // 1番剧 2电影 3纪录片 4国创 5电视剧 7综艺
  areas: { id: number; name: string }[];
  styles: { id: number; name: string }[];
  total: number; // 总集数
  staff: string; // 制作人员
  actors: string; // 演员
  rating?: BangumiRating;
  publish: BangumiPublish;
  stat: BangumiStat;
  new_ep: {
    id: number;
    title: string;
    desc: string;
    is_new: number;
  };
  episodes: BangumiEpisode[];
  seasons: BangumiSeason[];
  section?: BangumiSection[];
  payment?: {
    price: string;
    vip_price: string;
    promotion: string;
    tip: string;
  };
  rights: {
    copyright: string; // bilibili授权 dujia独家
    allow_download: number;
    can_watch: number;
    area_limit: number;
  };
  up_info?: BangumiUpInfo;
  share_url: string;
  link: string;
  record: string; // 备案号
}

// 获取番剧详情（通过season_id或ep_id）
export async function getBangumiDetail(params: { season_id?: number; ep_id?: number }): Promise<BangumiDetail | null> {
  try {
    const json = await request<any>('/pgc/view/web/season', params);

    if (json.code !== 0 || !json.result) {
      return null;
    }

    const r = json.result;

    // 解析剧集
    const episodes: BangumiEpisode[] = (r.episodes || []).map((ep: any) => ({
      id: ep.id || ep.ep_id,
      aid: ep.aid,
      bvid: ep.bvid,
      cid: ep.cid,
      cover: normalizePic(ep.cover),
      title: ep.title || '',
      long_title: ep.long_title || '',
      badge: ep.badge || '',
      badge_info: ep.badge_info?.text ? ep.badge_info : undefined,
      duration: ep.duration || 0,
      pub_time: ep.pub_time || 0,
      link: ep.link || '',
      share_url: ep.share_url || '',
    }));

    // 解析同系列季
    const seasons: BangumiSeason[] = (r.seasons || []).map((s: any) => ({
      season_id: s.season_id,
      media_id: s.media_id,
      season_title: s.season_title || '',
      cover: normalizePic(s.cover),
      badge: s.badge || '',
      badge_info: s.badge_info?.text ? s.badge_info : undefined,
      new_ep: s.new_ep ? {
        id: s.new_ep.id,
        index_show: s.new_ep.index_show || '',
      } : undefined,
    }));

    // 解析花絮/PV
    const section: BangumiSection[] = (r.section || []).map((sec: any) => ({
      id: sec.id,
      title: sec.title || '',
      type: sec.type || 0,
      episodes: (sec.episodes || []).map((ep: any) => ({
        id: ep.id || ep.ep_id,
        aid: ep.aid,
        bvid: ep.bvid,
        cid: ep.cid,
        cover: normalizePic(ep.cover),
        title: ep.title || '',
        long_title: ep.long_title || '',
        badge: ep.badge || '',
        badge_info: ep.badge_info?.text ? ep.badge_info : undefined,
        duration: ep.duration || 0,
        pub_time: ep.pub_time || 0,
        link: ep.link || '',
        share_url: ep.share_url || '',
      })),
    }));

    return {
      season_id: r.season_id,
      media_id: r.media_id,
      season_title: r.season_title || '',
      title: r.title || '',
      cover: normalizePic(r.cover),
      square_cover: normalizePic(r.square_cover),
      evaluate: r.evaluate || '',
      subtitle: r.subtitle || '',
      type: r.type,
      areas: (r.areas || []).map((a: any) => ({ id: a.id, name: a.name || '' })),
      styles: (r.styles || []).map((s: any) => ({ id: s.id, name: s.name || '' })),
      total: r.total || -1,
      staff: r.staff || '',
      actors: r.actors || '',
      rating: r.rating ? { score: r.rating.score, count: r.rating.count } : undefined,
      publish: {
        is_finish: r.publish?.is_finish || 0,
        is_started: r.publish?.is_started || 0,
        pub_time: r.publish?.pub_time || '',
        pub_time_show: r.publish?.pub_time_show || '',
      },
      stat: {
        coins: r.stat?.coins || 0,
        danmakus: r.stat?.danmakus || 0,
        favorites: r.stat?.favorites || 0,
        likes: r.stat?.likes || 0,
        reply: r.stat?.reply || 0,
        share: r.stat?.share || 0,
        views: r.stat?.views || 0,
      },
      new_ep: {
        id: r.new_ep?.id || 0,
        title: r.new_ep?.title || '',
        desc: r.new_ep?.desc || '',
        is_new: r.new_ep?.is_new || 0,
      },
      episodes,
      seasons,
      section: section.length > 0 ? section : undefined,
      payment: r.payment ? {
        price: r.payment.price || '',
        vip_price: r.payment.vip_price || '',
        promotion: r.payment.promotion || '',
        tip: r.payment.tip || '',
      } : undefined,
      rights: {
        copyright: r.rights?.copyright || '',
        allow_download: r.rights?.allow_download || 0,
        can_watch: r.rights?.can_watch || 1,
        area_limit: r.rights?.area_limit || 0,
      },
      up_info: r.up_info ? {
        mid: r.up_info.mid,
        uname: r.up_info.uname || '',
        avatar: normalizePic(r.up_info.avatar),
        follower: r.up_info.follower || 0,
      } : undefined,
      share_url: r.share_url || '',
      link: r.link || '',
      record: r.record || '',
    };
  } catch (e) {
    return null;
  }
}

// ===================== 播放器信息 API =====================

/**
 * 视频分段章节信息
 */
export interface ViewPoint {
  content: string;    // 分段章节名
  from: number;       // 起始秒数
  to: number;         // 结束秒数
  type: number;       // 类型
  imgUrl: string;     // 图片资源地址
  logoUrl: string;    // logo URL
  team_type: string;
  team_name: string;
}

/**
 * 背景音乐信息
 */
export interface BgmInfo {
  music_id: string;   // 音乐 id
  music_title: string; // 音乐标题
  jump_url: string;   // 跳转 URL
}

/**
 * 播放器信息（从 /x/player/wbi/v2 接口获取）
 */
export interface PlayerInfo {
  /** 视频分段章节 */
  viewPoints: ViewPoint[];
  /** 背景音乐信息 */
  bgmInfo: BgmInfo | null;
  /** 上次观看时间点（毫秒） */
  lastPlayTime: number;
  /** 上次观看的 cid */
  lastPlayCid: number;
  /** 是否 360 全景视频 */
  is360: boolean;
  /** 是否充电专属视频 */
  isUpowerExclusive: boolean;
}

/**
 * 获取播放器信息（分段章节、BGM、续播进度等）
 * 使用 /x/player/wbi/v2 接口（需要 WBI 签名）
 * @param bvid 视频 bvid
 * @param cid 视频 cid
 * @returns PlayerInfo
 */
export async function fetchPlayerInfo(
  bvid: string,
  cid: number
): Promise<PlayerInfo> {
  const defaultResult: PlayerInfo = {
    viewPoints: [],
    bgmInfo: null,
    lastPlayTime: 0,
    lastPlayCid: 0,
    is360: false,
    isUpowerExclusive: false,
  };

  try {
    if (!bvid || !cid) {
      return defaultResult;
    }

    const { json } = await fetchJsonWithWbi(
      '/x/player/wbi/v2',
      { bvid, cid },
      `https://www.bilibili.com/video/${bvid}`
    );

    if (!json || json.code !== 0) {
      return defaultResult;
    }

    const data = json.data || {};

    // 解析 view_points（分段章节）
    const viewPointsRaw = data.view_points || [];
    const viewPoints: ViewPoint[] = Array.isArray(viewPointsRaw)
      ? viewPointsRaw.map((vp: any) => ({
          content: String(vp.content || ''),
          from: Number(vp.from) || 0,
          to: Number(vp.to) || 0,
          type: Number(vp.type) || 0,
          imgUrl: vp.imgUrl ? normalizePic(vp.imgUrl) : '',
          logoUrl: String(vp.logoUrl || ''),
          team_type: String(vp.team_type || ''),
          team_name: String(vp.team_name || ''),
        }))
      : [];

    // 解析 bgm_info（背景音乐信息）
    const bgmInfoRaw = data.bgm_info;
    const bgmInfo: BgmInfo | null = bgmInfoRaw
      ? {
          music_id: String(bgmInfoRaw.music_id || ''),
          music_title: String(bgmInfoRaw.music_title || ''),
          jump_url: String(bgmInfoRaw.jump_url || ''),
        }
      : null;

    // 解析续播信息
    const lastPlayTime = Number(data.last_play_time) || 0;
    const lastPlayCid = Number(data.last_play_cid) || 0;

    // 解析其他信息
    const is360 = Boolean(data.options?.is_360);
    const isUpowerExclusive = Boolean(data.is_upower_exclusive);

    return {
      viewPoints,
      bgmInfo,
      lastPlayTime,
      lastPlayCid,
      is360,
      isUpowerExclusive,
    };
  } catch (e) {
    return defaultResult;
  }
}

/**
 * 获取视频字幕列表（通过 player/wbi/v2 接口）
 * 登录后能获取完整字幕列表（包括 AI 字幕）和 subtitle_url
 * @param bvid 视频 bvid
 * @param cid 视频 cid
 * @returns 字幕列表
 */
export async function fetchVideoSubtitles(
  bvid: string,
  cid: number
): Promise<Array<{
  id: number;
  id_str: string;
  lan: string;
  lan_doc: string;
  is_lock: boolean;
  subtitle_url: string;
  author_mid?: number;
}>> {
  try {
    if (!bvid || !cid) {
      return [];
    }

    const r = await fetchJsonWithWbi('/x/player/wbi/v2', { bvid, cid }, `https://www.bilibili.com/video/${bvid}`);
    const json = r.json;
    const subtitles = json?.data?.subtitle?.subtitles;

    if (!Array.isArray(subtitles) || subtitles.length === 0) {
      return [];
    }

    return subtitles.map((s: any) => ({
      id: Number(s.id) || 0,
      id_str: String(s.id_str || s.id || ''),
      lan: String(s.lan || ''),
      lan_doc: String(s.lan_doc || ''),
      is_lock: Boolean(s.is_lock),
      subtitle_url: String(s.subtitle_url || ''),
      author_mid: typeof s.author_mid === 'number' ? s.author_mid : undefined,
    }));
  } catch (e) {
    return [];
  }
}

/**
 * 获取视频字幕列表（仅 WBI，不回退 player/v2）
 */
export async function fetchVideoSubtitlesWbiOnly(
  bvid: string,
  cid: number
): Promise<Array<{
  id: number;
  id_str: string;
  lan: string;
  lan_doc: string;
  is_lock: boolean;
  subtitle_url: string;
  author_mid?: number;
}>> {
  if (!bvid || !cid) throw new Error('bvid/cid required');
  const { json, finalUrl } = await fetchJsonWithWbi('/x/player/wbi/v2', { bvid, cid }, `https://www.bilibili.com/video/${bvid}`);
  if (!json) throw new Error('empty response');
  if (json.code !== 0) {
    throw new Error(`WBI subtitle code=${json.code} msg=${json.message || ''}`);
  }
  const subtitles = json?.data?.subtitle?.subtitles;
  if (!Array.isArray(subtitles)) return [];
  return subtitles.map((s: any) => ({
    id: Number(s.id) || 0,
    id_str: String(s.id_str || s.id || ''),
    lan: String(s.lan || ''),
    lan_doc: String(s.lan_doc || ''),
    is_lock: Boolean(s.is_lock),
    subtitle_url: String(s.subtitle_url || ''),
    author_mid: typeof s.author_mid === 'number' ? s.author_mid : undefined,
  }));
}

/**
 * 获取视频字幕列表（带重试和验证机制）
 * B站 AI 字幕接口存在不稳定问题，可能返回错误视频的字幕
 * 此函数通过多次请求取众数的方式提高准确性
 * @param bvid 视频 bvid
 * @param cid 视频 cid
 * @param maxRetries 最大重试次数（默认 3）
 * @returns 字幕列表
 */
export async function fetchVideoSubtitlesWithRetry(
  bvid: string,
  cid: number,
  maxRetries: number = 3
): Promise<Array<{
  id: number;
  id_str: string;
  lan: string;
  lan_doc: string;
  is_lock: boolean;
  subtitle_url: string;
  author_mid?: number;
}>> {
  if (!bvid || !cid) {
    return [];
  }

  // 收集多次请求的结果，按 id_str 分组
  const resultsByIdStr: Map<string, {
    count: number;
    data: Array<{
      id: number;
      id_str: string;
      lan: string;
      lan_doc: string;
      is_lock: boolean;
      subtitle_url: string;
      author_mid?: number;
    }>;
  }> = new Map();

  for (let i = 0; i < maxRetries; i++) {
    try {
      const subs = await fetchVideoSubtitles(bvid, cid);
      if (subs && subs.length > 0) {
        // 用第一个有效字幕的 id_str 作为分组键
        const firstValidSub = subs.find(s => s.subtitle_url && s.subtitle_url.length > 0);
        if (firstValidSub) {
          const key = firstValidSub.id_str;
          const existing = resultsByIdStr.get(key);
          if (existing) {
            existing.count += 1;
          } else {
            resultsByIdStr.set(key, { count: 1, data: subs });
          }
        }
      }

      // 短暂延迟避免请求过快
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    } catch (e) {
    }
  }

  // 如果没有获取到任何结果
  if (resultsByIdStr.size === 0) {
    return [];
  }

  // 找出出现次数最多的结果
  let maxCount = 0;
  let bestResult: Array<{
    id: number;
    id_str: string;
    lan: string;
    lan_doc: string;
    is_lock: boolean;
    subtitle_url: string;
    author_mid?: number;
  }> = [];

  resultsByIdStr.forEach((value) => {
    if (value.count > maxCount) {
      maxCount = value.count;
      bestResult = value.data;
    }
  });
  return bestResult;
}

/**
 * 获取视频字幕内容
 * @param aid 视频 aid
 * @param cid 视频 cid
 * @param subtitleId 字幕 id
 * @param bvid 可选 bvid，用于更准确的 Referer 与 WBI 参数
 * @param subtitleUrl 可选：已知的 subtitle_url，存在时直接使用以避免重复走 WBI
 * @returns 字幕内容数组 {from, to, content}
 */
export async function fetchVideoSubtitle(
  aid: number,
  cid: number,
  subtitleId: number,
  bvid?: string,
  subtitleUrl?: string
): Promise<Array<{ from: number; to: number; content: string }> | null> {
  try {
    const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
    let subtitleUrlFinal = subtitleUrl;

    // 如果调用方已经提供了 subtitle_url，直接使用，避免再请求列表触发 412
    if (!subtitleUrlFinal) {
      const listParams: Record<string, any> = { cid: Number(cid) || 0 };
      if (bvid) {
        listParams.bvid = bvid;
      } else {
        listParams.aid = Number(aid) || 0;
      }

      // 获取字幕列表（包含 subtitle_url）- 需要 WBI 签名
    const { json } = await fetchJsonWithWbi('/x/player/wbi/v2', listParams, referer);

      if (!json || json.code !== 0) {
        return null;
      }

      const subtitles = json?.data?.subtitle?.subtitles;
      if (!subtitles || !Array.isArray(subtitles)) {
        return null;
      }

      // 找到对应的字幕
      const targetSub = subtitles.find((s: any) => Number(s.id) === Number(subtitleId) || s.id_str === String(subtitleId));
      if (!targetSub) {
        return null;
      }

      subtitleUrlFinal = targetSub.subtitle_url;
    } else {
      // already have subtitle url
    }

    if (!subtitleUrlFinal) {
      return null;
    }

    // 确保URL是完整的
    if (subtitleUrlFinal.startsWith('//')) {
      subtitleUrlFinal = 'https:' + subtitleUrlFinal;
    }

    const cookie = await getSavedCookie();
    // 请求字幕文件
    const response = await fetch(subtitleUrlFinal, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Referer: referer,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      credentials: 'omit',
    });

    if (!response.ok) {
      return null;
    }

    const subtitleData = await response.json();
    if (!subtitleData || !Array.isArray(subtitleData.body)) {
      return null;
    }

    return subtitleData.body.map((line: any) => ({
      from: Number(line.from) || 0,
      to: Number(line.to) || 0,
      content: String(line.content || ''),
    }));
  } catch (e) {
    return null;
  }
}

/**
 * 直接通过 subtitle_url 获取字幕内容（已知 URL 场景，避免再请求列表）
 */
export async function fetchSubtitleByUrl(
  subtitleUrl: string,
  bvid?: string
): Promise<Array<{ from: number; to: number; content: string }> | null> {
  try {
    if (!subtitleUrl) {
      return null;
    }
    const referer = bvid ? `https://www.bilibili.com/video/${bvid}` : 'https://www.bilibili.com';
    let finalUrl = subtitleUrl;
    if (subtitleUrl.startsWith('//')) {
      finalUrl = 'https:' + subtitleUrl;
    }

    const cookie = await getSavedCookie();
    const response = await fetch(finalUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Referer: referer,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      credentials: 'omit',
    });

    if (!response.ok) {
      return null;
    }

    const subtitleData = await response.json();
    if (!subtitleData || !Array.isArray(subtitleData.body)) {
      return null;
    }

    return subtitleData.body.map((line: any) => ({
      from: Number(line.from) || 0,
      to: Number(line.to) || 0,
      content: String(line.content || ''),
    }));
  } catch (e) {
    return null;
  }
}

// ===================== Cookie 刷新机制 =====================

// RSA 公钥 (用于生成 CorrespondPath)
const COOKIE_REFRESH_PUBLIC_KEY = {
  kty: 'RSA',
  n: 'y4HdjgJHBlbaBN04VERG4qNBIFHP6a3GozCl75AihQloSWCXC5HDNgyinEnhaQ_4-gaMud_GF50elYXLlCToR9se9Z8z433U3KjM-3Yx7ptKkmQNAMggQwAVKgq3zYAoidNEWuxpkY_mAitTSRLnsJW-NCTa0bqBFF6Wm1MxgfE',
  e: 'AQAB',
};

function base64UrlToUint8Array(input: string): Uint8Array {
  const normalized = (input || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const base64 = pad ? normalized + '='.repeat(4 - pad) : normalized;

  // Self-contained base64 decoder (avoid Buffer/atob availability differences across RN/web/node).
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/=+$/, '');
  const out: number[] = [];

  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < clean.length; i++) {
    const c = clean.charAt(i);
    const idx = chars.indexOf(c);
    if (idx < 0) continue;
    buffer = (buffer << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }

  return Uint8Array.from(out);
}

function tryGenerateCorrespondPathWithForge(timestamp: number): string | null {
  try {
    const data = `refresh_${timestamp}`;

    const nBytes = base64UrlToUint8Array(COOKIE_REFRESH_PUBLIC_KEY.n);
    const eBytes = base64UrlToUint8Array(COOKIE_REFRESH_PUBLIC_KEY.e);
    const nHex = Array.from(nBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    const eHex = Array.from(eBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    const n = new forge.jsbn.BigInteger(nHex, 16);
    const e = new forge.jsbn.BigInteger(eHex, 16);
    const publicKey = forge.pki.rsa.setPublicKey(n, e);

    const md = forge.md.sha256.create();
    const mgf1 = (forge as any).mgf1?.create
      ? (forge as any).mgf1.create(md)
      : (forge as any).mgf?.mgf1?.create
        ? (forge as any).mgf.mgf1.create(md)
        : undefined;

    const encryptedBytes = publicKey.encrypt(data, 'RSA-OAEP', {
      md,
      ...(mgf1 ? { mgf1 } : {}),
    });

    return forge.util.bytesToHex(encryptedBytes);
  } catch (e) {
    return null;
  }
}

/**
 * 检查 Cookie 是否需要刷新
 * 返回 { needRefresh, timestamp } 或在请求失败时抛出异常
 */
export async function checkCookieNeedsRefresh(): Promise<{ needRefresh: boolean; timestamp: number }> {
  const cookie = await getSavedCookie();
  if (!cookie) {
    // 没有 cookie，无需刷新（未登录状态）
    return { needRefresh: false, timestamp: Date.now() };
  }

  const cookieMap = parseCookieString(cookie);
  const csrf = cookieMap['bili_jct'] || '';

  const url = `${PASSPORT_BASE_URL}/x/passport-login/web/cookie/info${csrf ? `?csrf=${csrf}` : ''}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    credentials: 'omit',
  });

  if (!res.ok) {
    throw new Error(`checkCookieNeedsRefresh failed: ${res.status}`);
  }

  const json = await res.json();
  if (json.code === -101) {
    // 账号未登录
    return { needRefresh: false, timestamp: Date.now() };
  }
  if (json.code !== 0) {
    throw new Error(`checkCookieNeedsRefresh error: ${json.message || json.code}`);
  }

  return {
    needRefresh: !!json.data?.refresh,
    timestamp: json.data?.timestamp || Date.now(),
  };
}

/**
 * 生成 CorrespondPath (RSA-OAEP 加密)
 * 注意: React Native 环境可能不支持 Web Crypto API，需要使用 polyfill 或第三方库
 */
async function generateCorrespondPath(timestamp: number): Promise<string> {
  // 在 React Native 中，需要使用 expo-crypto 或 react-native-quick-crypto
  // 这里先用一个简化实现，实际需要 RSA-OAEP 加密
  // 如果环境不支持，可以考虑使用服务端代理或 Vercel 云函数

  try {
    // 尝试使用 Web Crypto API (可能在某些 RN 环境中可用)
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const publicKey = await crypto.subtle.importKey(
        'jwk',
        COOKIE_REFRESH_PUBLIC_KEY,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        true,
        ['encrypt']
      );

      const data = new TextEncoder().encode(`refresh_${timestamp}`);
      const encrypted = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, data)
      );
      return Array.from(encrypted)
        .map((c) => c.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch (e) {
  }

  // 使用纯 JS 的 node-forge 在本地完成 RSA-OAEP(SHA-256) 加密，避免依赖外部云函数
  const forgePath = tryGenerateCorrespondPathWithForge(timestamp);
  if (forgePath) return forgePath;

  // 降级方案：调用 Vercel 云函数
  try {
    const res = await fetch(`https://wasm-rsa.vercel.app/api/rsa?t=${timestamp}`);
    if (res.ok) {
      const json = await res.json();
      if (json.code === 0 && json.hash) {
        return json.hash;
      }
    }
  } catch (e) {
  }

  throw new Error('generateCorrespondPath: no available encryption method');
}

/**
 * 获取 refresh_csrf
 */
async function fetchRefreshCsrf(correspondPath: string): Promise<string> {
  const cookie = await getSavedCookie();
  const url = `https://www.bilibili.com/correspond/1/${correspondPath}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    credentials: 'omit',
  });

  if (!res.ok) {
    throw new Error(`fetchRefreshCsrf failed: ${res.status}`);
  }

  const html = await res.text();
  // 从 HTML 中提取 refresh_csrf: <div id="1-name">xxxxx</div>
  const match = html.match(/<div\s+id="1-name"[^>]*>([^<]+)<\/div>/i);
  if (!match || !match[1]) {
    throw new Error('fetchRefreshCsrf: refresh_csrf not found in HTML');
  }

  return match[1].trim();
}

/**
 * 执行 Cookie 刷新
 */
async function doRefreshCookie(refreshCsrf: string, refreshToken: string): Promise<{ newCookies: string; newRefreshToken: string }> {
  const cookie = await getSavedCookie();
  const cookieMap = parseCookieString(cookie);
  const csrf = cookieMap['bili_jct'] || '';

  const url = `${PASSPORT_BASE_URL}/x/passport-login/web/cookie/refresh`;
  const body = new URLSearchParams({
    csrf,
    refresh_csrf: refreshCsrf,
    source: 'main_web',
    refresh_token: refreshToken,
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      ...(cookie ? { 'Cookie': cookie } : {}),
    },
    body: body.toString(),
    credentials: 'omit',
  });

  if (!res.ok) {
    throw new Error(`doRefreshCookie failed: ${res.status}`);
  }

  const json = await res.json();

  if (json.code !== 0) {
    throw new Error(`doRefreshCookie error: ${json.message || json.code}`);
  }

  const newRefreshToken = json.data?.refresh_token || '';

  // 从响应头提取新的 Cookie（部分 RN fetch 实现可能无法读取 set-cookie）
  const setCookieHeader = res.headers.get('set-cookie') || res.headers.get('Set-Cookie') || '';

  // 部分接口可能在响应体内返回 cookie_info（兜底；如果没有则依赖 set-cookie）
  const cookieInfo: Array<{ name: string; value: string }> = json.data?.cookie_info?.cookies || [];

  const mergedCookieMap = { ...cookieMap };
  let observed = false;

  const applyCookie = (name: string | undefined, value: string | undefined) => {
    if (!name || !value) return;
    mergedCookieMap[name] = value;
    observed = true;
  };

  if (setCookieHeader) {
    // Parse each cookie start: "<name>=<value>;" possibly joined by commas.
    // We only take the first "name=value" pair of each Set-Cookie entry; attributes are ignored.
    const re = /(?:^|,)\s*([^=;,\s]+)=([^;]*)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(setCookieHeader))) {
      applyCookie(m[1]?.trim(), m[2]);
    }
  }

  if (Array.isArray(cookieInfo) && cookieInfo.length > 0) {
    cookieInfo.forEach((c) => applyCookie(c?.name, c?.value));
  }

  if (!observed) {
    // We got a successful JSON response, but cannot observe updated cookies in this runtime.
    // Without new cookies, the refresh is effectively unusable (and may even invalidate old refresh_token if confirmed).
    throw new Error('doRefreshCookie: set-cookie not accessible in this runtime');
  }

  const newCookies = stringifyCookieMap(mergedCookieMap);
  return { newCookies, newRefreshToken };
}

/**
 * 确认 Cookie 更新（使旧 token 失效）
 */
async function confirmRefresh(oldRefreshToken: string, newCookie: string): Promise<boolean> {
  const cookieMap = parseCookieString(newCookie);
  const csrf = cookieMap['bili_jct'] || '';

  const url = `${PASSPORT_BASE_URL}/x/passport-login/web/confirm/refresh`;
  const body = new URLSearchParams({
    csrf,
    refresh_token: oldRefreshToken,
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.bilibili.com',
      'Cookie': newCookie,
    },
    credentials: 'omit',
  });

  if (!res.ok) {
    return false;
  }

  const json = await res.json();
  return json.code === 0;
}

/**
 * 获取保存的 refresh_token
 */
export async function getRefreshToken(): Promise<string | null> {
  try {
    return getString(Keys.refreshToken) || null;
  } catch {
    return null;
  }
}

/**
 * 保存 refresh_token
 */
export async function saveRefreshToken(token: string): Promise<void> {
  try {
    setString(Keys.refreshToken, token);
  } catch (e) {
  }
}

/**
 * 清除所有登录凭证
 */
export async function clearAllCredentials(): Promise<void> {
  try {
    remove(Keys.cookies);
    remove(Keys.refreshToken);
    clearCookieCache();
  } catch (e) {
  }
}

/**
 * 完整的 Cookie 刷新流程
 * 返回值:
 * - 'success': 刷新成功，保持登录
 * - 'not_needed': 无需刷新，保持登录
 * - 'not_logged_in': 未登录状态
 * - 'refresh_failed': 刷新失败，已清除凭证
 * - 'network_error': 网络错误，应进入离线模式
 */
export async function performCookieRefresh(): Promise<'success' | 'not_needed' | 'not_logged_in' | 'refresh_failed' | 'network_error'> {
  try {
    // 1. 检查是否有 cookie
    const cookie = await getSavedCookie();
    if (!cookie) {
      return 'not_logged_in';
    }

    const cookieMap = parseCookieString(cookie);
    if (!cookieMap['SESSDATA'] && !cookieMap['bili_jct']) {
      return 'not_logged_in';
    }

    // 2. 检查是否需要刷新
    const { needRefresh, timestamp } = await checkCookieNeedsRefresh();
    if (!needRefresh) {
      return 'not_needed';
    }

    // 3. 获取 refresh_token
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      return 'refresh_failed';
    }

    // 4. 生成 CorrespondPath
    const correspondPath = await generateCorrespondPath(timestamp);

    // 5. 获取 refresh_csrf
    const refreshCsrf = await fetchRefreshCsrf(correspondPath);

    // 6. 执行刷新
    const { newCookies, newRefreshToken } = await doRefreshCookie(refreshCsrf, refreshToken);

    // 7. 保存新的 cookies 和 refresh_token
    setString(Keys.cookies, newCookies);
    clearCookieCache();
    if (newRefreshToken) {
      await saveRefreshToken(newRefreshToken);
    }

    // 8. 确认更新（使旧 token 失效）
    await confirmRefresh(refreshToken, newCookies);

    return 'success';
  } catch (e: any) {

    // 判断是网络错误还是业务错误
    if (e?.message?.includes('Network') || e?.message?.includes('fetch') || e?.name === 'TypeError') {
      return 'network_error';
    }

    return 'refresh_failed';
  }
}


// ===================== 开屏图 API =====================
// 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/web_widget/header.html

export interface SplashImage {
  id: number;
  thumb: string;      // 开屏图片 URL
  logo_url?: string;  // bilibili logo 图片 URL
}

/**
 * 获取 Web 端横版封面图
 * 使用 web header 接口获取横屏封面，适配平板应用
 */
export async function fetchSplashList(): Promise<SplashImage[]> {
  try {
    const res = await fetch(
      `https://api.bilibili.com/x/web-show/page/header?resource_id=142`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.bilibili.com',
        },
      }
    );
    if (!res.ok) {
      return [];
    }

    const json = await res.json();
    if (json.code !== 0) {
      return [];
    }

    const data = json.data;
    if (!data || !data.pic) {
      return [];
    }

    return [
      {
        id: 0,
        thumb: normalizePic(data.pic),
      },
    ];
  } catch (e) {
    return [];
  }
}

/**
 * 获取排行榜视频列表
 * 文档: https://socialsisteryi.github.io/bilibili-API-collect/docs/video_ranking/ranking.html
 * @param rid 分区 tid, 0 为全站
 * @param type 榜单类型 (all: 全站, origin: 原创, rookie: 新人)
 */
export async function fetchRankingVideos(rid = 0, type = 'all'): Promise<VideoCard[]> {
  const json = await request<any>('/x/web-interface/ranking/v2', { rid, type });
  if (json.code !== 0) {
    throw new Error(json.message || 'Failed to load ranking videos');
  }
  const list = json.data?.list || [];
  return list.map((v: any) => ({
    aid: v.aid,
    bvid: v.bvid,
    title: v.title,
    cover: normalizePic(v.pic),
    upName: v.owner?.name || '',
    upMid: v.owner?.mid,
    upFace: v.owner?.face ? normalizePic(v.owner.face) : undefined,
    play: typeof v.stat?.view === 'number' ? v.stat.view : 0,
    danmaku: typeof v.stat?.danmaku === 'number' ? v.stat.danmaku : 0,
    duration: typeof v.duration === 'number' ? v.duration : 0,
    tag: v.tname || '',
  }));
}

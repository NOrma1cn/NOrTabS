import { VideoCard } from '../../../types/video';
import { stripHtml, normalizeUrl } from './index';
import { formatCount } from '../../../utils/searchHelpers';

// 专栏卡片颜色
const ARTICLE_CARD_COLORS = [
  { bg1: '#ff9a9e', bg2: '#fecfef' },
  { bg1: '#a18cd1', bg2: '#fbc2eb' },
  { bg1: '#f093fb', bg2: '#f5576c' },
  { bg1: '#4facfe', bg2: '#00f2fe' },
  { bg1: '#43e97b', bg2: '#38f9d7' },
];

export interface ArticleCard {
  id: string;
  title: string;
  tag: string;
  meta: string;
  jumpUrl: string;
  coverUrl?: string;
  cvId: number;
  bg1: string;
  bg2: string;
}

export type MixedItem =
  | { type: 'topPick'; kind: 'bangumi' | 'ft' | 'user' | 'video'; payload: any }
  | { type: 'video'; video: VideoCard }
  | { type: 'shelf'; keyword: string };

export type TopPick = { kind: 'bangumi' | 'ft' | 'user' | 'video'; payload: any } | null;

/**
 * 从专栏结果中提取 cvId
 */
export function extractCvId(item: any): number {
  const rawId = item?.id ?? item?.aid ?? item?.cid;
  const idNum = typeof rawId === 'number' ? rawId : (typeof rawId === 'string' ? Number(rawId) : NaN);
  const url = item?.url || item?.goto_url || item?.arcurl || item?.jump_url;
  const u = String(url || '').trim();
  const cvMatch = u.match(/\/read\/cv(\d+)/i) || u.match(/\bcv(\d+)\b/i);
  const idMatch = u.match(/[?&]id=(\d+)/i);
  
  if (Number.isFinite(idNum) && idNum > 0) return idNum;
  if (cvMatch?.[1]) return Number(cvMatch[1]);
  if (idMatch?.[1]) return Number(idMatch[1]);
  return NaN;
}

/**
 * 转换专栏结果为卡片数据
 */
export function transformArticleCards(articleResults: any[]): ArticleCard[] {
  return articleResults.slice(0, 5).map((item: any, idx: number) => {
    const cvId = extractCvId(item);
    const url = item?.url || item?.goto_url || item?.arcurl || item?.jump_url;
    const u = String(url || '').trim();
    const jumpUrl = Number.isFinite(cvId) && cvId > 0 ? `https://www.bilibili.com/read/cv${cvId}` : u;
    
    const title = stripHtml(item?.title || item?.name || '未知标题');
    const category = stripHtml(item?.category_name || item?.category || '专栏');
    const like = Number(item?.like ?? item?.likes ?? item?.stat?.like ?? 0) || 0;
    const view = Number(item?.view ?? item?.views ?? item?.stat?.view ?? 0) || 0;
    const meta = view > 0 ? `${formatCount(view)}阅读` : (like > 0 ? `${formatCount(like)}点赞` : '');

    const coverUrl = normalizeUrl(
      item?.cover || item?.pic || item?.image || 
      (Array.isArray(item?.image_urls) && item.image_urls[0]) || ''
    );

    return {
      id: `shelf_article_${cvId || idx}_${idx}`,
      title,
      tag: category,
      meta: meta || '专栏',
      jumpUrl,
      coverUrl: coverUrl || undefined,
      cvId,
      ...ARTICLE_CARD_COLORS[idx % ARTICLE_CARD_COLORS.length],
    };
  });
}

/**
 * 构建视频 tab 的混合数据
 */
export function buildMixedData(
  videos: VideoCard[],
  articleResults: any[],
  topPick: TopPick,
  searchedKeyword: string
): MixedItem[] {
  const out: MixedItem[] = [];
  
  if (topPick) {
    out.push({ type: 'topPick', kind: topPick.kind, payload: topPick.payload });
  }
  
  if (!videos || videos.length === 0) return out;
  
  out.push({ type: 'video', video: videos[0] });
  
  if (articleResults.length > 0) {
    out.push({ type: 'shelf', keyword: searchedKeyword.trim() });
  }
  
  for (let i = 1; i < videos.length; i++) {
    out.push({ type: 'video', video: videos[i] });
  }
  
  return out;
}

/**
 * 解析评分
 */
export function parseScore(item: any): number | null {
  const scoreRaw = item?.media_score?.score ?? item?.score ?? item?.rating;
  if (typeof scoreRaw === 'number') return scoreRaw;
  if (typeof scoreRaw === 'string') {
    const num = Number(scoreRaw);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

/**
 * 格式化评分文本
 */
export function formatScoreText(score: number | null): string {
  if (score === null || !Number.isFinite(score)) return '';
  return score.toFixed(1).replace(/\.0$/, '');
}

/**
 * 解析标签
 */
export function parseTags(item: any): string[] {
  const stylesText = String(item?.styles || item?.style || '').trim();
  if (!stylesText) return [];
  return stylesText
    .split(/\s*[\/、,，|]\s*/g)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

/**
 * 解析徽章
 */
export function parseBadge(item: any): { text: string; bg: string; fg: string } | null {
  const badgeText = String(item?.badge || item?.badge_info?.text || '').trim();
  if (!badgeText) return null;
  
  const isVip = /vip|会员/i.test(badgeText);
  const is4k = /4k/i.test(badgeText);
  
  if (isVip) return { text: badgeText, bg: '#E50914', fg: '#fff' };
  if (is4k) return { text: badgeText, bg: '#FFD700', fg: '#000' };
  return { text: badgeText, bg: '#FFD700', fg: '#000' };
}

/**
 * 解析用户等级
 */
export function parseUserLevel(item: any): string {
  const lv = item?.level ?? item?.lv;
  if (typeof lv === 'number' && lv > 0) return `LV ${lv}`;
  if (typeof lv === 'string' && lv.trim()) return `LV ${lv.trim()}`;
  return '';
}

/**
 * 解析用户认证状态
 */
export function parseUserVerified(item: any): boolean {
  const typeRaw = item?.official_verify?.type ?? item?.official?.type;
  const typeNum = typeof typeRaw === 'number' ? typeRaw : NaN;
  if (typeNum === 0 || typeNum === 1) return true;
  
  const desc = String(item?.official_verify?.desc ?? item?.official?.desc ?? '').trim();
  return !!(desc && !/未认证|暂无/i.test(desc));
}

/**
 * 解析番剧/影视的 ID
 */
export function parseBangumiIds(item: any): { ep_id?: number; season_id?: number } {
  const ep_id = item?.ep_id || item?.epid || item?.id;
  const season_id = item?.season_id || item?.seasonId;
  return { ep_id, season_id };
}

/**
 * 解析用户 mid
 */
export function parseUserMid(item: any): number {
  const mid = item?.mid || item?.uid || item?.id;
  const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
  return Number.isFinite(m) && m > 0 ? m : NaN;
}

/**
 * 解析直播间 roomid
 */
export function parseLiveRoomId(item: any): number {
  const roomid = item?.roomid || item?.room_id || item?.id;
  const rid = typeof roomid === 'number' ? roomid : (typeof roomid === 'string' ? Number(roomid) : NaN);
  return Number.isFinite(rid) && rid > 0 ? rid : NaN;
}

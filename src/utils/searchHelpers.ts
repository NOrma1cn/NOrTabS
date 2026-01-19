/**
 * 搜索相关的工具函数
 */

export type HighlightPart = {
  text: string;
  highlight: boolean;
};

/**
 * 解析带有 <em> 高亮标签的 HTML 文本
 * 返回 { text, highlight } 数组用于渲染
 */
export function parseHighlightedText(html: string): HighlightPart[] {
  if (!html) return [];
  const parts: HighlightPart[] = [];
  const regex = /<em[^>]*class="keyword"[^>]*>(.*?)<\/em>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: stripHtmlTags(html.slice(lastIndex, match.index)), highlight: false });
    }
    parts.push({ text: match[1], highlight: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < html.length) {
    parts.push({ text: stripHtmlTags(html.slice(lastIndex)), highlight: false });
  }

  return parts.length ? parts : [{ text: stripHtmlTags(html), highlight: false }];
}

/**
 * 移除 HTML 标签
 */
export function stripHtmlTags(html: string): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '');
}

/**
 * 格式化数字（播放量、弹幕数等）
 * - 亿级显示为 x.x亿
 * - 万级显示为 x.x万
 * - 其他直接显示数字
 */
export function formatCount(num: number | undefined | null): string {
  const n = Number(num) || 0;
  if (n >= 1e8) return (n / 1e8).toFixed(1) + '亿';
  if (n >= 1e4) return (n / 1e4).toFixed(1) + '万';
  return String(n);
}

/**
 * 格式化时长（秒 -> mm:ss 或 hh:mm:ss）
 */
export function formatDuration(seconds: number | undefined | null): string {
  const s = Number(seconds) || 0;
  if (s <= 0) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  }
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

/**
 * 解析时长文本为秒数 (如 "12:34" -> 754)
 */
export function parseDurationTextToSeconds(text: string | undefined | null): number {
  if (!text) return 0;
  const parts = String(text).split(':').map(Number);
  if (parts.length === 3) {
    return (parts[0] * 3600) + (parts[1] * 60) + parts[2];
  }
  if (parts.length === 2) {
    return (parts[0] * 60) + parts[1];
  }
  return Number(text) || 0;
}

/**
 * 规范化图片 URL（添加协议头、处理 @ 参数等）
 */
export function normalizeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  let normalized = url.trim();
  if (normalized.startsWith('//')) {
    normalized = 'https:' + normalized;
  }
  // 移除 bilibili 图片的尺寸后缀以获取原图
  normalized = normalized.replace(/@.*$/, '');
  return normalized;
}

/**
 * 从日期字符串或时间戳中提取年份
 */
export function extractYear(dateStr: string | number | undefined | null): string {
  if (!dateStr) return '';
  const str = String(dateStr);
  // 尝试匹配 YYYY 格式
  const match = str.match(/(\d{4})/);
  return match ? match[1] : '';
}

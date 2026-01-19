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
}

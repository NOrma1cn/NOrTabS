export interface VideoCard {
  aid: number;
  bvid: string;
  title: string;
  cover: string;
  upName: string;
  play: number;
  danmaku: number;
  duration: number; // 秒
  tag?: string;
}

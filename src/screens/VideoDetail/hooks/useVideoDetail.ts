/**
 * 视频详情获取 Hook
 * 负责获取视频基本信息、分P、合集、UP主信息、BGM标签
 */

import { useState, useEffect, useMemo } from 'react';
import {
  fetchVideoDetail,
  fetchHotReplies,
  fetchReplies,
  fetchVideoTags,
  fetchUpStats,
  fetchVideoSubtitles,
} from '../../../api/bilibili';
import { extractReplyEmojiMap } from '../../../utils/biliEmoji';
import type { VideoCard } from '../../../types/video';

export interface DetailState {
  title: string;
  desc: string;
  upName: string;
  play: number;
  danmaku: number;
  aid?: number;
  cid?: number;
  tag?: string;
  duration?: number;
  upMid?: number;
  upFans?: number;
}

export interface PageInfo {
  cid: number;
  page: number;
  part: string;
  duration?: number;
}

export interface CollectionItem {
  aid?: number;
  bvid?: string;
  cid?: number;
  title: string;
  cover?: string;
  duration?: number;
  index?: number;
}

export interface CommentItem {
  id: number;
  uname: string;
  mid?: number;
  avatar?: string;
  message: string;
  emojiMap?: Record<string, string>;
  ctime: number;
  like: number;
  rcount?: number;
  previewAvatars?: string[];
  previewReplies?: Array<{
    id: number;
    uname: string;
    mid?: number;
    avatar?: string;
    message: string;
    emojiMap?: Record<string, string>;
    ctime: number;
    like: number;
    rcount?: number;
    parentId?: number;
    replyToName?: string;
  }>;
}

export interface BgmTag {
  tagName: string;
  musicId?: string;
  jumpUrl?: string;
}

export interface SubtitleInfo {
  id: number;
  lan: string;
  lan_doc: string;
  subtitle_url: string;
}

function mapReplyToCommentItem(r: any): CommentItem {
  const previewAvatars = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => rr?.member?.avatar || rr?.member?.face || '')
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const previewReplies = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => ({
          id: rr?.rpid,
          uname: rr?.member?.uname || '未知用户',
          mid: typeof rr?.member?.mid === 'number' ? rr.member.mid : (typeof rr?.member?.mid === 'string' ? Number(rr.member.mid) : undefined),
          avatar: rr?.member?.avatar || rr?.member?.face || '',
          message: rr?.content?.message || '',
          emojiMap: extractReplyEmojiMap(rr),
          ctime: rr?.ctime || 0,
          like: rr?.like || 0,
          rcount: typeof rr?.rcount === 'number' ? rr.rcount : undefined,
          parentId:
            typeof rr?.parent === 'number'
              ? rr.parent
              : typeof rr?.parent_rpid === 'number'
              ? rr.parent_rpid
              : undefined,
          replyToName:
            (typeof rr?.reply_control?.reply_to_name === 'string' && rr.reply_control.reply_to_name) ||
            (typeof rr?.reply_control?.reply_to_uname === 'string' && rr.reply_control.reply_to_uname) ||
            undefined,
        }))
        .filter((x: any) => x && typeof x.id === 'number')
        .slice(0, 3)
    : [];
  return {
    id: r.rpid,
    uname: r.member?.uname || '未知用户',
    mid: typeof r?.member?.mid === 'number' ? r.member.mid : (typeof r?.member?.mid === 'string' ? Number(r.member.mid) : undefined),
    avatar: r.member?.avatar || r.member?.face || '',
    message: r.content?.message || '',
    emojiMap: extractReplyEmojiMap(r),
    ctime: r.ctime || 0,
    like: r.like || 0,
    rcount: typeof r?.rcount === 'number' ? r.rcount : undefined,
    previewAvatars,
    previewReplies,
  };
}

export { mapReplyToCommentItem };

interface UseVideoDetailOptions {
  video?: VideoCard;
}

export function useVideoDetail({ video }: UseVideoDetailOptions) {
  const initialAid = typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined;
  const [resolvedAid, setResolvedAid] = useState<number | undefined>(initialAid);

  const [detail, setDetail] = useState<DetailState>({
    title: video?.title || '',
    desc: '',
    upName: video?.upName || '',
    play: video?.play || 0,
    danmaku: video?.danmaku || 0,
    aid: initialAid,
    tag: video?.tag,
    duration: video?.duration,
    upMid: undefined,
    upFans: undefined,
  });

  const [pages, setPages] = useState<PageInfo[]>([]);
  const [collectionTitle, setCollectionTitle] = useState<string | undefined>(undefined);
  const [collectionItems, setCollectionItems] = useState<CollectionItem[]>([]);
  const [tickerComments, setTickerComments] = useState<CommentItem[]>([]);
  const [bgmTag, setBgmTag] = useState<BgmTag | null>(null);
  const [subtitles, setSubtitles] = useState<SubtitleInfo[]>([]);

  // 计算有效的 aid
  const commentOid = useMemo(() => {
    if (typeof detail?.aid === 'number' && detail.aid > 0) return detail.aid;
    if (typeof resolvedAid === 'number' && resolvedAid > 0) return resolvedAid;
    if (typeof initialAid === 'number' && initialAid > 0) return initialAid;
    return undefined;
  }, [detail?.aid, resolvedAid, initialAid]);

  // 合并视频信息
  const merged = useMemo(
    () => ({
      title: detail.title || video?.title || '',
      desc: detail.desc || '',
      upName: detail.upName || video?.upName || '',
      play: detail.play || video?.play || 0,
      danmaku: detail.danmaku || video?.danmaku || 0,
      tag: detail.tag || video?.tag || '',
      duration: detail.duration || video?.duration || 0,
    }),
    [detail, video]
  );

  // 是否有可用字幕
  const hasSubtitle = useMemo(() => {
    return Array.isArray(subtitles) && subtitles.length > 0;
  }, [subtitles]);

  // 获取视频详情
  useEffect(() => {
    if (!video?.bvid) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetchVideoDetail(video.bvid);
        if (res) {
          if (cancelled) return;
          const aidFromDetail = typeof (res as any).aid === 'number' ? ((res as any).aid as number) : undefined;
          if (aidFromDetail && aidFromDetail > 0) {
            setResolvedAid((prev) => (prev && prev > 0 ? prev : aidFromDetail));
          }
          const pagesData: any[] = ((res as any).pages || []) as any[];
          const ownerMid = res.owner?.mid;
          setDetail({
            title: res.title || video.title,
            desc: res.desc || '',
            upName: res.owner?.name || video.upName,
            play: res.stat?.view ?? video.play,
            danmaku: res.stat?.danmaku ?? video.danmaku,
            aid: typeof (res as any).aid === 'number' ? ((res as any).aid as number) : undefined,
            cid: pagesData[0]?.cid,
            tag: res.tname,
            duration: res.duration,
            upMid: ownerMid,
            upFans: undefined,
          });

          // 预取热门评论用于滚动卡片
          const oid = aidFromDetail;
          if (oid && oid > 0) {
            try {
              const hot = await fetchHotReplies({ oid, type: 1, pn: 1, ps: 20 });
              if (!cancelled) {
                const hotList: any[] = hot?.replies || [];
                const hotMapped: CommentItem[] = hotList.map(mapReplyToCommentItem);
                if (hotMapped.length > 0) {
                  setTickerComments(hotMapped);
                } else {
                  const data = await fetchReplies({ oid, type: 1, pn: 1, ps: 20 });
                  if (!cancelled) {
                    const list: any[] = data?.replies || [];
                    const mapped: CommentItem[] = list.map(mapReplyToCommentItem).sort((a, b) => b.like - a.like);
                    setTickerComments(mapped);
                  }
                }
              }
            } catch {
              try {
                const data = await fetchReplies({ oid, type: 1, pn: 1, ps: 20 });
                if (!cancelled) {
                  const list: any[] = data?.replies || [];
                  const mapped: CommentItem[] = list.map(mapReplyToCommentItem).sort((a, b) => b.like - a.like);
                  setTickerComments(mapped);
                }
              } catch {
                // 静默失败
              }
            }
          }

          // 获取 BGM 标签
          if (oid && oid > 0) {
            (async () => {
              try {
                const tags = await fetchVideoTags(oid);
                if (cancelled) return;
                const bgm = (tags || []).find((t) => t?.tag_type === 'bgm' && typeof t?.tag_name === 'string');
                if (bgm && typeof bgm.tag_name === 'string' && bgm.tag_name) {
                  setBgmTag({
                    tagName: bgm.tag_name,
                    musicId: typeof bgm.music_id === 'string' ? bgm.music_id : undefined,
                    jumpUrl: typeof bgm.jump_url === 'string' ? bgm.jump_url : undefined,
                  });
                }
              } catch {
                // ignore
              }
            })();
          }

          // 设置分P
          setPages(
            pagesData.map((p: any, index: number) => ({
              cid: p.cid,
              page: typeof p.page === 'number' ? p.page : index + 1,
              part: typeof p.part === 'string' ? p.part : '',
              duration: typeof p.duration === 'number' ? p.duration : undefined,
            }))
          );

          // 获取字幕列表
          const cidForSubtitle = pagesData[0]?.cid;
          const bvidForSubtitle = video?.bvid;
          if (bvidForSubtitle && cidForSubtitle) {
            setTimeout(async () => {
              try {
                const subs = await fetchVideoSubtitles(bvidForSubtitle, cidForSubtitle);
                if (!cancelled && subs.length > 0) {
                  setSubtitles(subs);
                }
              } catch (e) {
                console.warn('[useVideoDetail] fetchVideoSubtitles error:', e);
              }
            }, 500);
          }

          // 处理合集
          const ugcSeason: any = (res as any).ugc_season;
          if (ugcSeason && Array.isArray(ugcSeason.sections)) {
            const episodes: CollectionItem[] = [];
            ugcSeason.sections.forEach((section: any) => {
              const eps: any[] = Array.isArray(section.episodes) ? section.episodes : [];
              eps.forEach((ep: any) => {
                const arc: any = ep.archive || ep.arc || {};
                const aid = typeof ep.aid === 'number' ? ep.aid : arc.aid;
                const bvid = typeof ep.bvid === 'string' && ep.bvid ? ep.bvid : arc.bvid;
                const cid = typeof ep.cid === 'number' ? ep.cid : arc.cid;
                const title = (ep.title as string) || (arc.title as string) || '';
                const cover = (ep.pic as string) || (arc.pic as string) || '';
                const duration =
                  typeof ep.duration === 'number'
                    ? ep.duration
                    : typeof arc.duration === 'number'
                    ? arc.duration
                    : undefined;
                const index =
                  typeof ep.index === 'number'
                    ? ep.index
                    : (typeof ep.episode_id === 'number' ? ep.episode_id : undefined);

                if (!aid && !bvid) return;
                episodes.push({
                  aid: typeof aid === 'number' ? aid : undefined,
                  bvid: typeof bvid === 'string' ? bvid : undefined,
                  cid: typeof cid === 'number' ? cid : undefined,
                  title,
                  cover,
                  duration,
                  index,
                });
              });
            });

            const seen = new Set<string>();
            const deduped = episodes.filter((ep) => {
              const key = ep.bvid || (ep.aid ? String(ep.aid) : '');
              if (!key) return false;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });

            setCollectionItems(deduped);
            setCollectionTitle(
              (typeof ugcSeason.title === 'string' && ugcSeason.title) ||
                (typeof ugcSeason.name === 'string' && ugcSeason.name) ||
                undefined
            );
          } else {
            setCollectionItems([]);
            setCollectionTitle(undefined);
          }

          // 获取 UP 主粉丝数
          if (ownerMid) {
            try {
              const up = await fetchUpStats(ownerMid);
              setDetail((prev) => ({
                ...prev,
                upMid: ownerMid,
                upFans: up.fans,
              }));
            } catch (e) {
              console.error('Failed to fetch up stats:', e);
            }
          }
        }
      } catch (err) {
        console.error('Failed to fetch video detail:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [video?.bvid]);

  // 切换视频时重置状态
  useEffect(() => {
    setResolvedAid(typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined);
    setTickerComments([]);
    setBgmTag(null);
    setDetail((prev) => ({
      ...prev,
      aid: typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined,
    }));
  }, [video?.bvid, video?.aid]);

  // 更新 cid（切换分P时使用）
  const updateCid = (cid: number, duration?: number) => {
    setDetail((prev) => ({
      ...prev,
      cid,
      duration: duration ?? prev.duration,
    }));
  };

  return {
    detail,
    resolvedAid,
    commentOid,
    pages,
    collectionTitle,
    collectionItems,
    tickerComments,
    setTickerComments,
    bgmTag,
    subtitles,
    hasSubtitle,
    merged,
    updateCid,
  };
}

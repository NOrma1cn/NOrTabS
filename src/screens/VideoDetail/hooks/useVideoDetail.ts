/**
 * 视频详情获取 Hook
 * 负责获取视频基本信息、分P、合集、UP主信息、BGM标签
 */

import { useState, useEffect, useMemo } from 'react';
import {
  fetchVideoDetail,
  fetchHotReplies,
  fetchReplies,
  fetchUpStats,
  fetchVideoSubtitles,
  fetchPlayerInfo,
  fetchVideoTags,
  fetchVideoTagsWithCid,
  type ViewPoint,
} from '../../../api/bilibili';
import { extractReplyEmojiMap } from '../../../utils/biliEmoji';
import type { VideoCard } from '../../../types/video';

export interface DetailState {
  title: string;
  desc: string;
  upName: string;
  cover: string;
  play: number;
  danmaku: number;
  like?: number; // 新增
  coin?: number; // 新增
  fav?: number; // 新增
  aid?: number;
  cid?: number;
  tag?: string;
  duration?: number;
  upMid?: number;
  upFans?: number;
  upFace?: string;
  upArchiveCount?: number;
  publishDate?: string;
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
  offline?: boolean;
}

export function useVideoDetail({ video, offline = false }: UseVideoDetailOptions) {
  const isOffline = offline || !!video?.offlineSource;
  const initialAid = typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined;
  const [resolvedAid, setResolvedAid] = useState<number | undefined>(initialAid);

  const [detail, setDetail] = useState<DetailState>({
    title: video?.title || '',
    desc: '',
    upName: video?.upName || '',
    cover: video?.cover || '', // 初始化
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
  const [viewPoints, setViewPoints] = useState<ViewPoint[]>([]);

  // 计算有效的 aid
  const commentOid = useMemo(() => {
    if (isOffline) return undefined;
    if (typeof detail?.aid === 'number' && detail.aid > 0) return detail.aid;
    if (typeof resolvedAid === 'number' && resolvedAid > 0) return resolvedAid;
    if (typeof initialAid === 'number' && initialAid > 0) return initialAid;
    return undefined;
  }, [detail?.aid, resolvedAid, initialAid, isOffline]);

  // 合并视频信息
  const merged = useMemo(
    () => ({
      title: detail.title || video?.title || '',
      desc: detail.desc || '',
      upName: detail.upName || video?.upName || '',
      cover: detail.cover || video?.cover || '', // 合并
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
    if (isOffline) return;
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
            cover: res.pic || video.cover,
            play: res.stat?.view ?? video.play,
            danmaku: res.stat?.danmaku ?? video.danmaku,
            like: res.stat?.like,
            coin: res.stat?.coin,
            fav: res.stat?.favorite,
            aid: typeof (res as any).aid === 'number' ? ((res as any).aid as number) : undefined,
            cid: pagesData[0]?.cid,
            tag: res.tname,
            duration: res.duration,
            upMid: ownerMid,
            upFans: undefined,
            publishDate: (res as any).pubdate ? new Date((res as any).pubdate * 1000).toLocaleDateString() : undefined,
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

          // 获取 BGM 逻辑已移至下方的 useEffect 统一处理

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

          // 获取 UP 主详细统计
          if (ownerMid) {
            try {
              const up = await fetchUpStats(ownerMid);
              setDetail((prev) => ({
                ...prev,
                upMid: ownerMid,
                upFans: up.fans,
                upFace: up.face,
                upArchiveCount: up.archiveCount,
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
  }, [video?.bvid, isOffline]);

  // 切换视频时重置状态
  useEffect(() => {
    setResolvedAid(typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined);
    setTickerComments([]);
    setBgmTag(null);
    setViewPoints([]);
    setDetail((prev) => ({
      ...prev,
      aid: typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined,
    }));
  }, [video?.bvid, video?.aid]);

  // 监听 cid 变化，同步更新播放器附加信息（BGM、分段等）
  useEffect(() => {
    if (isOffline) return;
    const cid = detail.cid;
    if (!video?.bvid || !cid) return;
    let cancelled = false;

    (async () => {
      try {
        const info = await fetchPlayerInfo(video.bvid, cid);
        if (cancelled) return;

        if (info.viewPoints && Array.isArray(info.viewPoints)) {
          setViewPoints(info.viewPoints);
        } else {
          setViewPoints([]);
        }

        if (info.bgmInfo) {
          setBgmTag({
            tagName: info.bgmInfo.music_title,
            musicId: info.bgmInfo.music_id,
            jumpUrl: info.bgmInfo.jump_url,
          });
        } else {
          setBgmTag(null);
        }
      } catch {
        if (!cancelled) setBgmTag(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [video?.bvid, detail.cid, isOffline]);

  // Fetch tags (music tags are extracted from the result)
  useEffect(() => {
    if (isOffline) return;
    if (!detail.aid || !detail.cid) return;
    fetchVideoTagsWithCid(detail.aid, detail.cid).catch(() => {});
  }, [detail.aid, detail.cid, isOffline]);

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
    viewPoints,
    merged,
    updateCid,
  };
}

/**
 * 评论获取 Hook
 * 负责评论列表获取、分页、排序
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchReplies } from '../../../api/bilibili';
import { mapReplyToCommentItem, type CommentItem } from './useVideoDetail';

interface UseCommentsOptions {
  commentOid?: number;
  sidebarMode: string;
  tickerComments: CommentItem[];
  setTickerComments: (comments: CommentItem[] | ((prev: CommentItem[]) => CommentItem[])) => void;
}

export function useComments({
  commentOid,
  sidebarMode,
  tickerComments,
  setTickerComments,
}: UseCommentsOptions) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsSort, setCommentsSort] = useState<0 | 2>(2);
  const [commentsPage, setCommentsPage] = useState(1);
  const [commentsHasMore, setCommentsHasMore] = useState(false);
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsTotal, setCommentsTotal] = useState<number | null>(null);
  const [pinnedComment, setPinnedComment] = useState<CommentItem | null>(null);
  const [tickerActive, setTickerActive] = useState<CommentItem | null>(null);

  // 获取评论（评论模式下加载第一页）
  useEffect(() => {
    const aid = commentOid;
    if (!aid) return;
    if (sidebarMode !== 'comments') return;

    let cancelled = false;

    (async () => {
      try {
        setCommentsLoading(true);
        setCommentsLoadingMore(false);
        setCommentsError(null);
        setCommentsPage(1);
        const data = await fetchReplies({ oid: aid, type: 1, pn: 1, ps: 20, sort: commentsSort, nohot: 1 });
        if (cancelled) return;
        const list: any[] = data?.replies || [];
        const totalCount: number =
          (data && (data.page?.count as number | undefined)) ||
          (data && (data.cursor?.all_count as number | undefined)) ||
          list.length;
        const mapped: CommentItem[] = list.map(mapReplyToCommentItem);
        setComments(mapped);
        // 如果滚动卡片为空，用评论填充
        setTickerComments((prev) => (prev && prev.length > 0 ? prev : mapped));
        setCommentsTotal(totalCount || mapped.length);
        setCommentsHasMore(mapped.length < (totalCount || mapped.length));
      } catch (e: any) {
        if (!cancelled) {
          setCommentsError(e?.message || '加载评论失败');
        }
      } finally {
        if (!cancelled) {
          setCommentsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sidebarMode, commentOid, commentsSort, setTickerComments]);

  // 加载更多评论
  const handleLoadMoreComments = useCallback(() => {
    const aid = commentOid;
    if (!aid) return;
    if (sidebarMode !== 'comments') return;
    if (commentsLoading || commentsLoadingMore) return;
    if (!commentsHasMore) return;
    const nextPage = commentsPage + 1;
    setCommentsLoadingMore(true);
    (async () => {
      try {
        const data = await fetchReplies({ oid: aid, type: 1, pn: nextPage, ps: 20, sort: commentsSort, nohot: 1 });
        const list: any[] = data?.replies || [];
        const mapped: CommentItem[] = list.map(mapReplyToCommentItem);
        let nextLen = 0;
        setComments((prev) => {
          const seen = new Set<number>();
          prev.forEach((x) => seen.add(x.id));
          const next = [...prev];
          mapped.forEach((x) => {
            if (!seen.has(x.id)) {
              seen.add(x.id);
              next.push(x);
            }
          });
          nextLen = next.length;
          return next;
        });
        const totalCount: number | undefined = data && (data.page?.count as number | undefined);
        const nextTotal = typeof totalCount === 'number' ? totalCount : commentsTotal ?? undefined;
        if (typeof nextTotal === 'number') {
          setCommentsHasMore(nextLen < nextTotal);
        } else {
          setCommentsHasMore(list.length > 0);
        }
        setCommentsPage(nextPage);
      } catch (e: any) {
        setCommentsError(e?.message || '加载更多评论失败');
      } finally {
        setCommentsLoadingMore(false);
      }
    })();
  }, [commentOid, sidebarMode, commentsHasMore, commentsLoading, commentsLoadingMore, commentsPage, commentsSort, commentsTotal]);

  // 带置顶评论的显示列表
  const displayComments = useMemo(() => {
    if (!pinnedComment) return comments;
    const rest = (comments || []).filter((c) => c?.id !== pinnedComment.id);
    return [pinnedComment, ...rest];
  }, [comments, pinnedComment]);

  // 滚动卡片激活评论变化
  const handleTickerActiveChange = useCallback((c: any) => {
    setTickerActive(c ? ({
      id: c.id,
      uname: c.uname,
      avatar: c.avatar,
      message: c.message,
      emojiMap: c.emojiMap,
      ctime: typeof c.ctime === 'number' ? c.ctime : 0,
      like: c.like,
    } as CommentItem) : null);
  }, []);

  // 切换侧边栏模式时清除置顶
  useEffect(() => {
    if (sidebarMode !== 'comments') {
      setPinnedComment(null);
    }
  }, [sidebarMode]);

  // 重置评论状态
  const resetComments = useCallback(() => {
    setComments([]);
    setCommentsPage(1);
    setCommentsHasMore(false);
    setCommentsLoadingMore(false);
    setCommentsError(null);
    setCommentsLoading(false);
    setCommentsTotal(null);
    setCommentsSort(2);
    setTickerActive(null);
    setPinnedComment(null);
  }, []);

  return {
    comments,
    commentsSort,
    setCommentsSort,
    commentsPage,
    commentsHasMore,
    commentsLoadingMore,
    commentsLoading,
    commentsError,
    commentsTotal,
    pinnedComment,
    setPinnedComment,
    tickerActive,
    displayComments,
    handleLoadMoreComments,
    handleTickerActiveChange,
    resetComments,
  };
}

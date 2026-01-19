import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { colors } from '../../../theme/colors';
import { EmojiText } from '../../../components/EmojiText';

export interface SidebarCommentItem {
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
  parentId?: number;
  replyToName?: string;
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

type FollowupListProps = {
  oid?: number;
  rootId: number;
  parentId: number;
  totalCount: number;
  initialItems?: SidebarCommentItem[];
  prefetch?: boolean;
  showAvatars?: boolean;
  rootUname?: string;
};

interface CommentsPanelProps {
  comments?: SidebarCommentItem[];
  loading?: boolean;
  loadingMore?: boolean;
  error?: string | null;
  total?: number;
  commentOid?: number;
  sort?: 0 | 2;
  onChangeSort?: (sort: 0 | 2) => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onEnterThread?: (root: SidebarCommentItem) => void;
  FollowupListComponent?: React.ComponentType<FollowupListProps>;
  onPressUser?: (mid: number) => void;
  onBack: () => void;
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  comments,
  loading,
  loadingMore,
  error,
  total,
  commentOid,
  sort,
  onChangeSort,
  hasMore,
  onLoadMore,
  onEnterThread,
  FollowupListComponent,
  onPressUser,
  onBack,
}) => {
  const loadMoreLockRef = useRef(false);

  useEffect(() => {
    if (!loading && !loadingMore) {
      loadMoreLockRef.current = false;
    }
  }, [loading, loadingMore]);

  const handleScroll = useCallback(
    (e: any) => {
      if (!onLoadMore) return;
      if (!hasMore) return;
      if (loading || loadingMore) return;
      if (loadMoreLockRef.current) return;
      const ne = e?.nativeEvent;
      const layoutH = ne?.layoutMeasurement?.height || 0;
      const offsetY = ne?.contentOffset?.y || 0;
      const contentH = ne?.contentSize?.height || 0;
      if (layoutH + offsetY >= contentH - 120) {
        loadMoreLockRef.current = true;
        onLoadMore();
      }
    },
    [hasMore, loading, loadingMore, onLoadMore]
  );

  const safeComments = useMemo(() => (Array.isArray(comments) ? comments.filter(Boolean) : []), [comments]);

  const renderTextWithAtHighlight = useCallback((text: string, textStyle: any) => {
    const content = typeof text === 'string' ? text : '';
    const regex = /@([0-9A-Za-z_\-\u4e00-\u9fa5]+)/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(content)) !== null) {
      const start = match.index;
      const full = match[0];
      const end = start + full.length;
      if (start > lastIndex) {
        parts.push(content.slice(lastIndex, start));
      }
      parts.push(
        <Text key={`at_${start}_${end}`} style={styles.atUserText}>
          {full}
        </Text>
      );
      lastIndex = end;
    }
    if (lastIndex < content.length) {
      parts.push(content.slice(lastIndex));
    }
    return <Text style={textStyle}>{parts}</Text>;
  }, []);

  return (
    <View style={styles.overlay}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable style={styles.backButton} onPress={onBack} android_ripple={{ color: 'rgba(0,0,0,0.08)' }}>
            <Text style={styles.backText}>{'←'}</Text>
          </Pressable>
          <Text style={styles.title}>评论</Text>
          {typeof total === 'number' && total > 0 && (
            <Text style={styles.count}>{formatCount(total)}</Text>
          )}
        </View>

        <View style={styles.sortBar}>
          <Pressable
            style={[styles.sortPill, sort === 2 && styles.sortPillActive]}
            onPress={() => onChangeSort && onChangeSort(2)}
          >
            <Text style={[styles.sortPillText, sort === 2 && styles.sortPillTextActive]}>热度</Text>
          </Pressable>
          <Pressable
            style={[styles.sortPill, sort === 0 && styles.sortPillActive]}
            onPress={() => onChangeSort && onChangeSort(0)}
          >
            <Text style={[styles.sortPillText, sort === 0 && styles.sortPillTextActive]}>最新</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.listContent} scrollEventThrottle={16} onScroll={handleScroll}>
        {loading ? (
          <Text style={styles.metaText}>评论加载中...</Text>
        ) : error ? (
          <Text style={styles.metaText}>{error}</Text>
        ) : safeComments.length === 0 ? (
          <Text style={styles.metaText}>暂无评论</Text>
        ) : (
          safeComments.map((c) => {
            const rcount = typeof c?.rcount === 'number' ? c.rcount : 0;
            const previewReplies = Array.isArray(c?.previewReplies) ? c.previewReplies : [];
            const repliesToRoot = previewReplies.filter((r) => !r.parentId || r.parentId === c.id);
            const canEnterThread = rcount > 0 && !!commentOid;
            const hasMoreReplies = rcount > repliesToRoot.length;
            const previewAvatars = Array.isArray(c?.previewAvatars) ? c.previewAvatars.filter(Boolean).slice(0, 3) : [];
            const showSpine = repliesToRoot.length > 0;

            return (
              <View key={c.id} style={styles.commentBlock}>
                <View style={styles.rootRow}>
                  <View style={styles.avatarBox}>
                    <Pressable
                      onPress={() => {
                        const m = typeof c?.mid === 'number' ? c.mid : NaN;
                        if (Number.isFinite(m) && m > 0) onPressUser && onPressUser(m);
                      }}
                      disabled={!(typeof c?.mid === 'number' && Number.isFinite(c.mid) && c.mid > 0)}
                    >
                      <SmartImage
                        uri={c.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                        variant="avatar"
                        style={styles.rootAvatar}
                      />
                    </Pressable>
                    <View style={[styles.threadSpine, !showSpine && styles.threadSpineHidden]} />
                  </View>

                  <View style={styles.contentBox}>
                    <View style={styles.userHeader}>
                      <Text style={styles.username} numberOfLines={1}>{c.uname}</Text>
                      <Text style={styles.likeText}>{formatCount(c.like)}</Text>
                    </View>

                    <EmojiText text={c.message || ''} textStyle={styles.text} atStyle={styles.atUserText} emojiMap={c.emojiMap} />

                    {repliesToRoot.length > 0 && (
                      <View style={styles.subList}>
                        {repliesToRoot.map((r) => (
                          <View key={r.id} style={styles.subItem}>
                            <Pressable
                              onPress={() => {
                                const m = typeof r?.mid === 'number' ? r.mid : NaN;
                                if (Number.isFinite(m) && m > 0) onPressUser && onPressUser(m);
                              }}
                              disabled={!(typeof r?.mid === 'number' && Number.isFinite(r.mid) && r.mid > 0)}
                              >
                                <SmartImage
                                  uri={r.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                                  variant="avatar"
                                  style={styles.subAvatar}
                                />
                            </Pressable>
                            <View style={styles.subContent}>
                              <View style={styles.replyMetaRow}>
                                <Text style={styles.subUserName} numberOfLines={1}>{r.uname}</Text>
                                {r.replyToName ? (
                                  <>
                                    <Text style={styles.replyMetaText}> 回复 </Text>
                                    <EmojiText text={`@${r.replyToName}`} textStyle={styles.atUserText} atStyle={styles.atUserText} />
                                  </>
                                ) : null}
                              </View>
                              <EmojiText text={r.message || ''} textStyle={styles.subText} atStyle={styles.atUserText} emojiMap={r.emojiMap} />
                              {!!FollowupListComponent && typeof r.rcount === 'number' && r.rcount > 0 && (
                                <FollowupListComponent
                                  oid={commentOid}
                                  rootId={c.id}
                                  parentId={r.id}
                                  totalCount={r.rcount}
                                  prefetch
                                  rootUname={c.uname}
                                />
                              )}
                            </View>
                          </View>
                        ))}

                        {hasMoreReplies && (
                          <Pressable
                            style={[styles.moreReplyBtn, !canEnterThread && styles.moreReplyBtnDisabled]}
                            onPress={() => {
                              if (!canEnterThread) return;
                              onEnterThread && onEnterThread({ ...c });
                            }}
                          >
                            <View style={styles.previewAvatars}>
                              {previewAvatars.map((uri, idx) => (
                                <SmartImage
                                  key={`${c.id}_more_${idx}`}
                                  uri={uri}
                                  variant="avatar"
                                  style={[styles.previewAvatar, idx > 0 && { marginLeft: -10 }]}
                                />
                              ))}
                              {previewAvatars.length === 0 && (
                                <View style={[styles.previewAvatar, { backgroundColor: colors.surfaceMuted }]} />
                              )}
                            </View>
                            <Text style={styles.moreReplyText}>
                              {canEnterThread ? `展开更多 ${formatCount(rcount - repliesToRoot.length)} 条回复 ↓` : '暂无更多回复'}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}

        {!!loadingMore && <Text style={styles.metaText}>正在加载更多...</Text>}
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.myAvatarPlaceholder}>
          <Text style={styles.myAvatarText}>我</Text>
        </View>
        <View style={styles.inputFake}>
          <Text style={styles.inputFakeText}>添加评论...</Text>
        </View>
      </View>
    </View>
  );
};

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

function formatRelativeTime(ctime: number): string {
  if (!ctime) return '';
  const now = Date.now() / 1000;
  const diff = Math.max(0, now - ctime);
  const minute = 60;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < hour) {
    const m = Math.max(1, Math.floor(diff / minute));
    return `${m} 分钟前`;
  }
  if (diff < day) {
    const h = Math.floor(diff / hour);
    return `${h} 小时前`;
  }
  if (diff < 7 * day) {
    const d = Math.floor(diff / day);
    return `${d} 天前`;
  }

  const date = new Date(ctime * 1000);
  const y = date.getFullYear();
  const mon = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${mon}-${d}`;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  backText: {
    fontSize: 18,
    color: colors.textPrimary,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  count: {
    marginLeft: 8,
    fontSize: 14,
    color: colors.textSecondary,
  },
  sortButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  sortText: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    paddingBottom: 70,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  sortPillActive: {
    backgroundColor: 'rgba(251, 114, 153, 0.15)',
    borderColor: 'rgba(251, 114, 153, 0.25)',
  },
  sortPillText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  sortPillTextActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  commentBlock: {
    marginBottom: 10,
  },
  rootRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarBox: {
    width: 36,
    alignItems: 'center',
    position: 'relative',
  },
  rootAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  threadSpine: {
    position: 'absolute',
    top: 36,
    bottom: 0,
    width: 2,
    backgroundColor: colors.borderSoft,
    borderRadius: 2,
  },
  threadSpineHidden: {
    opacity: 0,
  },
  contentBox: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 6,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  likeText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  subList: {
    marginTop: 8,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: colors.borderSoft,
    gap: 10,
  },
  subItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  subAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
  },
  subContent: {
    flex: 1,
    minWidth: 0,
  },
  replyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  subUserName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  replyMetaText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  atUserText: {
    fontSize: 12,
    color: colors.accent,
  },
  subText: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  moreReplyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  moreReplyBtnDisabled: {
    opacity: 0.6,
  },
  previewAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  previewAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.background,
  },
  moreReplyText: {
    fontSize: 12,
    color: colors.accent,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ddd',
    marginRight: 12,
  },
  commentBody: {
    flex: 1,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  username: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textPrimary,
    marginRight: 6,
  },
  timestamp: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  text: {
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    marginRight: 16,
  },
  actionText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
    backgroundColor: colors.background,
  },
  myAvatarPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#555',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  myAvatarText: {
    fontSize: 12,
    color: '#fff',
  },
  inputFake: {
    flex: 1,
    borderRadius: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inputFakeText: {
    fontSize: 13,
    color: colors.textPrimary,
  },
});

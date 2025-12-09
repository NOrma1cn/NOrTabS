import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, ActivityIndicator } from 'react-native';
import { colors } from '../../theme/colors';
import type { VideoCard } from '../../types/video';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface PrimaryInfo {
  title: string;
  upName: string;
  desc: string;
  tag?: string;
  duration?: number;
  playCount: number;
  danmakuCount: number;
}

interface SidebarProps {
  upNext: VideoCard[];
  onSelectVideo: (video: VideoCard) => void;
  primaryInfo?: PrimaryInfo;
  mode?: 'upnext' | 'desc' | 'comments';
  comments?: {
    id: number;
    uname: string;
    avatar?: string;
    message: string;
    ctime: number;
    like: number;
  }[];
  commentsLoading?: boolean;
  commentsError?: string | null;
  commentsTotal?: number;
  onBackFromComments: () => void;
  pages?: {
    cid: number;
    page: number;
    part: string;
    duration?: number;
  }[];
  currentCid?: number;
  onSelectPage?: (page: { cid: number; page: number; part: string; duration?: number }) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  upNext,
  onSelectVideo,
  primaryInfo,
  mode = 'upnext',
  comments,
  commentsLoading,
  commentsError,
  commentsTotal,
  onBackFromComments,
  pages,
  currentCid,
  onSelectPage,
}) => {
  const [showPagesSheet, setShowPagesSheet] = useState(false);
  const hasMultiPages = Array.isArray(pages) && pages.length > 1;
  const currentPageIndex =
    hasMultiPages && currentCid
      ? pages!.findIndex((p) => p.cid === currentCid)
      : -1;

  return (
    <View style={styles.root}>
      {mode === 'upnext' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>为你推荐</Text>
          <View style={styles.upnextList}>
            {upNext.map((v) => (
              <Pressable key={v.bvid} style={styles.card} onPress={() => onSelectVideo(v)}>
                <View style={styles.thumbBox}>
                  <Image source={{ uri: v.cover }} style={styles.thumbImg} />
                  {!!v.duration && (
                    <View style={styles.durationPill}>
                      <Text style={styles.durationText}>{formatDuration(v.duration)}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardMetaLeft} />
                  <View style={styles.cardMetaRight}>
                    <Text style={styles.cardTitle} numberOfLines={2}>{v.title}</Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaText} numberOfLines={1}>{v.upName}</Text>
                      <View style={styles.dot} />
                      <Text style={styles.metaText}>{formatCount(v.play)}播放</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      {mode === 'desc' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>简介</Text>
          <View style={styles.descBox}>
            <Text style={styles.descTitle}>{primaryInfo?.title || ''}</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.subMeta}>UP · {primaryInfo?.upName || ''}</Text>
              <Text style={styles.subMeta}>{primaryInfo?.tag || ''}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.subMeta}>{formatDuration(primaryInfo?.duration || 0)}</Text>
              <Text style={styles.subMeta}>{formatCount(primaryInfo?.playCount || 0)}播放 · {formatCount(primaryInfo?.danmakuCount || 0)}弹幕</Text>
            </View>
            <Text style={styles.descText}>{primaryInfo?.desc || ''}</Text>
          </View>
        </ScrollView>
      )}

      {mode === 'comments' && (
        <View style={styles.commentsRoot}>
          <View style={styles.commentsHeader}>
            <Pressable style={styles.backBtn} onPress={onBackFromComments}>
              <MaterialCommunityIcons name="arrow-left" size={18} color="#ddd" />
              <Text style={styles.backText}>返回</Text>
            </Pressable>
            <Text style={styles.sectionTitle}>评论{typeof commentsTotal === 'number' ? ` · ${commentsTotal}` : ''}</Text>
            <View style={{ width: 60 }} />
          </View>

          {commentsLoading && (
            <View style={styles.centerBox}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.hintText}>加载中...</Text>
            </View>
          )}
          {!!commentsError && (
            <View style={styles.centerBox}>
              <Text style={styles.hintText}>加载失败：{commentsError}</Text>
            </View>
          )}
          {!commentsLoading && !commentsError && (
            <ScrollView style={styles.scroll} contentContainerStyle={styles.commentsContent}>
              {(comments || []).map((c) => (
                <View key={c.id} style={styles.commentItem}>
                  <Image source={{ uri: c.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg' }} style={styles.commentAvatar} />
                  <View style={styles.commentBody}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.commentName} numberOfLines={1}>{c.uname}</Text>
                      <Text style={styles.commentLike}>{c.like}</Text>
                    </View>
                    <Text style={styles.commentText}>{c.message}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {hasMultiPages && mode === 'upnext' && (
        <View style={styles.pagesTriggerContainer}>
          <Pressable style={styles.pagesTrigger} onPress={() => setShowPagesSheet(true)}>
            <MaterialCommunityIcons name="playlist-play" size={16} color={colors.accent} />
            <Text style={styles.pagesTriggerText} numberOfLines={1}>
              分P
              {pages && pages.length > 1 ? ` · ${pages.length}` : ''}
              {currentPageIndex >= 0 && pages
                ? ` · 正在播放 P${pages[currentPageIndex].page}`
                : ''}
            </Text>
            <MaterialCommunityIcons name="chevron-up" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>
      )}

      {hasMultiPages && showPagesSheet && (
        <View style={styles.pagesSheetOverlay} pointerEvents="box-none">
          <Pressable style={styles.pagesSheetMask} onPress={() => setShowPagesSheet(false)} />
          <View style={styles.pagesSheet}>
            <View style={styles.pagesSheetHandleRow}>
              <View style={styles.pagesSheetHandle} />
            </View>
            <View style={styles.pagesSheetHeader}>
              <Text style={styles.pagesSheetTitle}>分P 播放列表</Text>
              <Pressable onPress={() => setShowPagesSheet(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView style={styles.pagesScroll} contentContainerStyle={styles.pagesScrollContent}>
              {pages!.map((p) => {
                const active = currentCid === p.cid;
                return (
                  <Pressable
                    key={p.cid}
                    style={[styles.pageItem, active && styles.pageItemActive]}
                    onPress={() => {
                      setShowPagesSheet(false);
                      onSelectPage && onSelectPage(p);
                    }}
                  >
                    <Text style={[styles.pageIndex, active && styles.pageIndexActive]}>P{p.page}</Text>
                    <View style={styles.pageInfo}>
                      <Text
                        numberOfLines={2}
                        style={[styles.pageTitle, active && styles.pageTitleActive]}
                      >
                        {p.part || `P${p.page}`}
                      </Text>
                      {!!p.duration && (
                        <Text style={styles.pageMeta}>{formatDuration(p.duration)}</Text>
                      )}
                    </View>
                    {active && (
                      <MaterialCommunityIcons
                        name="equalizer"
                        size={16}
                        color={colors.accent}
                      />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
};

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '';
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((seconds / 60) % 60)
    .toString()
    .padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  if (h > 0) {
    return `${h}:${m}:${s}`;
  }
  return `${m}:${s}`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingVertical: 12,
    paddingHorizontal: 12,
    position: 'relative',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  upnextList: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  thumbBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 11,
    color: '#fff',
  },
  cardInfo: {
    flexDirection: 'row',
    padding: 10,
    columnGap: 10,
  },
  cardMetaLeft: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  cardMetaRight: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#555',
    marginHorizontal: 6,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  descBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 8,
  },
  descTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  descText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textPrimary,
    marginTop: 6,
  },
  commentsRoot: {
    flex: 1,
  },
  commentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  backText: {
    color: '#ddd',
    fontSize: 12,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  hintText: {
    marginTop: 8,
    color: colors.textSecondary,
  },
  commentsContent: {
    paddingBottom: 40,
    gap: 10,
  },
  commentItem: {
    flexDirection: 'row',
    paddingVertical: 8,
    columnGap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
  },
  commentBody: {
    flex: 1,
  },
  commentName: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  commentLike: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  commentText: {
    fontSize: 14,
    color: colors.textPrimary,
    marginTop: 2,
  },
  pagesTriggerContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
  },
  pagesTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  pagesTriggerText: {
    flex: 1,
    marginHorizontal: 8,
    fontSize: 12,
    color: colors.textSecondary,
  },
  pagesSheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  pagesSheetMask: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  pagesSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 12,
    maxHeight: 420,
  },
  pagesSheetHandleRow: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  pagesSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  pagesSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  pagesSheetTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  pagesScroll: {
    maxHeight: 360,
  },
  pagesScrollContent: {
    paddingHorizontal: 8,
    paddingBottom: 16,
  },
  pageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pageItemActive: {
    backgroundColor: 'rgba(251, 114, 153, 0.15)',
  },
  pageIndex: {
    width: 32,
    textAlign: 'center',
    fontSize: 12,
    color: colors.textSecondary,
  },
  pageIndexActive: {
    color: colors.accent,
    fontWeight: '600',
  },
  pageInfo: {
    flex: 1,
    paddingHorizontal: 4,
  },
  pageTitle: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  pageTitleActive: {
    color: colors.accent,
  },
  pageMeta: {
    marginTop: 2,
    fontSize: 11,
    color: colors.textSecondary,
  },
});

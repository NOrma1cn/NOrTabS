import React from 'react';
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
}) => {
  return (
    <View style={styles.root}>
      {mode === 'upnext' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>接下来播放</Text>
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
});

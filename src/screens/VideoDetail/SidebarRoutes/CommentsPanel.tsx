import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image } from 'react-native';
import { colors } from '../../../theme/colors';

export interface SidebarCommentItem {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  ctime: number;
  like: number;
}

interface CommentsPanelProps {
  comments?: SidebarCommentItem[];
  loading?: boolean;
  error?: string | null;
  total?: number;
  onBack: () => void;
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  comments,
  loading,
  error,
  total,
  onBack,
}) => {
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
        <Pressable style={styles.sortButton} android_ripple={{ color: 'rgba(0,0,0,0.08)' }}>
          <Text style={styles.sortText}>排序</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {loading ? (
          <Text style={styles.metaText}>评论加载中...</Text>
        ) : error ? (
          <Text style={styles.metaText}>{error}</Text>
        ) : !comments || comments.length === 0 ? (
          <Text style={styles.metaText}>暂无评论</Text>
        ) : (
          comments.map((c) => (
            <View key={c.id} style={styles.commentItem}>
              <Image
                source={c.avatar ? { uri: c.avatar } : undefined}
                style={styles.avatar}
              />
              <View style={styles.commentBody}>
                <View style={styles.userRow}>
                  <Text style={styles.username} numberOfLines={1}>
                    {c.uname}
                  </Text>
                  <Text style={styles.timestamp}>{formatRelativeTime(c.ctime)}</Text>
                </View>
                <Text style={styles.text}>{c.message}</Text>
                <View style={styles.actionsRow}>
                  <Pressable style={styles.actionButton} android_ripple={{ color: 'rgba(0,0,0,0.06)' }}>
                    <Text style={styles.actionText}>赞 {formatCount(c.like)}</Text>
                  </Pressable>
                  <Pressable style={styles.actionButton} android_ripple={{ color: 'rgba(0,0,0,0.06)' }}>
                    <Text style={styles.actionText}>回复</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))
        )}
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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

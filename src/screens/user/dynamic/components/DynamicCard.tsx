import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  Image,
} from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../../theme/colors';
import { useReducedMotionFlag } from '../../../../utils/motion';

const COLORS = {
  bg: colors.background,
  card: colors.surface,
  textMain: colors.textPrimary,
  textSub: colors.textSecondary,
  brand: '#FB7299',
  border: colors.borderSoft,
};

const CARD_MARGIN = 12;
const AVATAR_SIZE = 42;

// 动态类型枚举
const DYNAMIC_TYPE = {
  FORWARD: 'DYNAMIC_TYPE_FORWARD',      // 转发
  AV: 'DYNAMIC_TYPE_AV',                // 视频
  PGC: 'DYNAMIC_TYPE_PGC',              // 剧集
  WORD: 'DYNAMIC_TYPE_WORD',            // 纯文字
  DRAW: 'DYNAMIC_TYPE_DRAW',            // 带图
  ARTICLE: 'DYNAMIC_TYPE_ARTICLE',      // 专栏
  MUSIC: 'DYNAMIC_TYPE_MUSIC',          // 音乐
  LIVE: 'DYNAMIC_TYPE_LIVE',            // 直播分享
  LIVE_RCMD: 'DYNAMIC_TYPE_LIVE_RCMD',  // 直播开播
  UGC_SEASON: 'DYNAMIC_TYPE_UGC_SEASON', // 合集更新
  COMMON: 'DYNAMIC_TYPE_COMMON_SQUARE', // 普通分享
};

// 主体类型枚举
const MAJOR_TYPE = {
  NONE: 'MAJOR_TYPE_NONE',
  OPUS: 'MAJOR_TYPE_OPUS',
  ARCHIVE: 'MAJOR_TYPE_ARCHIVE',
  DRAW: 'MAJOR_TYPE_DRAW',
  ARTICLE: 'MAJOR_TYPE_ARTICLE',
  MUSIC: 'MAJOR_TYPE_MUSIC',
  LIVE: 'MAJOR_TYPE_LIVE',
  LIVE_RCMD: 'MAJOR_TYPE_LIVE_RCMD',
  PGC: 'MAJOR_TYPE_PGC',
  COMMON: 'MAJOR_TYPE_COMMON',
  UGC_SEASON: 'MAJOR_TYPE_UGC_SEASON',
};

interface DynamicCardProps {
  item: any;
  onPress: () => void;
}

// 获取动态类型的中文描述
function getDynamicTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    [DYNAMIC_TYPE.FORWARD]: '转发',
    [DYNAMIC_TYPE.AV]: '投稿视频',
    [DYNAMIC_TYPE.PGC]: '追番/追剧',
    [DYNAMIC_TYPE.WORD]: '发布动态',
    [DYNAMIC_TYPE.DRAW]: '发布图文',
    [DYNAMIC_TYPE.ARTICLE]: '投稿专栏',
    [DYNAMIC_TYPE.MUSIC]: '投稿音频',
    [DYNAMIC_TYPE.LIVE]: '分享直播',
    [DYNAMIC_TYPE.LIVE_RCMD]: '直播中',
    [DYNAMIC_TYPE.UGC_SEASON]: '更新合集',
    [DYNAMIC_TYPE.COMMON]: '分享',
  };
  return labels[type] || '动态';
}

// 渲染主要内容区
function renderMajorContent(major: any) {
  if (!major) return null;
  const majorType = major.type;

  // 视频类型
  if (majorType === MAJOR_TYPE.ARCHIVE) {
    const archive = major.archive;
    if (!archive) return null;
    return (
      <View style={styles.majorCard}>
        <View style={styles.archiveCard}>
          {archive.cover && (
            <SmartImage uri={archive.cover} variant="cover" style={styles.archiveCover} />
          )}
          <View style={styles.archiveInfo}>
            <Text style={styles.archiveTitle} numberOfLines={2}>{archive.title}</Text>
            <Text style={styles.archiveMeta}>
              {archive.duration_text || ''} · {archive.stat?.play || 0}播放
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // 图片类型
  if (majorType === MAJOR_TYPE.DRAW) {
    const draw = major.draw;
    if (!draw?.items?.length) return null;
    const images = draw.items.slice(0, 3); // 最多显示3张
    return (
      <View style={styles.majorCard}>
        <View style={styles.drawGrid}>
          {images.map((img: any, idx: number) => (
            <Image
              key={idx}
              source={{ uri: img.src }}
              style={[
                styles.drawImage,
                images.length === 1 && styles.drawImageSingle,
              ]}
            />
          ))}
          {draw.items.length > 3 && (
            <View style={styles.moreImagesOverlay}>
              <Text style={styles.moreImagesText}>+{draw.items.length - 3}</Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  // 图文动态 (opus)
  if (majorType === MAJOR_TYPE.OPUS) {
    const opus = major.opus;
    if (!opus) return null;
    const pics = opus.pics || [];
    if (pics.length === 0) return null;
    const images = pics.slice(0, 3);
    return (
      <View style={styles.majorCard}>
        <View style={styles.drawGrid}>
          {images.map((img: any, idx: number) => (
            <Image
              key={idx}
              source={{ uri: img.url }}
              style={[
                styles.drawImage,
                images.length === 1 && styles.drawImageSingle,
              ]}
            />
          ))}
          {pics.length > 3 && (
            <View style={styles.moreImagesOverlay}>
              <Text style={styles.moreImagesText}>+{pics.length - 3}</Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  // 专栏类型
  if (majorType === MAJOR_TYPE.ARTICLE) {
    const article = major.article;
    if (!article) return null;
    return (
      <View style={styles.majorCard}>
        <View style={styles.articleCard}>
          {article.covers?.[0] && (
            <SmartImage uri={article.covers[0]} variant="cover" style={styles.articleCover} />
          )}
          <View style={styles.articleInfo}>
            <Text style={styles.articleTitle} numberOfLines={2}>{article.title}</Text>
            <Text style={styles.articleMeta}>{article.desc || ''}</Text>
          </View>
        </View>
      </View>
    );
  }

  // 直播类型
  if (majorType === MAJOR_TYPE.LIVE || majorType === MAJOR_TYPE.LIVE_RCMD) {
    const live = major.live || major.live_rcmd?.content;
    if (!live) return null;
    // live_rcmd 的 content 是 JSON 字符串
    const liveData = typeof live === 'string' ? JSON.parse(live)?.live_play_info : live;
    if (!liveData) return null;
    return (
      <View style={styles.majorCard}>
        <View style={styles.liveCard}>
          {liveData.cover && (
            <View style={styles.liveCoverWrapper}>
              <SmartImage uri={liveData.cover} variant="cover" style={styles.liveCover} />
              <View style={styles.liveBadge}>
                <Text style={styles.liveBadgeText}>直播中</Text>
              </View>
            </View>
          )}
          <View style={styles.liveInfo}>
            <Text style={styles.liveTitle} numberOfLines={1}>{liveData.title}</Text>
            <Text style={styles.liveMeta}>{liveData.watched_show?.text_large || ''}</Text>
          </View>
        </View>
      </View>
    );
  }

  // PGC 剧集类型
  if (majorType === MAJOR_TYPE.PGC) {
    const pgc = major.pgc;
    if (!pgc) return null;
    return (
      <View style={styles.majorCard}>
        <View style={styles.archiveCard}>
          {pgc.cover && (
            <SmartImage uri={pgc.cover} variant="cover" style={styles.archiveCover} />
          )}
          <View style={styles.archiveInfo}>
            <Text style={styles.archiveTitle} numberOfLines={2}>{pgc.title}</Text>
            <Text style={styles.archiveMeta}>
              {pgc.stat?.play || 0}播放 · {pgc.stat?.danmaku || 0}弹幕
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // 通用分享类型
  if (majorType === MAJOR_TYPE.COMMON) {
    const common = major.common;
    if (!common) return null;
    return (
      <View style={styles.majorCard}>
        <View style={styles.commonCard}>
          {common.cover && (
            <SmartImage uri={common.cover} variant="cover" style={styles.commonCover} />
          )}
          <View style={styles.commonInfo}>
            <Text style={styles.commonTitle} numberOfLines={2}>{common.title}</Text>
            <Text style={styles.commonDesc} numberOfLines={1}>{common.desc || ''}</Text>
          </View>
        </View>
      </View>
    );
  }

  return null;
}

export default function DynamicCard({ item, onPress }: DynamicCardProps) {
  const pressAnim = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReducedMotionFlag();

  const handlePressIn = () =>
    reduceMotion
      ? pressAnim.setValue(1)
      : Animated.spring(pressAnim, { toValue: 0.98, useNativeDriver: true }).start();
  const handlePressOut = () =>
    reduceMotion
      ? pressAnim.setValue(1)
      : Animated.spring(pressAnim, { toValue: 1, useNativeDriver: true }).start();

  const dynamicType = item.type || '';
  const author = item.modules?.module_author;
  const stat = item.modules?.module_stat;
  const moduleDynamic = item.modules?.module_dynamic;
  const major = moduleDynamic?.major;
  const content = moduleDynamic?.desc?.text || '';

  return (
    <Animated.View style={[styles.card, { transform: [{ scale: pressAnim }] }]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        android_ripple={{ color: 'rgba(255, 255, 255, 0.05)' }}
      >
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.avatarContainer}>
            {author?.avatar?.url ? (
              <SmartImage uri={author.avatar.url} variant="cover" style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, { backgroundColor: COLORS.border }]} />
            )}
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{author?.name || 'UP主'}</Text>
            <Text style={styles.userMeta}>
              {item.modules?.module_author?.pub_time || '刚刚'} · {getDynamicTypeLabel(dynamicType)}
            </Text>
          </View>
        </View>

        {/* Content - 文字内容 */}
        {content ? (
          <View style={styles.cardBody}>
            <Text numberOfLines={3} style={styles.contentText}>
              {content}
            </Text>
          </View>
        ) : null}

        {/* Major Content - 主要内容区 */}
        {renderMajorContent(major)}

        {/* Footer - 元数据展示 */}
        <View style={styles.cardFooter}>
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="share-variant" size={14} color={COLORS.textSub} />
            <Text style={styles.metaText}>{stat?.forward?.count || 0}</Text>
          </View>
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="message-outline" size={14} color={COLORS.textSub} />
            <Text style={styles.metaText}>{stat?.comment?.count || 0}</Text>
          </View>
          <View style={styles.metaItem}>
            <MaterialCommunityIcons name="heart-outline" size={14} color={COLORS.textSub} />
            <Text style={styles.metaText}>{stat?.like?.count || 0}</Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    marginVertical: 4,
    paddingTop: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    paddingHorizontal: CARD_MARGIN,
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: '#444',
  },
  userInfo: {
    marginLeft: 12,
    flex: 1,
  },
  userName: {
    color: COLORS.brand,
    fontSize: 15,
    fontWeight: '600',
  },
  userMeta: {
    color: COLORS.textSub,
    fontSize: 12,
    marginTop: 2,
  },
  moreBtn: {
    padding: 4,
  },
  cardBody: {
    paddingHorizontal: CARD_MARGIN,
  },
  contentText: {
    color: COLORS.textMain,
    fontSize: 15,
    lineHeight: 22,
  },
  cardFooter: {
    flexDirection: 'row',
    paddingHorizontal: CARD_MARGIN,
    paddingVertical: 10,
    marginTop: 8,
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: COLORS.textSub,
    fontSize: 12,
  },
  // Major content styles
  majorCard: {
    paddingHorizontal: CARD_MARGIN,
    marginTop: 8,
  },
  // 视频/剧集卡片
  archiveCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 8,
    overflow: 'hidden',
  },
  archiveCover: {
    width: 120,
    height: 75,
    backgroundColor: '#333',
  },
  archiveInfo: {
    flex: 1,
    padding: 8,
    justifyContent: 'space-between',
  },
  archiveTitle: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  archiveMeta: {
    color: COLORS.textSub,
    fontSize: 11,
  },
  // 图片网格
  drawGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  drawImage: {
    width: 80,
    height: 80,
    borderRadius: 6,
    backgroundColor: '#333',
  },
  drawImageSingle: {
    width: 160,
    height: 160,
  },
  moreImagesOverlay: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 80,
    height: 80,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreImagesText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // 专栏卡片
  articleCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 8,
    overflow: 'hidden',
  },
  articleCover: {
    width: 100,
    height: 70,
    backgroundColor: '#333',
  },
  articleInfo: {
    flex: 1,
    padding: 8,
    justifyContent: 'space-between',
  },
  articleTitle: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  articleMeta: {
    color: COLORS.textSub,
    fontSize: 11,
    marginTop: 4,
  },
  // 直播卡片
  liveCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 8,
    overflow: 'hidden',
  },
  liveCoverWrapper: {
    position: 'relative',
  },
  liveCover: {
    width: 120,
    height: 75,
    backgroundColor: '#333',
  },
  liveBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: '#FF6699',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  liveBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  liveInfo: {
    flex: 1,
    padding: 8,
    justifyContent: 'center',
  },
  liveTitle: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
  },
  liveMeta: {
    color: COLORS.textSub,
    fontSize: 11,
    marginTop: 4,
  },
  // 通用分享卡片
  commonCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 8,
    overflow: 'hidden',
  },
  commonCover: {
    width: 60,
    height: 60,
    backgroundColor: '#333',
  },
  commonInfo: {
    flex: 1,
    padding: 8,
    justifyContent: 'center',
  },
  commonTitle: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
  },
  commonDesc: {
    color: COLORS.textSub,
    fontSize: 11,
    marginTop: 2,
  },
});

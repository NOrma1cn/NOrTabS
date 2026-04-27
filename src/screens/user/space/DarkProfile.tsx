import React, { useState, useRef, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';
import type { UserSpaceInfo, UserRelationStat, SpaceArticleItem, ArticleListItem, VideoCollectionItem, SpaceSettings } from '../../../api/bilibili';
import type { VideoCard } from '../../../types/video';
import DynamicScreen, { DynamicScreenRef } from '../dynamic/DynamicScreen';
import DynamicDetail from '../dynamic/components/DynamicDetail';

// 暗色主题颜色配置（与项目主题对齐）
const DARK_COLORS = {
  primary: colors.accent,      // B站粉
  bgMain: colors.background,   // 背景色
  surface: colors.surface,     // 表面色
  card: '#1C1C1E',             // 卡片颜色
  border: colors.borderSoft,
  textMain: colors.textPrimary,
  textSec: colors.textSecondary,
  textMuted: colors.textSecondary || '#636366',
};

interface Video {
  id: string;
  title: string;
  cover: string;
  views: string;
  date: string;
  duration?: string;
  bvid?: string;
}

interface PinnedVideo {
  bvid?: string;
  title: string;
  cover: string;
  upName?: string;
  views: string;
  danmaku: string;
  description?: string;
}

export interface DarkProfileProps {
  // 用户信息
  profile: UserSpaceInfo | null;
  relation: UserRelationStat | null;
  isFollowing?: boolean;
  isMutual?: boolean;
  followPending?: boolean;

  // 视频数据
  pinnedVideo?: VideoCard | null;
  recentVideos: VideoCard[];
  masterpieceVideos: VideoCard[];

  // 加载状态
  loading?: boolean;
  error?: string | null;

  // 是否正在直播
  isLive?: boolean;

  // 空间公告
  spaceNotice?: string;

  // 新增：专栏相关
  articles?: SpaceArticleItem[];
  articleLists?: ArticleListItem[];

  // 新增：收藏夹
  favFolders?: Array<{ id: number; title: string; media_count?: number; cover?: string }>;

  // 新增：投币/点赞视频
  coinVideos?: VideoCard[];
  likeVideos?: VideoCard[];

  // 新增：合集/系列
  collections?: VideoCollectionItem[];

  // 新增：空间设置
  spaceSettings?: SpaceSettings | null;

  // 新增：当前激活标签
  activeTab?: string;

  // 操作回调
  onPressVideo?: (video: VideoCard) => void;
  onPressFollow?: () => void;
  onPressMessage?: () => void;
  onTabChange?: (tab: string) => void;
  onBack?: () => void;
  onRefresh?: () => void;

  // 是否窄屏模式
  isNarrow?: boolean;
}

function formatCount(n: number | undefined | null): string {
  const v = Number(n || 0);
  if (v < 1000) return String(v);
  if (v < 10000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(v / 10000).toFixed(1).replace(/\.0$/, '')}万`;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

// 将 VideoCard 转换为简化类型
function toVideo(card: VideoCard): Video {
  return {
    id: card.bvid || String(card.aid),
    title: card.title,
    cover: card.cover,
    views: formatCount(card.play),
    date: card.publishDate || '',
    duration: formatDuration(card.duration),
    bvid: card.bvid,
  };
}

const DarkProfile: React.FC<DarkProfileProps> = ({
  profile,
  relation,
  isFollowing: propIsFollowing,
  isMutual: propIsMutual,
  followPending = false,
  pinnedVideo,
  recentVideos,
  masterpieceVideos,
  loading = false,
  error = null,
  isLive = false,
  spaceNotice = '',
  articles = [],
  articleLists = [],
  favFolders = [],
  coinVideos = [],
  likeVideos = [],
  collections = [],
  spaceSettings = null,
  activeTab: propActiveTab = '主页',
  onPressVideo,
  onPressFollow,
  onPressMessage,
  onTabChange,
  onBack,
  onRefresh,
  isNarrow = false,
}) => {
  const [activeTab, setActiveTab] = useState(propActiveTab || '主页');
  const [selectedDynamic, setSelectedDynamic] = useState<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const outerScrollRef = useRef<ScrollView>(null);
  const dynamicScreenRef = useRef<DynamicScreenRef>(null);
  const BANNER_HEIGHT = 160;

  // 当外部activeTab变化时同步内部状态
  React.useEffect(() => {
    if (propActiveTab && propActiveTab !== activeTab) {
      setActiveTab(propActiveTab);
    }
  }, [propActiveTab]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  // 视频卡片渲染
  const renderVideoItem = ({ item }: { item: Video }) => (
    <TouchableOpacity
      style={styles.videoCardGrid}
      activeOpacity={0.8}
      onPress={() => {
        const video = recentVideos.find(v => v.bvid === item.bvid);
        if (video) onPressVideo?.(video);
      }}
    >
      <View style={styles.videoCoverWrapper}>
        {item.cover ? (
          <SmartImage uri={item.cover} variant="cover" style={styles.fullImg} />
        ) : (
          <View style={[styles.fullImg, styles.coverPlaceholder]}>
            <MaterialCommunityIcons name="video-off" size={32} color={DARK_COLORS.textMuted} />
          </View>
        )}
        {item.date && (
          <View style={styles.dateTag}>
            <Text style={styles.tagText}>{item.date}</Text>
          </View>
        )}
        {item.duration && (
          <View style={styles.durationTag}>
            <Text style={styles.tagText}>{item.duration}</Text>
          </View>
        )}
      </View>
      <Text numberOfLines={2} style={styles.videoTitleGrid}>{item.title}</Text>
      <View style={styles.videoMetaRow}>
        <Text style={styles.metaText}>{item.date}</Text>
        <Text style={styles.metaText}>{item.views} 播放</Text>
      </View>
    </TouchableOpacity>
  );

  // 加载状态
  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={DARK_COLORS.primary} />
          <Text style={styles.loadingText}>加载中…</Text>
        </View>
      </View>
    );
  }

  // 错误状态
  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </View>
    );
  }

  const displayVideos = recentVideos.slice(0, 12).map(toVideo);
  const displayMasterpieces = masterpieceVideos.slice(0, 3);

  const userName = profile?.name || `UID ${profile?.mid || ''}`;
  const uidText = `UID: ${profile?.mid || ''}${profile?.level ? ` | LV${profile.level}` : ''}`;
  const signText = profile?.sign || '';
  const fans = formatCount(relation?.follower);
  const following = formatCount(relation?.following);
  const totalLikes = relation?.likes ? formatCount(relation.likes) : '-';
  const isFollowing = !!propIsFollowing;
  const isMutual = !!propIsMutual;

  const renderFollowButton = useCallback(
    (variant: 'default' | 'narrow' = 'default') => {
      const btnStyle = [
        styles.followBtn,
        variant === 'narrow' && styles.followBtnNarrow,
        isFollowing && styles.followBtnFollowing,
        followPending && styles.followBtnDisabled,
      ];
      const textStyle = [styles.followBtnText, isFollowing && styles.followBtnTextFollowing];
      const spinnerColor = isFollowing ? DARK_COLORS.textMain : '#FFF';
      const label = isFollowing ? (isMutual ? '互相关注' : '已关注') : '+ 关注';

      return (
        <Pressable
          style={btnStyle}
          onPress={onPressFollow}
          disabled={followPending}
        >
          {followPending ? (
            <ActivityIndicator size="small" color={spinnerColor} />
          ) : (
            <Text style={textStyle}>{label}</Text>
          )}
        </Pressable>
      );
    },
    [followPending, isFollowing, isMutual, onPressFollow]
  );

  return (
    <View style={styles.container}>
      {/* --- 左侧栏：个人核心 (25%) --- */}
      {!isNarrow && (
        <View style={styles.leftCol}>
          <View style={styles.glassCard}>
            {/* 个人信息区 */}
            <View style={styles.profileHeader}>
              <View style={styles.avatarWrapper}>
                {profile?.face ? (
                  <SmartImage uri={profile.face} variant="cover" style={styles.avatarImg}
                  />
                ) : (
                  <View style={[styles.avatarImg, styles.avatarPlaceholder]}>
                    <MaterialCommunityIcons name="account" size={50} color={DARK_COLORS.textMuted} />
                  </View>
                )}
                {isLive && (
                  <View style={styles.liveBadge}>
                    <Text style={styles.liveText}>直播中</Text>
                  </View>
                )}
              </View>
              <Text style={styles.userName}>
                {userName} {profile?.officialTitle && (
                  <MaterialCommunityIcons name="check-decagram" size={14} color={DARK_COLORS.textSec} />
                )}
              </Text>
              <Text style={styles.uidText}>{uidText}</Text>

              {profile?.officialTitle && (
                <View style={styles.badgeRow}>
                  <View style={styles.verifyBadge}>
                    <Text style={styles.verifyText}>{profile.officialTitle}</Text>
                  </View>
                </View>
              )}

              {signText ? (
                <Text style={styles.signText}>{signText}</Text>
              ) : (
                <Text style={styles.signText}>这个用户很懒，什么都没留下~</Text>
              )}
            </View>

            {/* 数据大盘 */}
            <View style={styles.statsBar}>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{fans}</Text>
                <Text style={styles.statLab}>粉丝</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{following}</Text>
                <Text style={styles.statLab}>关注</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{totalLikes}</Text>
                <Text style={styles.statLab}>获赞</Text>
              </View>
            </View>

            {/* 操作按钮 */}
            <View style={styles.actionRow}>
              {renderFollowButton('default')}
              <Pressable style={styles.msgBtn} onPress={onPressMessage}>
                <MaterialCommunityIcons name="email-outline" size={20} color={DARK_COLORS.textMain} />
              </Pressable>
            </View>

            {/* 空间公告 */}
            {spaceNotice ? (
              <View style={styles.spaceNotice}>
                <Text style={styles.noticeHeader}>空间公告</Text>
                <Text style={styles.noticeBody}>{spaceNotice}</Text>
              </View>
            ) : null}
          </View>
        </View>
      )}

      {/* --- 中间栏：内容流 (50%) --- */}
      <View style={[styles.middleCol, isNarrow && styles.middleColNarrow]}>
        <View style={styles.middleContainer}>

          {/* A. 背景层：Banner - 绝对定位 */}
          <Animated.View style={[
            styles.bannerWrapper,
            {
              opacity: scrollY.interpolate({
                inputRange: [0, BANNER_HEIGHT - 50],
                outputRange: [1, 0],
                extrapolate: 'clamp',
              }),
              transform: [{
                scale: scrollY.interpolate({
                  inputRange: [-100, 0],
                  outputRange: [1.2, 1],
                  extrapolate: 'clamp',
                }),
              }],
            }
          ]}>
            {profile?.topPhoto ? (
              <SmartImage uri={profile.topPhoto} variant="cover" style={styles.bannerImg} />
            ) : (
              <View style={styles.bannerPlaceholder}>
                <Text style={styles.bannerText}>BILIBILI PAD SPACE</Text>
              </View>
            )}
            {/* 渐变遮罩 */}
            <View style={styles.bannerGradientOverlay} />
          </Animated.View>

          {/* B. 滚动层 */}
          <Animated.ScrollView
            ref={outerScrollRef}
            showsVerticalScrollIndicator={false}
            stickyHeaderIndices={isNarrow ? [2] : [1]}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: true }
            )}
            scrollEventThrottle={16}
          >
            {/* 第一部分：透明占位 + Banner */}
            <View style={{ height: BANNER_HEIGHT - 20 }} />

            {/* 窄屏：补一个顶部个人信息卡片（否则没有关注入口） */}
            {isNarrow && (
              <View style={styles.narrowProfileCard}>
                <View style={styles.narrowHeaderRow}>
                  <View style={styles.narrowAvatarWrapper}>
                    {profile?.face ? (
                      <SmartImage uri={profile.face} variant="cover" style={styles.narrowAvatarImg} />
                    ) : (
                      <View style={[styles.narrowAvatarImg, styles.avatarPlaceholder]}>
                        <MaterialCommunityIcons name="account" size={28} color={DARK_COLORS.textMuted} />
                      </View>
                    )}
                  </View>
                  <View style={styles.narrowNameCol}>
                    <Text style={styles.narrowUserName} numberOfLines={1}>
                      {userName}
                    </Text>
                    <Text style={styles.narrowUidText} numberOfLines={1}>
                      {uidText}
                    </Text>
                  </View>
                  {renderFollowButton('narrow')}
                </View>

                <View style={styles.narrowStatsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statNum}>{fans}</Text>
                    <Text style={styles.statLab}>粉丝</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statNum}>{following}</Text>
                    <Text style={styles.statLab}>关注</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statNum}>{totalLikes}</Text>
                    <Text style={styles.statLab}>获赞</Text>
                  </View>
                </View>

                {signText ? (
                  <Text style={styles.narrowSignText} numberOfLines={2}>
                    {signText}
                  </Text>
                ) : (
                  <Text style={styles.narrowSignText} numberOfLines={2}>
                    这个用户很懒，什么都没留下~
                  </Text>
                )}
              </View>
            )}

            {/* 第二部分：TabBar (自然吸顶) */}
            <View style={styles.stickyHeaderContainer}>
              <View style={styles.tabBarCard}>
                {['主页', '动态'].map(t => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => handleTabChange(t)}
                    style={[styles.tabItem, activeTab === t && styles.tabActive]}
                  >
                    <Text style={[styles.tabItemText, activeTab === t && styles.tabActiveText]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 第三部分：内容主体 */}
            <View style={styles.drawerContent}>
              {/* 主页Tab - 使用display控制显示隐藏 */}
              <View style={activeTab !== '主页' && styles.hiddenTab}>
                {/* 置顶视频 */}
                {pinnedVideo && (
                  <View style={styles.midHeaderInner}>
                    <Text style={styles.midSectionTitle}>置顶内容</Text>
                    <TouchableOpacity
                      style={styles.pinnedCard}
                      onPress={() => onPressVideo?.(pinnedVideo)}
                    >
                      {pinnedVideo.cover ? (
                        <SmartImage uri={pinnedVideo.cover} variant="cover" style={styles.pinnedCover} />
                      ) : (
                        <View style={[styles.pinnedCover, styles.coverPlaceholder]}>
                          <MaterialCommunityIcons name="video-off" size={40} color={DARK_COLORS.textMuted} />
                        </View>
                      )}
                      <View style={styles.pinnedInfo}>
                        <Text style={styles.pinnedTitle} numberOfLines={1}>{pinnedVideo.title}</Text>
                        <Text style={styles.pinnedDesc} numberOfLines={2}>{pinnedVideo.upName || ''}</Text>
                        <View style={styles.pinnedStats}>
                          <MaterialCommunityIcons name="play" size={10} color={DARK_COLORS.textMuted} />
                          <Text style={styles.metaText}>{formatCount(pinnedVideo.play)}</Text>
                          <MaterialCommunityIcons name="message-text-outline" size={10} color={DARK_COLORS.textMuted} style={{ marginLeft: 8 }} />
                          <Text style={styles.metaText}>{formatCount(pinnedVideo.danmaku)}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  </View>
                )}

                {/* 最新视频 - 搜索结果风格 */}
                {displayVideos.length > 0 && (
                  <View style={styles.latestVideoSection}>
                    <Text style={styles.midSectionTitle}>最新视频</Text>
                    <TouchableOpacity
                      style={styles.latestVideoCard}
                      activeOpacity={0.8}
                      onPress={() => {
                        const video = recentVideos.find(v => v.bvid === displayVideos[0].bvid);
                        if (video) onPressVideo?.(video);
                      }}
                    >
                      <View style={styles.latestThumbBox}>
                        {displayVideos[0].cover ? (
                          <SmartImage uri={displayVideos[0].cover} variant="cover" style={styles.fullImg} />
                        ) : (
                          <View style={[styles.fullImg, styles.coverPlaceholder]}>
                            <MaterialCommunityIcons name="video-off" size={40} color={DARK_COLORS.textMuted} />
                          </View>
                        )}
                        {displayVideos[0].duration && (
                          <View style={styles.latestDurationBadge}>
                            <Text style={styles.latestDurationText}>{displayVideos[0].duration}</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.latestInfoCol}>
                        <Text style={styles.latestTitle} numberOfLines={2}>{displayVideos[0].title}</Text>
                        <Text style={styles.latestMeta} numberOfLines={1}>
                          {displayVideos[0].views} 播放 · {displayVideos[0].date}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                )}

                {/* 最近视频标题 */}
                {displayVideos.length > 1 && (
                  <Text style={[styles.midSectionTitle, { marginHorizontal: 25, marginTop: 25 }]}>最近视频</Text>
                )}

                {/* 视频网格 - 跳过第一个 */}
                <View style={styles.videoGrid}>
                  {displayVideos.slice(1).map(item => (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.videoCardGrid}
                      activeOpacity={0.8}
                      onPress={() => {
                        const video = recentVideos.find(v => v.bvid === item.bvid);
                        if (video) onPressVideo?.(video);
                      }}
                    >
                      <View style={styles.videoCoverWrapper}>
                        {item.cover ? (
                          <SmartImage uri={item.cover} variant="cover" style={styles.fullImg} />
                        ) : (
                          <View style={[styles.fullImg, styles.coverPlaceholder]}>
                            <MaterialCommunityIcons name="video-off" size={32} color={DARK_COLORS.textMuted} />
                          </View>
                        )}
                        {item.duration && (
                          <View style={styles.durationTag}>
                            <Text style={styles.tagText}>{item.duration}</Text>
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={2} style={styles.videoTitleGrid}>{item.title}</Text>
                      <View style={styles.videoMetaRow}>
                        <Text style={styles.metaText}>{item.date}</Text>
                        <Text style={styles.metaText}>{item.views} 播放</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* 动态Tab - 使用display控制显示隐藏 */}
              <View style={activeTab !== '动态' && styles.hiddenTab}>
                <DynamicScreen ref={dynamicScreenRef} onSelectDynamic={setSelectedDynamic} />
              </View>
            </View>
          </Animated.ScrollView>
        </View>
      </View>

      {/* 动态详情页 - 顶层渲染 */}
      {selectedDynamic && (
        <DynamicDetail
          item={selectedDynamic}
          onClose={() => setSelectedDynamic(null)}
        />
      )}

      {/* --- 右侧栏：辅助信息 (25%) --- */}
      {!isNarrow && (
        <View style={styles.rightCol}>
          {/* 代表作卡片 */}
          <View style={[styles.glassCard, { marginBottom: 15 }]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="trophy" size={16} color={DARK_COLORS.textMain} />
              <Text style={styles.cardHeaderText}>代表作</Text>
            </View>
            <View style={styles.masterList}>
              {displayMasterpieces.length > 0 ? (
                displayMasterpieces.map((v, i) => (
                  <TouchableOpacity
                    key={v.bvid || String(v.aid)}
                    style={styles.miniVideoRow}
                    onPress={() => onPressVideo?.(v)}
                  >
                    {v.cover ? (
                      <SmartImage uri={v.cover} variant="cover" style={styles.miniCover}
                      />
                    ) : (
                      <View style={[styles.miniCover, styles.coverPlaceholder]}>
                        <MaterialCommunityIcons name="video-off" size={20} color={DARK_COLORS.textMuted} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={2} style={styles.miniTitle}>{v.title}</Text>
                      <Text style={styles.miniMeta}>播放量 {formatCount(v.play)}+</Text>
                    </View>
                  </TouchableOpacity>
                ))
              ) : (
                <Text style={styles.emptyText}>暂无代表作</Text>
              )}
            </View>
          </View>

          {/* 合集卡片 */}
          <View style={[styles.glassCard, { flex: 1 }]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="folder-multiple" size={16} color={DARK_COLORS.textMain} />
              <Text style={styles.cardHeaderText}>频道合集</Text>
              <Text style={styles.cardCount}>{collections.length}</Text>
            </View>
            <ScrollView style={styles.rightScroll} showsVerticalScrollIndicator={false}>
              {collections.length > 0 ? (
                collections.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={styles.collectionRow}
                    onPress={() => {
                      // TODO: 导航到合集详情页
                      console.log('Collection pressed:', c.id, c.title);
                    }}
                  >
                    {c.cover ? (
                      <SmartImage uri={c.cover} variant="cover" style={styles.collectionCover} />
                    ) : (
                      <View style={[styles.collectionCover, styles.coverPlaceholder]}>
                        <MaterialCommunityIcons name="folder-multiple" size={20} color={DARK_COLORS.textMuted} />
                      </View>
                    )}
                    <View style={styles.collectionInfo}>
                      <Text style={styles.collectionTitle} numberOfLines={1}>{c.title}</Text>
                      <Text style={styles.collectionMeta}>{c.epCount} 话 · {formatCount(c.stat.view)} 播放</Text>
                    </View>
                  </TouchableOpacity>
                ))
              ) : (
                <Text style={styles.emptyText}>暂无合集数据</Text>
              )}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: DARK_COLORS.bgMain,
    padding: 12,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: DARK_COLORS.textSec,
    fontSize: 14,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: colors.danger || '#ff4444',
    fontSize: 14,
    fontWeight: '600',
  },
  glassCard: {
    backgroundColor: DARK_COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: DARK_COLORS.border,
  },
  fullImg: { width: '100%', height: '100%' },
  coverPlaceholder: {
    backgroundColor: DARK_COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // --- 左栏 ---
  leftCol: { flex: 2.5, marginRight: 12 },
  profileHeader: { alignItems: 'center', paddingTop: 40, paddingBottom: 20 },
  avatarWrapper: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: DARK_COLORS.card,
    padding: 3,
  },
  avatarImg: { width: '100%', height: '100%', borderRadius: 50 },
  avatarPlaceholder: {
    backgroundColor: DARK_COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveBadge: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    backgroundColor: DARK_COLORS.primary,
    paddingVertical: 2,
    alignItems: 'center',
    borderRadius: 10,
  },
  liveText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  userName: { fontSize: 18, fontWeight: 'bold', marginTop: 15, color: DARK_COLORS.textMain },
  uidText: { fontSize: 11, color: DARK_COLORS.textMuted, marginTop: 5 },
  badgeRow: { flexDirection: 'row', marginTop: 12, gap: 6 },
  verifyBadge: {
    backgroundColor: DARK_COLORS.card,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verifyText: { color: DARK_COLORS.textSec, fontSize: 10 },
  signText: {
    fontSize: 13,
    color: DARK_COLORS.textSec,
    textAlign: 'center',
    marginTop: 20,
    paddingHorizontal: 25,
    lineHeight: 20,
  },
  statsBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: DARK_COLORS.border,
    paddingVertical: 20,
    marginVertical: 10,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 16, fontWeight: 'bold', color: DARK_COLORS.textMain },
  statLab: { fontSize: 10, color: DARK_COLORS.textMuted, marginTop: 4 },
  actionRow: { padding: 20, flexDirection: 'row', gap: 10 },
  followBtn: {
    flex: 1,
    backgroundColor: DARK_COLORS.primary,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
  followBtnFollowing: {
    backgroundColor: DARK_COLORS.card,
    borderWidth: 1,
    borderColor: DARK_COLORS.border,
  },
  followBtnTextFollowing: { color: DARK_COLORS.textMain },
  followBtnDisabled: { opacity: 0.6 },
  followBtnNarrow: {
    flex: 0,
    width: 108,
    height: 36,
    borderRadius: 12,
  },
  msgBtn: {
    width: 46,
    height: 46,
    backgroundColor: DARK_COLORS.card,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: DARK_COLORS.border,
  },
  spaceNotice: { padding: 20 },
  noticeHeader: { color: DARK_COLORS.textMain, fontSize: 14, fontWeight: 'bold', marginBottom: 8 },
  noticeBody: { color: DARK_COLORS.textSec, fontSize: 12, lineHeight: 18 },

  // --- 中栏 ---
  middleCol: { flex: 5, marginRight: 12 },
  middleColNarrow: { marginRight: 0 },
  middleContainer: {
    flex: 1,
    backgroundColor: DARK_COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  narrowProfileCard: {
    marginHorizontal: 14,
    marginBottom: 12,
    backgroundColor: DARK_COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: DARK_COLORS.border,
    overflow: 'hidden',
  },
  narrowHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  narrowAvatarWrapper: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: DARK_COLORS.card,
    padding: 2,
  },
  narrowAvatarImg: { width: '100%', height: '100%', borderRadius: 27 },
  narrowNameCol: { flex: 1, minWidth: 0 },
  narrowUserName: { fontSize: 16, fontWeight: 'bold', color: DARK_COLORS.textMain },
  narrowUidText: { fontSize: 11, color: DARK_COLORS.textMuted, marginTop: 3 },
  narrowStatsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: DARK_COLORS.border,
    paddingVertical: 12,
  },
  narrowSignText: {
    fontSize: 12,
    color: DARK_COLORS.textSec,
    paddingHorizontal: 14,
    paddingBottom: 12,
    lineHeight: 18,
  },
  bannerWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
    zIndex: 0,
  },
  bannerImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  bannerGradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: DARK_COLORS.surface,
  },
  bannerPlaceholder: {
    height: 160,
    backgroundColor: DARK_COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerText: {
    color: '#FFF',
    fontSize: 28,
    fontWeight: 'bold',
    letterSpacing: 4,
    opacity: 0.2,
  },
  contentDrawer: {
    backgroundColor: DARK_COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    minHeight: 500,
  },
  contentArea: {
    backgroundColor: DARK_COLORS.surface,
    paddingBottom: 40,
  },
  videoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
  },
  stickyHeaderContainer: {
    backgroundColor: 'transparent',
  },
  tabBarCard: {
    flexDirection: 'row',
    backgroundColor: DARK_COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: DARK_COLORS.border,
    height: 54,
    alignItems: 'center',
  },
  tabItem: {
    paddingHorizontal: 15,
    height: '100%',
    justifyContent: 'center',
    marginRight: 10,
  },
  tabItemText: {
    color: DARK_COLORS.textSec,
    fontSize: 15,
  },
  tabActive: {
    borderBottomWidth: 3,
    borderBottomColor: DARK_COLORS.primary,
  },
  tabActiveText: {
    color: DARK_COLORS.primary,
    fontWeight: 'bold',
  },
  drawerContent: {
    backgroundColor: DARK_COLORS.surface,
    minHeight: 800,
  },
  hiddenTab: {
    display: 'none',
  },
  // 最新视频卡片 (搜索结果风格)
  latestVideoSection: {
    padding: 25,
    paddingBottom: 0,
  },
  latestVideoCard: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 8,
    gap: 16,
    backgroundColor: DARK_COLORS.card,
    borderWidth: 1,
    borderColor: DARK_COLORS.border,
  },
  latestThumbBox: {
    width: 280,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    backgroundColor: '#202020',
    overflow: 'hidden',
  },
  latestDurationBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  latestDurationText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#fff',
  },
  latestInfoCol: {
    flex: 1,
    paddingTop: 4,
    paddingRight: 8,
    justifyContent: 'center',
  },
  latestTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    lineHeight: 24,
    color: DARK_COLORS.textMain,
  },
  latestMeta: {
    fontSize: 13,
    color: DARK_COLORS.textSec,
  },
  midHeaderInner: { padding: 25 },
  midSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: DARK_COLORS.textMain,
    marginBottom: 15,
  },
  pinnedCard: {
    flexDirection: 'row',
    backgroundColor: DARK_COLORS.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: DARK_COLORS.border,
  },
  pinnedCover: { width: 180, height: 100, borderRadius: 10 },
  pinnedInfo: { flex: 1, marginLeft: 18, justifyContent: 'space-between' },
  pinnedTitle: { fontSize: 15, fontWeight: 'bold', color: DARK_COLORS.textMain },
  pinnedDesc: { fontSize: 12, color: DARK_COLORS.textSec, lineHeight: 18 },
  videoCardGrid: { width: '50%', padding: 12 },
  videoCoverWrapper: {
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: DARK_COLORS.card,
  },
  dateTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 5,
    borderRadius: 4,
  },
  durationTag: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 5,
    borderRadius: 4,
  },
  tagText: { color: '#FFF', fontSize: 10 },
  videoTitleGrid: {
    fontSize: 14,
    fontWeight: '500',
    color: DARK_COLORS.textMain,
    marginTop: 10,
    lineHeight: 20,
  },
  videoMetaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  metaText: { fontSize: 11, color: DARK_COLORS.textMuted },

  // --- 右栏 ---
  rightCol: { flex: 2.5 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: DARK_COLORS.border,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  cardHeaderText: { fontSize: 14, fontWeight: 'bold', color: DARK_COLORS.textMain },
  cardCount: { fontSize: 12, color: DARK_COLORS.textMuted, marginLeft: 'auto' },
  rightScroll: { flex: 1, padding: 18 },
  masterList: { padding: 18 },
  miniVideoRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  miniCover: { width: 88, height: 50, borderRadius: 8, backgroundColor: DARK_COLORS.card },
  miniTitle: { fontSize: 12, fontWeight: 'bold', color: DARK_COLORS.textMain, lineHeight: 16 },
  miniMeta: { fontSize: 10, color: DARK_COLORS.textMuted, marginTop: 5 },
  pinnedStats: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  emptyText: { color: DARK_COLORS.textSec, fontSize: 12, marginTop: 8 },
  // 合集相关样式
  collectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  collectionCover: { width: 80, height: 45, borderRadius: 8, backgroundColor: DARK_COLORS.card },
  collectionInfo: { flex: 1 },
  collectionTitle: { fontSize: 13, fontWeight: 'bold', color: DARK_COLORS.textMain },
  collectionMeta: { fontSize: 11, color: DARK_COLORS.textMuted, marginTop: 4 },
});

export default DarkProfile;

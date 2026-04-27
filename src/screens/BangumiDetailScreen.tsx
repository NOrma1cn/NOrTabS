import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Pressable,
  ActivityIndicator,
  Animated,
  useWindowDimensions,
  ImageBackground,
  Modal,
} from 'react-native';
import SmartImage from '@components/SmartImage';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MaterialCommunityIcons, Ionicons, Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/RootNavigator';
import type { VideoCard } from '../types/video';
import { getBangumiDetail, type BangumiDetail, type BangumiEpisode, type BangumiSection } from '../api/bilibili';
import { useReducedMotionFlag } from '../utils/motion';
import { useGlobalPlayerActions } from '../context/GlobalPlayerContext';

type BangumiDetailRouteProp = RouteProp<RootStackParamList, 'BangumiDetail'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

export default function BangumiDetailScreen() {
  const route = useRoute<BangumiDetailRouteProp>();
  const navigation = useNavigation<Navigation>();
  const { openVideo } = useGlobalPlayerActions();
  const { width, height } = useWindowDimensions();
  const { season_id, ep_id } = route.params;
  const reduceMotion = useReducedMotionFlag();

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<BangumiDetail | null>(null);
  const [selectedSection, setSelectedSection] = useState<number>(0);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const isWide = width > 900;

  useEffect(() => {
    loadBangumiInfo();
  }, [season_id, ep_id, reduceMotion]);

  const loadBangumiInfo = async () => {
    setLoading(true);
    try {
      const data = await getBangumiDetail({ season_id, ep_id });
      setInfo(data);
      // 加载完成后淡入动画
      if (reduceMotion) {
        fadeAnim.setValue(1);
      } else {
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }).start();
      }
    } catch (e) {
      console.warn('Failed to load bangumi info:', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePlayEpisode = (episode: BangumiEpisode) => {
    const videoCard: VideoCard = {
      aid: episode.aid,
      bvid: episode.bvid,
      title: `${info?.title || '番剧'} - ${episode.title}${episode.long_title ? ' ' + episode.long_title : ''}`,
      cover: episode.cover || info?.cover || '',
      upName: info?.up_info?.uname || '哔哩哔哩番剧',
      play: info?.stat.views || 0,
      danmaku: info?.stat.danmakus || 0,
      duration: episode.duration,
      tag: '番剧',
    };
    openVideo(videoCard);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

  if (!info) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="sad-outline" size={48} color={colors.textSecondary} />
        <Text style={styles.errorText}>加载失败</Text>
        <Pressable style={styles.retryButton} onPress={loadBangumiInfo}>
          <Text style={styles.retryText}>重试</Text>
        </Pressable>
      </View>
    );
  }

  // 获取当前要显示的剧集列表
  const currentEpisodes = selectedSection === 0
    ? info.episodes
    : info.section?.[selectedSection - 1]?.episodes || [];

  const sectionTabs = [
    { id: 0, title: `正片 (${info.episodes.length})` },
    ...(info.section?.map((sec, idx) => ({
      id: idx + 1,
      title: sec.title,
    })) || []),
  ];

  return (
    <View style={styles.container}>
      {/* 模糊背景 */}
      <ImageBackground
        source={{ uri: info.cover }}
        style={StyleSheet.absoluteFill}
        blurRadius={50}
      >
        <LinearGradient
          colors={['rgba(5,6,8,0.7)', 'rgba(5,6,8,0.95)', colors.background]}
          style={StyleSheet.absoluteFill}
        />
      </ImageBackground>

      <Animated.View style={[styles.mainLayout, { opacity: fadeAnim }, isWide && styles.mainLayoutWide]}>
        {/* 左侧：封面和基础信息（卡片内滚动） */}
        <View style={[styles.leftPanel, isWide && styles.leftPanelWide]}>
          {/* 封面 */}
          <View style={styles.coverWrapper}>
            <SmartImage uri={info.cover} variant="cover" style={styles.cover} />
            {info.rating && (
              <View style={styles.ratingBadge}>
                <MaterialCommunityIcons name="star" size={14} color="#FFD700" />
                <Text style={styles.ratingBadgeText}>{info.rating.score.toFixed(1)}</Text>
              </View>
            )}
            {/* 播放按钮覆盖 */}
            <Pressable
              style={styles.playOverlay}
              onPress={() => info.episodes[0] && handlePlayEpisode(info.episodes[0])}
            >
              <View style={styles.playButton}>
                <Ionicons name="play" size={32} color="#fff" />
              </View>
              <Text style={styles.playText}>立即播放</Text>
            </Pressable>
          </View>

          {/* 元数据滚动区域 */}
          <ScrollView
            style={styles.metaScrollView}
            contentContainerStyle={styles.metaScrollContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {/* 标题区域 */}
            <View style={styles.titleSection}>
              <Text style={styles.title} numberOfLines={2}>{info.title}</Text>
              {info.subtitle && (
                <Text style={styles.subtitle} numberOfLines={1}>{info.subtitle}</Text>
              )}
            </View>

            {/* 元信息 */}
            <View style={styles.metaSection}>
              <View style={styles.metaRow}>
                {info.areas.length > 0 && (
                  <View style={styles.metaItem}>
                    <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.metaText}>{info.areas.map(a => a.name).join(' · ')}</Text>
                  </View>
                )}
                {info.publish.pub_time_show && (
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.metaText}>{info.publish.pub_time_show}</Text>
                  </View>
                )}
              </View>
              {info.publish.is_finish === 1 && (
                <View style={styles.finishBadge}>
                  <Text style={styles.finishText}>已完结</Text>
                </View>
              )}
            </View>

            {/* 标签 */}
            {info.styles.length > 0 && (
              <View style={styles.tagsRow}>
                {info.styles.map((style) => (
                  <View key={style.id} style={styles.tag}>
                    <Text style={styles.tagText}>{style.name}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* 评分详情 */}
            {info.rating && (
              <View style={styles.ratingSection}>
                <View style={styles.ratingMain}>
                  <Text style={styles.ratingScore}>{info.rating.score.toFixed(1)}</Text>
                  <View style={styles.ratingStars}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <MaterialCommunityIcons
                        key={i}
                        name={i <= Math.round(info.rating!.score / 2) ? 'star' : 'star-outline'}
                        size={16}
                        color="#FFD700"
                      />
                    ))}
                  </View>
                  <Text style={styles.ratingCount}>{formatNumber(info.rating.count)} 人评分</Text>
                </View>
              </View>
            )}

            {/* 统计数据 */}
            {info.stat && (
              <View style={styles.statsGrid}>
                <View style={styles.statItem}>
                  <Ionicons name="play-circle-outline" size={20} color={colors.accent} />
                  <Text style={styles.statValue}>{formatNumber(info.stat.views)}</Text>
                  <Text style={styles.statLabel}>播放</Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="chatbubble-outline" size={18} color={colors.accent} />
                  <Text style={styles.statValue}>{formatNumber(info.stat.danmakus)}</Text>
                  <Text style={styles.statLabel}>弹幕</Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="heart-outline" size={18} color={colors.accent} />
                  <Text style={styles.statValue}>{formatNumber(info.stat.favorites)}</Text>
                  <Text style={styles.statLabel}>追番</Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="thumbs-up-outline" size={18} color={colors.accent} />
                  <Text style={styles.statValue}>{formatNumber(info.stat.likes)}</Text>
                  <Text style={styles.statLabel}>点赞</Text>
                </View>
              </View>
            )}

            {/* 简介 */}
            {info.evaluate && (
              <View style={styles.descSection}>
                <Text style={styles.sectionTitle}>简介</Text>
                <Text style={styles.descText}>{info.evaluate}</Text>
              </View>
            )}

            {/* 制作信息 */}
            {(info.staff || info.actors) && (
              <View style={styles.creditsSection}>
                {info.staff && (
                  <View style={styles.creditItem}>
                    <Text style={styles.creditLabel}>制作</Text>
                    <Text style={styles.creditText}>{info.staff}</Text>
                  </View>
                )}
                {info.actors && (
                  <View style={styles.creditItem}>
                    <Text style={styles.creditLabel}>声优</Text>
                    <Text style={styles.creditText}>{info.actors}</Text>
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>

        {/* 右侧：选集和系列 */}
        <View style={[styles.rightPanel, isWide && styles.rightPanelWide]}>
          {/* 选集区块标签 */}
          {sectionTabs.length > 1 && (
            <View style={styles.sectionTabsWrapper}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sectionTabsContent}
              >
                {sectionTabs.map((tab) => (
                <Pressable
                  key={tab.id}
                  style={[
                    styles.sectionTab,
                    selectedSection === tab.id && styles.sectionTabActive,
                  ]}
                  onPress={() => setSelectedSection(tab.id)}
                >
                  <Text
                    style={[
                      styles.sectionTabText,
                      selectedSection === tab.id && styles.sectionTabTextActive,
                    ]}
                  >
                    {tab.title}
                  </Text>
                </Pressable>
              ))}
              </ScrollView>
            </View>
          )}

          {/* 选集卡片 - 限制三行高度 */}
          <View style={styles.episodesCard}>
            <Text style={styles.sectionTitle}>
              {selectedSection === 0 ? '选集' : info.section?.[selectedSection - 1]?.title || '选集'}
            </Text>
            <ScrollView
              style={styles.episodesScrollView}
              contentContainerStyle={styles.episodesScrollContent}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
            >
              <View style={styles.episodesGrid}>
                {currentEpisodes.map((ep) => (
                  <Pressable
                    key={ep.id}
                    style={({ pressed }) => [
                      styles.episodeCard,
                      pressed && styles.episodeCardPressed,
                    ]}
                    onPress={() => handlePlayEpisode(ep)}
                  >
                    {ep.cover && (
                      <SmartImage uri={ep.cover} variant="cover" style={styles.episodeCover} />
                    )}
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.8)']}
                      style={styles.episodeGradient}
                    />
                    <View style={styles.episodeInfo}>
                      <Text style={styles.episodeIndex}>{ep.title}</Text>
                      {ep.long_title && (
                        <Text style={styles.episodeTitle} numberOfLines={1}>
                          {ep.long_title}
                        </Text>
                      )}
                    </View>
                    {ep.badge && (
                      <View style={[styles.episodeBadge, ep.badge_info?.bg_color && { backgroundColor: ep.badge_info.bg_color }]}>
                        <Text style={styles.episodeBadgeText}>{ep.badge}</Text>
                      </View>
                    )}
                    <View style={styles.episodePlayIcon}>
                      <Ionicons name="play-circle" size={28} color="rgba(255,255,255,0.9)" />
                    </View>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* 系列卡片 - 独立区域 */}
          {info.seasons.length > 1 && (
            <View style={styles.seasonsCard}>
              <Text style={styles.sectionTitle}>系列作品</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.seasonsScroll}
              >
                {info.seasons.map((season) => (
                  <Pressable
                    key={season.season_id}
                    style={({ pressed }) => [
                      styles.seasonCard,
                      pressed && styles.seasonCardPressed,
                      season.season_id === info.season_id && styles.seasonCardActive,
                    ]}
                    onPress={() => {
                      if (season.season_id !== info.season_id) {
                        navigation.replace('BangumiDetail', { season_id: season.season_id });
                      }
                    }}
                  >
                    <SmartImage uri={season.cover} variant="cover" style={styles.seasonCover} />
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.9)']}
                      style={styles.seasonGradient}
                    />
                    <View style={styles.seasonInfo}>
                      <Text style={styles.seasonTitle} numberOfLines={2}>
                        {season.season_title}
                      </Text>
                      {season.new_ep && (
                        <Text style={styles.seasonEp}>{season.new_ep.index_show}</Text>
                      )}
                    </View>
                    {season.season_id === info.season_id && (
                      <View style={styles.currentBadge}>
                        <Text style={styles.currentBadgeText}>当前</Text>
                      </View>
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

function formatNumber(num: number): string {
  if (num >= 100000000) return (num / 100000000).toFixed(1) + '亿';
  if (num >= 10000) return (num / 10000).toFixed(1) + '万';
  return String(num);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    gap: 16,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 16,
    color: colors.textSecondary,
    marginTop: 12,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: colors.accent,
    borderRadius: 20,
  },
  retryText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  mainLayout: {
    flex: 1,
    flexDirection: 'column',
    gap: 24,
    padding: 20,
  },
  mainLayoutWide: {
    flexDirection: 'row',
    gap: 40,
    padding: 32,
  },
  leftPanel: {
    gap: 16,
  },
  leftPanelWide: {
    width: 320,
    flexShrink: 0,
    height: '100%',
  },
  // 左侧元数据滚动区
  metaScrollView: {
    flex: 1,
  },
  metaScrollContent: {
    gap: 16,
    paddingBottom: 20,
  },
  rightPanel: {
    flex: 1,
    gap: 16,
  },
  rightPanelWide: {
    flex: 1,
    height: '100%',
  },
  // 封面相关
  coverWrapper: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  cover: {
    width: '100%',
    aspectRatio: 3 / 4,
    backgroundColor: colors.surfaceMuted,
  },
  ratingBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  ratingBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFD700',
  },
  playOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  // 标题区域
  titleSection: {
    gap: 6,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  // 元信息
  metaSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  finishBadge: {
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  finishText: {
    fontSize: 12,
    color: '#34C759',
    fontWeight: '600',
  },
  // 标签
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(78, 156, 255, 0.15)',
  },
  tagText: {
    fontSize: 12,
    color: colors.accent,
    fontWeight: '500',
  },
  // 评分区域
  ratingSection: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
  },
  ratingMain: {
    alignItems: 'center',
    gap: 6,
  },
  ratingScore: {
    fontSize: 36,
    fontWeight: '700',
    color: '#FFD700',
  },
  ratingStars: {
    flexDirection: 'row',
    gap: 2,
  },
  ratingCount: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  // 统计数据
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  // 简介
  descSection: {
    gap: 8,
  },
  descText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  // 制作信息
  creditsSection: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  creditItem: {
    gap: 4,
  },
  creditLabel: {
    fontSize: 12,
    color: colors.accent,
    fontWeight: '600',
  },
  creditText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  // 区块标题
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  // 选集标签
  sectionTabsWrapper: {
    flexShrink: 0,
    marginBottom: 8,
  },
  sectionTabsContent: {
    gap: 8,
    paddingRight: 16,
  },
  sectionTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  sectionTabActive: {
    backgroundColor: colors.accent,
  },
  sectionTabText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  sectionTabTextActive: {
    color: '#fff',
  },
  // 选集卡片
  episodesCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    minHeight: 0,
  },
  episodesScrollView: {
    flex: 1,
  },
  episodesScrollContent: {
    paddingBottom: 8,
  },
  episodesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  episodeCard: {
    width: 180,
    height: 110,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    position: 'relative',
  },
  episodeCardPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  episodeCover: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  episodeGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
  },
  episodeInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
  },
  episodeIndex: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  episodeTitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  episodeBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.accent,
  },
  episodeBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  episodePlayIcon: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -14,
    marginLeft: -14,
    opacity: 0,
  },
  // 系列卡片
  seasonsCard: {
    flexShrink: 0,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
  },
  seasonsScroll: {
    gap: 12,
  },
  seasonCard: {
    width: 140,
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    position: 'relative',
  },
  seasonCardPressed: {
    opacity: 0.8,
  },
  seasonCardActive: {
    borderWidth: 2,
    borderColor: colors.accent,
  },
  seasonCover: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  seasonGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
  },
  seasonInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
  },
  seasonTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    lineHeight: 18,
  },
  seasonEp: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  currentBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: colors.accent,
  },
  currentBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
});

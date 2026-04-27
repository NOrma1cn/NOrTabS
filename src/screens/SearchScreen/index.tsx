import React, { useCallback, useMemo, useState } from 'react';
import Reanimated, { 
  FadeInDown,
} from 'react-native-reanimated';
import {
  View,
  StyleSheet,
  Linking,
  Text,
  useWindowDimensions,
  ScrollView,
  Pressable,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { useGlobalPlayerActions } from '../../context/GlobalPlayerContext';
import { VideoCard } from '../../types/video';
import { useSearchHistory } from '../../context/PreloadCacheContext';
import { AnimatedSearchBar } from '../../components/AnimatedSearchBar';
import SmartImage from '../../components/SmartImage';
import { FilterPanel } from './components/FilterPanel';
import { useFilterState } from './hooks/useFilterState';
import { useSearchData } from './hooks/useSearchData';
import { 
  stripHtml, 
  normalizeUrl, 
  extractYear,
  transformArticleCards,
  buildMixedData,
  extractCvId,
  parseScore,
  formatScoreText,
  parseTags,
  parseBadge,
  parseUserLevel,
  parseUserVerified,
  parseBangumiIds,
  parseUserMid,
  parseLiveRoomId,
  type MixedItem,
} from './utils';

// 组件导入
import VideoListItem from '../../components/search/VideoListItem';
import BangumiListItem, { buildBangumiUpdateInfo } from '../../components/search/BangumiListItem';
import MovieListItem from '../../components/search/MovieListItem';
import ArticleListItem from '../../components/search/ArticleListItem';
import UserListItem from '../../components/search/UserListItem';
import LiveListItem from '../../components/search/LiveListItem';
import BangumiCard from '../../components/search/BangumiCard';
import MovieCard from '../../components/search/MovieCard';
import UserCard from '../../components/search/UserCard';
import SearchEmptyState from '../../components/search/SearchEmptyState';
import { formatCount } from '../../utils/searchHelpers';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const LIST_PAD_H = 24;
const LIVE_GRID_GAP = 12;
const LIVE_MIN_CARD_W = 320;
const ENTER_ANIM_LIMIT = 18;

export default function SearchScreen() {
  const navigation = useNavigation<Navigation>();
  const { openVideo } = useGlobalPlayerActions();
  const { searchHistory, clearSearchHistory } = useSearchHistory();
  const [isFocused, setIsFocused] = useState(false);
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const [resultsWidth, setResultsWidth] = useState(0);

  const filterState = useFilterState();
  const {
    activeTab,
    setActiveTab,
    videoOrder,
    videoDuration,
    videoTid,
    userOrder,
    userOrderSort,
    userType,
    liveOrder,
    articleOrder,
    articleCategory,
  } = filterState;

  const searchData = useSearchData({
    activeTab,
    videoOrder,
    videoDuration,
    videoTid,
    userOrder,
    userOrderSort,
    userType,
    liveOrder,
    articleOrder,
    articleCategory,
  });

  const {
    keyword,
    setKeyword,
    searchedKeyword,
    videos,
    bangumiResults,
    ftResults,
    articleResults,
    userResults,
    liveResults,
    topPick,
    loading,
    hotSearchList,
    defaultSearch,
    handleSubmit,
    searchWithKeyword,
    handleLoadMore,
    clearSearch,
    loadingMore,
  } = searchData;

  const showEmpty = !searchedKeyword;

  // 点击 × 时清空搜索并返回空搜索页
  const handleClearAndReset = useCallback(() => {
    setKeyword('');
    clearSearch();
  }, [setKeyword, clearSearch]);

  const liveNumColumns = useMemo(() => {
    const inner = resultsWidth - LIST_PAD_H * 2;
    if (!Number.isFinite(inner) || inner <= 0) return 1;
    const cols = Math.floor((inner + LIVE_GRID_GAP) / (LIVE_MIN_CARD_W + LIVE_GRID_GAP));
    return Math.max(1, Math.min(4, cols));
  }, [resultsWidth]);

  const liveCardWidth = useMemo(() => {
    const inner = resultsWidth - LIST_PAD_H * 2;
    if (!Number.isFinite(inner) || inner <= 0) return LIVE_MIN_CARD_W;
    const cols = Math.max(1, liveNumColumns);
    const gaps = LIVE_GRID_GAP * (cols - 1);
    const w = Math.floor((inner - gaps) / cols);
    return Math.max(200, w);
  }, [resultsWidth, liveNumColumns]);

  const handlePress = useCallback((video: VideoCard) => {
    openVideo(video);
  }, [openVideo]);

  // 专栏卡片数据
  const articleCards = useMemo(() => transformArticleCards(articleResults), [articleResults]);

  // 混合数据：视频 tab 时使用
  const mixedData = useMemo(() => buildMixedData(videos, articleResults, topPick, searchedKeyword), [searchedKeyword, topPick, videos, articleResults]);

  // 渲染视频项
  const renderVideoItem = useCallback((video: VideoCard, index: number) => {
    const node = <VideoListItem video={video} onPress={handlePress} />;
    if (index >= ENTER_ANIM_LIMIT) return node;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}>
        {node}
      </Reanimated.View>
    );
  }, [handlePress]);

  // 渲染番剧项
  const renderBangumiItem = useCallback(({ item, index }: { item: any, index: number }) => {
    const kw = searchedKeyword.trim();
    const url = item?.url || item?.goto_url;
    const { ep_id, season_id } = parseBangumiIds(item);

    const open = () => {
      if (ep_id || season_id) {
        navigation.navigate('BangumiDetail', { season_id, ep_id });
        return;
      }
      const u = url || `https://search.bilibili.com/bangumi?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(u).catch(() => {});
    };

    const score = parseScore(item);
    const scoreText = formatScoreText(score);
    const yearText = extractYear(item?.pubtime || item?.pub_time || item?.pubdate);
    const areaText = stripHtml(item?.areas || '');
    const tags = parseTags(item);

    const node = (
      <BangumiListItem
        coverUrl={normalizeUrl(item?.cover || item?.pic || '')}
        cornerBadgeText={String(item?.badge || item?.badge_info?.text || '').trim() || undefined}
        bottomBadgeText={String(item?.index_show || item?.index || '').trim() || (typeof item?.total_count === 'number' && item.total_count > 0 ? `全${item.total_count}话` : '') || undefined}
        titleHtml={String(item?.title || item?.name || '')}
        scoreText={scoreText || undefined}
        yearText={yearText || undefined}
        areaText={areaText || undefined}
        tags={tags}
        desc={stripHtml(item?.desc || item?.desc_text || '') || undefined}
        updateInfo={buildBangumiUpdateInfo(item) || undefined}
        onPress={open}
        onPressFav={open}
      />
    );

    if (index >= ENTER_ANIM_LIMIT) return node;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}>
        {node}
      </Reanimated.View>
    );
  }, [searchedKeyword, navigation]);

  // 渲染影视项
  const renderFtItem = useCallback(({ item, index }: { item: any, index: number }) => {
    const kw = searchedKeyword.trim();
    const url = item?.url || item?.goto_url;
    const { ep_id, season_id } = parseBangumiIds(item);

    const open = () => {
      if (ep_id || season_id) {
        navigation.navigate('BangumiDetail', { season_id, ep_id });
        return;
      }
      const u = url || `https://search.bilibili.com/pgc?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(u).catch(() => {});
    };

    const titleHtml = String(item?.title || item?.name || '');
    const titlePlain = stripHtml(titleHtml);
    const yearText = extractYear(item?.pubtime || item?.pub_time || item?.pubdate);
    const subtitle = (() => {
      const org = stripHtml(item?.org_title || item?.original_title || item?.subtitle || '');
      const y = yearText ? ` (${yearText})` : '';
      if (org) return `${org}${y}`;
      if (y) return `${titlePlain}${y}`;
      return '';
    })();

    const score = parseScore(item);
    const ratingText = formatScoreText(score);
    const tags = parseTags(item);
    const badge = parseBadge(item);

    const node = (
      <MovieListItem
        coverUrl={normalizeUrl(item?.cover || item?.pic || '')}
        badgeText={badge?.text}
        badgeColor={badge?.bg}
        badgeTextColor={badge?.fg}
        titleHtml={titleHtml}
        subtitle={subtitle || undefined}
        ratingText={ratingText || undefined}
        tags={tags}
        desc={stripHtml(item?.desc || item?.desc_text || '') || undefined}
        onPress={open}
        onPressPrimary={open}
        onPressSecondary={open}
      />
    );

    if (index >= ENTER_ANIM_LIMIT) return node;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}>
        {node}
      </Reanimated.View>
    );
  }, [searchedKeyword, navigation]);

  // 渲染专栏项（列表模式）
  const renderArticleItem = useCallback(({ item, index }: { item: any, index: number }) => {
    const kw = searchedKeyword.trim();
    const url = item?.url || item?.goto_url || item?.arcurl || item?.jump_url;

    const open = () => {
      const cvId = extractCvId(item);
      const u = String(url || '').trim();

      if (Number.isFinite(cvId) && cvId > 0) {
        navigation.push('Article', { cvId });
        return;
      }
      const fallback = `https://search.bilibili.com/article?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(u || fallback).catch(() => {});
    };

    const authorMid = parseUserMid(item);
    const openAuthor = () => {
      if (Number.isFinite(authorMid) && authorMid > 0) {
        navigation.push('UserSpace', { mid: authorMid });
      }
    };

    const coverUrl = normalizeUrl(item?.cover || item?.pic || item?.image || (Array.isArray(item?.image_urls) && item.image_urls[0]) || '');
    const like = Number(item?.like ?? item?.likes ?? item?.stat?.like ?? 0) || 0;
    const reply = Number(item?.reply ?? item?.reply_count ?? item?.comment ?? 0) || 0;

    const node = (
      <ArticleListItem
        coverUrl={coverUrl || undefined}
        categoryText={stripHtml(item?.category_name || item?.category || '') || undefined}
        titleHtml={String(item?.title || item?.name || '')}
        desc={stripHtml(item?.desc || item?.summary || '') || undefined}
        authorName={stripHtml(item?.author || item?.uname || '') || undefined}
        authorAvatarUrl={normalizeUrl(item?.upic || item?.face || '') || undefined}
        onPressAuthorAvatar={Number.isFinite(authorMid) && authorMid > 0 ? openAuthor : undefined}
        likeText={like > 0 ? formatCount(like) : undefined}
        replyText={reply > 0 ? formatCount(reply) : undefined}
        onPress={open}
      />
    );

    if (index >= ENTER_ANIM_LIMIT) return node;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}>
        {node}
      </Reanimated.View>
    );
  }, [searchedKeyword, navigation]);

  // 渲染用户项
  const renderUserItem = useCallback(({ item, index }: { item: any, index: number }) => {
    const kw = searchedKeyword.trim();
    const mid = parseUserMid(item);

    const open = () => {
      if (Number.isFinite(mid) && mid > 0) {
        navigation.push('UserSpace', { mid });
        return;
      }
      Linking.openURL(`https://search.bilibili.com/upuser?keyword=${encodeURIComponent(kw)}`).catch(() => {});
    };

    const levelText = parseUserLevel(item);
    const verified = parseUserVerified(item);

    const fansNum = Number(item?.fans ?? item?.follower ?? 0) || 0;
    const likesNum = Number(item?.like_num ?? item?.likes ?? 0) || 0;
    const videosNum = Number(item?.videos ?? item?.archive_count ?? 0) || 0;

    const node = (
      <UserListItem
        avatarUrl={normalizeUrl(item?.upic || item?.face || '') || undefined}
        nameHtml={String(item?.uname || item?.name || '')}
        levelText={levelText || undefined}
        verified={verified}
        bio={stripHtml(item?.usign || item?.desc || '') || undefined}
        fansText={fansNum > 0 ? formatCount(fansNum) : undefined}
        likesText={likesNum > 0 ? formatCount(likesNum) : undefined}
        videosText={videosNum > 0 ? String(videosNum) : undefined}
        onPressAvatar={open}
        onPress={open}
        onPressFollow={open}
      />
    );

    if (index >= ENTER_ANIM_LIMIT) return node;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}>
        {node}
      </Reanimated.View>
    );
  }, [searchedKeyword, navigation]);

  // 渲染直播项
  const renderLiveItem = useCallback(({ item, index }: { item: any, index: number }) => {
    const kw = searchedKeyword.trim();
    const roomid = parseLiveRoomId(item);

    const open = () => {
      if (Number.isFinite(roomid) && roomid > 0) {
        navigation.push('LiveRoom', { roomid });
        return;
      }
      Linking.openURL(`https://search.bilibili.com/live?keyword=${encodeURIComponent(kw)}`).catch(() => {});
    };

    const onlineNum = Number(item?.online ?? item?.watching ?? 0) || 0;

    const node = (
      <LiveListItem
        coverUrl={normalizeUrl(item?.cover || item?.pic || '') || undefined}
        liveBadgeText="LIVE"
        viewersText={onlineNum > 0 ? `${formatCount(onlineNum)} 观众` : undefined}
        avatarUrl={normalizeUrl(item?.face || item?.avatar || '') || undefined}
        titleHtml={String(item?.title || '')}
        username={stripHtml(item?.uname || '') || undefined}
        category={stripHtml(item?.area_name || '') || undefined}
        onPress={open}
      />
    );

    const cellStyle = { width: liveCardWidth, paddingHorizontal: LIVE_GRID_GAP / 2 };
    if (index >= ENTER_ANIM_LIMIT) return <View style={cellStyle}>{node}</View>;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)} style={cellStyle}>
        {node}
      </Reanimated.View>
    );
  }, [searchedKeyword, navigation, liveCardWidth]);

  // 渲染 TopPick 卡片
  const renderTopPick = useCallback((kind: 'bangumi' | 'ft' | 'user' | 'video', payload: any, index: number) => {
    const kw = searchedKeyword.trim();

    let component = null;
    if (kind === 'bangumi') {
      const { ep_id, season_id } = parseBangumiIds(payload);
      const open = () => {
        if (ep_id || season_id) {
          navigation.navigate('BangumiDetail', { season_id, ep_id });
          return;
        }
        Linking.openURL(`https://search.bilibili.com/bangumi?keyword=${encodeURIComponent(kw)}`).catch(() => {});
      };

      const rating = parseScore(payload);
      const tags = parseTags(payload);

      component = (
        <BangumiCard
          title={stripHtml(payload?.title || payload?.name || '')}
          coverUrl={normalizeUrl(payload?.cover || '')}
          rating={rating}
          tags={tags}
          desc={stripHtml(payload?.desc || '')}
          onPress={open}
          onPressWatch={open}
          onPressFollow={open}
        />
      );
    } else if (kind === 'ft') {
      const { ep_id, season_id } = parseBangumiIds(payload);
      const open = () => {
        if (ep_id || season_id) {
          navigation.navigate('BangumiDetail', { season_id, ep_id });
          return;
        }
        Linking.openURL(`https://search.bilibili.com/pgc?keyword=${encodeURIComponent(kw)}`).catch(() => {});
      };

      const score = parseScore(payload);
      const tags = parseTags(payload);

      component = (
        <MovieCard
          title={stripHtml(payload?.title || payload?.name || '')}
          coverUrl={normalizeUrl(payload?.cover || '')}
          score={score}
          tags={tags}
          desc={stripHtml(payload?.desc || '')}
          onPress={open}
          onPressWatch={open}
          onPressFav={open}
        />
      );
    } else if (kind === 'user') {
      const mid = parseUserMid(payload);
      const open = () => {
        if (Number.isFinite(mid) && mid > 0) {
          navigation.push('UserSpace', { mid });
          return;
        }
        Linking.openURL(`https://search.bilibili.com/upuser?keyword=${encodeURIComponent(kw)}`).catch(() => {});
      };

      const fansText = String(payload?.fans || '').trim();
      const videosText = String(payload?.videos || '').trim();

      component = (
        <UserCard
          name={stripHtml(payload?.uname || payload?.name || '')}
          avatarUrl={normalizeUrl(payload?.upic || payload?.face || '')}
          bio={stripHtml(payload?.usign || '')}
          fansText={fansText}
          videosText={videosText}
          onPressAvatar={open}
          onPress={open}
          onPressFollow={open}
        />
      );
    }

    if (!component) return null;

    if (index >= ENTER_ANIM_LIMIT) return component;
    return (
      <Reanimated.View entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}>
        {component}
      </Reanimated.View>
    );
  }, [searchedKeyword, navigation]);

  // 渲染精选专栏横向滚动区
  const renderShelf = useCallback((index: number) => {
    const onPressMore = () => {
      setActiveTab('article');
    };

    return (
      <Reanimated.View 
        entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}
        style={styles.shelfSection}
      >
        <View style={styles.shelfHeader}>
          <View style={styles.shelfHeaderLeft}>
            <MaterialCommunityIcons name="file-document-outline" size={22} color={colors.textPrimary} />
            <Text style={styles.shelfTitle}>精选专栏</Text>
          </View>
        </View>
        <View style={styles.shelfRow}>
          <ScrollView
            horizontal
            style={styles.shelfScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelfScrollContent}
          >
            {articleCards.map((a, idx) => {
              const handleArticlePress = () => {
                if (Number.isFinite(a.cvId) && a.cvId > 0) {
                  navigation.push('Article', { cvId: a.cvId });
                  return;
                }
                if (a.jumpUrl) Linking.openURL(a.jumpUrl).catch(() => {});
              };

              return (
                <Pressable
                  key={a.id}
                  style={({ pressed }) => [styles.articleCard, pressed && styles.articleCardPressed]}
                  onPress={handleArticlePress}
                  android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
                >
                  <View style={[styles.thumbSquare, { backgroundColor: '#333' }]}>
                    {a.coverUrl ? (
                      <SmartImage uri={a.coverUrl} variant="cover" style={styles.thumbSquareImg} />
                    ) : (
                      <>
                        <View style={[styles.thumbSquareBg, { backgroundColor: a.bg1 }]} />
                        <View style={[styles.thumbSquareBgOverlay, { backgroundColor: a.bg2 }]} />
                      </>
                    )}
                    <View style={styles.tagOverlay}>
                      <Text style={styles.tagOverlayText}>{a.tag}</Text>
                    </View>
                  </View>
                  <Text style={styles.titleSm} numberOfLines={2}>{a.title}</Text>
                  <Text style={styles.metaSm} numberOfLines={1}>{a.meta}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={({ pressed }) => [styles.moreCard, pressed && styles.moreCardPressed]}
            onPress={onPressMore}
            android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
          >
            <MaterialCommunityIcons name="chevron-right" size={26} color={colors.textSecondary} />
          </Pressable>
        </View>
      </Reanimated.View>
    );
  }, [articleCards, navigation, setActiveTab]);

  // 渲染混合项（视频 tab）
  const renderMixedItem = useCallback(({ item, index }: { item: MixedItem, index: number }) => {
    if (item.type === 'topPick') return renderTopPick(item.kind, item.payload, index);
    if (item.type === 'shelf') return renderShelf(index);
    return renderVideoItem(item.video, index);
  }, [renderTopPick, renderShelf, renderVideoItem]);

  // keyExtractor
  const keyExtractor = useCallback((item: any, index: number) => {
    if (activeTab === 'bangumi') return `bangumi_${item?.season_id || item?.seasonId || item?.id || index}`;
    if (activeTab === 'ft') return `ft_${item?.media_id || item?.season_id || item?.seasonId || item?.id || index}`;
    if (activeTab === 'article') return `article_${item?.id || item?.article_id || item?.articleId || item?.aid || index}`;
    if (activeTab === 'user') return `user_${item?.mid || item?.uid || item?.id || index}`;
    if (activeTab === 'live') return `live_${item?.roomid || item?.room_id || item?.roomId || item?.id || index}`;
    // video tab (mixedData)
    if (item.type === 'topPick') return `topPick_${item.kind}_${index}`;
    if (item.type === 'shelf') return `shelf_${index}`;
    return `video_${item.video?.bvid || index}_${index}`;
  }, [activeTab]);

  // 获取当前 tab 的数据和渲染函数
  const currentData = useMemo(() => {
    switch (activeTab) {
      case 'video': return mixedData;
      case 'bangumi': return bangumiResults;
      case 'ft': return ftResults;
      case 'article': return articleResults;
      case 'user': return userResults;
      case 'live': return liveResults;
      default: return [];
    }
  }, [activeTab, mixedData, bangumiResults, ftResults, articleResults, userResults, liveResults]);

  const renderItem = useMemo(() => {
    switch (activeTab) {
      case 'video': return renderMixedItem;
      case 'bangumi': return renderBangumiItem;
      case 'ft': return renderFtItem;
      case 'article': return renderArticleItem;
      case 'user': return renderUserItem;
      case 'live': return renderLiveItem as any;
      default: return renderMixedItem;
    }
  }, [activeTab, renderMixedItem, renderBangumiItem, renderFtItem, renderArticleItem, renderUserItem, renderLiveItem]);

  // 空状态：显示热搜和历史
  if (showEmpty) {
    return (
      <SearchEmptyState
        keyword={keyword}
        setKeyword={setKeyword}
        isFocused={isFocused}
        setIsFocused={setIsFocused}
        defaultSearch={defaultSearch}
        hotSearchList={hotSearchList}
        searchHistory={searchHistory}
        onSearchWithKeyword={searchWithKeyword}
        onClearSearchHistory={clearSearchHistory}
        onSubmitEditing={handleSubmit}
        onClear={handleClearAndReset}
      />
    );
  }

  // 有搜索结果：显示搜索栏 + 结果列表 + 右侧筛选面板
  return (
    <View style={[styles.container, isLandscape && styles.containerLandscape]}>
      {/* 顶部搜索栏 */}
      <View style={styles.header}>
        <View style={styles.searchBarRow}>
          <AnimatedSearchBar
            value={keyword}
            onChangeText={setKeyword}
            isFocused={isFocused}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={defaultSearch?.show_name || '搜索视频、番剧、UP主...'}
            returnKeyType="search"
            onSubmitEditing={handleSubmit}
            onClear={handleClearAndReset}
          />
        </View>
      </View>

      {/* 主体：左侧结果 + 右侧筛选 */}
      <View style={styles.bodyRow}>
        {/* 左侧结果列表 */}
        <View
          style={styles.resultsColumn}
          onLayout={(e) => {
            const w = e?.nativeEvent?.layout?.width;
            if (typeof w === 'number' && Number.isFinite(w) && w > 0) setResultsWidth(w);
          }}
        >
          <FlatList
            key={activeTab === 'live' ? `live_${liveNumColumns}` : 'list'}
            data={currentData as any}
            keyExtractor={keyExtractor}
            renderItem={renderItem as any}
            numColumns={activeTab === 'live' ? liveNumColumns : 1}
            contentContainerStyle={styles.listContent}
            removeClippedSubviews
            windowSize={7}
            maxToRenderPerBatch={10}
            initialNumToRender={10}
            updateCellsBatchingPeriod={50}
            refreshing={loading}
            onRefresh={handleSubmit}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            extraData={activeTab}
            ListFooterComponent={
              loadingMore ? (
                <View style={{ paddingVertical: 20 }}>
                  <ActivityIndicator color={colors.accent} />
                </View>
              ) : null
            }
            ListEmptyComponent={
              !loading ? (
                <View style={styles.emptyResultContainer}>
                  <Text style={styles.emptyText}>
                    没有找到"{searchedKeyword}"相关的
                    {activeTab === 'video' ? '视频' : activeTab === 'bangumi' ? '番剧' : activeTab === 'ft' ? '影视' : activeTab === 'article' ? '专栏' : activeTab === 'user' ? '用户' : '直播'}
                  </Text>
                </View>
              ) : null
            }
          />
        </View>

        {/* 右侧筛选面板 */}
        <View style={styles.filterPanel}>
          <FilterPanel {...filterState} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  containerLandscape: {
    flexDirection: 'column',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 8,
    backgroundColor: colors.background,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 480,
  },
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  resultsColumn: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  filterPanel: {
    width: 280,
    paddingTop: 12,
    paddingRight: 18,
    paddingLeft: 16,
    alignSelf: 'flex-start',
    backgroundColor: colors.background,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    zIndex: 2,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  emptyResultContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
  },
  // 精选专栏样式
  shelfSection: {
    width: '100%',
    marginTop: 18,
    marginBottom: 12,
    gap: 12,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  shelfHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shelfTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  shelfRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 8,
  },
  shelfScroll: {
    flex: 1,
    minWidth: 0,
  },
  shelfScrollContent: {
    paddingBottom: 12,
    gap: 12,
  },
  articleCard: {
    width: 190,
    gap: 8,
  },
  articleCardPressed: {
    opacity: 0.9,
  },
  thumbSquare: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbSquareImg: {
    width: '100%',
    height: '100%',
  },
  thumbSquareBg: {
    ...StyleSheet.absoluteFillObject,
  },
  thumbSquareBgOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.5,
  },
  tagOverlay: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  tagOverlayText: {
    fontSize: 11,
    color: '#fff',
    fontWeight: '600',
  },
  titleSm: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 18,
  },
  metaSm: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  moreCard: {
    width: 84,
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  moreCardPressed: {
    opacity: 0.8,
  },
});

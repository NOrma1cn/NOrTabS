import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, useWindowDimensions, Alert } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useGlobalPlayerActions } from '../context/GlobalPlayerContext';
import { useGlobalIsland } from '../context/GlobalIslandContext';
import { colors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { fetchSpaceVideos, fetchUserRelationStat, fetchUserSpaceInfo, fetchTopVideo, fetchMasterpieceVideos, fetchSpaceNotice, fetchSpaceArticles, fetchArticleLists, fetchFavFolders, fetchCoinVideos, fetchLikeVideos, fetchSpaceCollections, fetchSpaceSettings, followUser, unfollowUser } from '../api/bilibili';
import type { VideoCard } from '../types/video';
import type { SpaceArticleItem, ArticleListItem, VideoCollectionItem, SpaceSettings } from '../api/bilibili';
import DarkProfile from './user/space/DarkProfile';

type Route = RouteProp<RootStackParamList, 'UserSpace'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

function formatCount(n: number) {
  const v = Number(n) || 0;
  if (v < 1000) return String(v);
  if (v < 10000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(v / 10000).toFixed(1).replace(/\.0$/, '')}万`;
}

export default function UserSpaceScreen() {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();
  const { openVideo } = useGlobalPlayerActions();
  const { showIsland } = useGlobalIsland();
  const { width } = useWindowDimensions();

  const mid = Number(route.params?.mid);
  const isNarrow = width < 1200;

  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof fetchUserSpaceInfo>>>(null);
  const [relation, setRelation] = useState<Awaited<ReturnType<typeof fetchUserRelationStat>>>(null);
  const [videos, setVideos] = useState<VideoCard[]>([]);
  const [pinnedVideo, setPinnedVideo] = useState<VideoCard | null>(null);
  const [masterpieceVideos, setMasterpieceVideos] = useState<VideoCard[]>([]);
  const [spaceNotice, setSpaceNotice] = useState<string>('');
  // 新增状态
  const [articles, setArticles] = useState<SpaceArticleItem[]>([]);
  const [articleLists, setArticleLists] = useState<ArticleListItem[]>([]);
  const [favFolders, setFavFolders] = useState<Awaited<ReturnType<typeof fetchFavFolders>>>([]);
  const [coinVideos, setCoinVideos] = useState<VideoCard[]>([]);
  const [likeVideos, setLikeVideos] = useState<VideoCard[]>([]);
  const [collections, setCollections] = useState<VideoCollectionItem[]>([]);
  const [spaceSettings, setSpaceSettings] = useState<SpaceSettings | null>(null);
  const [activeTab, setActiveTab] = useState<string>('主页');
  const [followPending, setFollowPending] = useState(false);

  const title = useMemo(() => {
    const name = String(profile?.name || '').trim();
    if (name) return name;
    return Number.isFinite(mid) && mid > 0 ? `UID ${mid}` : '个人主页';
  }, [profile?.name, mid]);

  const load = useCallback(async () => {
    if (!Number.isFinite(mid) || mid <= 0) {
      setErrorText('mid 无效');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorText('');
    try {
      // 并行加载基础数据
      const [p, r, v, top, masterpieces, notice] = await Promise.all([
        fetchUserSpaceInfo(mid),
        fetchUserRelationStat(mid),
        fetchSpaceVideos(mid, 1, 30),
        fetchTopVideo(mid).catch(() => null),
        fetchMasterpieceVideos(mid, 4).catch(() => []),
        fetchSpaceNotice(mid).catch(() => null),
      ]);
      setProfile(p);
      setRelation(r);
      setVideos(Array.isArray(v) ? v : []);
      setPinnedVideo(top);
      setMasterpieceVideos(masterpieces);
      setSpaceNotice(notice?.notice || '');

      // 异步加载扩展数据（不阻塞主界面）
      Promise.all([
        fetchSpaceArticles(mid, 1, 10).then(res => setArticles(res.list)).catch(() => {}),
        fetchArticleLists(mid).then(setArticleLists).catch(() => {}),
        fetchFavFolders(mid).then(setFavFolders).catch(() => []),
        fetchCoinVideos(mid).then(setCoinVideos).catch(() => []),
        fetchLikeVideos(mid).then(setLikeVideos).catch(() => {}),
        fetchSpaceCollections(mid, 1, 30).then(res => setCollections(res.list)).catch(() => []),
        fetchSpaceSettings(mid).then(setSpaceSettings).catch(() => {}),
      ]).catch(e => {
        console.warn('[UserSpace] extended data load error:', e);
      });
    } catch (e: any) {
      setErrorText(String(e?.message || e || '加载失败'));
    } finally {
      setLoading(false);
    }
  }, [mid]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePressVideo = useCallback(
    (video: VideoCard) => {
      openVideo(video);
    },
    [openVideo]
  );

  // 最近视频（去掉置顶）
  const recentVideos = useMemo(() => {
    return videos.length > 1 ? videos.slice(1) : [];
  }, [videos]);

  const isFollowing = !!relation?.isFollowing;
  const isMutual = !!relation?.isMutual;
  const handleToggleFollow = useCallback(async () => {
    if (!Number.isFinite(mid) || mid <= 0) return;
    if (followPending) return;

    const next = !isFollowing;
    const doToggle = async () => {
      setFollowPending(true);
      // optimistic UI
      setRelation((prev) => {
        const base = prev || { following: 0, follower: 0, likes: undefined };
        const follower = Math.max(0, (Number(base.follower) || 0) + (next ? 1 : -1));
        return { ...base, follower, isFollowing: next };
      });

      try {
        if (next) {
          await followUser(mid);
          showIsland({ type: 'success', title: '关注成功', icon: 'account-plus' });
        } else {
          await unfollowUser(mid);
          showIsland({ type: 'info', title: '已取消关注', icon: 'account-remove' });
        }
      } catch (e: any) {
        // rollback
        setRelation((prev) => (prev ? { ...prev, isFollowing: !next, follower: Math.max(0, (Number(prev.follower) || 0) + (next ? -1 : 1)) } : prev));
        const msg = String(e?.message || e || (next ? '关注失败' : '取消关注失败'));
        if (msg.includes('需要登录')) {
          Alert.alert('需要登录', '关注/取消关注需要先登录账号。', [
            { text: '取消', style: 'cancel' },
            { text: '去登录', onPress: () => navigation.navigate('Account') },
          ]);
          return;
        }
        Alert.alert('操作失败', msg);
      } finally {
        setFollowPending(false);
      }
    };

    if (!next) {
      Alert.alert('取消关注', '确定要取消关注该 UP 吗？', [
        { text: '点错了', style: 'cancel' },
        { text: '取消关注', style: 'destructive', onPress: doToggle },
      ]);
      return;
    }

    doToggle();
  }, [mid, followPending, isFollowing, navigation, showIsland]);

  const handlePressMessage = useCallback(() => {
    // TODO: 实现私信功能
    console.log('私信功能待实现');
  }, []);

  const handleTabChange = useCallback((tab: string) => {
    console.log('切换标签:', tab);
  }, []);

  return (
    <View style={styles.root}>
      <DarkProfile
        profile={profile}
        relation={relation}
        pinnedVideo={pinnedVideo}
        recentVideos={recentVideos}
        masterpieceVideos={masterpieceVideos}
        loading={loading}
        error={errorText}
        spaceNotice={spaceNotice}
        // 新增数据
        articles={articles}
        articleLists={articleLists}
        favFolders={favFolders}
        coinVideos={coinVideos}
        likeVideos={likeVideos}
        collections={collections}
        spaceSettings={spaceSettings}
        activeTab={activeTab}
        isFollowing={isFollowing}
        isMutual={isMutual}
        followPending={followPending}
        onPressVideo={handlePressVideo}
        onPressFollow={handleToggleFollow}
        onPressMessage={handlePressMessage}
        onTabChange={(tab) => {
          setActiveTab(tab);
          handleTabChange(tab);
        }}
        isNarrow={isNarrow}
        onBack={() => navigation.goBack()}
        onRefresh={load}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

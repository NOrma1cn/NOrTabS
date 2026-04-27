import React, { useRef, useState, useLayoutEffect, useCallback } from 'react';
import { View, StyleSheet, Pressable, Text, Animated, Easing } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';
import { useReducedMotionFlag } from '../../../utils/motion';
import { useResponsive } from '../../../utils/responsive';
import type {
  FilterTab,
  VideoOrder,
  VideoDuration,
  VideoTid,
  UserOrder,
  UserOrderSort,
  UserType,
  LiveOrder,
  ArticleOrder,
  ArticleCategory,
} from '../hooks/useFilterState';

const BRAND = '#fb7299';
const BRAND_BG = 'rgba(251, 114, 153, 0.15)';

interface FilterPanelProps {
  activeTab: FilterTab;
  setActiveTab: (tab: FilterTab) => void;
  // 视频筛选
  videoOrder: VideoOrder;
  setVideoOrder: (order: VideoOrder) => void;
  videoDuration: VideoDuration;
  setVideoDuration: (duration: VideoDuration) => void;
  videoTid: VideoTid;
  setVideoTid: (tid: VideoTid) => void;
  // 用户筛选
  userOrder: UserOrder;
  setUserOrder: (order: UserOrder) => void;
  userOrderSort: UserOrderSort;
  setUserOrderSort: (sort: UserOrderSort) => void;
  userType: UserType;
  setUserType: (type: UserType) => void;
  // 直播筛选
  liveOrder: LiveOrder;
  setLiveOrder: (order: LiveOrder) => void;
  // 专栏筛选
  articleOrder: ArticleOrder;
  setArticleOrder: (order: ArticleOrder) => void;
  articleCategory: ArticleCategory;
  setArticleCategory: (category: ArticleCategory) => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  activeTab,
  setActiveTab,
  videoOrder,
  setVideoOrder,
  videoDuration,
  setVideoDuration,
  videoTid,
  setVideoTid,
  userOrder,
  setUserOrder,
  userOrderSort,
  setUserOrderSort,
  userType,
  setUserType,
  liveOrder,
  setLiveOrder,
  articleOrder,
  setArticleOrder,
  articleCategory,
  setArticleCategory,
}) => {
  const { moderateScale } = useResponsive();
  const reduceMotion = useReducedMotionFlag();
  const heightAnim = useRef(new Animated.Value(0)).current;
  const contentOpacityAnim = useRef(new Animated.Value(1)).current;
  const panelInnerRef = useRef<View>(null as any);
  const readyRef = useRef(false);
  const [ready, setReady] = useState(false);
  const pendingMeasureRef = useRef(false);
  const lastHeightRef = useRef(0);
  const heightByTabRef = useRef<Partial<Record<FilterTab, number>>>({});

  useLayoutEffect(() => {
    if (!readyRef.current) return;

    contentOpacityAnim.stopAnimation();
    if (reduceMotion) {
      contentOpacityAnim.setValue(1);
    } else {
      contentOpacityAnim.setValue(0);
      Animated.timing(contentOpacityAnim, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }

    pendingMeasureRef.current = true;

    const cached = heightByTabRef.current[activeTab];
    if (typeof cached === 'number' && cached > 0) {
      lastHeightRef.current = cached;
      if (reduceMotion) {
        heightAnim.setValue(cached);
      } else {
        Animated.timing(heightAnim, {
          toValue: cached,
          duration: 300,
          easing: Easing.bezier(0.2, 0, 0, 1),
          useNativeDriver: false,
        }).start();
      }
      pendingMeasureRef.current = false;
    }
  }, [activeTab, contentOpacityAnim, heightAnim, reduceMotion]);

  const CatBtn = ({ tab, icon, label }: { tab: FilterTab; icon: string; label: string }) => {
    const isActive = activeTab === tab;
    return (
      <Pressable
        style={({ pressed }) => [styles.catBtn, isActive && styles.catBtnActive, pressed && styles.catBtnPressed]}
        onPress={() => {
          if (readyRef.current && lastHeightRef.current > 0) {
            heightAnim.stopAnimation();
            heightAnim.setValue(lastHeightRef.current);
          }
          setActiveTab(tab);
        }}
        android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
      >
        <MaterialCommunityIcons name={icon as any} size={moderateScale(20, 0.2)} color={isActive ? BRAND : colors.textSecondary} />
        <Text style={[styles.catLabel, { fontSize: moderateScale(11, 0.2) }, isActive && styles.catLabelActive]}>{label}</Text>
      </Pressable>
    );
  };

  const SectionHeader = ({ title }: { title: string }) => {
    return (
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionDot} />
        <Text style={[styles.sectionHeaderText, { fontSize: moderateScale(11, 0.2) }]}>{title}</Text>
      </View>
    );
  };

  const ChipsGrid = ({ children }: { children: React.ReactNode }) => {
    const items = React.Children.toArray(children);
    const rem = items.length % 3;
    const fillers = rem === 0 ? 0 : 3 - rem;
    return (
      <View style={styles.chipsGrid}>
        {items}
        {Array.from({ length: fillers }).map((_, i) => (
          <View key={`chip-filler-${i}`} style={styles.chipFiller} />
        ))}
      </View>
    );
  };

  const Chip = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => {
    return (
      <Pressable
        style={({ pressed }) => [styles.sharpChip, selected && styles.sharpChipSelected, pressed && styles.sharpChipPressed]}
        onPress={onPress}
        android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      >
        <Text style={[styles.sharpChipText, { fontSize: moderateScale(12, 0.2) }, selected && styles.sharpChipTextSelected]}>{label}</Text>
      </Pressable>
    );
  };

  const VideoFilters = () => {
    return (
      <View style={styles.filterGroup}>
        <View>
          <SectionHeader title="综合排序" />
          <ChipsGrid>
            <Chip label="综合" selected={videoOrder === 'totalrank'} onPress={() => setVideoOrder('totalrank')} />
            <Chip label="播放多" selected={videoOrder === 'click'} onPress={() => setVideoOrder('click')} />
            <Chip label="新发布" selected={videoOrder === 'pubdate'} onPress={() => setVideoOrder('pubdate')} />
            <Chip label="弹幕多" selected={videoOrder === 'dm'} onPress={() => setVideoOrder('dm')} />
            <Chip label="收藏多" selected={videoOrder === 'stow'} onPress={() => setVideoOrder('stow')} />
            <Chip label="评论多" selected={videoOrder === 'scores'} onPress={() => setVideoOrder('scores')} />
          </ChipsGrid>
        </View>

        <View>
          <SectionHeader title="视频时长" />
          <ChipsGrid>
            <Chip label="全部" selected={videoDuration === 0} onPress={() => setVideoDuration(0)} />
            <Chip label="10分内" selected={videoDuration === 1} onPress={() => setVideoDuration(1)} />
            <Chip label="10-30分" selected={videoDuration === 2} onPress={() => setVideoDuration(2)} />
            <Chip label="30-60分" selected={videoDuration === 3} onPress={() => setVideoDuration(3)} />
            <Chip label="60分+" selected={videoDuration === 4} onPress={() => setVideoDuration(4)} />
          </ChipsGrid>
        </View>

        <View>
          <SectionHeader title="分区筛选" />
          <ChipsGrid>
            <Chip label="全部" selected={videoTid === 0} onPress={() => setVideoTid(0)} />
            <Chip label="动画" selected={videoTid === 1} onPress={() => setVideoTid(1)} />
            <Chip label="游戏" selected={videoTid === 4} onPress={() => setVideoTid(4)} />
            <Chip label="科技" selected={videoTid === 36} onPress={() => setVideoTid(36)} />
            <Chip label="数码" selected={videoTid === 188} onPress={() => setVideoTid(188)} />
          </ChipsGrid>
        </View>
      </View>
    );
  };

  // 用户筛选组件
  const UserFilters = () => {
    return (
      <View style={styles.filterGroup}>
        <View>
          <SectionHeader title="排序方式" />
          <ChipsGrid>
            <Chip label="默认" selected={userOrder === ''} onPress={() => setUserOrder('')} />
            <Chip label="粉丝数" selected={userOrder === 'fans'} onPress={() => setUserOrder('fans')} />
            <Chip label="等级" selected={userOrder === 'level'} onPress={() => setUserOrder('level')} />
          </ChipsGrid>
        </View>

        <View>
          <SectionHeader title="排序顺序" />
          <ChipsGrid>
            <Chip label="由高到低" selected={userOrderSort === 0} onPress={() => setUserOrderSort(0)} />
            <Chip label="由低到高" selected={userOrderSort === 1} onPress={() => setUserOrderSort(1)} />
          </ChipsGrid>
        </View>

        <View>
          <SectionHeader title="用户类型" />
          <ChipsGrid>
            <Chip label="全部" selected={userType === 0} onPress={() => setUserType(0)} />
            <Chip label="UP主" selected={userType === 1} onPress={() => setUserType(1)} />
            <Chip label="普通用户" selected={userType === 2} onPress={() => setUserType(2)} />
            <Chip label="认证用户" selected={userType === 3} onPress={() => setUserType(3)} />
          </ChipsGrid>
        </View>
      </View>
    );
  };

  // 直播筛选组件
  const LiveFilters = () => {
    return (
      <View style={styles.filterGroup}>
        <View>
          <SectionHeader title="排序方式" />
          <ChipsGrid>
            <Chip label="人气直播" selected={liveOrder === 'online'} onPress={() => setLiveOrder('online')} />
            <Chip label="最新开播" selected={liveOrder === 'live_time'} onPress={() => setLiveOrder('live_time')} />
          </ChipsGrid>
        </View>
      </View>
    );
  };

  // 专栏筛选组件
  const ArticleFilters = () => {
    return (
      <View style={styles.filterGroup}>
        <View>
          <SectionHeader title="排序方式" />
          <ChipsGrid>
            <Chip label="综合" selected={articleOrder === 'totalrank'} onPress={() => setArticleOrder('totalrank')} />
            <Chip label="阅读多" selected={articleOrder === 'click'} onPress={() => setArticleOrder('click')} />
            <Chip label="新发布" selected={articleOrder === 'pubdate'} onPress={() => setArticleOrder('pubdate')} />
            <Chip label="喜欢多" selected={articleOrder === 'attention'} onPress={() => setArticleOrder('attention')} />
            <Chip label="收藏多" selected={articleOrder === 'stow'} onPress={() => setArticleOrder('stow')} />
            <Chip label="评论多" selected={articleOrder === 'scores'} onPress={() => setArticleOrder('scores')} />
          </ChipsGrid>
        </View>

        <View>
          <SectionHeader title="分区筛选" />
          <ChipsGrid>
            <Chip label="全部" selected={articleCategory === 0} onPress={() => setArticleCategory(0)} />
            <Chip label="游戏" selected={articleCategory === 1} onPress={() => setArticleCategory(1)} />
            <Chip label="动画" selected={articleCategory === 2} onPress={() => setArticleCategory(2)} />
            <Chip label="生活" selected={articleCategory === 3} onPress={() => setArticleCategory(3)} />
            <Chip label="轻小说" selected={articleCategory === 16} onPress={() => setArticleCategory(16)} />
            <Chip label="科技" selected={articleCategory === 17} onPress={() => setArticleCategory(17)} />
            <Chip label="影视" selected={articleCategory === 28} onPress={() => setArticleCategory(28)} />
            <Chip label="兴趣" selected={articleCategory === 29} onPress={() => setArticleCategory(29)} />
          </ChipsGrid>
        </View>
      </View>
    );
  };

  const PlaceholderBox = ({ text }: { text: string }) => (
    <View style={styles.infoBox}>
      <Text style={styles.infoBoxText}>{text}</Text>
    </View>
  );

  return (
    <Animated.View style={[styles.sharpPanel, { maxWidth: 1000, alignSelf: 'center' }, ready ? { height: heightAnim } : null]}>
      <View
        style={[styles.panelInner, { padding: moderateScale(16, 0.2) }]}
        ref={panelInnerRef}
        collapsable={false}
        onLayout={(e) => {
          const hh = Number(e?.nativeEvent?.layout?.height || 0) || 0;
          if (!hh || hh <= 0) return;

          heightByTabRef.current[activeTab] = hh;

          if (!readyRef.current) {
            readyRef.current = true;
            lastHeightRef.current = hh;
            setReady(true);
            heightAnim.setValue(hh);
            return;
          }

          if (!pendingMeasureRef.current) {
            lastHeightRef.current = hh;
            return;
          }
          pendingMeasureRef.current = false;
          lastHeightRef.current = hh;

          if (reduceMotion) {
            heightAnim.setValue(hh);
          } else {
            Animated.timing(heightAnim, {
              toValue: hh,
              duration: 300,
              easing: Easing.bezier(0.2, 0, 0, 1),
              useNativeDriver: false,
            }).start();
          }
        }}
      >
        <View style={styles.categoryGrid}>
          <CatBtn tab="video" icon="play-box-multiple-outline" label="视频" />
          <CatBtn tab="bangumi" icon="movie-open-outline" label="番剧" />
          <CatBtn tab="ft" icon="movie-filter-outline" label="影视" />
          <CatBtn tab="live" icon="broadcast" label="直播" />
          <CatBtn tab="article" icon="file-document-outline" label="专栏" />
          <CatBtn tab="user" icon="account-outline" label="用户" />
        </View>

        <Animated.View style={[styles.detailsWrapper, { opacity: contentOpacityAnim }]}>
          {activeTab === 'video' && <VideoFilters />}
          {activeTab === 'bangumi' && <PlaceholderBox text="番剧搜索结果按相关度展示" />}
          {activeTab === 'ft' && <PlaceholderBox text="影视搜索结果按相关度展示" />}
          {activeTab === 'live' && <LiveFilters />}
          {activeTab === 'article' && <ArticleFilters />}
          {activeTab === 'user' && <UserFilters />}
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  sharpPanel: {
    width: '100%',
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  panelInner: {},
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  catBtn: {
    width: '32%',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    marginBottom: 8,
  },
  catBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  catBtnActive: {
    backgroundColor: BRAND_BG,
  },
  catLabel: {
    color: colors.textSecondary,
  },
  catLabelActive: {
    color: BRAND,
    fontWeight: '700',
  },
  detailsWrapper: {},
  filterGroup: {},
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionDot: {
    width: 4,
    height: 4,
    borderRadius: 999,
    backgroundColor: BRAND,
    marginRight: 6,
  },
  sectionHeaderText: {
    fontWeight: '800',
    color: 'rgba(255,255,255,0.42)',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  sharpChip: {
    width: '32%',
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  chipFiller: {
    width: '32%',
    marginBottom: 8,
    opacity: 0,
  },
  sharpChipPressed: {
    opacity: 0.9,
  },
  sharpChipSelected: {
    backgroundColor: BRAND,
  },
  sharpChipText: {
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '500',
  },
  sharpChipTextSelected: {
    color: '#fff',
  },
  infoBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255,255,255,0.03)',
    paddingVertical: 22,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBoxText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.45)',
    textAlign: 'center',
  },
  panelHint: {
    fontSize: 12,
    color: colors.textSecondary,
    opacity: 0.75,
    lineHeight: 16,
  },
});
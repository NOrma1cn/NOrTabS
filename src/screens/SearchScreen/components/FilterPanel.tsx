import React, { useRef, useState, useLayoutEffect } from 'react';
import { View, StyleSheet, Pressable, Text, Animated, Easing } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';
import { useReducedMotionFlag } from '../../../utils/motion';
import type { FilterTab, VideoOrder, VideoDuration, VideoTid } from '../hooks/useFilterState';

const BRAND = '#fb7299';
const BRAND_BG = 'rgba(251, 114, 153, 0.15)';

interface FilterPanelProps {
  activeTab: FilterTab;
  setActiveTab: (tab: FilterTab) => void;
  videoOrder: VideoOrder;
  setVideoOrder: (order: VideoOrder) => void;
  videoDuration: VideoDuration;
  setVideoDuration: (duration: VideoDuration) => void;
  videoTid: VideoTid;
  setVideoTid: (tid: VideoTid) => void;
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
}) => {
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
        <MaterialCommunityIcons name={icon as any} size={22} color={isActive ? BRAND : colors.textSecondary} />
        <Text style={[styles.catLabel, isActive && styles.catLabelActive]}>{label}</Text>
      </Pressable>
    );
  };

  const SectionHeader = ({ title }: { title: string }) => {
    return (
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionDot} />
        <Text style={styles.sectionHeaderText}>{title}</Text>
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
        <Text style={[styles.sharpChipText, selected && styles.sharpChipTextSelected]}>{label}</Text>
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

  const PlaceholderBox = ({ text }: { text: string }) => (
    <View style={styles.infoBox}>
      <Text style={styles.infoBoxText}>{text}</Text>
    </View>
  );

  return (
    <Animated.View style={[styles.sharpPanel, ready ? { height: heightAnim } : null]}>
      <View
        style={styles.panelInner}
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
          {activeTab === 'live' && <PlaceholderBox text="直播搜索结果按相关度展示" />}
          {activeTab === 'article' && <PlaceholderBox text="专栏搜索结果按相关度展示" />}
          {activeTab === 'user' && <PlaceholderBox text="用户搜索结果按相关度展示" />}

          <Text style={styles.panelHint}>提示：当前仅"视频"分类会影响搜索请求参数。</Text>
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
  panelInner: {
    padding: 20,
  },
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
    fontSize: 12,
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
    fontSize: 12,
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
    fontSize: 13,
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

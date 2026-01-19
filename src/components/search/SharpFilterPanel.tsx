import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

const BRAND = '#fb7299';
const BRAND_BG = 'rgba(251, 114, 153, 0.15)';

export type FilterTab = 'video' | 'bangumi' | 'ft' | 'live' | 'article' | 'user';

export type SharpFilterPanelProps = {
  activeTab: FilterTab;
  setActiveTab: (t: FilterTab) => void;
  videoOrder: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
  setVideoOrder: (v: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores') => void;
  videoDuration: 0 | 1 | 2 | 3 | 4;
  setVideoDuration: (v: 0 | 1 | 2 | 3 | 4) => void;
  videoTid: 0 | 1 | 4 | 36 | 188;
  setVideoTid: (v: 0 | 1 | 4 | 36 | 188) => void;
};

// 子组件：分类按钮
const CatBtn = React.memo(function CatBtn({
  tab,
  icon,
  label,
  active,
  onPress,
}: {
  tab: FilterTab;
  icon: string;
  label: string;
  active: boolean;
  onPress: (tab: FilterTab) => void;
}) {
  const handlePress = useCallback(() => onPress(tab), [onPress, tab]);

  return (
    <Pressable
      style={[styles.catBtn, active && styles.catBtnActive]}
      onPress={handlePress}
    >
      <MaterialCommunityIcons name={icon as any} size={22} color={active ? BRAND : colors.textSecondary} />
      <Text style={[styles.catLabel, active && styles.catLabelActive]}>{label}</Text>
    </Pressable>
  );
});

// 子组件：筛选项
const Chip = React.memo(function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.sharpChip, selected && styles.sharpChipSelected]}
      onPress={onPress}
    >
      <Text style={[styles.sharpChipText, selected && styles.sharpChipTextSelected]}>{label}</Text>
    </Pressable>
  );
});

// 子组件：分节标题
const SectionHeader = React.memo(function SectionHeader({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeaderRow}>
      <View style={styles.sectionDot} />
      <Text style={styles.sectionHeaderText}>{title}</Text>
    </View>
  );
});

// 子组件：填充网格
const ChipsGrid = React.memo(function ChipsGrid({ children }: { children: React.ReactNode }) {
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
});

// 子组件：提示框
const PlaceholderBox = React.memo(function PlaceholderBox({ text }: { text: string }) {
  return (
    <View style={styles.infoBox}>
      <Text style={styles.infoBoxText}>{text}</Text>
    </View>
  );
});

// 子组件：视频筛选器
const VideoFilters = React.memo(function VideoFilters({
  videoOrder,
  setVideoOrder,
  videoDuration,
  setVideoDuration,
  videoTid,
  setVideoTid,
}: {
  videoOrder: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
  setVideoOrder: (v: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores') => void;
  videoDuration: 0 | 1 | 2 | 3 | 4;
  setVideoDuration: (v: 0 | 1 | 2 | 3 | 4) => void;
  videoTid: 0 | 1 | 4 | 36 | 188;
  setVideoTid: (v: 0 | 1 | 4 | 36 | 188) => void;
}) {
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
});

function SharpFilterPanelBase(props: SharpFilterPanelProps) {
  const {
    activeTab,
    setActiveTab,
    videoOrder,
    setVideoOrder,
    videoDuration,
    setVideoDuration,
    videoTid,
    setVideoTid,
  } = props;

  // 直接切换，不使用动画延迟
  const handleTabChange = useCallback(
    (tab: FilterTab) => {
      if (tab === activeTab) return;
      setActiveTab(tab);
    },
    [activeTab, setActiveTab]
  );

  return (
    <View style={styles.sharpPanel}>
      <View style={styles.panelInner}>
        <View style={styles.categoryGrid}>
          <CatBtn tab="video" icon="play-box-multiple-outline" label="视频" active={activeTab === 'video'} onPress={handleTabChange} />
          <CatBtn tab="bangumi" icon="movie-open-outline" label="番剧" active={activeTab === 'bangumi'} onPress={handleTabChange} />
          <CatBtn tab="ft" icon="movie-filter-outline" label="影视" active={activeTab === 'ft'} onPress={handleTabChange} />
          <CatBtn tab="live" icon="broadcast" label="直播" active={activeTab === 'live'} onPress={handleTabChange} />
          <CatBtn tab="article" icon="file-document-outline" label="专栏" active={activeTab === 'article'} onPress={handleTabChange} />
          <CatBtn tab="user" icon="account-outline" label="用户" active={activeTab === 'user'} onPress={handleTabChange} />
        </View>

        <View style={styles.detailsWrapper}>
          {activeTab === 'video' && (
            <VideoFilters
              videoOrder={videoOrder}
              setVideoOrder={setVideoOrder}
              videoDuration={videoDuration}
              setVideoDuration={setVideoDuration}
              videoTid={videoTid}
              setVideoTid={setVideoTid}
            />
          )}
          {activeTab === 'bangumi' && <PlaceholderBox text="番剧搜索结果按相关度展示" />}
          {activeTab === 'ft' && <PlaceholderBox text="影视搜索结果按相关度展示" />}
          {activeTab === 'live' && <PlaceholderBox text="直播搜索结果按相关度展示" />}
          {activeTab === 'article' && <PlaceholderBox text="专栏搜索结果按相关度展示" />}
          {activeTab === 'user' && <PlaceholderBox text="用户搜索结果按相关度展示" />}

          <Text style={styles.panelHint}>提示：当前仅"视频"分类会影响搜索请求参数。</Text>
        </View>
      </View>
    </View>
  );
}

const SharpFilterPanel = React.memo(SharpFilterPanelBase);
export default SharpFilterPanel;

const styles = StyleSheet.create({
  sharpPanel: {
    width: '100%',
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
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
    marginTop: 12,
  },
});

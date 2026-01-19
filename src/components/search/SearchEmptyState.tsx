import React from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Text,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AnimatedSearchBar } from '../AnimatedSearchBar';
import type { HotSearchItem } from '../../api/bilibili';

type SearchEmptyStateProps = {
  keyword: string;
  setKeyword: (k: string) => void;
  isFocused: boolean;
  setIsFocused: (f: boolean) => void;
  defaultSearch?: { show_name: string } | null;
  hotSearchList: HotSearchItem[];
  searchHistory: string[];
  onSearchWithKeyword: (kw: string) => void;
  onClearSearchHistory: () => void;
  onSubmitEditing: () => void;
  onClear?: () => void;
};

export default function SearchEmptyState({
  keyword,
  setKeyword,
  isFocused,
  setIsFocused,
  defaultSearch,
  hotSearchList,
  searchHistory,
  onSearchWithKeyword,
  onClearSearchHistory,
  onSubmitEditing,
  onClear,
}: SearchEmptyStateProps) {
  const { width } = useWindowDimensions();
  const isWide = width > 800;

  return (
    <View style={styles.container}>
      {/* 搜索栏区域 */}
      <View style={styles.searchSection}>
        <View style={styles.searchRow}>
          <AnimatedSearchBar
            value={keyword}
            onChangeText={setKeyword}
            isFocused={isFocused}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={defaultSearch?.show_name || '搜索视频、番剧、UP主...'}
            returnKeyType="search"
            onSubmitEditing={onSubmitEditing}
            onClear={onClear}
          />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 搜索历史 - 横向标签 */}
        {searchHistory.length > 0 && (
          <View style={styles.historySection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <MaterialCommunityIcons name="history" size={18} color="rgba(255,255,255,0.5)" />
                <Text style={styles.sectionTitle}>最近搜索</Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.clearBtn, pressed && styles.clearBtnPressed]}
                onPress={onClearSearchHistory}
                hitSlop={8}
              >
                <Text style={styles.clearBtnText}>清除</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.historyScrollContent}
            >
              {searchHistory.slice(0, 15).map((t, idx) => (
                <Pressable
                  key={`history-${idx}`}
                  style={({ pressed }) => [styles.historyChip, pressed && styles.historyChipPressed]}
                  onPress={() => onSearchWithKeyword(t)}
                >
                  <Text style={styles.historyChipText} numberOfLines={1}>{t}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 热搜榜 - Google Play 风格卡片 */}
        <View style={styles.hotSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <MaterialCommunityIcons name="fire" size={18} color="#FB7299" />
              <Text style={styles.sectionTitle}>热门搜索</Text>
            </View>
          </View>
          
          <View style={[styles.hotGrid, isWide && styles.hotGridWide]}>
            {hotSearchList.slice(0, 10).map((item, idx) => {
              const isTop3 = idx < 3;
              return (
                <Pressable
                  key={`hot-${idx}`}
                  style={({ pressed }) => [
                    styles.hotCard,
                    isWide && styles.hotCardWide,
                    pressed && styles.hotCardPressed,
                  ]}
                  onPress={() => onSearchWithKeyword(item.keyword)}
                >
                  <View style={[styles.hotRankBadge, isTop3 && styles.hotRankBadgeTop]}>
                    <Text style={[styles.hotRankText, isTop3 && styles.hotRankTextTop]}>
                      {idx + 1}
                    </Text>
                  </View>
                  <Text style={styles.hotCardText} numberOfLines={1}>
                    {item.show_name || item.keyword}
                  </Text>
                  {isTop3 && (
                    <MaterialCommunityIcons name="trending-up" size={14} color="#FB7299" />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 快捷入口 */}
        <View style={styles.quickSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <MaterialCommunityIcons name="compass-outline" size={18} color="rgba(255,255,255,0.5)" />
              <Text style={styles.sectionTitle}>发现更多</Text>
            </View>
          </View>
          
          <View style={styles.quickGrid}>
            <Pressable
              style={({ pressed }) => [styles.quickCard, pressed && styles.quickCardPressed]}
              onPress={() => onSearchWithKeyword('番剧')}
            >
              <View style={[styles.quickIcon, { backgroundColor: 'rgba(251,114,153,0.15)' }]}>
                <MaterialCommunityIcons name="television-classic" size={22} color="#FB7299" />
              </View>
              <Text style={styles.quickText}>番剧</Text>
            </Pressable>
            
            <Pressable
              style={({ pressed }) => [styles.quickCard, pressed && styles.quickCardPressed]}
              onPress={() => onSearchWithKeyword('电影')}
            >
              <View style={[styles.quickIcon, { backgroundColor: 'rgba(79,172,254,0.15)' }]}>
                <MaterialCommunityIcons name="movie-open" size={22} color="#4facfe" />
              </View>
              <Text style={styles.quickText}>影视</Text>
            </Pressable>
            
            <Pressable
              style={({ pressed }) => [styles.quickCard, pressed && styles.quickCardPressed]}
              onPress={() => onSearchWithKeyword('直播')}
            >
              <View style={[styles.quickIcon, { backgroundColor: 'rgba(67,233,123,0.15)' }]}>
                <MaterialCommunityIcons name="broadcast" size={22} color="#43e97b" />
              </View>
              <Text style={styles.quickText}>直播</Text>
            </Pressable>
            
            <Pressable
              style={({ pressed }) => [styles.quickCard, pressed && styles.quickCardPressed]}
              onPress={() => onSearchWithKeyword('专栏')}
            >
              <View style={[styles.quickIcon, { backgroundColor: 'rgba(161,140,209,0.15)' }]}>
                <MaterialCommunityIcons name="file-document-outline" size={22} color="#a18cd1" />
              </View>
              <Text style={styles.quickText}>专栏</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  searchSection: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 480,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 28,
  },
  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
  },
  // History section
  historySection: {
    marginTop: 4,
  },
  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  clearBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  clearBtnText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.4)',
  },
  historyScrollContent: {
    gap: 10,
    paddingRight: 24,
  },
  historyChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  historyChipPressed: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  historyChipText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
  },
  // Hot section
  hotSection: {},
  hotGrid: {
    gap: 8,
  },
  hotGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  hotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    gap: 12,
  },
  hotCardWide: {
    width: '48%',
    marginRight: '2%',
  },
  hotCardPressed: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  hotRankBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hotRankBadgeTop: {
    backgroundColor: 'rgba(251,114,153,0.2)',
  },
  hotRankText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.4)',
  },
  hotRankTextTop: {
    color: '#FB7299',
  },
  hotCardText: {
    flex: 1,
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
  },
  // Quick section
  quickSection: {},
  quickGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  quickCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 20,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    gap: 10,
  },
  quickCardPressed: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  quickIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.8)',
  },
});

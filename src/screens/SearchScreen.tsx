import React, { useMemo, useState } from 'react';
import { View, StyleSheet, TextInput, FlatList, Keyboard, useWindowDimensions, Pressable, Text, ScrollView, Image } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../theme/colors';
import { searchVideos } from '../api/bilibili';
import { VideoCard } from '../types/video';
import type { RootStackParamList } from '../navigation/RootNavigator';


type Navigation = NativeStackNavigationProp<RootStackParamList>;

const CHIPS = ['全部', '动画', '科技', '游戏', '影视', '生活'];

export default function SearchScreen() {
  const navigation = useNavigation<Navigation>();
  const [keyword, setKeyword] = useState('');
  const [videos, setVideos] = useState<VideoCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeChip, setActiveChip] = useState<string>('全部');
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const handleSubmit = async () => {
    const value = keyword.trim();
    if (!value) return;
    setLoading(true);
    try {
      const result = await searchVideos(value);
      setVideos(result);
      Keyboard.dismiss();
    } catch (e) {
      console.warn('search error', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePress = (video: VideoCard) => {
    navigation.navigate('VideoDetail', { video });
  };

  const filteredVideos = useMemo(() => {
    if (activeChip === '全部') return videos;
    return videos.filter((item) => item.tag === activeChip);
  }, [activeChip, videos]);

  return (
    <View style={[styles.container, isLandscape && styles.containerLandscape]}>
      <View style={styles.header}>
        <View style={styles.searchBarRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="输入关键词搜索视频"
            placeholderTextColor={colors.textSecondary}
            value={keyword}
            onChangeText={setKeyword}
            returnKeyType="search"
            onSubmitEditing={handleSubmit}
          />
          <Pressable style={styles.searchButton} android_ripple={{ color: 'rgba(255,255,255,0.16)' }} onPress={handleSubmit}>
            <Text style={styles.searchButtonText}>搜索</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.chipsBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
        >
          {CHIPS.map((chip) => {
            const active = chip === activeChip;
            return (
              <Pressable
                key={chip}
                style={[styles.chip, active && styles.chipActive]}
                android_ripple={{ color: 'rgba(255,255,255,0.12)', borderless: true }}
                onPress={() => setActiveChip(chip)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={filteredVideos}
        keyExtractor={(item, index) => `${item.bvid}_${index}`}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
            onPress={() => handlePress(item)}
          >
            <View style={styles.thumbBox}>
              <Image source={{ uri: item.cover }} style={styles.thumbImg} />
              <View style={styles.durationPill}>
                <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
              </View>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {item.upName} · {formatCount(item.play)}播放 · {formatCount(item.danmaku)}弹幕
              </Text>
            </View>
          </Pressable>
        )}
        contentContainerStyle={styles.listContent}
        refreshing={loading}
        onRefresh={handleSubmit}
      />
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
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: colors.background,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    height: 40,
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceMuted,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginRight: 8,
  },
  searchButton: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchButtonText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  chipsBar: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  chipsContent: {
    paddingRight: 24,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    marginRight: 10,
  },
  chipActive: {
    backgroundColor: colors.textPrimary,
  },
  chipText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.background,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  card: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  thumbBox: {
    width: 320,
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 11,
    color: '#fff',
  },
  cardInfo: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  cardMeta: {
    fontSize: 13,
    color: colors.textSecondary,
  },
});

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const hh = String(hours).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

function formatCount(value: number): string {
  if (value >= 100000000) return (value / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
  if (value >= 10000) return (value / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  return String(value ?? 0);
}

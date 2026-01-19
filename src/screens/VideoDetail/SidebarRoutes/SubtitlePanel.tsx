import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';
import { fetchSubtitleByUrl, fetchVideoSubtitle } from '../../../api/bilibili';
import { useMemo, useRef } from 'react';

interface SubtitleItem {
  id: number;
  lan: string;
  lan_doc: string;
  subtitle_url: string;
  is_lock?: boolean;
  author_mid?: number;
}

interface SubtitlePanelProps {
  subtitles: SubtitleItem[];
  aid: number;
  cid: number;
  bvid?: string;
  onBack: () => void;
}

export const SubtitlePanel: React.FC<SubtitlePanelProps> = ({ subtitles, aid, cid, bvid, onBack }) => {
  // 过滤掉没有 URL 的字幕 - 但现在我们通过 API 获取，所以保留所有字幕
  const validSubtitles = useMemo(() => subtitles.filter(s => s.id > 0), [subtitles]);

  const [selectedId, setSelectedId] = useState<number | null>(
    validSubtitles.length > 0 ? validSubtitles[0].id : null
  );
  const [loading, setLoading] = useState(false);
  const [subtitleContent, setSubtitleContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const lastFetchIdRef = useRef<number | null>(null);

  const fetchSubtitle = useCallback(async (item: SubtitleItem) => {
    if (lastFetchIdRef.current === item.id) {
      // 已经是最新内容，避免重复请求导致闪烁
      return;
    }
    lastFetchIdRef.current = item.id;
    setLoading(true);
    setError(null);
    setSubtitleContent('');

    try {
      let data: Array<{ from: number; to: number; content: string }> | null = null;

      // 优先使用已知的 subtitle_url，避免再次请求列表触发 412
      if (item.subtitle_url) {
        data = await fetchSubtitleByUrl(item.subtitle_url, bvid);
      }
      if (!data) {
        data = await fetchVideoSubtitle(aid, cid, item.id, bvid, item.subtitle_url);
      }

      if (data && Array.isArray(data) && data.length > 0) {
        const lines = data.map((line) => {
          const fromTime = formatTime(line.from);
          const content = line.content || '';
          return `[${fromTime}] ${content}`;
        }).join('\n\n');
        setSubtitleContent(lines);
      } else {
        setError('无法加载字幕内容');
      }
    } catch (e: any) {
      setError(e?.message || '加载字幕失败');
    } finally {
      setLoading(false);
    }
  }, [aid, bvid, cid]);

  // 当字幕列表变化时，确保选中项有效
  useEffect(() => {
    if (validSubtitles.length === 0) {
      setSelectedId(null);
      setSubtitleContent('');
      setError(null);
      setLoading(false);
      lastFetchIdRef.current = null;
      return;
    }
    if (selectedId === null || !validSubtitles.some(s => s.id === selectedId)) {
      setSelectedId(validSubtitles[0].id);
      lastFetchIdRef.current = null; // 新选项需要刷新
    }
  }, [validSubtitles, selectedId]);

  // 选中项变化时拉取字幕
  useEffect(() => {
    if (validSubtitles.length === 0) return;
    if (selectedId === null) return;
    const item = validSubtitles.find(s => s.id === selectedId);
    if (item) {
      fetchSubtitle(item);
    }
  }, [selectedId, validSubtitles, fetchSubtitle]);

  const formatTime = (seconds: number): string => {
    if (!isFinite(seconds)) return '0:00';
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${min}:${sec.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  if (validSubtitles.length === 0) {
    return (
      <View style={styles.root}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={onBack}>
            <MaterialCommunityIcons name="arrow-left" size={18} color="#ddd" />
            <Text style={styles.backText}>字幕</Text>
          </Pressable>
        </View>
        <View style={styles.center}>
          <Text style={styles.emptyText}>
            {subtitles.length === 0 ? '该视频暂无字幕' : '该视频有字幕，但无法访问字幕文件'}
          </Text>
        </View>
      </View>
    );
  }

  const selectedSubtitle = validSubtitles.find(s => s.id === selectedId);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={onBack}>
          <MaterialCommunityIcons name="arrow-left" size={18} color="#ddd" />
          <Text style={styles.backText}>字幕</Text>
        </Pressable>
      </View>

      <View style={styles.container}>
        <View style={styles.listSection}>
          <Text style={styles.sectionTitle}>选择语言 ({validSubtitles.length})</Text>
          <ScrollView contentContainerStyle={styles.listContent}>
            {validSubtitles.map((item) => (
              <Pressable
                key={item.id}
                style={[styles.listItem, selectedId === item.id && styles.listItemActive]}
                onPress={() => setSelectedId(item.id)}
              >
                <Text
                  style={[
                    styles.listItemText,
                    selectedId === item.id && styles.listItemTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {item.lan_doc}
                </Text>
                {item.is_lock && (
                  <MaterialCommunityIcons name="lock" size={14} color={colors.textSecondary} />
                )}
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.previewSection}>
          <Text style={styles.sectionTitle}>字幕预览</Text>
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.hint}>加载中...</Text>
            </View>
          ) : error ? (
            <View style={styles.center}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.previewContent}>
              {selectedSubtitle && (
                <Text style={styles.metaText}>
                  当前: {selectedSubtitle.lan_doc}
                  {selectedSubtitle.is_lock && ' · 已锁定'}
                </Text>
              )}
              <Text style={styles.contentText}>
                {subtitleContent || '暂无字幕内容'}
              </Text>
            </ScrollView>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  backText: {
    color: '#ddd',
    fontSize: 13,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  listSection: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: colors.borderSoft,
  },
  listContent: {
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 12,
    color: colors.textSecondary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontWeight: '600',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  listItemActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  listItemText: {
    fontSize: 13,
    color: colors.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  listItemTextActive: {
    color: '#10b981',
    fontWeight: '600',
  },
  previewSection: {
    flex: 1.5,
  },
  previewContent: {
    padding: 12,
    gap: 8,
  },
  metaText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  contentText: {
    fontSize: 12,
    color: colors.textPrimary,
    lineHeight: 18,
    fontFamily: 'Platform',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  hint: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 12,
    color: '#fb7299',
  },
});

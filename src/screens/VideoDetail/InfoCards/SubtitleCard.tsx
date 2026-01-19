import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export interface SubtitleItem {
  id: number;
  lan: string;
  lan_doc: string;
  subtitle_url: string;
}

interface SubtitleCardProps {
  subtitles: SubtitleItem[];
  onPress?: () => void;
}

export const SubtitleCard: React.FC<SubtitleCardProps> = ({ subtitles, onPress }) => {
  const count = subtitles.length;
  const languages = subtitles.map(s => s.lan_doc).join('、');

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
    >
      <View style={styles.metaLine}>
        <View style={styles.typeDot} />
        <Text style={styles.metaText}>CC 字幕</Text>
        <Text style={styles.metaTextSub} numberOfLines={1}>{`· ${count} 种语言`}</Text>
      </View>
      <Text style={styles.mainLine} numberOfLines={1}>
        {languages || '字幕加载中...'}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: 54,
    backgroundColor: '#0a0a0a',
    borderRadius: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    borderBottomColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  typeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#10b981',
  },
  metaText: {
    fontSize: 10,
    color: '#555',
  },
  metaTextSub: {
    flex: 1,
    fontSize: 10,
    color: '#555',
    opacity: 0.5,
  },
  mainLine: {
    fontSize: 13,
    color: '#d0d0d0',
    lineHeight: 18,
  },
});

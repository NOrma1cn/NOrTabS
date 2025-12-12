import React from 'react';
import { Pressable, StyleSheet, Text, View, Linking } from 'react-native';

interface BgmMusicInfoCardProps {
  tagName: string;
  musicId?: string;
  jumpUrl?: string;
}

export const BgmMusicInfoCard: React.FC<BgmMusicInfoCardProps> = ({ tagName, musicId, jumpUrl }) => {
  return (
    <Pressable
      style={styles.card}
      onPress={() => {
        if (jumpUrl) {
          Linking.openURL(jumpUrl).catch(() => {});
        }
      }}
      android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
    >
      <View style={styles.metaLine}>
        <View style={styles.typeDot} />
        <Text style={styles.metaText}>听歌识曲</Text>
        {!!musicId && <Text style={styles.metaTextSub} numberOfLines={1}>{`· ${musicId}`}</Text>}
      </View>
      <Text style={styles.mainLine} numberOfLines={1}>
        {tagName || '未识别到背景音乐'}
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
    backgroundColor: '#4e9cff',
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

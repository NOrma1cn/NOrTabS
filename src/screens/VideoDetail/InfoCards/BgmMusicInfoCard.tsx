import React from 'react';
import { Pressable, StyleSheet, Text, View, Linking } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';

interface BgmMusicInfoCardProps {
  tagName: string;
  musicId?: string;
  jumpUrl?: string;
}

export const BgmMusicInfoCard: React.FC<BgmMusicInfoCardProps> = ({ tagName, musicId, jumpUrl }) => {
  if (!tagName) return null;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed
      ]}
      onPress={() => {
        if (jumpUrl) {
          Linking.openURL(jumpUrl).catch(() => {});
        }
      }}
      android_ripple={{ color: 'rgba(78, 156, 255, 0.1)' }}
    >
      <View style={styles.iconContainer}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name="music-note" size={24} color="#4e9cff" />
        </View>
      </View>
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.typeLabel}>听歌识曲</Text>
          {!!musicId && <Text style={styles.idText}>ID: {musicId}</Text>}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {tagName}
        </Text>
      </View>

      <MaterialCommunityIcons name="chevron-right" size={20} color="rgba(255,255,255,0.3)" />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: 72,
    backgroundColor: 'rgba(78, 156, 255, 0.05)',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(78, 156, 255, 0.1)',
    marginBottom: 10,
  },
  cardPressed: {
    backgroundColor: 'rgba(78, 156, 255, 0.08)',
    transform: [{ scale: 0.99 }],
  },
  iconContainer: {
    marginRight: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(78, 156, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  typeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4e9cff',
    backgroundColor: 'rgba(78, 156, 255, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  idText: {
    fontSize: 10,
    color: colors.textSecondary,
    opacity: 0.6,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
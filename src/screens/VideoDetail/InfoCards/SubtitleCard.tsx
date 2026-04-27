import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../theme/colors';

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
  if (!subtitles || subtitles.length === 0) return null;

  const count = subtitles.length;
  const languages = subtitles.map(s => s.lan_doc).join(' · ');

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed
      ]}
      onPress={onPress}
      android_ripple={{ color: 'rgba(16, 185, 129, 0.1)' }}
    >
      <View style={styles.iconContainer}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name="closed-caption" size={24} color="#10b981" />
        </View>
      </View>
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.typeLabel}>CC 字幕</Text>
          <Text style={styles.countText}>{count} 种语言可用</Text>
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {languages}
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
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.1)',
    marginBottom: 10,
  },
  cardPressed: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    transform: [{ scale: 0.99 }],
  },
  iconContainer: {
    marginRight: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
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
    color: '#10b981',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  countText: {
    fontSize: 10,
    color: colors.textSecondary,
    opacity: 0.6,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
});
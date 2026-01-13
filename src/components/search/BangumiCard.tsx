import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

const BRAND = '#fb7299';
const BRAND_BG = 'rgba(251, 114, 153, 0.15)';

export type BangumiCardProps = {
  title: string;
  coverUrl?: string;
  vipLabel?: string;
  epsLabel?: string;
  rating?: number | null;
  meta?: string[];
  tags?: string[];
  desc?: string;
  onPress?: () => void;
  onPressWatch?: () => void;
  onPressFollow?: () => void;
};

export default function BangumiCard(props: BangumiCardProps) {
  const { title, coverUrl, vipLabel, epsLabel, rating, meta, tags, desc, onPress, onPressWatch, onPressFollow } = props;

  const ratingText = typeof rating === 'number' && Number.isFinite(rating) ? rating.toFixed(1).replace(/\.0$/, '') : '';
  const metaText = Array.isArray(meta) ? meta.filter(Boolean).join('  ·  ') : '';
  const showTags = Array.isArray(tags) && tags.length > 0;

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.posterWrapper}>
        {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.posterImg} resizeMode="cover" />}
        {!!vipLabel && (
          <View style={styles.badgeVip}>
            <Text style={styles.badgeVipText}>{vipLabel}</Text>
          </View>
        )}
        {!!epsLabel && (
          <View style={styles.badgeEps}>
            <Text style={styles.badgeEpsText}>{epsLabel}</Text>
          </View>
        )}
      </View>

      <View style={styles.infoWrapper}>
        <View>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!ratingText && (
              <View style={styles.ratingWrap}>
                <Text style={styles.rating}>{ratingText}</Text>
                <Text style={styles.ratingUnit}>分</Text>
              </View>
            )}
          </View>

          {!!metaText && (
            <Text style={styles.metaRow} numberOfLines={1}>
              {metaText}
            </Text>
          )}

          {showTags && (
            <View style={styles.tagsRow}>
              {(tags || []).slice(0, 8).map((t) => (
                <View key={t} style={styles.tagPill}>
                  <Text style={styles.tagText} numberOfLines={1}>
                    {t}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {!!desc && (
            <Text style={styles.descText} numberOfLines={2}>
              {desc}
            </Text>
          )}
        </View>

        <View style={styles.actionBar}>
          <Pressable
            style={({ pressed }) => [styles.btnWatch, pressed && styles.btnWatchPressed]}
            android_ripple={{ color: 'rgba(255,255,255,0.16)' }}
            onPress={onPressWatch}
          >
            <MaterialCommunityIcons name="play" size={18} color="#fff" />
            <Text style={styles.btnWatchText}>立即观看</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.btnFollow, pressed && styles.btnFollowPressed]}
            android_ripple={{ color: 'rgba(251,114,153,0.18)' }}
            onPress={onPressFollow}
          >
            <MaterialCommunityIcons name="heart-outline" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: 260,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    backgroundColor: '#1e1e1e',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: '#252525',
  },
  posterWrapper: {
    width: 160,
    height: '100%',
    borderRadius: 8,
    overflow: 'hidden',
    marginRight: 20,
    backgroundColor: '#2c2c2c',
  },
  posterImg: {
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  badgeVip: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: BRAND,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeVipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  badgeEps: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderTopLeftRadius: 8,
  },
  badgeEpsText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.85)',
  },
  infoWrapper: {
    flex: 1,
    minWidth: 0,
    paddingTop: 4,
    paddingBottom: 4,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 12,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 26,
  },
  ratingWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  rating: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffb74d',
    lineHeight: 24,
  },
  ratingUnit: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginLeft: 2,
    paddingBottom: 2,
  },
  metaRow: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: '#2c2c2c',
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
  tagText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.78)',
  },
  descText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    lineHeight: 18,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  btnWatch: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnWatchPressed: {
    backgroundColor: '#ff85a6',
  },
  btnWatchText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  btnFollow: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnFollowPressed: {
    backgroundColor: BRAND_BG,
    borderColor: BRAND,
  },
});

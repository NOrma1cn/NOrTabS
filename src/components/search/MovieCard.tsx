import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

const BRAND = '#fb7299';

export type MovieCardProps = {
  title: string;
  coverUrl?: string;
  score?: number | null;
  meta?: string[];
  tags?: string[];
  cast?: string;
  desc?: string;
  onPress?: () => void;
  onPressWatch?: () => void;
  onPressFav?: () => void;
};

export default function MovieCard(props: MovieCardProps) {
  const { title, coverUrl, score, meta, tags, cast, desc, onPress, onPressWatch, onPressFav } = props;

  const scoreText = typeof score === 'number' && Number.isFinite(score) ? score.toFixed(1).replace(/\.0$/, '') : '';
  const metaItems = Array.isArray(meta) ? meta.filter(Boolean) : [];
  const showTags = Array.isArray(tags) && tags.length > 0;
  const castText = String(cast || '').trim();

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.posterWrapper}>
        {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.posterImg} resizeMode="cover" />}
        {!!scoreText && (
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>{scoreText}</Text>
          </View>
        )}
      </View>

      <View style={styles.infoWrapper}>
        <View>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>

            {showTags && (
              <View style={styles.tagsRow}>
                {(tags || []).slice(0, 3).map((t) => (
                  <View key={t} style={styles.tagPill}>
                    <Text style={styles.tagText} numberOfLines={1}>
                      {t}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {!!metaItems.length && (
            <View style={styles.metaRow}>
              {metaItems.map((m, i) => (
                <React.Fragment key={`${m}_${i}`}>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {m}
                  </Text>
                  {i !== metaItems.length - 1 && <View style={styles.metaDot} />}
                </React.Fragment>
              ))}
            </View>
          )}

          {!!castText && (
            <View style={styles.castRow}>
              <Text style={styles.castLabel}>主演:</Text>
              <Text style={styles.castText} numberOfLines={1}>
                {castText}
              </Text>
            </View>
          )}

          {!!desc && (
            <Text style={styles.desc} numberOfLines={2}>
              {desc}
            </Text>
          )}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            style={({ pressed }) => [styles.btnWatch, pressed && styles.btnWatchPressed]}
            android_ripple={{ color: 'rgba(255,255,255,0.16)' }}
            onPress={onPressWatch}
          >
            <MaterialCommunityIcons name="play" size={18} color="#fff" />
            <Text style={styles.btnWatchText}>立即观看</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.btnFav, pressed && styles.btnFavPressed]}
            android_ripple={{ color: 'rgba(255,255,255,0.10)' }}
            onPress={onPressFav}
          >
            <MaterialCommunityIcons name="bookmark-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.btnFavText}>追剧</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: 280,
    flexDirection: 'row',
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderRadius: 14,
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: '#171717',
  },

  posterWrapper: {
    width: 185,
    height: '100%',
    backgroundColor: '#222',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.10)',
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  scoreBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: BRAND,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scoreText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },

  infoWrapper: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 18,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    lineHeight: 26,
  },

  tagsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  tagText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '700',
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  metaText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.62)',
  },
  metaDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },

  castRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    borderStyle: 'dashed',
  },
  castLabel: {
    color: BRAND,
    fontSize: 12,
    fontWeight: '800',
    marginRight: 6,
  },
  castText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    color: 'rgba(255,255,255,0.78)',
  },

  desc: {
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.55)',
  },

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
  },
  btnWatch: {
    flex: 1,
    height: 44,
    borderRadius: 10,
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
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },

  btnFav: {
    width: 120,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnFavPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: 'rgba(255,255,255,0.24)',
  },
  btnFavText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
});

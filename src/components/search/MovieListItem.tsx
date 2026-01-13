import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { parseHighlightedText } from '../../utils/searchHelpers';

const ACCENT = '#E50914';

export type MovieListItemProps = {
  coverUrl?: string;
  badgeText?: string;
  badgeColor?: string;
  badgeTextColor?: string;
  titleHtml: string;
  subtitle?: string;
  ratingText?: string;
  ratingLabel?: string;
  tags?: string[];
  metaText?: string;
  desc?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPress?: () => void;
  onPressPrimary?: () => void;
  onPressSecondary?: () => void;
};

function renderHighlightedTitle(html: string) {
  const parts = parseHighlightedText(html);
  return (
    <Text style={styles.title} numberOfLines={1}>
      {parts.map((p, i) => (
        <Text key={`mt_${i}`} style={p.highlight ? styles.keyword : undefined}>
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

function MovieListItemBase(props: MovieListItemProps) {
  const {
    coverUrl,
    badgeText,
    badgeColor,
    badgeTextColor,
    titleHtml,
    subtitle,
    ratingText,
    ratingLabel,
    tags,
    metaText,
    desc,
    primaryLabel,
    secondaryLabel,
    onPress,
    onPressPrimary,
    onPressSecondary,
  } = props;

  const showTags = Array.isArray(tags) && tags.length > 0;
  const resolvedPrimary = String(primaryLabel || '').trim() || '观看正片';
  const resolvedSecondary = String(secondaryLabel || '').trim() || '加入片单';

  const tagList = useMemo(() => {
    return (tags || []).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3);
  }, [tags]);

  const resolvedRatingText = String(ratingText || '').trim();
  const resolvedRatingLabel = String(ratingLabel || '').trim() || '评分';

  const resolvedBadgeText = String(badgeText || '').trim();
  const resolvedBadgeColor = String(badgeColor || '').trim() || '#FFD700';
  const resolvedBadgeTextColor = String(badgeTextColor || '').trim() || '#000';

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.posterWrapper}>
        {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.posterImg} resizeMode="cover" />}
        {!!resolvedBadgeText && (
          <View style={[styles.badge, { backgroundColor: resolvedBadgeColor }]}>
            <Text style={[styles.badgeText, { color: resolvedBadgeTextColor }]}>{resolvedBadgeText}</Text>
          </View>
        )}
      </View>

      <View style={styles.infoCol}>
        <View style={styles.headerRow}>
          <View style={styles.titleGroup}>
            {renderHighlightedTitle(titleHtml)}
            {!!subtitle && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>

          {!!resolvedRatingText && (
            <View style={styles.ratingBox}>
              <Text style={styles.ratingVal}>{resolvedRatingText}</Text>
              <Text style={styles.ratingLbl}>{resolvedRatingLabel}</Text>
            </View>
          )}
        </View>

        {(showTags || !!metaText) && (
          <View style={styles.metaTagsRow}>
            {tagList.map((t) => (
              <View key={t} style={styles.tagPill}>
                <Text style={styles.tagText} numberOfLines={1}>
                  {t}
                </Text>
              </View>
            ))}
            {!!metaText && (
              <Text style={styles.metaText} numberOfLines={1}>
                {metaText}
              </Text>
            )}
          </View>
        )}

        {!!desc && (
          <Text style={styles.desc} numberOfLines={3}>
            {desc}
          </Text>
        )}

        <View style={styles.actionsRow}>
          <Pressable
            style={({ pressed }) => [styles.btnMain, pressed && styles.btnMainPressed]}
            android_ripple={{ color: 'rgba(0,0,0,0.08)' }}
            onPress={(e) => {
              e.stopPropagation();
              onPressPrimary && onPressPrimary();
            }}
          >
            <MaterialCommunityIcons name="play" size={16} color="#000" />
            <Text style={styles.btnMainText}>{resolvedPrimary}</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.btnSub, pressed && styles.btnSubPressed]}
            android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
            onPress={(e) => {
              e.stopPropagation();
              onPressSecondary && onPressSecondary();
            }}
          >
            <MaterialCommunityIcons name="bookmark-outline" size={16} color={colors.textPrimary} />
            <Text style={styles.btnSubText}>{resolvedSecondary}</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const MovieListItem = React.memo(MovieListItemBase);
export default MovieListItem;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    width: '100%',
    minHeight: 240,
    backgroundColor: '#141414',
    borderRadius: 12,
    padding: 20,
    overflow: 'visible',
    marginTop: 12,
  },
  cardPressed: {
    backgroundColor: '#1f1f1f',
    transform: [{ translateY: -1 }],
  },
  posterWrapper: {
    width: 140,
    height: 210,
    borderRadius: 8,
    marginTop: -30,
    position: 'relative',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  posterImg: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#222',
  },
  badge: {
    position: 'absolute',
    top: -6,
    left: -6,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#000',
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    marginLeft: 24,
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  titleGroup: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    lineHeight: 30,
  },
  keyword: {
    color: ACCENT,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    fontWeight: '600',
  },
  ratingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  ratingVal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFB02E',
  },
  ratingLbl: {
    fontSize: 10,
    color: '#666',
    marginTop: 2,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  metaTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  tagText: {
    fontSize: 12,
    color: '#ccc',
    fontWeight: '600',
  },
  metaText: {
    fontSize: 13,
    color: '#9ca3af',
    fontWeight: '600',
  },
  desc: {
    fontSize: 14,
    color: '#888',
    lineHeight: 20,
    marginBottom: 20,
    maxWidth: '95%',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 'auto',
  },
  btnMain: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 6,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnMainPressed: {
    backgroundColor: '#e0e0e0',
  },
  btnMainText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#000',
  },
  btnSub: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#444',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnSubPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderColor: '#888',
  },
  btnSubText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
});

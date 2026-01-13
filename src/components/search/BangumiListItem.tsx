import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { parseHighlightedText, formatCount } from '../../utils/searchHelpers';

const BRAND = '#fb7299';

export type BangumiListItemProps = {
  coverUrl?: string;
  cornerBadgeText?: string;
  cornerBadgeColor?: string;
  bottomBadgeText?: string;
  titleHtml: string;
  scoreText?: string;
  yearText?: string;
  areaText?: string;
  tags?: string[];
  desc?: string;
  updateInfo?: string;
  onPress?: () => void;
  onPressFav?: () => void;
};

function renderHighlightedTitle(html: string) {
  const parts = parseHighlightedText(html);
  return (
    <Text style={styles.title} numberOfLines={1}>
      {parts.map((p, i) => (
        <Text key={`t_${i}`} style={p.highlight ? styles.keyword : undefined}>
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

function BangumiListItemBase(props: BangumiListItemProps) {
  const {
    coverUrl,
    cornerBadgeText,
    cornerBadgeColor,
    bottomBadgeText,
    titleHtml,
    scoreText,
    yearText,
    areaText,
    tags,
    desc,
    updateInfo,
    onPress,
    onPressFav,
  } = props;

  const metaTags = useMemo(() => {
    const out: Array<{ type: 'plain' | 'pill'; text: string }> = [];
    if (yearText) out.push({ type: 'plain', text: yearText });
    if (areaText) out.push({ type: 'plain', text: areaText });
    (tags || []).slice(0, 2).forEach((t) => {
      if (t) out.push({ type: 'pill', text: t });
    });
    return out;
  }, [areaText, tags, yearText]);

  const resolvedCornerColor = cornerBadgeColor || BRAND;
  const showFav = typeof onPressFav === 'function';

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.coverWrap}>
        {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.coverImg} resizeMode="cover" />}
        {!!cornerBadgeText && (
          <View style={[styles.badgeCorner, { backgroundColor: resolvedCornerColor }]}>
            <Text style={styles.badgeCornerText}>{cornerBadgeText}</Text>
          </View>
        )}
        {!!bottomBadgeText && (
          <View style={styles.badgeBottom}>
            <Text style={styles.badgeBottomText}>{bottomBadgeText}</Text>
          </View>
        )}
      </View>

      <View style={styles.infoWrap}>
        <View style={styles.topRow}>
          <View style={styles.titleCol}>{renderHighlightedTitle(titleHtml)}</View>
          {!!scoreText && (
            <Text style={styles.score}>
              {scoreText}
              <Text style={styles.scoreUnit}>分</Text>
            </Text>
          )}
        </View>

        <View style={styles.middle}>
          {!!metaTags.length && (
            <View style={styles.metaRow}>
              {metaTags.map((m, i) => {
                if (m.type === 'pill') {
                  return (
                    <View key={`p_${i}`} style={styles.tagPill}>
                      <Text style={styles.tagPillText} numberOfLines={1}>
                        {m.text}
                      </Text>
                    </View>
                  );
                }
                return (
                  <Text key={`m_${i}`} style={styles.metaText} numberOfLines={1}>
                    {m.text}
                  </Text>
                );
              })}
            </View>
          )}

          {!!desc && (
            <Text style={styles.desc} numberOfLines={2}>
              {desc}
            </Text>
          )}
        </View>

        <View style={styles.bottomRow}>
          <Text style={styles.updateInfo} numberOfLines={1}>
            {updateInfo || ''}
          </Text>

          {showFav && (
            <Pressable
              style={({ pressed }) => [styles.favBtn, pressed && styles.favBtnPressed]}
              onPress={(e) => {
                e.stopPropagation();
                onPressFav();
              }}
              hitSlop={8}
            >
              <MaterialCommunityIcons name="heart-outline" size={14} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const BangumiListItem = React.memo(BangumiListItemBase);
export default BangumiListItem;

export function buildBangumiUpdateInfo(payload: any) {
  const play =
    payload?.play ||
    payload?.stat?.view ||
    payload?.stat?.play ||
    payload?.play_count ||
    payload?.view ||
    payload?.views;
  const follow = payload?.follow || payload?.favorites || payload?.favorite || payload?.stat?.follow || payload?.stat?.favorite;
  const playText = formatCount(play);
  const followText = formatCount(follow);
  const parts: string[] = [];
  if (playText) parts.push(`${playText}播放`);
  if (followText) parts.push(`${followText}追番`);
  return parts.join(' · ');
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: 140,
    marginTop: 12,
    flexDirection: 'row',
    borderRadius: 8,
    backgroundColor: '#181818',
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: '#222222',
  },
  coverWrap: {
    width: 105,
    height: '100%',
    position: 'relative',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  badgeCorner: {
    position: 'absolute',
    top: 4,
    left: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  badgeCornerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#fff',
  },
  badgeBottom: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  badgeBottomText: {
    fontSize: 10,
    color: '#fff',
  },
  infoWrap: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: 'rgba(224,224,224,0.95)',
    lineHeight: 20,
  },
  keyword: {
    color: BRAND,
    fontStyle: 'normal',
  },
  score: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffa000',
  },
  scoreUnit: {
    fontSize: 11,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.35)',
  },
  middle: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.55)',
  },
  tagPill: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tagPillText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '600',
  },
  desc: {
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.42)',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  updateInfo: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    color: 'rgba(255,255,255,0.55)',
  },
  favBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2a2a2a',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favBtnPressed: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },
});

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { colors } from '../../theme/colors';
import { parseHighlightedText } from '../../utils/searchHelpers';

const TW_PURPLE = '#9147ff';
const TW_LIVE = '#eb0400';

export type LiveListItemProps = {
  coverUrl?: string;
  liveBadgeText?: string;
  viewersText?: string;
  avatarUrl?: string;
  titleHtml: string;
  username?: string;
  category?: string;
  tags?: string[];
  onPress?: () => void;
};

function renderHighlightedTitle(html: string) {
  const parts = parseHighlightedText(html);
  return (
    <Text style={styles.title} numberOfLines={1}>
      {parts.map((p, i) => (
        <Text key={`lt_${i}`} style={p.highlight ? styles.keyword : undefined}>
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

function LiveListItemBase(props: LiveListItemProps) {
  const { coverUrl, liveBadgeText, viewersText, avatarUrl, titleHtml, username, category, tags, onPress } = props;

  const tagList = useMemo(() => {
    return (tags || []).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 6);
  }, [tags]);

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.coverWrapper}>
        <View style={styles.coverBox}>
          {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.coverImg} resizeMode="cover" />}

          <View style={styles.badgeLive} pointerEvents="none">
            <Text style={styles.badgeLiveText}>{String(liveBadgeText || 'LIVE')}</Text>
          </View>

          {!!viewersText && (
            <View style={styles.badgeViewers} pointerEvents="none">
              <Text style={styles.badgeViewersText} numberOfLines={1}>
                {viewersText}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.infoBox}>
        {!!avatarUrl && <SmartImage uri={avatarUrl} variant="cover" style={styles.avatar} />}

        <View style={styles.textCol}>
          {renderHighlightedTitle(titleHtml)}
          {!!username && (
            <Text style={styles.username} numberOfLines={1}>
              {username}
            </Text>
          )}
          {!!category && (
            <Text style={styles.category} numberOfLines={1}>
              {category}
            </Text>
          )}

          {!!tagList.length && (
            <View style={styles.tagRow}>
              {tagList.map((t) => (
                <View key={t} style={styles.tagPill}>
                  <Text style={styles.tagText} numberOfLines={1}>
                    {t}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const LiveListItem = React.memo(LiveListItemBase);
export default LiveListItem;

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: 'transparent',
    marginTop: 12,
  },
  coverWrapper: {
    width: '100%',
    position: 'relative',
  },
  coverBox: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#222',
    overflow: 'hidden',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  badgeLive: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: TW_LIVE,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeLiveText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  badgeViewers: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    maxWidth: '72%',
  },
  badgeViewersText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  infoBox: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#efeff1',
    lineHeight: 20,
  },
  keyword: {
    color: TW_PURPLE,
  },
  username: {
    fontSize: 14,
    color: '#adadb8',
  },
  category: {
    fontSize: 14,
    color: '#adadb8',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: '#29292e',
  },
  tagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#adadb8',
  },
});

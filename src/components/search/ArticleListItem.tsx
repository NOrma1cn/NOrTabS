import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { BlurView } from 'expo-blur';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { parseHighlightedText } from '../../utils/searchHelpers';
import { useResponsive } from '../../utils/responsive';

export type ArticleListItemProps = {
  coverUrl?: string;
  categoryText?: string;
  titleHtml: string;
  desc?: string;
  authorName?: string;
  authorAvatarUrl?: string;
  onPressAuthorAvatar?: () => void;
  dateText?: string;
  likeText?: string;
  replyText?: string;
  onPress?: () => void;
};

function ArticleListItemBase(props: ArticleListItemProps) {
  const {
    coverUrl,
    categoryText,
    titleHtml,
    desc,
    authorName,
    authorAvatarUrl,
    onPressAuthorAvatar,
    dateText,
    likeText,
    replyText,
    onPress,
  } = props;

  const { scale, moderateScale } = useResponsive();

  const showCategory = String(categoryText || '').trim();
  const showAuthor = String(authorName || '').trim();
  const showDate = String(dateText || '').trim();
  const showLike = String(likeText || '').trim();
  const showReply = String(replyText || '').trim();

  function renderHighlightedTitle(html: string) {
    const parts = parseHighlightedText(html);
    return (
      <Text style={[styles.title, { fontSize: moderateScale(20), lineHeight: moderateScale(26) }]} numberOfLines={2}>
        {parts.map((p, i) => (
          <Text key={`at_${i}`} style={p.highlight ? { color: colors.accent } : undefined}>
            {p.text}
          </Text>
        ))}
      </Text>
    );
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        {
          height: moderateScale(140, 0.3),
          borderRadius: moderateScale(12),
          marginTop: moderateScale(10),
        },
        pressed && styles.cardPressed
      ]}
      onPress={onPress}
    >
      <View style={[styles.content, { padding: moderateScale(12) }]}>
        <View style={[styles.posterWrap, { marginRight: moderateScale(16), borderRadius: moderateScale(8) }]}>
          {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.posterImg} contentFit="cover" />}
        </View>

        <View style={styles.infoCol}>
          <View style={[styles.headerRow, { marginBottom: moderateScale(4) }]}>
            {!!showCategory && (
              <View style={[styles.categoryTag, { paddingHorizontal: moderateScale(6), paddingVertical: moderateScale(1.5), borderRadius: moderateScale(4) }]}>
                <Text style={[styles.categoryText, { fontSize: moderateScale(10) }]} numberOfLines={1}>
                  {showCategory}
                </Text>
              </View>
            )}
          </View>

          {renderHighlightedTitle(titleHtml)}

          {!!desc && (
            <Text style={[styles.desc, { fontSize: moderateScale(12), lineHeight: moderateScale(16), marginBottom: moderateScale(8) }]} numberOfLines={2}>
              {desc}
            </Text>
          )}

          <View style={[styles.footer, { paddingTop: moderateScale(8) }]}>
            <View style={styles.authorBox}>
              {!!authorAvatarUrl && (
                <Pressable
                  onPress={(e) => {
                    try { (e as any)?.stopPropagation?.(); } catch {}
                    onPressAuthorAvatar && onPressAuthorAvatar();
                  }}
                  disabled={!onPressAuthorAvatar}
                >
                  <SmartImage uri={authorAvatarUrl} variant="cover" style={[styles.avatar, { width: moderateScale(20), height: moderateScale(20), borderRadius: moderateScale(10) }]} />
                </Pressable>
              )}
              {!!showAuthor && (
                <Text style={[styles.authorName, { fontSize: moderateScale(12), marginLeft: moderateScale(6) }]} numberOfLines={1}>
                  {showAuthor}
                </Text>
              )}
              {!!showDate && (
                <Text style={[styles.dateText, { fontSize: moderateScale(11), marginLeft: moderateScale(6) }]} numberOfLines={1}>
                  {showDate}
                </Text>
              )}
            </View>

            <View style={[styles.statsBox, { gap: moderateScale(10), marginLeft: moderateScale(10) }]}>
              {!!showLike && (
                <View style={[styles.stat, { gap: moderateScale(4) }]}>
                  <MaterialCommunityIcons name="thumb-up-outline" size={moderateScale(13)} color="rgba(255,255,255,0.85)" />
                  <Text style={[styles.statText, { fontSize: moderateScale(11) }]}>{showLike}</Text>
                </View>
              )}
              {!!showReply && (
                <View style={[styles.stat, { gap: moderateScale(4) }]}>
                  <MaterialCommunityIcons name="comment-outline" size={moderateScale(13)} color="rgba(255,255,255,0.85)" />
                  <Text style={[styles.statText, { fontSize: moderateScale(11) }]}>{showReply}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const ArticleListItem = React.memo(ArticleListItemBase);
export default ArticleListItem;

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    shadowColor: '#000',
    shadowOpacity: 0.30,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  cardPressed: {
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  posterWrap: {
    height: '100%',
    aspectRatio: 16 / 9,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.25)',
    shadowColor: '#000',
    shadowOpacity: 0.50,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  posterImg: {
    width: '100%',
    height: '100%',
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  categoryTag: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  categoryText: {
    fontWeight: '800',
    color: 'rgba(255,255,255,0.90)',
  },
  title: {
    fontWeight: '800',
    color: colors.textPrimary,
    textShadowColor: 'rgba(0,0,0,0.40)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  desc: {
    color: colors.textSecondary,
    textShadowColor: 'rgba(0,0,0,0.30)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    marginTop: 'auto',
  },
  authorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.30)',
    backgroundColor: colors.surfaceMuted,
  },
  authorName: {
    fontWeight: '800',
    color: colors.textPrimary,
    maxWidth: 150,
  },
  dateText: {
    fontWeight: '700',
    color: 'rgba(255,255,255,0.50)',
  },
  statsBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontWeight: '700',
    color: 'rgba(255,255,255,0.80)',
  },
});

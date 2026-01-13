import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { BlurView } from 'expo-blur';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { parseHighlightedText } from '../../utils/searchHelpers';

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

function renderHighlightedTitle(html: string) {
  const parts = parseHighlightedText(html);
  return (
    <Text style={styles.title} numberOfLines={2}>
      {parts.map((p, i) => (
        <Text key={`at_${i}`} style={p.highlight ? styles.keyword : undefined}>
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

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

  const showCategory = String(categoryText || '').trim();
  const showAuthor = String(authorName || '').trim();
  const showDate = String(dateText || '').trim();
  const showLike = String(likeText || '').trim();
  const showReply = String(replyText || '').trim();

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.bgImg} resizeMode="cover" />}
      <View style={styles.bgExpand}>
        <BlurView intensity={32} tint="dark" style={StyleSheet.absoluteFillObject} />
      </View>

      <View style={styles.overlayA} />
      <View style={styles.overlayB} />

      <View style={styles.content}>
        <View style={styles.posterWrap}>
          {!!coverUrl && <SmartImage uri={coverUrl} variant="cover" style={styles.posterImg} resizeMode="cover" />}
        </View>

        <View style={styles.infoCol}>
          <View style={styles.headerRow}>
            {!!showCategory && (
              <View style={styles.categoryTag}>
                <Text style={styles.categoryText} numberOfLines={1}>
                  {showCategory}
                </Text>
              </View>
            )}
          </View>

          {renderHighlightedTitle(titleHtml)}

          {!!desc && (
            <Text style={styles.desc} numberOfLines={2}>
              {desc}
            </Text>
          )}

          <View style={styles.footer}>
            <View style={styles.authorBox}>
              {!!authorAvatarUrl && (
                <Pressable
                  onPress={(e) => {
                    try { (e as any)?.stopPropagation?.(); } catch {}
                    onPressAuthorAvatar && onPressAuthorAvatar();
                  }}
                  disabled={!onPressAuthorAvatar}
                >
                  <SmartImage uri={authorAvatarUrl} variant="cover" style={styles.avatar} />
                </Pressable>
              )}
              {!!showAuthor && (
                <Text style={styles.authorName} numberOfLines={1}>
                  {showAuthor}
                </Text>
              )}
              {!!showDate && (
                <Text style={styles.dateText} numberOfLines={1}>
                  {showDate}
                </Text>
              )}
            </View>

            <View style={styles.statsBox}>
              {!!showLike && (
                <View style={styles.stat}>
                  <MaterialCommunityIcons name="thumb-up-outline" size={14} color="rgba(255,255,255,0.85)" />
                  <Text style={styles.statText}>{showLike}</Text>
                </View>
              )}
              {!!showReply && (
                <View style={styles.stat}>
                  <MaterialCommunityIcons name="comment-outline" size={14} color="rgba(255,255,255,0.85)" />
                  <Text style={styles.statText}>{showReply}</Text>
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
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    shadowColor: '#000',
    shadowOpacity: 0.30,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    marginTop: 12,
  },
  cardPressed: {
    borderColor: 'rgba(255,255,255,0.16)',
  },
  bgImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    transform: [{ scale: 1.1 }],
  },
  bgExpand: {
    ...StyleSheet.absoluteFillObject,
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
  },
  overlayA: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  overlayB: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '62%',
    backgroundColor: 'rgba(0,0,0,0.30)',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 24,
  },
  posterWrap: {
    height: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 8,
    overflow: 'hidden',
    marginRight: 32,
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
    marginBottom: 8,
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.90)',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
    lineHeight: 30,
    marginBottom: 12,
    textShadowColor: 'rgba(0,0,0,0.30)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  keyword: {
    color: '#E50914',
  },
  desc: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 20,
    marginBottom: 16,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    paddingTop: 12,
    marginTop: 'auto',
  },
  authorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.50)',
    backgroundColor: colors.surface,
  },
  authorName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff',
    maxWidth: 120,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.60)',
    marginLeft: 6,
  },
  statsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginLeft: 12,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.80)',
  },
});

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { parseHighlightedText, HighlightPart } from '../../utils/searchHelpers';

const PRIMARY = '#6C5CE7';
const PRIMARY_LIGHT = '#A29BFE';

export type UserListItemProps = {
  avatarUrl?: string;
  nameHtml: string;
  levelText?: string;
  verified?: boolean;
  bio?: string;
  fansText?: string;
  likesText?: string;
  videosText?: string;
  onPress?: () => void;
  onPressAvatar?: () => void;
  onPressFollow?: () => void;
};

function renderHighlightedName(html: string) {
  const parts = parseHighlightedText(html);
  return (
    <Text style={styles.name} numberOfLines={1}>
      {parts.map((p: HighlightPart, i: number) => (
        <Text key={`un_${i}`} style={p.highlight ? styles.keyword : undefined}>
          {p.text}
        </Text>
      ))}
    </Text>
  );
}

function UserListItemBase(props: UserListItemProps) {
  const {
    avatarUrl,
    nameHtml,
    levelText,
    verified,
    bio,
    fansText,
    likesText,
    videosText,
    onPress,
    onPressAvatar,
    onPressFollow,
  } = props;

  const statLine = useMemo(() => {
    const items: Array<{ label: string; value: string }> = [];
    const f = String(fansText || '').trim();
    const l = String(likesText || '').trim();
    const v = String(videosText || '').trim();
    if (f) items.push({ label: '粉丝', value: f });
    if (l) items.push({ label: '获赞', value: l });
    if (v) items.push({ label: '视频', value: v });
    return items;
  }, [fansText, likesText, videosText]);

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <Pressable
        style={styles.avatarWrap}
        onPress={(e) => {
          try { (e as any)?.stopPropagation?.(); } catch {}
          onPressAvatar && onPressAvatar();
        }}
        disabled={!onPressAvatar}
      >
        {!!avatarUrl && <SmartImage uri={avatarUrl} variant="cover" style={styles.avatarImg} />}
        {!!verified && (
          <View style={styles.badgeV}>
            <MaterialCommunityIcons name="check" size={14} color="#0984e3" />
          </View>
        )}
      </Pressable>

      <View style={styles.infoWrap}>
        <View style={styles.topRow}>
          {renderHighlightedName(nameHtml)}
          {!!levelText && (
            <View style={styles.levelPill}>
              <Text style={styles.levelText} numberOfLines={1}>
                {levelText}
              </Text>
            </View>
          )}
        </View>

        {!!bio && (
          <Text style={styles.bio} numberOfLines={1}>
            {bio}
          </Text>
        )}

        {!!statLine.length && (
          <View style={styles.statsLine}>
            {statLine.map((it, idx) => (
              <React.Fragment key={`${it.label}_${idx}`}>
                <Text style={styles.statText} numberOfLines={1}>
                  <Text style={styles.statStrong}>{it.value}</Text> {it.label}
                </Text>
                {idx !== statLine.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>
        )}
      </View>

      <View style={styles.actionWrap}>
        <Pressable
          style={({ pressed }) => [styles.btnGlow, pressed && styles.btnGlowPressed]}
          onPress={(e) => {
            e.stopPropagation();
            onPressFollow && onPressFollow();
          }}
        >
          <Text style={styles.btnGlowText}>关注</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const UserListItem = React.memo(UserListItemBase);
export default UserListItem;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    height: 100,
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    shadowColor: '#000',
    shadowOpacity: 0.20,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    marginTop: 12,
  },
  cardPressed: {
    borderColor: 'rgba(108, 92, 231, 0.25)',
    shadowColor: PRIMARY,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
    transform: [{ translateY: -1 }],
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 20,
  },
  avatarImg: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  badgeV: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  infoWrap: {
    flex: 1,
    minWidth: 0,
    marginRight: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: '#DFE6E9',
    maxWidth: '75%',
  },
  keyword: {
    color: PRIMARY_LIGHT,
  },
  levelPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#FF6B6B',
  },
  levelText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 0.5,
  },
  bio: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    marginBottom: 6,
  },
  statsLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.70)',
  },
  statStrong: {
    color: '#DFE6E9',
    fontWeight: '800',
  },
  divider: {
    width: 1,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginHorizontal: 10,
  },
  actionWrap: {
    flexShrink: 0,
  },
  btnGlow: {
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 50,
    backgroundColor: PRIMARY,
    borderWidth: 1,
    borderColor: 'rgba(162, 155, 254, 0.35)',
    shadowColor: PRIMARY,
    shadowOpacity: 0.30,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  btnGlowPressed: {
    transform: [{ scale: 1.03 }],
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 8,
  },
  btnGlowText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fff',
  },
});

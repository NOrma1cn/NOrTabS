import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Image, Pressable, Animated } from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { useReducedMotionFlag } from '../../utils/motion';

const BRAND = '#fb7299';
const LIVE = '#ff0055';

export type UserCardVideo = {
  id: string;
  coverUrl?: string;
  title: string;
  meta?: string;
  duration?: string;
  isLive?: boolean;
  liveText?: string;
  onPress?: () => void;
};

export type UserCardProps = {
  avatarUrl?: string;
  name: string;
  levelText?: string;
  certText?: string;
  bio?: string;
  fansText?: string;
  videosText?: string;
  isLive?: boolean;
  onPress?: () => void;
  onPressAvatar?: () => void;
  onPressFollow?: () => void;
  onPressGroup?: () => void;
  onPressMore?: () => void;
  videos?: UserCardVideo[];
};

export default function UserCard(props: UserCardProps) {
  const {
    avatarUrl,
    name,
    levelText,
    certText,
    bio,
    fansText,
    videosText,
    isLive,
    onPress,
    onPressAvatar,
    onPressFollow,
    onPressGroup,
    onPressMore,
    videos,
  } = props;

  const showBody = Array.isArray(videos) && videos.length > 0;
  const livePulse = useRef(new Animated.Value(0)).current;
  const reduceMotion = useReducedMotionFlag();

  useEffect(() => {
    if (!isLive || reduceMotion) {
      try { livePulse.stopAnimation(); } catch {}
      livePulse.setValue(isLive ? 1 : 0);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(livePulse, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => {
      try { anim.stop(); } catch {}
    };
  }, [isLive, livePulse, reduceMotion]);

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.header}>
        <Pressable
          style={styles.avatarWrapper}
          onPress={(e) => {
            try { (e as any)?.stopPropagation?.(); } catch {}
            onPressAvatar && onPressAvatar();
          }}
          disabled={!onPressAvatar}
        >
          {!!isLive && (
            <Animated.View
              style={[
                styles.avatarRing,
                {
                  opacity: livePulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0] }),
                  transform: [
                    {
                      scale: livePulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }),
                    },
                  ],
                },
              ]}
            />
          )}
          {!!avatarUrl && <SmartImage uri={avatarUrl} variant="cover" style={styles.avatar} />}
          {!!isLive && <View style={styles.liveMiniTag}><Text style={styles.liveMiniTagText}>LIVE</Text></View>}
        </Pressable>

        <View style={styles.infoWrapper}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {!!levelText && (
              <View style={styles.levelPill}>
                <Text style={styles.levelText}>{levelText}</Text>
              </View>
            )}
          </View>

          {!!certText && (
            <View style={styles.certRow}>
              <MaterialCommunityIcons name="check-decagram" size={14} color="#4fb0ff" />
              <Text style={styles.certText} numberOfLines={1}>
                {certText}
              </Text>
            </View>
          )}

          {!!bio && (
            <Text style={styles.bio} numberOfLines={1}>
              {bio}
            </Text>
          )}
        </View>

        <View style={styles.statsWrapper}>
          {!!fansText && (
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{fansText}</Text>
              <Text style={styles.statLabel}>粉丝</Text>
            </View>
          )}
          {!!videosText && (
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{videosText}</Text>
              <Text style={styles.statLabel}>视频</Text>
            </View>
          )}
        </View>

        <View style={styles.actionsWrapper}>
          <Pressable
            style={({ pressed }) => [styles.btnFollow, pressed && styles.btnFollowPressed]}
            android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
            onPress={onPressFollow}
          >
            <MaterialCommunityIcons name="plus" size={16} color="#fff" />
            <Text style={styles.btnFollowText}>关注</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.btnGroup, pressed && styles.btnGroupPressed]}
            android_ripple={{ color: 'rgba(255,255,255,0.10)' }}
            onPress={onPressGroup}
          >
            <MaterialCommunityIcons name="format-list-bulleted" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {showBody && (
        <View style={styles.body}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>最新动态</Text>
              <View style={styles.sectionUnderline} />
            </View>
            <Pressable onPress={onPressMore} hitSlop={8}>
              <Text style={styles.moreText}>查看全部 {'>'}</Text>
            </Pressable>
          </View>

          <View style={styles.videoGrid}>
            {(videos || []).slice(0, 3).map((v) => (
              <Pressable
                key={v.id}
                style={({ pressed }) => [styles.videoCard, pressed && styles.videoCardPressed]}
                onPress={v.onPress}
              >
                <View style={styles.videoCover}>
                  {!!v.coverUrl && <SmartImage uri={v.coverUrl} variant="cover" style={styles.videoCoverImg} />}

                  {!!v.isLive && (
                    <View style={styles.liveOverlay}>
                      <View style={styles.liveTxtPill}>
                        <Text style={styles.liveTxt}>LIVE</Text>
                      </View>
                      {!!v.liveText && <Text style={styles.liveNum}>{v.liveText}</Text>}
                    </View>
                  )}

                  {!v.isLive && !!v.duration && (
                    <View style={styles.durationPill}>
                      <Text style={styles.durationText}>{v.duration}</Text>
                    </View>
                  )}
                </View>

                <Text style={[styles.videoTitle, v.isLive && styles.videoTitleLive]} numberOfLines={2}>
                  {v.title}
                </Text>
                {!!v.meta && (
                  <Text style={styles.videoMeta} numberOfLines={1}>
                    {v.meta}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: '#151515',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 18,
    gap: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
    backgroundColor: '#141414',
  },

  avatarWrapper: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRing: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: LIVE,
    shadowColor: LIVE,
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: '#2a2a2a',
  },
  liveMiniTag: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    transform: [{ translateX: -20 }],
    backgroundColor: LIVE,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: '#121212',
  },
  liveMiniTagText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
  },

  infoWrapper: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    flexShrink: 1,
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  levelPill: {
    backgroundColor: '#fca324',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  levelText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
  },
  certRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  certText: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    color: 'rgba(255,255,255,0.78)',
  },
  bio: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  statsWrapper: {
    flexDirection: 'row',
    gap: 18,
    paddingRight: 18,
    marginRight: 6,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.12)',
  },
  statBox: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
  },
  statNum: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },

  actionsWrapper: {
    flexDirection: 'row',
    gap: 10,
  },
  btnFollow: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnFollowPressed: {
    backgroundColor: '#ff85a6',
  },
  btnFollowText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  btnGroup: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGroupPressed: {
    backgroundColor: '#353535',
  },

  body: {
    paddingHorizontal: 22,
    paddingVertical: 18,
    backgroundColor: '#121212',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.92)',
  },
  sectionUnderline: {
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: BRAND,
    marginTop: 6,
  },
  moreText: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  videoGrid: {
    flexDirection: 'row',
    gap: 14,
  },
  videoCard: {
    flex: 1,
  },
  videoCardPressed: {
    opacity: 0.92,
  },
  videoCover: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#000',
    marginBottom: 10,
  },
  videoCoverImg: {
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  liveOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.52)',
    borderWidth: 2,
    borderColor: LIVE,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  liveTxtPill: {
    backgroundColor: LIVE,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveTxt: {
    fontSize: 11,
    fontWeight: '900',
    color: '#fff',
  },
  liveNum: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.9)',
  },
  durationPill: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.78)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  durationText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  videoTitle: {
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.86)',
    marginBottom: 4,
  },
  videoTitleLive: {
    color: LIVE,
    fontWeight: '800',
  },
  videoMeta: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.45)',
  },
});

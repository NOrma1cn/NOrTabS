import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Switch, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

interface InfoBlockProps {
  title: string;
  upName: string;
  desc: string;
  tag?: string;
  duration?: number;
  playCount: number;
  danmakuCount: number;
  parsedDanmakuCount: number;
  showDanmaku: boolean;
  fansCount?: number;
  onDanmakuToggle: (value: boolean) => void;
  onShowInfo: () => void;
  onShowComments: () => void;
  qualityLabel?: string;
  onPressQuality?: () => void;
}

export const InfoBlock: React.FC<InfoBlockProps> = ({
  title,
  upName,
  desc,
  tag,
  duration,
  playCount,
  danmakuCount,
  parsedDanmakuCount,
  showDanmaku,
   fansCount,
  onDanmakuToggle,
  onShowInfo,
  onShowComments,
  qualityLabel,
  onPressQuality,
}) => {
  const [liked, setLiked] = useState(false);
  const [coined, setCoined] = useState(false);
  const [faved, setFaved] = useState(false);

  const [likeCount, setLikeCount] = useState<number>(26000);
  const [coinCount, setCoinCount] = useState<number>(18000);

  const likeScale = useRef(new Animated.Value(1)).current;
  const coinScale = useRef(new Animated.Value(1)).current;
  const favScale = useRef(new Animated.Value(1)).current;
  const dislikeRotate = useRef(new Animated.Value(0)).current;
  const favRotate = useRef(new Animated.Value(0)).current;

  const coinFlyOpacity = useRef(new Animated.Value(0)).current;
  const coinFlyTranslateY = useRef(new Animated.Value(0)).current;

  const runBounce = (value: Animated.Value) => {
    value.setValue(0.8);
    Animated.spring(value, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  };

  const handleLikePress = () => {
    setLiked((prev) => {
      const next = !prev;
      setLikeCount((current) => {
        if (next) return current + 1;
        return current > 0 ? current - 1 : 0;
      });
      return next;
    });
    runBounce(likeScale);
  };

  const handleCoinPress = () => {
    setCoined((prev) => {
      const next = !prev;
      setCoinCount((current) => {
        if (next) return current + 1;
        return current > 0 ? current - 1 : 0;
      });
      return next;
    });
    runBounce(coinScale);

    coinFlyOpacity.setValue(0);
    coinFlyTranslateY.setValue(0);
    Animated.parallel([
      Animated.timing(coinFlyOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(coinFlyTranslateY, {
        toValue: -20,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      coinFlyOpacity.setValue(0);
      coinFlyTranslateY.setValue(0);
    });
  };

  const handleFavPress = () => {
    setFaved((prev) => !prev);
    runBounce(favScale);
    favRotate.setValue(0);
    Animated.timing(favRotate, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      favRotate.setValue(0);
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>

      <View style={styles.topRow}>
        <View style={styles.channelSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{upName ? upName.charAt(0) : 'UP'}</Text>
          </View>
          <View style={styles.channelInfo}>
            <Text style={styles.channelName} numberOfLines={1}>
              {upName}
            </Text>
            {!!fansCount && fansCount > 0 && (
              <Text style={styles.subCount} numberOfLines={1}>
                {formatCount(fansCount)} 粉丝
              </Text>
            )}
          </View>
          <Pressable
            style={styles.btnSubscribe}
            android_ripple={{ color: 'rgba(0,0,0,0.15)' }}
          >
            <Text style={styles.btnSubscribeText}>关注</Text>
          </Pressable>
        </View>

        <View style={styles.actionsSection}>
          <View style={styles.glassPill}>
            <Pressable
              style={styles.actionBtn}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={handleLikePress}
            >
              <Animated.View style={[styles.actionRow, { transform: [{ scale: likeScale }] }]}
              >
                <MaterialCommunityIcons
                  name={liked ? 'thumb-up' : 'thumb-up-outline'}
                  size={22}
                  color={liked ? '#FB7299' : colors.textPrimary}
                />
                <Text style={[styles.actionText, liked && styles.actionTextLikeActive, styles.actionTextWithIcon]}>
                  {formatCount(likeCount)}
                </Text>
              </Animated.View>
            </Pressable>
            <View style={styles.separator} />
            <Pressable
              style={styles.actionBtn}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPressIn={() => {
                Animated.timing(dislikeRotate, {
                  toValue: 1,
                  duration: 120,
                  useNativeDriver: true,
                }).start();
              }}
              onPressOut={() => {
                Animated.timing(dislikeRotate, {
                  toValue: 0,
                  duration: 120,
                  useNativeDriver: true,
                }).start();
              }}
            >
              <Animated.View
                style={{
                  transform: [
                    {
                      rotate: dislikeRotate.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '-15deg'],
                      }),
                    },
                  ],
                }}
              >
                <MaterialCommunityIcons
                  name={'thumb-down-outline'}
                  size={22}
                  color={colors.textPrimary}
                />
              </Animated.View>
            </Pressable>
          </View>

          <View style={styles.glassPill}>
            <Pressable
              style={styles.actionBtn}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={handleCoinPress}
            >
              <Animated.View
                style={[
                  styles.actionRow,
                  { transform: [{ scale: coinScale }] },
                ]}
              >
                <MaterialCommunityIcons
                  name={'cash-multiple'}
                  size={22}
                  color={coined ? '#00AEEC' : colors.textPrimary}
                />
                <Text style={[styles.actionText, coined && styles.actionTextCoinActive, styles.actionTextWithIcon]}>
                  {formatCount(coinCount)}
                </Text>
              </Animated.View>
              <Animated.Text
                style={[
                  styles.coinFlyText,
                  {
                    opacity: coinFlyOpacity,
                    transform: [{ translateY: coinFlyTranslateY }],
                  },
                ]}
              >
                +1
              </Animated.Text>
            </Pressable>
            <View style={styles.separator} />
            <Pressable
              style={styles.actionBtn}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={handleFavPress}
            >
              <Animated.View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  transform: [
                    { scale: favScale },
                    {
                      rotate: favRotate.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '72deg'],
                      }),
                    },
                  ],
                }}
              >
                <MaterialCommunityIcons
                  name={faved ? 'star' : 'star-outline'}
                  size={22}
                  color={faved ? '#F3A034' : colors.textPrimary}
                />
                <Text style={[styles.actionText, faved && styles.actionTextFavActive, styles.actionTextWithIcon]}>Fav</Text>
              </Animated.View>
            </Pressable>
          </View>

          <View style={styles.glassPill}>
            <Pressable style={styles.actionBtn} android_ripple={{ color: 'rgba(255,255,255,0.12)' }}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="share-variant" size={22} color={colors.textPrimary} />
                <Text style={[styles.actionText, styles.actionTextWithIcon]}>Share</Text>
              </View>
            </Pressable>
          </View>

          {!!onPressQuality && (
            <View style={styles.glassPill}>
              <Pressable
                style={styles.actionBtn}
                android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
                onPress={onPressQuality}
              >
                <View style={styles.actionRow}>
                  <MaterialCommunityIcons name="video" size={22} color={colors.textPrimary} />
                  <Text style={[styles.actionText, styles.actionTextWithIcon]}>{qualityLabel || 'HD'}</Text>
                </View>
              </Pressable>
            </View>
          )}

          <View style={[styles.glassPill, styles.morePill]}>
            <Pressable style={[styles.actionBtn, styles.moreBtn]} android_ripple={{ color: 'rgba(255,255,255,0.12)' }}>
              <MaterialCommunityIcons name="dots-horizontal" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.glassPill}>
            <Pressable
              style={styles.actionBtn}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={() => onDanmakuToggle(!showDanmaku)}
            >
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="message-text-outline" size={22} color={colors.textPrimary} />
                <Text style={[styles.actionText, styles.actionTextWithIcon]}>弹幕 {showDanmaku ? '开' : '关'}</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </View>

      <Pressable style={styles.descriptionBox} onPress={onShowInfo} android_ripple={{ color: 'rgba(255,255,255,0.06)' }}>
        <View style={styles.descMetaRow}>
          <Text style={styles.descMetaText} numberOfLines={1}>
            {formatCount(playCount)} 次观看 · 弹幕 {formatCount(danmakuCount)} · 已解析 {parsedDanmakuCount} 条
          </Text>
        </View>
        {!!desc && (
          <Text style={styles.descText} numberOfLines={2}>
            {desc}
            <Text style={styles.descMore}>  更多</Text>
          </Text>
        )}
      </Pressable>

      <View style={styles.infoActionsRow}>
        <Pressable style={styles.infoActionButton} onPress={onShowComments} android_ripple={{ color: 'rgba(255,255,255,0.08)' }}>
          <Text style={styles.infoActionText}>查看评论</Text>
        </Pressable>
      </View>
    </View>
  );
};

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '';
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((seconds / 60) % 60)
    .toString()
    .padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  if (h > 0) {
    return `${h}:${m}:${s}`;
  }
  return `${m}:${s}`;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
  },
  channelSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  channelInfo: {
    marginRight: 8,
  },
  channelName: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subCount: {
    marginTop: 2,
    fontSize: 11,
    color: colors.textSecondary,
  },
  btnSubscribe: {
    paddingHorizontal: 20,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f1f1f1',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  btnSubscribeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f0f0f',
  },
  actionsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  actionBtn: {
    position: 'relative',
    paddingHorizontal: 18,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  actionTextWithIcon: {
    marginLeft: 6,
  },
  actionTextLikeActive: {
    color: '#FB7299',
  },
  actionTextCoinActive: {
    color: '#00AEEC',
  },
  actionTextFavActive: {
    color: '#F3A034',
  },
  coinFlyText: {
    position: 'absolute',
    left: 18,
    top: 6,
    fontSize: 14,
    fontWeight: '700',
    color: '#00AEEC',
  },
  separator: {
    width: StyleSheet.hairlineWidth,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  morePill: {
    width: 40,
  },
  moreBtn: {
    paddingHorizontal: 0,
  },
  descriptionBox: {
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  descMetaRow: {
    marginBottom: 4,
  },
  descMetaText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  descText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  descMore: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  infoActionsRow: {
    marginTop: 10,
    flexDirection: 'row',
  },
  infoActionButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    alignItems: 'center',
  },
  infoActionText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
});

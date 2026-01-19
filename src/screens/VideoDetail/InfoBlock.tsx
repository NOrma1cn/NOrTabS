import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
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
  onPressUp?: () => void;
  onDanmakuToggle: (value: boolean) => void;
  onShowInfo: () => void;
  onShowComments: () => void;
  qualityLabel?: string;
  onPressQuality?: () => void;
}

// 社交媒体分享选项
const SHARE_OPTIONS = [
  { key: 'wechat', icon: 'wechat', color: '#07C160' },
  { key: 'qq', icon: 'qqchat', color: '#12B7F5' },
  { key: 'weibo', icon: 'sina-weibo', color: '#E6162D' },
  { key: 'link', icon: 'link-variant', color: '#888' },
];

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
  onPressUp,
  onDanmakuToggle,
  onShowInfo,
  onShowComments,
  qualityLabel,
  onPressQuality,
}) => {
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [coined, setCoined] = useState(false);
  const [faved, setFaved] = useState(false);
  const [shareMode, setShareMode] = useState(false);

  const [likeCount, setLikeCount] = useState<number>(26000);
  const [coinCount, setCoinCount] = useState<number>(18000);

  const likeScale = useRef(new Animated.Value(1)).current;
  const coinScale = useRef(new Animated.Value(1)).current;
  const favScale = useRef(new Animated.Value(1)).current;
  const dislikeRotate = useRef(new Animated.Value(0)).current;

  // 分享模式动画值
  const actionButtonsOpacity = useRef(new Animated.Value(1)).current;
  const shareOptionsOpacity = useRef(new Animated.Value(0)).current;
  const shareButtonGlow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(actionButtonsOpacity, {
        toValue: shareMode ? 0 : 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(shareOptionsOpacity, {
        toValue: shareMode ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(shareButtonGlow, {
        toValue: shareMode ? 1 : 0,
        duration: 250,
        useNativeDriver: false,
      }),
    ]).start();
  }, [shareMode]);

  const runBounce = (value: Animated.Value) => {
    value.setValue(0.8);
    Animated.spring(value, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  };

  const handleLikePress = () => {
    if (disliked) setDisliked(false);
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

  const handleDislikePress = () => {
    if (liked) {
      setLiked(false);
      setLikeCount((c) => (c > 0 ? c - 1 : 0));
    }
    setDisliked((prev) => !prev);
    Animated.sequence([
      Animated.timing(dislikeRotate, { toValue: 1, duration: 100, useNativeDriver: true }),
      Animated.timing(dislikeRotate, { toValue: 0, duration: 100, useNativeDriver: true }),
    ]).start();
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
  };

  const handleFavPress = () => {
    setFaved((prev) => !prev);
    runBounce(favScale);
  };

  const handleSharePress = () => {
    setShareMode((prev) => !prev);
  };

  const handleShareOption = (key: string) => {
    // TODO: 实现实际分享逻辑
    console.log('Share to:', key);
    setShareMode(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>

      <View style={styles.topRow}>
        <Pressable style={styles.channelSection} onPress={onPressUp} disabled={!onPressUp}>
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
        </Pressable>

        <View style={styles.actionsSection}>
          {/* 主操作按钮组 - 淡入淡出 */}
          <Animated.View
            style={[styles.actionButtonsRow, { opacity: actionButtonsOpacity }]}
            pointerEvents={shareMode ? 'none' : 'auto'}
          >
            {/* 点赞/踩 组合按钮 */}
            <View style={styles.glassPill}>
              <Pressable
                style={styles.actionBtn}
                android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
                onPress={handleLikePress}
              >
                <Animated.View style={[styles.actionRow, { transform: [{ scale: likeScale }] }]}>
                  <MaterialCommunityIcons
                    name={liked ? 'thumb-up' : 'thumb-up-outline'}
                    size={20}
                    color={liked ? '#FB7299' : colors.textPrimary}
                  />
                  <Text style={[styles.actionText, liked && styles.actionTextLikeActive]}>
                    {formatCount(likeCount)}
                  </Text>
                </Animated.View>
              </Pressable>
              <View style={styles.separator} />
              <Pressable
                style={styles.actionBtnSmall}
                android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
                onPress={handleDislikePress}
              >
                <Animated.View
                  style={{
                    transform: [{
                      rotate: dislikeRotate.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '-20deg'],
                      }),
                    }],
                  }}
                >
                  <MaterialCommunityIcons
                    name={disliked ? 'thumb-down' : 'thumb-down-outline'}
                    size={20}
                    color={disliked ? '#FB7299' : colors.textPrimary}
                  />
                </Animated.View>
              </Pressable>
            </View>

            {/* 投币按钮 */}
            <Pressable
              style={styles.glassPillSingle}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={handleCoinPress}
            >
              <Animated.View style={[styles.actionRow, { transform: [{ scale: coinScale }] }]}>
                <MaterialCommunityIcons
                  name="circle-multiple"
                  size={20}
                  color={coined ? '#00AEEC' : colors.textPrimary}
                />
                <Text style={[styles.actionText, coined && styles.actionTextCoinActive]}>
                  {formatCount(coinCount)}
                </Text>
              </Animated.View>
            </Pressable>

            {/* 收藏按钮 */}
            <Pressable
              style={styles.glassPillSingle}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={handleFavPress}
            >
              <Animated.View style={[styles.actionRow, { transform: [{ scale: favScale }] }]}>
                <MaterialCommunityIcons
                  name={faved ? 'star' : 'star-outline'}
                  size={20}
                  color={faved ? '#F3A034' : colors.textPrimary}
                />
                <Text style={[styles.actionText, faved && styles.actionTextFavActive]}>
                  收藏
                </Text>
              </Animated.View>
            </Pressable>
          </Animated.View>

          {/* 分享选项组 - 淡入淡出，绝对定位叠加 */}
          <Animated.View
            style={[styles.shareOptionsRow, { opacity: shareOptionsOpacity }]}
            pointerEvents={shareMode ? 'auto' : 'none'}
          >
            {SHARE_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                style={styles.shareIconBtn}
                android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
                onPress={() => handleShareOption(opt.key)}
              >
                <MaterialCommunityIcons name={opt.icon as any} size={20} color={opt.color} />
              </Pressable>
            ))}
          </Animated.View>

          {/* 分享按钮 - 始终显示，带发光效果 */}
          <Animated.View
            style={[
              styles.shareIconBtn,
              {
                borderColor: shareButtonGlow.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['rgba(255,255,255,0.05)', 'rgba(78,156,255,0.5)'],
                }),
                backgroundColor: shareButtonGlow.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['rgba(255,255,255,0.08)', 'rgba(78,156,255,0.2)'],
                }),
              },
            ]}
          >
            <Pressable
              style={styles.shareIconBtnInner}
              android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
              onPress={handleSharePress}
            >
              <MaterialCommunityIcons
                name="share"
                size={20}
                color={shareMode ? '#4e9cff' : colors.textPrimary}
              />
            </Pressable>
          </Animated.View>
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
    gap: 8,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shareOptionsRow: {
    position: 'absolute',
    right: 44, // 分享按钮宽度 + gap
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  glassPillSingle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    height: 36,
    gap: 6,
  },
  shareIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  shareIconBtnInner: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtn: {
    position: 'relative',
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnSmall: {
    paddingHorizontal: 12,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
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
  separator: {
    width: StyleSheet.hairlineWidth,
    height: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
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

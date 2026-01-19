import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, Pressable, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotionFlag } from '../utils/motion';

export type FloatingTarget =
  | 'home'
  | 'search'
  | 'dev'
  | 'download'
  | 'dynamic'
  | 'favorites'
  | 'history'
  | 'settings';

interface FloatingSidebarProps {
  onNavigate: (target: FloatingTarget) => void;
  onToggleMode?: (nextMode: 'main' | 'user') => FloatingTarget;
  activeTarget?: FloatingTarget;
  theme?: 'dark' | 'light';
  loggedIn?: boolean;
  offline?: boolean;
}

/**
 * Sidebar with two-mode switch (main vs user). Keeps previous toggle experience,
 * but ensures disabled items不可点击，未登录默认跳设置页，账户入口也在设置。
 */
// 按钮间距和尺寸常量
const ITEM_SIZE = 50; // navItem 高度
const ITEM_GAP = 12; // menuGroup gap
const INDICATOR_SIZE = 44; // 指示器尺寸
const MAIN_TARGETS: FloatingTarget[] = ['home', 'search', 'dev', 'download'];
const USER_TARGETS: FloatingTarget[] = ['dynamic', 'favorites', 'history', 'settings'];

export const FloatingSidebar: React.FC<FloatingSidebarProps> = ({
  onNavigate,
  onToggleMode,
  activeTarget = 'home',
  theme = 'dark',
  loggedIn = false,
  offline = false,
}) => {
  const reduceMotion = useReducedMotionFlag();
  const isDark = theme === 'dark';
  const inactiveIcon = isDark ? '#AAAAAA' : '#757575';

  const [userMode, setUserMode] = useState(USER_TARGETS.includes(activeTarget));
  const anim = useSharedValue(USER_TARGETS.includes(activeTarget) ? 1 : 0);

  // 计算当前 target 在其组内的索引
  const getIndexInGroup = useCallback((target: FloatingTarget) => {
    if (MAIN_TARGETS.includes(target)) {
      const idx = MAIN_TARGETS.indexOf(target);
      return idx >= 0 ? idx : 0;
    }
    const j = USER_TARGETS.indexOf(target);
    return j >= 0 ? j : 0;
  }, []);

  // 指示器位置动画值
  const indicatorIndex = useSharedValue(getIndexInGroup(activeTarget));
  const prevIndex = useSharedValue(getIndexInGroup(activeTarget));

  // 拉伸动画值 (0 = 无拉伸, 1 = 最大拉伸)
  const stretchProgress = useSharedValue(0);
  // 拉伸方向 (1 = 向下, -1 = 向上)
  const stretchDirection = useSharedValue(0);
  // 统一处理模式切换与指示器动画，避免相互覆盖导致拉伸动画丢失
  useEffect(() => {
    const availableTargets = [...MAIN_TARGETS, ...USER_TARGETS];
    const fallback = availableTargets[0] || 'home';
    const current = availableTargets.includes(activeTarget) ? activeTarget : (fallback as FloatingTarget);

    const nextUserMode = USER_TARGETS.includes(current);
    setUserMode(nextUserMode);

    if (reduceMotion) {
      anim.value = nextUserMode ? 1 : 0;
    } else {
      anim.value = withTiming(nextUserMode ? 1 : 0, {
        duration: 220,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
      });
    }

    const newIndex = getIndexInGroup(current);
    const oldIndex = prevIndex.value;
    const distance = Math.abs(newIndex - oldIndex);

    if (reduceMotion || distance === 0) {
      indicatorIndex.value = newIndex;
      prevIndex.value = newIndex;
      stretchDirection.value = 0;
      stretchProgress.value = 0;
      return;
    }

    stretchDirection.value = newIndex > oldIndex ? 1 : -1;

    stretchProgress.value = withSequence(
      withTiming(Math.min(distance * 0.6, 1), {
        duration: 120,
        easing: Easing.bezier(0.4, 0, 1, 1),
      }),
      withSpring(0, {
        damping: 15,
        stiffness: 200,
        mass: 0.8,
      })
    );

    indicatorIndex.value = withSpring(newIndex, {
      damping: 18,
      stiffness: 180,
      mass: 0.9,
    });

    prevIndex.value = newIndex;
  }, [activeTarget, anim, getIndexInGroup, indicatorIndex, prevIndex, reduceMotion, stretchDirection, stretchProgress]);

  // 指示器动画样式
  const indicatorStyle = useAnimatedStyle(() => {
    const baseY = indicatorIndex.value * (ITEM_SIZE + ITEM_GAP) + (ITEM_SIZE - INDICATOR_SIZE) / 2;

    // 拉伸效果：根据方向在移动方向上拉长
    const stretchAmount = stretchProgress.value * 16; // 最大拉伸 16px
    const scaleY = 1 + stretchProgress.value * 0.35; // 垂直拉伸
    const scaleX = 1 - stretchProgress.value * 0.08; // 水平略微收缩

    // 拉伸时的位置补偿
    const stretchOffset = stretchDirection.value * stretchAmount * 0.5;

    return {
      transform: [
        { translateY: baseY + stretchOffset },
        { scaleY },
        { scaleX },
      ],
    };
  });

  const mainStyle = useAnimatedStyle(() => ({
    opacity: interpolate(anim.value, [0, 0.5, 1], [1, 0.2, 0]),
    transform: [
      { translateY: interpolate(anim.value, [0, 1], [0, reduceMotion ? 0 : -16]) },
      { scale: interpolate(anim.value, [0, 1], [1, reduceMotion ? 1 : 0.94]) },
    ],
    position: 'absolute' as const,
    width: '100%',
    alignItems: 'center' as const,
  }));

  const userStyle = useAnimatedStyle(() => ({
    opacity: interpolate(anim.value, [0, 0.5, 1], [0, 0.2, 1]),
    transform: [
      { translateY: interpolate(anim.value, [0, 1], [reduceMotion ? 0 : 16, 0]) },
      { scale: interpolate(anim.value, [0, 1], [reduceMotion ? 1 : 0.94, 1]) },
    ],
    position: 'absolute' as const,
    width: '100%',
    alignItems: 'center' as const,
  }));

  const MenuButton: React.FC<{
    icon: string;
    active?: boolean;
    disabled?: boolean;
    onPress?: () => void;
  }> = ({ icon, active, disabled, onPress }) => (
    <View style={styles.navItem}>
      <Pressable
        onPress={onPress}
        disabled={!!disabled}
        android_ripple={{ color: 'rgba(0,0,0,0.06)', borderless: true }}
        style={[styles.navLink, disabled && styles.navLinkDisabled]}
      >
        <MaterialCommunityIcons name={icon as any} size={22} color={disabled ? '#555555' : active ? '#fff' : inactiveIcon} />
      </Pressable>
    </View>
  );

  const iconMap: Record<FloatingTarget, string> = {
    home: 'home-variant',
    search: 'magnify',
    dev: 'flask-outline',
    download: 'download',
    dynamic: 'rss',
    favorites: 'star-outline',
    history: 'history',
    settings: 'cog',
  };

  return (
    <View style={styles.sidebarFloat}>
      <View style={styles.viewport}>
        <Animated.View style={mainStyle} pointerEvents={userMode ? 'none' : 'auto'}>
          <View style={styles.menuGroup}>
            {/* Main 模式指示器 */}
            <Animated.View style={[styles.indicator, indicatorStyle]} pointerEvents="none" />
            {MAIN_TARGETS.map((t) => {
              const disabled = offline && t !== 'download' && t !== 'dev';
              return (
                <MenuButton
                  key={t}
                  icon={iconMap[t]}
                  active={activeTarget === t}
                  disabled={disabled}
                  onPress={() => (!disabled ? onNavigate(t) : undefined)}
                />
              );
            })}
          </View>
        </Animated.View>

        <Animated.View style={userStyle} pointerEvents={userMode ? 'auto' : 'none'}>
          <View style={styles.menuGroup}>
            {/* User 模式指示器 */}
            <Animated.View style={[styles.indicator, indicatorStyle]} pointerEvents="none" />
            {USER_TARGETS.map((t) => {
              const disabled = (offline && t !== 'settings') || (t !== 'settings' && !loggedIn);
              return (
                <MenuButton
                  key={t}
                  icon={iconMap[t]}
                  active={activeTarget === t}
                  disabled={disabled}
                  onPress={() => (!disabled ? onNavigate(t) : undefined)}
                />
              );
            })}
          </View>
        </Animated.View>
      </View>

      <View style={styles.userSection}>
        <Pressable
          onPress={() => {
            const nextMode: 'main' | 'user' = userMode ? 'main' : 'user';

            if (onToggleMode) {
              const target = onToggleMode(nextMode);
              onNavigate(target);
              return;
            }

            if (!loggedIn) {
              const mainDefault = offline ? 'download' : 'home';
              const target = nextMode === 'user' ? 'settings' : mainDefault;
              onNavigate(target);
              return;
            }

            const mainDefault = offline ? 'download' : 'home';
            const target = nextMode === 'user' ? 'dynamic' : mainDefault;
            onNavigate(target);
          }}
        >
          <View style={[styles.avatarWrap, userMode && styles.avatarWrapActive]}>
            <Image source={{ uri: 'https://i0.hdslb.com/bfs/face/member/noface.jpg' }} style={styles.avatar} />
          </View>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebarFloat: {
    width: 80,
    height: '90%',
    backgroundColor: '#141416',
    borderRadius: 18,
    alignSelf: 'center',
    marginLeft: 16,
    marginRight: 16,
    paddingVertical: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  viewport: {
    width: '100%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  indicator: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FB7299',
    alignSelf: 'center',
    left: (50 - 44) / 2,
  },
  menuGroup: {
    gap: 12,
    alignItems: 'center',
    position: 'relative',
  },
  navItem: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  navLink: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  navLinkDisabled: {
    opacity: 0.35,
  },
  userSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2a2a2a',
    paddingTop: 10,
    width: '60%',
    alignItems: 'center',
  },
  avatarWrap: {
    padding: 2,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarWrapActive: {
    borderColor: '#FB7299',
    backgroundColor: 'rgba(251,114,153,0.12)',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#202020',
  },
});

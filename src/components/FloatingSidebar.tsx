import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  Extrapolation,
  type SharedValue,
} from 'react-native-reanimated';
import { useReducedMotionFlag } from '../utils/motion';
import { useResponsive } from '../utils/responsive';
import SmartImage from '@components/SmartImage';

export type FloatingTarget =
  | 'home'
  | 'search'
  | 'music'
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
  theme?: 'dark' | 'amoled';
  loggedIn?: boolean;
  userFace?: string;
  offline?: boolean;
}

const MAIN_TARGETS: FloatingTarget[] = ['home', 'search', 'dev', 'download', 'music'];
const USER_TARGETS: FloatingTarget[] = ['dynamic', 'favorites', 'history', 'settings'];

const PINK = '#FB7299';
const BLUE = '#00AEEC';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SidebarItem: React.FC<{
  icon: string;
  active?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  index: number;
  anim: SharedValue<number>;
  mode: 'main' | 'user';
  inactiveIcon: string;
  reduceMotion: boolean;
  itemSize: number;
  itemGap: number;
  indicatorSize: number;
}> = ({ 
  icon, active, disabled, onPress, index, anim, mode, inactiveIcon, reduceMotion,
  itemSize, itemGap, indicatorSize 
}) => {
  const style = useAnimatedStyle(() => {
    if (reduceMotion) {
      return {
        opacity: mode === 'main' ? (anim.value < 0.5 ? 1 : 0) : (anim.value > 0.5 ? 1 : 0),
        transform: [{ translateX: 0 }],
      };
    }

    const delay = index * 0.08;
    
    if (mode === 'main') {
      const start = delay;
      const end = start + 0.4;
      
      const opacity = interpolate(anim.value, [start, end], [1, 0], Extrapolation.CLAMP);
      const translateX = interpolate(anim.value, [start, end], [0, -30], Extrapolation.CLAMP);
      const scale = interpolate(anim.value, [start, end], [1, 0.8], Extrapolation.CLAMP);

      return {
        opacity,
        transform: [{ translateX }, { scale }],
      };
    } else {
      const start = 0.3 + delay;
      const end = start + 0.4;
      
      const opacity = interpolate(anim.value, [start, end], [0, 1], Extrapolation.CLAMP);
      const translateX = interpolate(anim.value, [start, end], [30, 0], Extrapolation.CLAMP);
      const scale = interpolate(anim.value, [start, end], [0.8, 1], Extrapolation.CLAMP);

      return {
        opacity,
        transform: [{ translateX }, { scale }],
      };
    }
  });

  return (
    <Animated.View style={[
      { width: itemSize, height: itemSize, justifyContent: 'center', alignItems: 'center' }, 
      style
    ]}>
      <AnimatedPressable
        onPress={onPress}
        disabled={!!disabled}
        android_ripple={{ color: 'rgba(0,0,0,0.06)', borderless: true }}
        style={[
          { width: indicatorSize, height: indicatorSize, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
          disabled && styles.navLinkDisabled
        ]}
      >
        <MaterialCommunityIcons 
          name={icon as any} 
          size={itemSize * 0.44} 
          color={disabled ? '#555555' : active ? '#fff' : inactiveIcon} 
        />
      </AnimatedPressable>
    </Animated.View>
  );
};

export const FloatingSidebar: React.FC<FloatingSidebarProps> = ({
  onNavigate,
  onToggleMode,
  activeTarget = 'home',
  theme = 'dark',
  loggedIn = false,
  userFace,
  offline = false,
}) => {
  const { moderateScale } = useResponsive();
  const reduceMotion = useReducedMotionFlag();
  const isDark = theme === 'dark' || theme === 'amoled';
  const inactiveIcon = isDark ? '#AAAAAA' : '#757575';

  // Ultra-compact constants for small tablets
  const SIDEBAR_WIDTH = moderateScale(68, 0.15); // Reduced from 80
  const ITEM_SIZE = moderateScale(44, 0.2); // Reduced from 50
  const ITEM_GAP = moderateScale(8, 0.15); // Reduced from 12
  const INDICATOR_SIZE = moderateScale(38, 0.2); // Reduced from 44

  const [userMode, setUserMode] = useState(USER_TARGETS.includes(activeTarget));
  const anim = useSharedValue(USER_TARGETS.includes(activeTarget) ? 1 : 0);

  const getIndexInGroup = useCallback((target: FloatingTarget) => {
    if (MAIN_TARGETS.includes(target)) {
      const idx = MAIN_TARGETS.indexOf(target);
      return idx >= 0 ? idx : 0;
    }
    const j = USER_TARGETS.indexOf(target);
    return j >= 0 ? j : 0;
  }, []);

  const indicatorIndex = useSharedValue(getIndexInGroup(activeTarget));
  const prevIndex = useSharedValue(getIndexInGroup(activeTarget));
  const stretchProgress = useSharedValue(0);
  const stretchDirection = useSharedValue(0);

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
        duration: 400,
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

  const indicatorStyle = useAnimatedStyle(() => {
    const baseY = indicatorIndex.value * (ITEM_SIZE + ITEM_GAP) + (ITEM_SIZE - INDICATOR_SIZE) / 2;
    const stretchAmount = stretchProgress.value * 16;
    const scaleY = 1 + stretchProgress.value * 0.35;
    const scaleX = 1 - stretchProgress.value * 0.08;
    const stretchOffset = stretchDirection.value * stretchAmount * 0.5;
    
    const backgroundColor = interpolateColor(anim.value, [0, 1], [PINK, BLUE]);

    return {
      backgroundColor,
      width: INDICATOR_SIZE,
      height: INDICATOR_SIZE,
      left: (SIDEBAR_WIDTH - INDICATOR_SIZE) / 2,
      transform: [
        { translateY: baseY + stretchOffset },
        { scaleY },
        { scaleX },
      ],
    };
  });

  const mainWrapperStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    width: '100%',
    alignItems: 'center',
  }));

  const userWrapperStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    width: '100%',
    alignItems: 'center',
  }));

  const iconMap: Record<FloatingTarget, string> = {
    home: 'home-variant',
    search: 'magnify',
    music: 'music',
    dev: 'flask-outline',
    download: 'download',
    dynamic: 'rss',
    favorites: 'star-outline',
    history: 'history',
    settings: 'cog',
  };

  return (
    <View style={[styles.sidebarFloat, { width: SIDEBAR_WIDTH }]}>
      <View style={styles.viewport}>
        {/* Global Indicator - Layer 0 (Background) */}
        <Animated.View style={[styles.indicator, indicatorStyle]} pointerEvents="none" />

        {/* Main Mode Group - Layer 1 (Icons) */}
        <Animated.View style={[mainWrapperStyle, styles.layerAbove]} pointerEvents={userMode ? 'none' : 'auto'}>
          <View style={[styles.menuGroup, { gap: ITEM_GAP }]}>
            {MAIN_TARGETS.map((t, idx) => {
              const disabled = offline && t !== 'download' && t !== 'dev';
              return (
                <SidebarItem
                  key={t}
                  index={idx}
                  anim={anim}
                  mode="main"
                  icon={iconMap[t]}
                  active={activeTarget === t}
                  disabled={disabled}
                  onPress={() => (!disabled ? onNavigate(t) : undefined)}
                  inactiveIcon={inactiveIcon}
                  reduceMotion={reduceMotion}
                  itemSize={ITEM_SIZE}
                  itemGap={ITEM_GAP}
                  indicatorSize={INDICATOR_SIZE}
                />
              );
            })}
          </View>
        </Animated.View>

        {/* User Mode Group - Layer 1 (Icons) */}
        <Animated.View style={[userWrapperStyle, styles.layerAbove]} pointerEvents={userMode ? 'auto' : 'none'}>
          <View style={[styles.menuGroup, { gap: ITEM_GAP }]}>
            {USER_TARGETS.map((t, idx) => {
              const disabled = (offline && t !== 'settings') || (t !== 'settings' && !loggedIn);
              return (
                <SidebarItem
                  key={t}
                  index={idx}
                  anim={anim}
                  mode="user"
                  icon={iconMap[t]}
                  active={activeTarget === t}
                  disabled={disabled}
                  onPress={() => (!disabled ? onNavigate(t) : undefined)}
                  inactiveIcon={inactiveIcon}
                  reduceMotion={reduceMotion}
                  itemSize={ITEM_SIZE}
                  itemGap={ITEM_GAP}
                  indicatorSize={INDICATOR_SIZE}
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
            <SmartImage 
              uri={loggedIn ? userFace : undefined} 
              variant="avatar"
              style={[styles.avatar, { width: moderateScale(38, 0.2), height: moderateScale(38, 0.2), borderRadius: 10 }]} 
            />
          </View>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebarFloat: {
    // width handled inline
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
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    borderRadius: 12,
    zIndex: 0, 
  },
  layerAbove: {
    zIndex: 10,
  },
  menuGroup: {
    alignItems: 'center',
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
    borderColor: BLUE,
    backgroundColor: 'rgba(0, 174, 236, 0.12)',
  },
  avatar: {
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#202020',
  },
});


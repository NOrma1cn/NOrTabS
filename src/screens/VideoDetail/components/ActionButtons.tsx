import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Vibration } from 'react-native';
import ReAnimated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming,
  withSequence,
  withRepeat,
  runOnJS,
  cancelAnimation,
  Easing
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useResponsive } from '../../../utils/responsive';

// --- Theme Constants ---
const THEME = {
  iconInactive: '#E0E0E0',
  like: '#FB7299', 
  coin: '#00AEEC', 
  fav: '#F3A034',  
  share: '#FFFFFF',
};

// --- Helpers ---
function formatCount(num: number): string {
  if (num <= 0) return '';
  if (num < 10000) return num.toString();
  const w = num / 10000;
  if (w < 100) return w.toFixed(1) + 'w'; 
  return Math.floor(w) + 'w'; 
}

const IMPACT_LIGHT = () => Vibration.vibrate(10);
const IMPACT_HEAVY = () => Vibration.vibrate(40);

// --- Custom Icons ---
export const BiliCoinIcon = ({ color, size = 28 }: { color: string, size?: number }) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="12" fill={color} />
      <G transform="translate(0, 0)">
        <Path d="M8 7H16" stroke="#121212" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M12 7V19" stroke="#121212" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M6.5 15.5C6.5 9.5 17.5 9.5 17.5 15.5" stroke="#121212" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
};

export const BiliFavIcon = ({ color, size = 28, filled }: { color: string, size?: number, filled?: boolean }) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : "none"}
      />
    </Svg>
  );
};

// --- NeoBadgeButton Component ---
interface NeoBadgeButtonProps {
  icon?: any; // MaterialCommunityIcon name
  activeIcon?: any;
  renderIcon?: (color: string) => React.ReactNode;
  count: number;
  isActive: boolean;
  activeColor: string;
  onPress: () => void;
  onLongPress?: () => void;
  onPressOut?: () => void;
  isResonating?: boolean;
  size?: number; // Button wrapper size
  iconSize?: number;
}

const NeoBadgeButton: React.FC<NeoBadgeButtonProps> = ({ 
  icon, activeIcon, renderIcon, 
  count, isActive, activeColor, 
  onPress, onLongPress, onPressOut, 
  isResonating,
  size = 44, // Default fallback
  iconSize = 28 // Default fallback
}) => {
  const { moderateScale } = useResponsive();
  const scale = useSharedValue(1);
  const badgeScale = useSharedValue(1);
  const rotation = useSharedValue(0); 
  
  // Use responsive calculations for badge position
  const badgeOffsetX = moderateScale(26, 0.3); // Anchor LEFT relative to center
  const badgeOffsetY = moderateScale(-4, 0.3); // Anchor TOP
  
  // Trigger Pop Animation when isActive changes to TRUE
  useEffect(() => {
    if (isActive) {
      scale.value = withSequence(withTiming(1.3, { duration: 100 }), withSpring(1));
      badgeScale.value = withSequence(withTiming(1.5, { duration: 150 }), withSpring(1));
    }
  }, [isActive]);
  
  // Shake Logic (Triggered by isResonating)
  useEffect(() => {
    if (isResonating) {
      rotation.value = withRepeat(withSequence(
        withTiming(-5, { duration: 40 }), 
        withTiming(5, { duration: 50 }),
        withTiming(-3, { duration: 40 }), 
        withTiming(3, { duration: 50 })
      ), -1, true);
      scale.value = withTiming(0.9, { duration: 200 });
    } else {
      rotation.value = withSpring(0);
      scale.value = withSpring(1);
    }
  }, [isResonating]);

  const rIconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotation.value}deg` }
    ]
  }));

  const rBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
    opacity: count > 0 ? 1 : 0, 
    backgroundColor: isActive ? activeColor : '#333'
  }), [count, isActive, activeColor]);

  const handlePress = useCallback(() => {
    scale.value = withSequence(withTiming(0.8, { duration: 50 }), withSpring(1));
    badgeScale.value = withSequence(withTiming(1.4, { duration: 150 }), withSpring(1));
    IMPACT_LIGHT();
    onPress();
  }, [onPress]);

  const currentColor = isActive ? activeColor : THEME.iconInactive;

  return (
    <View style={[styles.btnWrapper, { width: size, height: size }]}>
      <Pressable
        onPress={handlePress}
        onLongPress={onLongPress}
        onPressOut={onPressOut}
        delayLongPress={200}
        hitSlop={moderateScale(12, 0.3)} // Responsive hitSlop
        style={styles.hitBox}
        android_ripple={{ borderless: true, radius: size / 2, color: 'rgba(255,255,255,0.1)' }}
      >
        <ReAnimated.View style={rIconStyle}>
          {renderIcon ? (
            renderIcon(currentColor)
          ) : (
            <MaterialCommunityIcons 
              name={isActive ? activeIcon : icon} 
              size={iconSize} 
              color={currentColor} 
            />
          )}
        </ReAnimated.View>
      </Pressable>

      <ReAnimated.View style={[
        styles.badge, 
        rBadgeStyle, 
        { top: badgeOffsetY, left: badgeOffsetX } // Dynamic positioning
      ]} pointerEvents="none">
        <Text style={[styles.badgeText, { color: isActive ? '#FFF' : '#BBB' }]}>
          {formatCount(count)}
        </Text>
      </ReAnimated.View>
    </View>
  );
};

// --- VideoActionRow Container ---
interface VideoActionRowProps {
  likeCount: number;
  coinCount: number;
  favCount: number;
  liked: boolean;
  coined: boolean;
  faved: boolean;
  onLikePress: () => void;
  onCoinPress: () => void;
  onFavPress: () => void;
  onSharePress?: () => void;
}

export const VideoActionRow: React.FC<VideoActionRowProps> = ({
  likeCount, coinCount, favCount,
  liked, coined, faved,
  onLikePress, onCoinPress, onFavPress, onSharePress
}) => {
  const { moderateScale } = useResponsive();
  const chargeProgress = useSharedValue(0);
  const [isCharging, setIsCharging] = useState(false);

  // Responsive Dimensions
  const BTN_SIZE = moderateScale(40, 0.3); // Reduced from 44
  const ICON_SIZE = moderateScale(26, 0.3); // Reduced from 28
  const GAP_SIZE = moderateScale(24, 0.3);

  // --- Haptic Rumble Effect during Charge ---
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isCharging) {
      interval = setInterval(() => {
        Vibration.vibrate(30);
      }, 70);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isCharging]);

  const startTriple = () => {
    if (liked && coined && faved) return; // Already full
    setIsCharging(true);
    chargeProgress.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished) runOnJS(triggerTriple)();
    });
  };

  const endTriple = () => {
    setIsCharging(false);
    if (chargeProgress.value < 1) {
      cancelAnimation(chargeProgress);
      chargeProgress.value = withTiming(0, { duration: 200 });
    }
  };

  const triggerTriple = async () => {
    setIsCharging(false); 
    
    // 1. LIKE
    if (!liked) {
      IMPACT_HEAVY();
      onLikePress();
    }
    
    // 2. COIN (Delay 150ms)
    await new Promise(r => setTimeout(r, 150));
    if (!coined) {
      IMPACT_HEAVY();
      onCoinPress();
    }
    
    // 3. FAV (Delay 150ms)
    await new Promise(r => setTimeout(r, 150));
    if (!faved) {
      IMPACT_HEAVY();
      onFavPress();
    }

    // Reset progress
    chargeProgress.value = withTiming(0); 
  };

  return (
    <View style={[styles.stackContainer, { gap: GAP_SIZE }]}>
      {/* LIKE */}
      <View style={[styles.actionSlot, { width: BTN_SIZE, height: BTN_SIZE }]}>
        <NeoBadgeButton 
          icon="thumb-up-outline" activeIcon="thumb-up"
          count={likeCount} isActive={liked} activeColor={THEME.like}
          onPress={onLikePress}
          onLongPress={startTriple}
          onPressOut={endTriple}
          size={BTN_SIZE}
          iconSize={ICON_SIZE}
        />
      </View>

      {/* COIN */}
      <View style={[styles.actionSlot, { width: BTN_SIZE, height: BTN_SIZE }]}>
        <NeoBadgeButton 
          renderIcon={(color: string) => <BiliCoinIcon color={color} size={ICON_SIZE} />}
          count={coinCount} isActive={coined} activeColor={THEME.coin}
          onPress={onCoinPress}
          isResonating={isCharging} 
          size={BTN_SIZE}
          iconSize={ICON_SIZE}
        />
      </View>

      {/* FAV */}
      <View style={[styles.actionSlot, { width: BTN_SIZE, height: BTN_SIZE }]}>
        <NeoBadgeButton 
          renderIcon={(color: string) => <BiliFavIcon color={color} size={ICON_SIZE} filled={faved} />}
          count={favCount} isActive={faved} activeColor={THEME.fav}
          onPress={onFavPress}
          isResonating={isCharging}
          size={BTN_SIZE}
          iconSize={ICON_SIZE}
        />
      </View>

      {/* SHARE (Optional) */}
      <View style={[styles.actionSlot, { width: BTN_SIZE, height: BTN_SIZE, marginLeft: GAP_SIZE }]}>
        <NeoBadgeButton 
          icon="share-outline" activeIcon="share"
          count={0} isActive={false} activeColor={THEME.share}
          onPress={onSharePress || (() => {})}
          size={BTN_SIZE}
          iconSize={ICON_SIZE}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  stackContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    // gap: 24, // Now handled dynamically
  },
  actionSlot: {
    // width/height handled dynamically
    justifyContent: 'center', 
    alignItems: 'center',
  },
  btnWrapper: {
    position: 'relative',
    // width/height handled dynamically
    justifyContent: 'center',
    alignItems: 'center',
  },
  hitBox: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    // top/left handled dynamically
    backgroundColor: '#333',
    borderRadius: 10,
    paddingHorizontal: 4,
    height: 14, 
    minWidth: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#16171a', 
    zIndex: 10,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
    textAlign: 'center',
  },
});
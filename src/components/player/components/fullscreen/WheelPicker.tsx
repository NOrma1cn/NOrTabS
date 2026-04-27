import React, { useEffect } from 'react';
import { StyleSheet, View, Text, Dimensions, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  Extrapolation,
  runOnJS,
  withTiming,
  SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, Gesture, GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../../constants';

const ITEM_HEIGHT = 44; // 每一项的高度
const VISIBLE_ITEMS = 5; // 可见数量
const CENTER_OFFSET = (VISIBLE_ITEMS - 1) / 2 * ITEM_HEIGHT; // 中心偏移量

interface Option {
  label: string;
  value: number;
  tag?: string;
  disabled?: boolean;
}

interface WheelPickerProps {
  options: Option[];
  selectedValue: number;
  onValueChange: (value: number) => void;
  onClose: () => void;
  anchorY: number; // 触发按钮的 Y 坐标，用于对齐
}

export const WheelPicker: React.FC<WheelPickerProps> = ({
  options,
  selectedValue,
  onValueChange,
  onClose,
  anchorY,
}) => {
  const { height: screenHeight } = Dimensions.get('window');

  // 找到初始索引
  const initialIndex = options.findIndex((o) => o.value === selectedValue);
  const safeInitialIndex = initialIndex >= 0 ? initialIndex : 0;

  // 动画值 - translateY 表示列表的滚动偏移
  const translateY = useSharedValue(-safeInitialIndex * ITEM_HEIGHT);
  const activeIndex = useSharedValue(safeInitialIndex);
  const contextY = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 200 });
  }, []);

  const triggerHaptic = () => {
    Haptics.selectionAsync();
  };

  // 点击某个选项
  const handleItemPress = (index: number) => {
    const option = options[index];
    if (option.disabled) return;

    // 先滚动到该选项
    translateY.value = withSpring(-index * ITEM_HEIGHT, {
      damping: 15,
      stiffness: 150,
      mass: 1,
    });

    // 然后选择
    onValueChange(option.value);
    onClose();
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      contextY.value = translateY.value;
    })
    .onUpdate((e) => {
      translateY.value = contextY.value + e.translationY;

      // 计算当前高亮的索引
      const rawIndex = -translateY.value / ITEM_HEIGHT;
      const index = Math.round(rawIndex);

      if (index !== activeIndex.value && index >= 0 && index < options.length) {
        activeIndex.value = index;
        runOnJS(triggerHaptic)();
      }
    })
    .onEnd((e) => {
      // 惯性滚动 + 吸附到最近选项（但不自动选择）
      const velocity = e.velocityY;
      const predictedEnd = translateY.value + velocity * 0.2;
      const snapIndex = Math.round(-predictedEnd / ITEM_HEIGHT);
      const safeIndex = Math.max(0, Math.min(snapIndex, options.length - 1));

      translateY.value = withSpring(-safeIndex * ITEM_HEIGHT, {
        damping: 15,
        stiffness: 150,
        mass: 1,
      });
      // 不自动调用 onValueChange，需要点击选项才选择
    });

  // 点击背景关闭
  const backdropTapGesture = Gesture.Tap().onEnd(() => {
    runOnJS(onClose)();
  });

  // 计算滚轮在屏幕上的垂直位置
  const wheelHeight = ITEM_HEIGHT * VISIBLE_ITEMS;
  let topPosition = anchorY - wheelHeight / 2;
  if (topPosition < 20) topPosition = 20;
  if (topPosition + wheelHeight > screenHeight - 20) topPosition = screenHeight - wheelHeight - 20;

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    top: topPosition,
    transform: [{ translateX: interpolate(opacity.value, [0, 1], [50, 0]) }],
  }));

  // items 容器的动画样式 - 应用 translateY 实现滚动
  const itemsAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value + CENTER_OFFSET }],
  }));

  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      {/* 背景遮罩 - 透明，仅用于捕获点击关闭 */}
      <GestureDetector gesture={backdropTapGesture}>
        <Animated.View style={[styles.backdrop, { opacity: opacity }]} />
      </GestureDetector>

      {/* 滚轮主体 */}
      <Animated.View style={[styles.wheelContainer, containerStyle]}>
        <View style={styles.highlightBar} />

        <GestureDetector gesture={panGesture}>
          <Animated.View style={styles.itemsWrapper}>
            <Animated.View style={[styles.itemsContainer, itemsAnimatedStyle]}>
              {options.map((option, index) => {
                return (
                  <WheelItem
                    key={option.value}
                    item={option}
                    index={index}
                    translateY={translateY}
                    selectedValue={selectedValue}
                    onPress={() => runOnJS(handleItemPress)(index)}
                  />
                );
              })}
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </Animated.View>
    </GestureHandlerRootView>
  );
};

interface WheelItemProps {
  item: Option;
  index: number;
  translateY: SharedValue<number>;
  selectedValue: number;
  onPress: () => void;
}

const WheelItem: React.FC<WheelItemProps> = ({
  item,
  index,
  translateY,
  selectedValue,
  onPress,
}) => {
  const isSelected = item.value === selectedValue;
  const animatedStyle = useAnimatedStyle(() => {
    // 计算此 item 相对于中心的偏移（以 item 数量为单位）
    const offsetFactor = (index * ITEM_HEIGHT + translateY.value) / ITEM_HEIGHT;

    const rotateX = interpolate(
      offsetFactor,
      [-4, -2, 0, 2, 4],
      [60, 45, 0, -45, -60],
      Extrapolation.CLAMP
    );

    const scale = interpolate(
      offsetFactor,
      [-2, 0, 2],
      [0.8, 1.1, 0.8],
      Extrapolation.CLAMP
    );

    // 禁用项透明度更低
    const baseOpacity = item.disabled ? 0.4 : 1;
    const itemOpacity = interpolate(
      offsetFactor,
      [-3, -1, 0, 1, 3],
      [0.15 * baseOpacity, 0.5 * baseOpacity, baseOpacity, 0.5 * baseOpacity, 0.15 * baseOpacity],
      Extrapolation.CLAMP
    );

    return {
      height: ITEM_HEIGHT,
      transform: [
        { perspective: 1000 },
        { rotateX: `${rotateX}deg` },
        { scale },
      ],
      opacity: itemOpacity,
    };
  });

  return (
    <Pressable onPress={onPress} disabled={item.disabled}>
      <Animated.View style={[styles.item, animatedStyle]}>
        <Text style={[
          styles.itemText,
          isSelected && styles.itemTextSelected,
          item.disabled && styles.itemTextDisabled
        ]}>
          {item.label}
        </Text>
        {item.tag && (
          <View style={[
            styles.tag,
            item.disabled && styles.tagDisabled
          ]}>
            <Text style={[
              styles.tagText,
              item.disabled && styles.tagTextDisabled
            ]}>
              {item.tag}
            </Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent', // 透明背景，与 SettingsPanel 一致
  },
  wheelContainer: {
    position: 'absolute',
    right: 80,
    width: 180,
    overflow: 'hidden',
    padding: 8,
  },
  itemsWrapper: {
    width: '100%',
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
    overflow: 'hidden',
  },
  itemsContainer: {
    // items 会通过 translateY 动画移动
  },
  highlightBar: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: ITEM_HEIGHT,
    backgroundColor: 'rgba(255, 255, 255, 0.15)', // 与 qualityBtn 一致
    borderRadius: 14,
    top: 8 + (ITEM_HEIGHT * VISIBLE_ITEMS - ITEM_HEIGHT) / 2,
    zIndex: -1,
  },
  item: {
    height: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  itemText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  itemTextSelected: {
    color: COLORS.ACCENT,
  },
  itemTextDisabled: {
    color: 'rgba(255, 255, 255, 0.4)',
  },
  tag: {
    backgroundColor: COLORS.ACCENT,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  tagText: {
    fontSize: 9,
    color: '#000',
    fontWeight: '900',
  },
  tagTextDisabled: {
    color: 'rgba(255, 255, 255, 0.5)',
  },
});

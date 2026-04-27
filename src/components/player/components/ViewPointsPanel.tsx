/**
 * 视频看点/章节面板 - 浮动胶囊风格 (对齐设置面板)
 */

import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, TouchableWithoutFeedback, ScrollView, Image, StyleSheet } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import { useResponsive } from '../../../utils/responsive';
import { formatTime } from '../utils';
import { COLORS } from '../constants';
import type { ViewPoint } from '../types';

interface ViewPointsPanelProps {
  visible: boolean;
  viewPoints: ViewPoint[];
  onClose: () => void;
  onSelect: (time: number) => void;
  currentTime: number;
}

export const ViewPointsPanel: React.FC<ViewPointsPanelProps> = ({
  visible,
  viewPoints,
  onClose,
  onSelect,
  currentTime,
}) => {
  const anim = useSharedValue(0);
  const [shouldRender, setShouldRender] = useState(visible);
  // const { moderateScale } = useResponsive(); // unused

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      anim.value = withTiming(1, { duration: 250 });
    } else {
      anim.value = withTiming(0, { duration: 200 }, (finished) => {
        if (finished) {
          runOnJS(setShouldRender)(false);
        }
      });
    }
  }, [visible, anim]);

  // 垂直居中，从右侧轻微滑入
  const panelStyle = useAnimatedStyle(() => ({
    opacity: anim.value,
    transform: [
      { translateY: -160 }, // 320/2
      { translateX: interpolate(anim.value, [0, 1], [15, 0]) }
    ],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: anim.value,
    pointerEvents: anim.value > 0 ? 'auto' : 'none',
  }));

  if (!shouldRender || viewPoints.length === 0) return null;

  return (
    <TouchableWithoutFeedback onPress={onClose}>
      <Animated.View style={[styles.overlay, overlayStyle]}>
        <TouchableWithoutFeedback>
          <Animated.View style={[styles.panel, panelStyle]}>
            <View style={styles.header}>
              <Text style={styles.title}>视频章节</Text>
            </View>
            <ScrollView 
              style={styles.scrollArea} 
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {viewPoints.map((vp, index) => {
                const isActive = currentTime >= vp.from && currentTime < vp.to;
                return (
                  <Pressable
                    key={index}
                    style={[styles.item, isActive && styles.itemActive]}
                    onPress={() => {
                      onSelect(vp.from);
                      onClose();
                    }}
                  >
                    {vp.imgUrl ? (
                        <Image source={{ uri: vp.imgUrl }} style={styles.itemImage} />
                    ) : null}
                    <View style={styles.itemInfo}>
                        <Text style={[styles.itemText, isActive && styles.textActive]} numberOfLines={1}>{vp.content}</Text>
                        <Text style={[styles.itemTime, isActive && styles.textActive]}>{formatTime(vp.from)}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </TouchableWithoutFeedback>
      </Animated.View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  // 背景遮罩
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent', // 透明背景，仅用于点击关闭
    zIndex: 40,
  },
  
  // 浮动面板 - 放置在右侧，对称于左侧的设置面板
  panel: {
    position: 'absolute',
    top: '50%',
    right: 88, // 保持与左侧设置面板对称的间距
    width: 280,
    height: 320,
    // backgroundColor: 'rgba(0, 0, 0, 0.25)', // Removed background
    borderRadius: 28,
    padding: 20,
    // borderWidth: 1, // Removed border
    // borderColor: 'rgba(255, 255, 255, 0.1)', // Removed border color
    zIndex: 50,
  },

  header: {
    marginBottom: 16,
    paddingLeft: 4,
  },

  title: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: '800',
  },

  scrollArea: {
    flex: 1,
    marginHorizontal: -4,
    paddingHorizontal: 4,
  },

  listContent: {
    gap: 8,
    paddingBottom: 10,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },

  itemActive: {
    backgroundColor: COLORS.WHITE,
  },

  itemImage: {
    width: 56,
    height: 32,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },

  itemInfo: {
    flex: 1,
    justifyContent: 'center',
  },

  itemTime: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },

  itemText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  textActive: {
    color: '#000000', // 选中状态文字变黑
  },
});
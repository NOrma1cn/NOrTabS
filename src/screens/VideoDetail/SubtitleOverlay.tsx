import React, { useMemo, useState, useCallback } from 'react';
import { StyleSheet, Text, LayoutChangeEvent, TextStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

interface SubtitleData {
  from: number;
  to: number;
  content: string;
}

type SubtitlePosition = 'bottom' | 'top' | 'bottom-left' | 'top-left';
type FontWeightValue = 300 | 400 | 500 | 600 | 700;

interface SubtitleOverlayProps {
  visible: boolean;
  subtitles: SubtitleData[];
  currentTime: number; // 当前播放时间（秒）
  userScale?: number; // 用户可调倍数
  position?: SubtitlePosition;
  maxWidthPercent?: number; // 最大宽度百分比 50-100
  fontWeight?: FontWeightValue; // 字重
  reduceMotion?: boolean; // 减少动效
}

// 以容器宽度为基准的线性缩放，确保播放器缩放时字幕同比例变化，再乘以用户倍数
const BASE_WIDTH = 360;
const MIN_SCALE = 0.6;
const MAX_SCALE = 1.8;
const BASE_MULTIPLIER = 0.6; // 全局缩放基准，降低默认整体大小

export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({
  visible,
  subtitles,
  currentTime,
  userScale = 1,
  position = 'bottom',
  maxWidthPercent = 90,
  fontWeight = 500,
  reduceMotion = false,
}) => {
  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== containerSize.w || height !== containerSize.h) {
      setContainerSize({ w: width, h: height });
    }
  }, [containerSize]);

  const scale = useMemo(() => {
    const base = containerSize.w || BASE_WIDTH;
    const auto = base / BASE_WIDTH;
    const total = auto * (userScale || 1) * BASE_MULTIPLIER;
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, total));
  }, [containerSize, userScale]);

  // 根据当前时间获取字幕
  const currentSubtitle = useMemo(() => {
    if (!visible || !subtitles || subtitles.length === 0) return null;
    for (const sub of subtitles) {
      if (currentTime >= sub.from && currentTime <= sub.to) {
        return sub.content;
      }
    }
    return null;
  }, [visible, subtitles, currentTime]);

  const transition = useMemo(
    () => reduceMotion ? undefined : LinearTransition.duration(500),
    [reduceMotion]
  );

  // 字重映射到 React Native fontWeight 类型
  const fontWeightStyle = useMemo((): TextStyle['fontWeight'] => {
    const map: Record<FontWeightValue, TextStyle['fontWeight']> = {
      300: '300',
      400: '400',
      500: '500',
      600: '600',
      700: '700',
    };
    return map[fontWeight] || '500';
  }, [fontWeight]);

  if (!visible || !currentSubtitle) return null;

  const isTop = position.startsWith('top');
  const isLeft = position.includes('left');

  // 固定底边/顶边，向上或向下伸展
  const offsetBase = 40 * scale * BASE_MULTIPLIER;
  const padH = 20 * scale;
  const padV = 10 * scale;
  const fontSize = 13 * scale;
  const lineHeight = 19 * scale;
  const radius = 0; // 直角

  // 对齐
  const alignItems = isLeft ? 'flex-start' : 'center';
  const horizontalPadding = isLeft ? padH : 0;

  // 动画方向：上方从上进、下方从下进、左侧带轻微横移
  const enterX = isLeft ? -12 * scale : 0;
  const enterY = isTop ? -12 * scale : 12 * scale;

  // 根据减少动效设置动画
  const islandEntering = reduceMotion
    ? undefined
    : FadeIn.duration(300).withInitialValues({
        transform: [
          { translateX: enterX },
          { translateY: enterY },
        ],
      });
  const islandExiting = reduceMotion ? undefined : FadeOut.duration(200);
  const textEntering = reduceMotion ? undefined : FadeIn.duration(300).delay(120);
  const textExiting = reduceMotion ? undefined : FadeOut.duration(180);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.anchor,
        {
          // 水平对齐
          alignItems: isLeft ? 'flex-start' : 'center',
          // 垂直对齐：top 靠上，bottom 靠下
          justifyContent: isTop ? 'flex-start' : 'flex-end',
          // 边距
          paddingTop: isTop ? Math.max(4, offsetBase) : 0,
          paddingBottom: isTop ? 0 : Math.max(4, offsetBase),
          paddingHorizontal: horizontalPadding,
        },
      ]}
      onLayout={handleLayout}
    >
      <Animated.View
        layout={transition}
        entering={islandEntering}
        exiting={islandExiting}
        style={[
          styles.island,
          {
            maxWidth: `${maxWidthPercent}%`,
            paddingHorizontal: padH,
            paddingVertical: padV,
            borderRadius: radius,
          },
        ]}
      >
        <Animated.View
          key={currentSubtitle}
          entering={textEntering}
          exiting={textExiting}
          style={styles.content}
        >
          <Text
            style={[styles.text, { fontSize, lineHeight, textAlign: isLeft ? 'left' : 'center', fontWeight: fontWeightStyle }]}
            numberOfLines={3}
          >
            {currentSubtitle}
          </Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  island: {
    backgroundColor: 'rgba(18, 18, 18, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#eee',
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
  },
});

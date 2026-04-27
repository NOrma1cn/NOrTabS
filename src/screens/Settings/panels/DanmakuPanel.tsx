import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PanelProps } from '../types';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

// 预设弹幕文本池
const DANMAKU_POOL = [
  { text: '前方高能！', color: '#ff6b9d' },
  { text: '哈哈哈哈', color: '#fff' },
  { text: '太强了', color: '#4e9cff' },
  { text: '666666', color: '#fff' },
  { text: '泪目了', color: '#fff' },
  { text: '爷青回', color: '#6ee7b7' },
  { text: '经典永流传', color: '#fff' },
  { text: '好看！', color: '#fff' },
  { text: '神作无疑', color: '#ff9f43' },
  { text: '笑死我了', color: '#fff' },
  { text: '完结撒花', color: '#ffd93d' },
  { text: 'awsl', color: '#6ee7b7' },
  { text: '建议三连', color: '#fff' },
  { text: '破防了', color: '#ff6b9d' },
  { text: '好家伙', color: '#fff' },
];

// 预览弹幕时长和最大可见数
const PREVIEW_DURATION = 6000; // ms
const MAX_VISIBLE = 80;

type PreviewBullet = {
  id: number;
  text: string;
  color: string;
  row: number;
  start: number;
  duration: number;
  size: number;
};

// 弹幕预览（UI 线程动画）
function DanmakuPreview({
  opacity,
  area,
  density,
  fontSize,
  blockScroll,
  blockColor,
}: {
  opacity: number;
  area: number;
  density: number;
  fontSize: number;
  blockScroll: boolean;
  blockColor: boolean;
}) {
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [bullets, setBullets] = useState<PreviewBullet[]>([]);

  // 根据字号计算轨道数量，保证是4的倍数
  const laneCount = useMemo(() => {
    const estimatedHeight = containerSize.height || 180;
    const safeFontSize = typeof fontSize === 'number' && fontSize > 0 ? fontSize : 18;
    const lineHeight = safeFontSize * 1.4; // 行高约为字号的1.4倍
    const rawLanes = Math.floor(estimatedHeight / lineHeight);
    // 取最接近的4的倍数，最少8轨道，最多24轨道
    return Math.max(8, Math.min(24, Math.round(rawLanes / 4) * 4));
  }, [fontSize, containerSize.height]);

  const lanesRef = useRef<number[]>(new Array(24).fill(0)); // 轨道占用结束时间戳

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    setContainerSize({
      width: e.nativeEvent.layout.width,
      height: e.nativeEvent.layout.height,
    });
  }, []);

  // 发射弹幕
  useEffect(() => {
    if (containerSize.width === 0 || blockScroll) {
      setBullets([]);
      return;
    }

    const intervals = [0, 1200, 600, 400, 200];
    const spawnInterval = intervals[density] || 400;

    const spawn = () => {
      const tpl = DANMAKU_POOL[Math.floor(Math.random() * DANMAKU_POOL.length)];
      if (blockColor && tpl.color !== '#fff') return;

      const nowTs = Date.now();
      const lanes = lanesRef.current;
      // 弹幕在所有轨道发射，area 只影响透明度显示
      let bestLane = 0;
      let bestOcc = Number.POSITIVE_INFINITY;
      for (let i = 0; i < laneCount; i++) {
        const occ = lanes[i] || 0;
        if (occ < bestOcc) {
          bestOcc = occ;
          bestLane = i;
        }
      }
      lanes[bestLane] = nowTs + PREVIEW_DURATION * 0.65; // 提前释放，允许更高密度

      setBullets(prev => {
        if (prev.length >= MAX_VISIBLE) return prev;
        return [
          ...prev,
          {
            id: nowTs + Math.random(),
            text: tpl.text,
            color: tpl.color,
            row: bestLane,
            start: nowTs,
            duration: PREVIEW_DURATION,
            size: fontSize,
          },
        ];
      });
    };

    const id = setInterval(spawn, spawnInterval);
    spawn(); // 初始一发
    return () => clearInterval(id);
  }, [containerSize.width, blockScroll, blockColor, density, laneCount, fontSize]);

  // 定期清理过期弹幕
  useEffect(() => {
    const cleaner = setInterval(() => {
      const t = Date.now();
      setBullets(prev => prev.filter(b => t - b.start < b.duration + 200));
    }, 800);
    return () => clearInterval(cleaner);
  }, []);

  const rowHeight = containerSize.height > 0 ? (containerSize.height - 16) / laneCount : 18;
  const maxRows = Math.max(1, Math.min(laneCount, Math.round(laneCount * area / 4)));

  return (
    <View style={previewStyles.container} onLayout={onLayout}>
      {bullets.map(bullet => (
        <AnimatedBullet
          key={bullet.id}
          bullet={bullet}
          rowHeight={rowHeight}
          width={containerSize.width}
          opacity={opacity}
          maxRows={maxRows}
        />
      ))}
    </View>
  );
}

function AnimatedBullet({
  bullet,
  rowHeight,
  width,
  opacity,
  maxRows,
}: {
  bullet: PreviewBullet;
  rowHeight: number;
  width: number;
  opacity: number;
  maxRows: number;
}) {
  const translateX = useSharedValue(width || 1000);
  const textWidth = bullet.text.length * bullet.size * 0.6;
  const endX = -textWidth - 80;

  useEffect(() => {
    const startX = width || 1000;
    translateX.value = startX;
    translateX.value = withTiming(endX, {
      duration: bullet.duration,
      easing: Easing.linear,
    });
  }, [width, endX, bullet.duration, bullet.id]);

  const style = useAnimatedStyle(() => {
    const inArea = bullet.row < maxRows;
    const o = inArea ? opacity / 100 : 0.1;
    const y = 8 + bullet.row * rowHeight;
    return {
      position: 'absolute',
      transform: [{ translateX: translateX.value }],
      top: y,
      opacity: o,
    };
  });

  return (
    <Animated.Text style={[bulletStyles.text, { color: bullet.color, fontSize: bullet.size }, style]}>
      {bullet.text}
    </Animated.Text>
  );
}

const bulletStyles = StyleSheet.create({
  text: {
    fontSize: 15,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
});

const previewStyles = StyleSheet.create({
  container: {
    aspectRatio: 16 / 9,
    borderRadius: 16,
    backgroundColor: '#000',
    overflow: 'hidden',
    position: 'relative',
  },
});

interface DanmakuSettings {
  danmakuEnabled: boolean;
  danmakuOpacity: number;
  danmakuDensity: number;
  danmakuArea: number;
  danmakuFontSize: number;
  danmakuBlockScroll: boolean;
  danmakuBlockTop: boolean;
  danmakuBlockBottom: boolean;
  danmakuBlockColor: boolean;
}

interface DanmakuPanelProps extends PanelProps {
  settings: DanmakuSettings;
  onSettingChange: <K extends keyof DanmakuSettings>(key: K, value: DanmakuSettings[K]) => void;
}

// 厚实质感滑块组件
function CustomSlider({
  value,
  min,
  max,
  step,
  onValueChange,
  trackColor,
  label,
  formatValue,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onValueChange: (v: number) => void;
  trackColor: string;
  label: string;
  formatValue: (v: number) => string;
}) {
  // 确保 value 有效，否则使用 min 作为默认值
  const safeValue = typeof value === 'number' && !isNaN(value) ? value : min;
  const trackWidth = useSharedValue(0);
  const displayProgress = useSharedValue((safeValue - min) / (max - min));
  const startProgress = useSharedValue(0);

  // 同步外部 value 变化
  useEffect(() => {
    const safe = typeof value === 'number' && !isNaN(value) ? value : min;
    displayProgress.value = (safe - min) / (max - min);
  }, [value, min, max]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    trackWidth.value = e.nativeEvent.layout.width;
  }, []);

  const gesture = Gesture.Pan()
    .onStart(() => {
      startProgress.value = displayProgress.value;
    })
    .onUpdate((e) => {
      const delta = e.translationX / trackWidth.value;
      displayProgress.value = Math.max(0, Math.min(1, startProgress.value + delta));
    })
    .onEnd(() => {
      const rawValue = min + displayProgress.value * (max - min);
      const stepped = Math.round(rawValue / step) * step;
      const clamped = Math.max(min, Math.min(max, stepped));
      const snapped = (clamped - min) / (max - min);
      displayProgress.value = withTiming(snapped, { duration: 100 });
      runOnJS(onValueChange)(clamped);
    });

  const thumbStyle = useAnimatedStyle(() => {
    const thumbSize = 38;
    const maxTranslate = trackWidth.value - thumbSize;
    return {
      transform: [{ translateX: displayProgress.value * maxTranslate }],
    };
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: `${displayProgress.value * 100}%`,
  }));

  return (
    <View style={sliderStyles.row}>
      <Text style={sliderStyles.label}>{label}</Text>
      <View style={sliderStyles.sliderContainer}>
        <GestureDetector gesture={gesture}>
          <View style={sliderStyles.trackWrapper} onLayout={onLayout}>
            <View style={sliderStyles.track}>
              <Animated.View style={[sliderStyles.fill, { backgroundColor: trackColor }, fillStyle]} />
            </View>
            <Animated.View style={[sliderStyles.thumb, thumbStyle]}>
              <View style={sliderStyles.thumbGroove} />
            </Animated.View>
          </View>
        </GestureDetector>
        <Text style={[sliderStyles.valueText, { color: trackColor }]}>{formatValue(safeValue)}</Text>
      </View>
    </View>
  );
}

const sliderStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.9)',
    width: 72,
    flexShrink: 0,
  },
  sliderContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackWrapper: {
    flex: 1,
    height: 48,
    justifyContent: 'center',
  },
  track: {
    height: 20,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    borderWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.15)',
    borderLeftColor: 'rgba(0,0,0,0.1)',
    borderBottomColor: 'rgba(255,255,255,0.05)',
    borderRightColor: 'rgba(255,255,255,0.05)',
  },
  fill: {
    height: '100%',
    borderRadius: 5,
  },
  thumb: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  thumbGroove: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  valueText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    width: 52,
    textAlign: 'right',
  },
});

export function DanmakuPanel({ colors, settings, onSettingChange }: DanmakuPanelProps) {
  const styles = createStyles(colors);

  return (
    <>
      <DanmakuPreview
        opacity={settings.danmakuOpacity}
        area={settings.danmakuArea}
        density={settings.danmakuDensity}
        fontSize={settings.danmakuFontSize}
        blockScroll={settings.danmakuBlockScroll}
        blockColor={settings.danmakuBlockColor}
      />

      <View style={styles.slidersSection}>
        <CustomSlider
          min={30}
          max={100}
          step={5}
          value={settings.danmakuOpacity}
          onValueChange={(v) => onSettingChange('danmakuOpacity', v)}
          trackColor={colors.accent}
          label="透明度"
          formatValue={(v) => `${v}%`}
        />
        <CustomSlider
          min={12}
          max={32}
          step={2}
          value={settings.danmakuFontSize}
          onValueChange={(v) => onSettingChange('danmakuFontSize', v)}
          trackColor={colors.accent}
          label="弹幕字号"
          formatValue={(v) => `${v}px`}
        />
        <CustomSlider
          min={1}
          max={4}
          step={1}
          value={settings.danmakuArea}
          onValueChange={(v) => onSettingChange('danmakuArea', v)}
          trackColor={colors.accent}
          label="显示区域"
          formatValue={(v) => (v === 4 ? '全屏' : `${v}/4`)}
        />
        <CustomSlider
          min={1}
          max={4}
          step={1}
          value={settings.danmakuDensity}
          onValueChange={(v) => onSettingChange('danmakuDensity', v)}
          trackColor={colors.accent}
          label="弹幕密度"
          formatValue={(v) => ['', '极少', '一半', '均匀', '无限制'][v]}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>屏蔽类型</Text>

        <View style={styles.blockGrid}>
          <BlockToggle
            label="滚动弹幕"
            icon="arrow-forward"
            active={settings.danmakuBlockScroll}
            onToggle={() => onSettingChange('danmakuBlockScroll', !settings.danmakuBlockScroll)}
            colors={colors}
          />
          <BlockToggle
            label="顶部弹幕"
            icon="arrow-up"
            active={settings.danmakuBlockTop}
            onToggle={() => onSettingChange('danmakuBlockTop', !settings.danmakuBlockTop)}
            colors={colors}
          />
          <BlockToggle
            label="底部弹幕"
            icon="arrow-down"
            active={settings.danmakuBlockBottom}
            onToggle={() => onSettingChange('danmakuBlockBottom', !settings.danmakuBlockBottom)}
            colors={colors}
          />
          <BlockToggle
            label="彩色弹幕"
            icon="color-palette"
            active={settings.danmakuBlockColor}
            onToggle={() => onSettingChange('danmakuBlockColor', !settings.danmakuBlockColor)}
            colors={colors}
          />
        </View>
      </View>
    </>
  );
}

// 屏蔽类型开关组件
function BlockToggle({
  label,
  icon,
  active,
  onToggle,
  colors,
}: {
  label: string;
  icon: string;
  active: boolean;
  onToggle: () => void;
  colors: any;
}) {
  return (
    <Pressable
      style={[
        blockStyles.container,
        {
          backgroundColor: active ? colors.accentSoft : colors.surfaceMuted,
          borderColor: active ? colors.accent : 'transparent',
        },
      ]}
      onPress={onToggle}
    >
      <Ionicons
        name={icon as any}
        size={20}
        color={active ? colors.accent : colors.textSecondary}
      />
      <Text
        style={[
          blockStyles.label,
          { color: active ? colors.accent : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
      {active && (
        <View style={[blockStyles.badge, { backgroundColor: colors.accent }]}>
          <Ionicons name="close" size={12} color="#fff" />
        </View>
      )}
    </Pressable>
  );
}

const blockStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    flex: 1,
    minWidth: '45%',
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  badge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const createStyles = (colors: any) =>
  StyleSheet.create({
    section: {
      marginBottom: 24,
    },
    slidersSection: {
      marginBottom: 24,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.textPrimary,
      marginBottom: 12,
    },
    blockGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
  });

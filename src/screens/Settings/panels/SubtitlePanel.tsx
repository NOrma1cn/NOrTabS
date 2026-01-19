import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, Text, LayoutChangeEvent, Pressable, TouchableOpacity, Image } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withTiming,
  withSpring,
  interpolate,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { ChevronDown } from 'lucide-react-native';
import type { PanelProps } from '../types';
import { SubtitleOverlay } from '../../VideoDetail/SubtitleOverlay';

// 背景预览图
const PREVIEW_BG = require('../../../../assets/settings/image-quality-high.jpg');

type SubtitlePosition = 'bottom' | 'top' | 'bottom-left' | 'top-left';
type FontWeight = 300 | 400 | 500 | 600 | 700;

interface SubtitlePanelProps extends PanelProps {
  settings: {
    subtitleScale?: number;
    subtitlePosition?: SubtitlePosition;
    subtitleMaxWidth?: number;
    subtitleFontWeight?: FontWeight;
  };
  onSettingChange: (
    key: 'subtitleScale' | 'subtitlePosition' | 'subtitleMaxWidth' | 'subtitleFontWeight',
    value: number | SubtitlePosition | FontWeight
  ) => void;
  reduceMotion?: boolean;
}

// 预览字幕数据
const PREVIEW_SUBS = [
  { from: 0, to: 3, content: '这是一条较短的字幕示例。' },
  { from: 3, to: 7, content: '这是一条比较长的字幕，用来测试字幕最大宽度限制功能，当字幕超过设定的最大宽度时会自动换行显示。' },
  { from: 7, to: 11, content: '背景变化依然平滑，没有任何过冲和回弹，动画全部在原生线程运行。' },
  { from: 11, to: 15, content: '极致极简的字幕体验。' },
];
const TOTAL_DURATION = PREVIEW_SUBS[PREVIEW_SUBS.length - 1].to + 0.5;

// 简化版滑块（复用弹幕面板风格）
function CustomSlider({
  value,
  min,
  max,
  step,
  onValueChange,
  trackColor,
  label,
  formatValue,
  reduceMotion = false,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onValueChange: (v: number) => void;
  trackColor: string;
  label: string;
  formatValue: (v: number) => string;
  reduceMotion?: boolean;
}) {
  const safeValue = typeof value === 'number' && !isNaN(value) ? value : min;
  const trackWidth = useSharedValue(0);
  const displayProgress = useSharedValue((safeValue - min) / (max - min));
  const startProgress = useSharedValue(0);

  useEffect(() => {
    const safe = typeof value === 'number' && !isNaN(value) ? value : min;
    displayProgress.value = (safe - min) / (max - min);
  }, [value, min, max]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    trackWidth.value = e.nativeEvent.layout.width || 1;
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
      if (reduceMotion) {
        displayProgress.value = snapped;
      } else {
        displayProgress.value = withTiming(snapped, { duration: 100 });
      }
      runOnJS(onValueChange)(clamped);
    });

  const thumbStyle = useAnimatedStyle(() => {
    const thumbSize = 38;
    const maxTranslate = Math.max(0, trackWidth.value - thumbSize);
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

const positionOptions: { value: SubtitlePosition; label: string }[] = [
  { value: 'bottom', label: '下方居中' },
  { value: 'top', label: '上方居中' },
  { value: 'bottom-left', label: '左下角' },
  { value: 'top-left', label: '左上角' },
];

// 灵动岛下拉选择器
function IslandDropdown({
  label,
  options,
  value,
  onChange,
  accentColor,
  reduceMotion = false,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  accentColor: string;
  reduceMotion?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const expansion = useSharedValue(0);

  const selectedLabel = options.find((o) => o.value === value)?.label || options[0].label;

  const toggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (reduceMotion) {
      expansion.value = next ? 1 : 0;
    } else {
      expansion.value = withSpring(next ? 1 : 0, {
        damping: 15,
        stiffness: 100,
        mass: 0.8,
      });
    }
  };

  const islandStyle = useAnimatedStyle(() => {
    const expandedHeight = 36 + options.length * 40 + 8;
    return {
      width: interpolate(expansion.value, [0, 1], [100, 140]),
      height: interpolate(expansion.value, [0, 1], [36, expandedHeight]),
      borderRadius: 6,
    };
  });

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${expansion.value * 180}deg` }],
  }));

  return (
    <View style={dropdownStyles.row}>
      <Text style={dropdownStyles.labelText}>{label}</Text>
      <View style={dropdownStyles.anchor}>
        <Animated.View style={[dropdownStyles.island, islandStyle]}>
          <Pressable onPress={toggle} style={dropdownStyles.islandHeader}>
            <Text numberOfLines={1} style={dropdownStyles.selectedText}>{selectedLabel}</Text>
            <Animated.View style={arrowStyle}>
              <ChevronDown size={14} color="#FFF" />
            </Animated.View>
          </Pressable>

          {isOpen && (
            <Animated.View
              entering={FadeIn.duration(200)}
              exiting={FadeOut.duration(100)}
              style={dropdownStyles.menu}
            >
              <View style={dropdownStyles.line} />
              {options.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={dropdownStyles.option}
                  onPress={() => {
                    onChange(opt.value);
                    toggle();
                  }}
                >
                  <Text
                    style={[
                      dropdownStyles.optionText,
                      opt.value === value && { color: accentColor },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

export const SubtitlePanel: React.FC<SubtitlePanelProps> = ({ colors, settings, onSettingChange, reduceMotion = false }) => {
  const [time, setTime] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTime((t) => {
        const next = t + 0.3;
        return next > TOTAL_DURATION ? 0 : next;
      });
    }, 300);
    return () => clearInterval(id);
  }, []);

  const overlayProps = useMemo(
    () => ({
      visible: true,
      subtitles: PREVIEW_SUBS,
      currentTime: time,
      userScale: settings.subtitleScale ?? 1,
      position: (settings.subtitlePosition as SubtitlePosition) || 'bottom',
      maxWidthPercent: settings.subtitleMaxWidth ?? 90,
      fontWeight: settings.subtitleFontWeight ?? 500,
      reduceMotion,
    }),
    [time, settings.subtitleScale, settings.subtitlePosition, settings.subtitleMaxWidth, settings.subtitleFontWeight, reduceMotion]
  );

  // 字重标签映射
  const fontWeightLabel = (v: number) => {
    const labels: Record<number, string> = {
      300: '细体',
      400: '常规',
      500: '中等',
      600: '半粗',
      700: '粗体',
    };
    return labels[v] || String(v);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.playerSurface}>
        <Image source={PREVIEW_BG} style={styles.previewBg} resizeMode="cover" />
        <SubtitleOverlay {...overlayProps} />
      </View>

      <View style={styles.sliderSection}>
        <CustomSlider
          min={0.6}
          max={1.6}
          step={0.05}
          value={settings.subtitleScale ?? 1}
          onValueChange={(v) => onSettingChange('subtitleScale', parseFloat(v.toFixed(2)))}
          trackColor={colors.accent}
          label="字幕大小"
          formatValue={(v) => `${Math.round(v * 100)}%`}
          reduceMotion={reduceMotion}
        />

        <CustomSlider
          min={300}
          max={700}
          step={100}
          value={settings.subtitleFontWeight ?? 500}
          onValueChange={(v) => onSettingChange('subtitleFontWeight', v as FontWeight)}
          trackColor={colors.accent}
          label="字幕字重"
          formatValue={fontWeightLabel}
          reduceMotion={reduceMotion}
        />

        <CustomSlider
          min={50}
          max={100}
          step={5}
          value={settings.subtitleMaxWidth ?? 90}
          onValueChange={(v) => onSettingChange('subtitleMaxWidth', v)}
          trackColor={colors.accent}
          label="最大宽度"
          formatValue={(v) => `${v}%`}
          reduceMotion={reduceMotion}
        />

        <IslandDropdown
          label="字幕位置"
          options={positionOptions}
          value={settings.subtitlePosition || 'bottom'}
          onChange={(v) => onSettingChange('subtitlePosition', v as SubtitlePosition)}
          accentColor={colors.accent}
          reduceMotion={reduceMotion}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  playerSurface: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#050505',
    position: 'relative',
    overflow: 'hidden',
  },
  previewBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  sliderSection: {
    paddingHorizontal: 18,
    paddingTop: 18,
    gap: 8,
  },
});

const dropdownStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    width: '100%',
    position: 'relative',
    zIndex: 10,
  },
  labelText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 15,
    fontWeight: '500',
  },
  anchor: {
    width: 100,
    height: 36,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  island: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: '#333',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
    overflow: 'hidden',
  },
  islandHeader: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    gap: 6,
  },
  selectedText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  menu: {
    paddingHorizontal: 8,
  },
  line: {
    height: 1,
    backgroundColor: '#222',
    marginVertical: 4,
  },
  option: {
    height: 40,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  optionText: {
    color: '#AAA',
    fontSize: 14,
  },
});

const sliderStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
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

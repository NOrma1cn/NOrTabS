/**
 * Skia 弹幕渲染层 - 复刻 Canvas 版本逻辑
 */

import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View, LayoutChangeEvent } from 'react-native';
import {
  Canvas,
  Skia,
  Paragraph,
  TextAlign,
  Group,
  useClock,
} from '@shopify/react-native-skia';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';

import type { DanmakuItem } from '../types';

// 类型
interface DanmakuConfig {
  opacity: number;
  scale: number;
  area: number;
  speedFactor: number;
  density: number;
  blockScroll: boolean;
  blockTop: boolean;
  blockBottom: boolean;
  blockColor: boolean;
}

export interface SkiaDanmakuLayerProps {
  danmakus: DanmakuItem[];
  currentTime: number;
  isPlaying: boolean;
  visible: boolean;
  /** 固定宽度（可选，不传则使用 onLayout） */
  fixedWidth?: number;
  /** 固定高度（可选，不传则使用 onLayout） */
  fixedHeight?: number;
  config?: Partial<DanmakuConfig>;
}

export interface SkiaDanmakuLayerRef {
  handleSeek: (newTime: number) => void;
  clear: () => void;
  updateConfig: (config: Partial<DanmakuConfig>) => void;
}

interface ActiveDanmaku {
  id: number;
  paragraph: any;
  x: number; // 当前 x 位置
  y: number;
  width: number;
  speed: number; // 速度：像素/秒
  startClockValue: number; // useClock 的值（用于动画）
  mode: number;
  lane?: number;
  endTime?: number; // 固定弹幕结束时间（视频时间）
}

// 常量 - 复刻 Canvas 版本
const DEFAULT_CONFIG: DanmakuConfig = {
  opacity: 1.0,
  scale: 1.0,
  area: 1.0,
  speedFactor: 1.0,
  density: 0,
  blockScroll: false,
  blockTop: false,
  blockBottom: false,
  blockColor: false,
};

const BASE_FONT_SIZE = 25; // Canvas 版本的 baseSize
const FIXED_DURATION = 4; // 固定弹幕持续时间
const SCROLL_DURATION = 5; // 滚动弹幕 5 秒飞完一屏
const MAX_ACTIVE = 100;

// 字体管理器
let fontMgr: any = null;
try {
  fontMgr = Skia.FontMgr.System();
} catch (e) {
  console.warn('[SkiaDanmaku] Failed to get system font manager:', e);
}

// 单个弹幕组件 - 复刻 Canvas 版本的位置计算逻辑
const AnimatedDanmaku = ({
  danmaku,
  clock,
  pausedAtClock,
  totalPausedTime,
  screenWidth,
}: {
  danmaku: ActiveDanmaku;
  clock: { value: number };
  pausedAtClock: { value: number }; // 暂停时的时钟值，0 表示未暂停
  totalPausedTime: { value: number }; // 累计暂停时间
  screenWidth: number;
}) => {
  const startX = danmaku.x;
  const speed = danmaku.speed;
  const startClockValue = danmaku.startClockValue;
  const mode = danmaku.mode;
  const danmakuWidth = danmaku.width;

  // Canvas 版本位置计算：x -= speed * dt
  // 有效时钟 = 当前时钟 - 累计暂停时间 - 当前暂停时间
  const x = useDerivedValue(() => {
    'worklet';
    if (mode === 1) {
      // 如果暂停中，使用暂停时的时钟值
      let effectiveClock: number;
      if (pausedAtClock.value > 0) {
        // 暂停中：有效时钟 = 暂停时的时钟 - 之前累计的暂停时间
        effectiveClock = pausedAtClock.value - totalPausedTime.value;
      } else {
        // 播放中：有效时钟 = 当前时钟 - 累计暂停时间
        effectiveClock = clock.value - totalPausedTime.value;
      }
      const elapsed = (effectiveClock - startClockValue) / 1000;
      const currentX = startX - speed * elapsed;
      return currentX;
    }
    // 固定弹幕居中
    return (screenWidth - danmakuWidth) / 2;
  }, [clock, pausedAtClock, totalPausedTime]);

  return (
    <Paragraph
      paragraph={danmaku.paragraph}
      x={x}
      y={danmaku.y}
      width={danmaku.width + 10}
    />
  );
};

// 主组件
export const SkiaDanmakuLayer = React.forwardRef<SkiaDanmakuLayerRef, SkiaDanmakuLayerProps>(
  (props, ref) => {
    const { danmakus, currentTime, isPlaying, visible, fixedWidth, fixedHeight, config: configProp } = props;
    const config = useMemo(() => ({ ...DEFAULT_CONFIG, ...configProp }), [configProp]);

    // 内部管理尺寸 - 通过 onLayout 获取（如果没有传入固定尺寸）
    const [layoutSize, setLayoutSize] = useState<{ width: number; height: number } | null>(null);

    const handleLayout = useCallback((e: LayoutChangeEvent) => {
      // 如果传入了固定尺寸，忽略 onLayout
      if (fixedWidth && fixedHeight) return;

      const { width, height } = e.nativeEvent.layout;
      // 只在尺寸变化超过阈值时更新
      setLayoutSize((prev) => {
        if (prev && Math.abs(prev.width - width) < 50 && Math.abs(prev.height - height) < 50) {
          return prev;
        }
        return { width, height };
      });
    }, [fixedWidth, fixedHeight]);

    // 使用固定尺寸或 layout 尺寸
    const width = fixedWidth || layoutSize?.width || 0;
    const height = fixedHeight || layoutSize?.height || 0;

    // Skia 时钟
    const clock = useClock();

    // Refs
    const poolRef = useRef<any[]>([]);
    const pointerRef = useRef(0);
    const activeRef = useRef<ActiveDanmaku[]>([]);
    const scrollTracksRef = useRef<(ActiveDanmaku | null)[]>([]); // Canvas 版本的 scrollTracks
    const idRef = useRef(0);
    const lastVideoTimeRef = useRef(0);
    const lastScheduleTimeRef = useRef(-1);
    const danmakuTimerRef = useRef<NodeJS.Timeout | null>(null);
    const pausedAtRef = useRef<number | null>(null); // 暂停时的时钟值
    const totalPausedTime = useSharedValue(0); // 累计暂停时间（毫秒）
    const pausedAtClock = useSharedValue(0); // 暂停时的时钟值，0 表示未暂停

    // 渲染列表 state
    const [renderList, setRenderList] = React.useState<ActiveDanmaku[]>([]);

    // 处理暂停/恢复 - 累计暂停时间
    useEffect(() => {
      if (isPlaying) {
        // 恢复播放：累加这次暂停的时间
        if (pausedAtRef.current !== null) {
          const pauseDuration = clock.value - pausedAtRef.current;
          totalPausedTime.value += pauseDuration;
          pausedAtRef.current = null;
          pausedAtClock.value = 0; // 清除暂停标记
        }
      } else {
        // 暂停：记录暂停开始时的时钟值
        if (pausedAtRef.current === null) {
          pausedAtRef.current = clock.value;
          pausedAtClock.value = clock.value; // 设置暂停标记
        }
      }
    }, [isPlaying, clock, totalPausedTime, pausedAtClock]);

    // 参数计算 - 复刻 Canvas 版本
    const fontSize = BASE_FONT_SIZE * config.scale;
    const trackHeight = fontSize * 1.2; // Canvas: globalTrackHeight = globalFontSize * 1.2
    const totalTracks = useMemo(() => {
      return Math.max(1, Math.floor(height / trackHeight));
    }, [height, trackHeight]);

    // 初始化轨道
    useEffect(() => {
      scrollTracksRef.current = new Array(totalTracks).fill(null);
    }, [totalTracks]);

    // 初始化弹幕池
    useEffect(() => {
      if (!danmakus?.length) {
        poolRef.current = [];
        pointerRef.current = 0;
        return;
      }
      poolRef.current = danmakus
        .map((d) => ({
          text: String(d.text || ''),
          time: Number(d.time) || 0,
          mode: Number(d.mode) || 1,
          color: d.color || '#ffffff',
        }))
        .filter((d) => d.text)
        .sort((a, b) => a.time - b.time);

      // 初始化指针到当前时间
      const currentTime = lastVideoTimeRef.current || 0;
      pointerRef.current = 0;
      while (pointerRef.current < poolRef.current.length && poolRef.current[pointerRef.current].time < currentTime) {
        pointerRef.current++;
      }
    }, [danmakus]);

    // 同步视频时间
    useEffect(() => {
      if (typeof currentTime === 'number') {
        lastVideoTimeRef.current = currentTime;
      }
    }, [currentTime]);

    // 创建段落
    const createParagraph = useCallback(
      (text: string, color: string) => {
        if (!fontMgr) return null;
        try {
          const builder = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Left }, fontMgr);
          builder.pushStyle({
            color: Skia.Color(color),
            fontSize,
            fontFamilies: ['sans-serif'],
            fontStyle: { weight: 700 },
          });
          builder.addText(text);
          builder.pop();
          const p = builder.build();
          p.layout(10000);
          return p;
        } catch (e) {
          return null;
        }
      },
      [fontSize]
    );

    // 轨道选择逻辑 - 优先使用上方空闲轨道
    const pickTrackForScroll = useCallback((effectiveClockVal: number): number => {
      // 根据显示区域计算可用轨道数
      const maxTrack = Math.max(1, Math.floor(totalTracks * config.area));

      // 从上往下遍历，找第一个空闲轨道
      for (let i = 0; i < maxTrack; i++) {
        const lastD = scrollTracksRef.current[i];
        if (!lastD) {
          return i; // 轨道为空
        }

        // 实时计算上一条弹幕的当前 x 位置（使用有效时钟）
        const elapsed = (effectiveClockVal - lastD.startClockValue) / 1000;
        const currentX = width - lastD.speed * elapsed;

        // 条件：上一条弹幕尾部已经进入屏幕（离开右边缘 20px）
        if (currentX + lastD.width + 20 < width) {
          return i;
        }
      }

      return -1; // 没有可用轨道
    }, [totalTracks, config.area, width]);

    // 固定弹幕碰撞检测 - 复刻 Canvas 版本
    const checkFixedCollisionY = useCallback((y: number): boolean => {
      const active = activeRef.current;
      for (let i = 0; i < active.length; i++) {
        const d = active[i];
        if (d.mode === 4 || d.mode === 5) {
          if (Math.abs(d.y - y) < 10) return true;
        }
      }
      return false;
    }, []);

    // 发射滚动弹幕 - 复刻 Canvas 版本逻辑
    const spawnScrollDanmaku = useCallback((item: any, clockVal: number): boolean => {
      const paragraph = createParagraph(item.text, item.color);
      if (!paragraph) return false;

      const textWidth = paragraph.getLongestLine();
      const track = pickTrackForScroll(clockVal);

      if (track === -1) return false; // 没有可用轨道

      const centerYOffset = trackHeight / 2;

      // Canvas 版本速度计算：5 秒飞完一屏 × speedFactor
      const speed = (width + textWidth) / SCROLL_DURATION * config.speedFactor;

      const newDanmaku: ActiveDanmaku = {
        id: idRef.current++,
        paragraph,
        x: width, // 从屏幕右边开始
        y: track * trackHeight + centerYOffset,
        width: textWidth,
        speed,
        startClockValue: clockVal,
        mode: 1,
        lane: track,
      };

      activeRef.current.push(newDanmaku);
      scrollTracksRef.current[track] = newDanmaku;

      return true;
    }, [createParagraph, pickTrackForScroll, width, trackHeight, config.speedFactor]);

    // 发射顶部弹幕 - 复刻 Canvas 版本逻辑
    const spawnTopDanmaku = useCallback((item: any, videoTime: number, clockVal: number): boolean => {
      const paragraph = createParagraph(item.text, item.color);
      if (!paragraph) return false;

      const textWidth = paragraph.getLongestLine();
      const centerYOffset = trackHeight / 2;

      // 从上往下找空轨道
      let found = false;
      let y = 0;
      for (let r = 0; r < totalTracks; r++) {
        const testY = r * trackHeight + centerYOffset;
        if (!checkFixedCollisionY(testY)) {
          y = testY;
          found = true;
          break;
        }
      }

      if (!found) return false;

      const newDanmaku: ActiveDanmaku = {
        id: idRef.current++,
        paragraph,
        x: (width - textWidth) / 2, // 居中
        y,
        width: textWidth,
        speed: 0,
        startClockValue: clockVal,
        mode: 5,
        endTime: videoTime + FIXED_DURATION,
      };

      activeRef.current.push(newDanmaku);
      return true;
    }, [createParagraph, totalTracks, trackHeight, checkFixedCollisionY, width]);

    // 发射底部弹幕 - 复刻 Canvas 版本逻辑
    const spawnBottomDanmaku = useCallback((item: any, videoTime: number, clockVal: number): boolean => {
      const paragraph = createParagraph(item.text, item.color);
      if (!paragraph) return false;

      const textWidth = paragraph.getLongestLine();
      const centerYOffset = trackHeight / 2;

      // 从下往上找空轨道
      let found = false;
      let y = 0;
      for (let r = 0; r < totalTracks; r++) {
        const testY = height - (r + 1) * trackHeight + centerYOffset;
        if (!checkFixedCollisionY(testY)) {
          y = testY;
          found = true;
          break;
        }
      }

      if (!found) return false;

      const newDanmaku: ActiveDanmaku = {
        id: idRef.current++,
        paragraph,
        x: (width - textWidth) / 2, // 居中
        y,
        width: textWidth,
        speed: 0,
        startClockValue: clockVal,
        mode: 4,
        endTime: videoTime + FIXED_DURATION,
      };

      activeRef.current.push(newDanmaku);
      return true;
    }, [createParagraph, totalTracks, trackHeight, checkFixedCollisionY, width, height]);

    // 调度弹幕 - 复刻 Canvas 版本逻辑
    const scheduleDanmaku = useCallback(() => {
      const videoTime = lastVideoTimeRef.current;
      const clockVal = clock.value;
      const pool = poolRef.current;
      const active = activeRef.current;

      // 检测 seek（跳转）
      if (lastScheduleTimeRef.current >= 0 && Math.abs(videoTime - lastScheduleTimeRef.current) > 1.5) {
        // 大幅跳转，重置指针
        pointerRef.current = 0;
        while (pointerRef.current < pool.length && pool[pointerRef.current].time < videoTime) {
          pointerRef.current++;
        }
      }
      lastScheduleTimeRef.current = videoTime;

      let changed = false;

      // 更新滚动弹幕的 x 位置（用于轨道判断）并清理过期弹幕
      // 计算有效时钟（和 worklet 中一致）
      let effectiveClockVal: number;
      if (pausedAtRef.current !== null) {
        effectiveClockVal = pausedAtRef.current - totalPausedTime.value;
      } else {
        effectiveClockVal = clockVal - totalPausedTime.value;
      }

      for (let i = active.length - 1; i >= 0; i--) {
        const d = active[i];
        if (d.mode === 1) {
          // 更新 x 位置（使用有效时钟）
          const elapsed = (effectiveClockVal - d.startClockValue) / 1000;
          d.x = width - d.speed * elapsed; // 从 width 开始往左移动

          // 检查是否飞出屏幕
          if (d.x + d.width < 0) {
            // 清除轨道记录
            if (d.lane !== undefined && scrollTracksRef.current[d.lane] === d) {
              scrollTracksRef.current[d.lane] = null;
            }
            active.splice(i, 1);
            changed = true;
          }
        } else {
          // 固定弹幕：检查是否超时
          if (d.endTime && videoTime > d.endTime) {
            active.splice(i, 1);
            changed = true;
          }
        }
      }

      // 发射时间窗口内的弹幕 - 复刻 Canvas 版本
      const windowAhead = 0.3;
      // density: 1=极少(25%), 2=一半(50%), 3=均匀(75%), 4=无限制(100%)
      const densityRates = [1, 0.25, 0.5, 0.75, 1];
      const rate = densityRates[config.density] || 1;

      while (pointerRef.current < pool.length && active.length < MAX_ACTIVE) {
        const d = pool[pointerRef.current];
        if (d.time > videoTime + windowAhead) break;

        // 用 pointer 做稳定的稀释判断（同一条弹幕每次结果一致）
        const shouldShow = (pointerRef.current % 100) < (rate * 100);

        // 检查屏蔽
        const blocked =
          (config.blockScroll && (d.mode === 1 || d.mode === 2 || d.mode === 3)) ||
          (config.blockTop && d.mode === 5) ||
          (config.blockBottom && d.mode === 4) ||
          (config.blockColor && d.color && d.color !== '#ffffff' && d.color !== '#000000');

        if (shouldShow && !blocked) {
          if (d.mode === 1 || d.mode === 2 || d.mode === 3) {
            if (spawnScrollDanmaku(d, effectiveClockVal)) {
              changed = true;
            }
          } else if (d.mode === 5) {
            if (spawnTopDanmaku(d, videoTime, effectiveClockVal)) {
              changed = true;
            }
          } else if (d.mode === 4) {
            if (spawnBottomDanmaku(d, videoTime, effectiveClockVal)) {
              changed = true;
            }
          }
        }

        pointerRef.current++;
      }

      // 只在有变化时更新渲染列表
      if (changed) {
        setRenderList([...active]);
      }

      // 动态调度：弹幕稀疏时降低 tick 频率，减少 JS 线程压力
      const MIN_TICK_MS = 50;
      const MAX_TICK_MS_IDLE = 1000;
      const MAX_TICK_MS_ACTIVE = 250;

      if (pointerRef.current < pool.length) {
        const next = pool[pointerRef.current];
        const secondsToNextWindow = next.time - (videoTime + windowAhead);
        if (secondsToNextWindow > 0) {
          const maxTick = active.length > 0 ? MAX_TICK_MS_ACTIVE : MAX_TICK_MS_IDLE;
          return Math.min(maxTick, Math.max(MIN_TICK_MS, Math.floor(secondsToNextWindow * 1000)));
        }
      }

      return active.length > 0 ? MAX_TICK_MS_ACTIVE : MAX_TICK_MS_IDLE;
    }, [width, config, spawnScrollDanmaku, spawnTopDanmaku, spawnBottomDanmaku, clock]);

    // 主循环
    useEffect(() => {
      if (!visible || !isPlaying || !width || !height || !fontMgr) return;

      let cancelled = false;

      const loop = () => {
        if (cancelled) return;

        let delay = 50;
        try {
          delay = scheduleDanmaku();
        } catch (e) {
          // ignore
        }

        danmakuTimerRef.current = setTimeout(loop, delay);
      };

      loop();

      return () => {
        cancelled = true;
        if (danmakuTimerRef.current) {
          clearTimeout(danmakuTimerRef.current);
          danmakuTimerRef.current = null;
        }
      };
    }, [visible, isPlaying, width, height, scheduleDanmaku]);

    // Seek 处理 - 复刻 Canvas 版本
    const handleSeek = useCallback(
      (newTime: number) => {
        const oldTime = lastVideoTimeRef.current;
        lastVideoTimeRef.current = newTime;
        lastScheduleTimeRef.current = -1;

        const delta = newTime - oldTime;

        // 快退：清屏，并从新时间开始重新调度
        if (delta < -0.5) {
          activeRef.current = [];
          scrollTracksRef.current = new Array(totalTracks).fill(null);
          pointerRef.current = 0;
          while (pointerRef.current < poolRef.current.length && poolRef.current[pointerRef.current].time < newTime) {
            pointerRef.current++;
          }
          setRenderList([]);
        }
        // 大幅快进：不清屏，只跳过时间轴之前的弹幕
        else if (delta > 1.0) {
          pointerRef.current = 0;
          while (pointerRef.current < poolRef.current.length && poolRef.current[pointerRef.current].time < newTime) {
            pointerRef.current++;
          }
          // 保留当前 active，让已经在屏幕上的弹幕自然飞出
        }
        // 小幅拖动：忽略，交由正常调度驱动
      },
      [totalTracks]
    );

    const clear = useCallback(() => {
      activeRef.current = [];
      scrollTracksRef.current = new Array(totalTracks).fill(null);
      setRenderList([]);
    }, [totalTracks]);

    useImperativeHandle(ref, () => ({ handleSeek, clear, updateConfig: () => {} }));

    if (!visible || !fontMgr) return null;

    return (
      <View style={styles.container} pointerEvents="none" onLayout={handleLayout}>
        {width > 0 && height > 0 && (
          <Canvas style={StyleSheet.absoluteFill}>
            <Group opacity={config.opacity}>
              {renderList.map((d) => (
                <AnimatedDanmaku
                  key={d.id}
                  danmaku={d}
                  clock={clock}
                  pausedAtClock={pausedAtClock}
                  totalPausedTime={totalPausedTime}
                  screenWidth={width}
                />
              ))}
            </Group>
          </Canvas>
        )}
      </View>
    );
  }
);

SkiaDanmakuLayer.displayName = 'SkiaDanmakuLayer';

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
  },
});

export default SkiaDanmakuLayer;

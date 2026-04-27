import React, { useMemo, useEffect } from 'react';
import { View, StyleSheet, Image, Platform } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  interpolate,
  Extrapolation
} from 'react-native-reanimated';
import type { VideoShotResponse } from '../../api/bilibili';

interface VideoshotGlowProps {
  data: VideoShotResponse | null;
  currentTime: number;
  duration: number;
  predictSeconds?: number;
  opacity?: number;
}

interface ShotInfo {
  uri: string;
  widthStr: string;
  heightStr: string;
  leftStr: string;
  topStr: string;
  idx: number;
  timestamp: number;
}

export const VideoshotGlow: React.FC<VideoshotGlowProps> = ({
  data,
  currentTime,
  duration,
  predictSeconds = 5,
  opacity = 1,
}) => {
  const targetTime = Math.min(currentTime + predictSeconds, duration);

  // 1. 计算相邻的两个快照信息及其时间点
  const { current, next, ratio } = useMemo(() => {
    if (!data || !data.image || !data.index || !duration || data.index.length === 0) {
      return { current: null, next: null, ratio: 0 };
    }

    // 查找当前快照索引 (floor)
    let low = 0;
    let high = data.index.length - 1;
    let idx = 0;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (data.index[mid] <= targetTime) {
        idx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    const getShotInfo = (i: number): ShotInfo => {
      const perSheet = data.img_x_len * data.img_y_len;
      const sheetIdx = Math.floor(i / perSheet);
      const idxInSheet = i % perSheet;
      const row = Math.floor(idxInSheet / data.img_x_len);
      const col = idxInSheet % data.img_x_len;
      
      let uri = data.image[sheetIdx] || '';
      if (uri.startsWith('//')) uri = 'https:' + uri;

      return {
        uri,
        widthStr: `${data.img_x_len * 100}%`,
        heightStr: `${data.img_y_len * 100}%`,
        leftStr: `${-col * 100}%`,
        topStr: `${-row * 100}%`,
        idx: i,
        timestamp: data.index[i],
      };
    };

    const curInfo = getShotInfo(idx);
    let nextInfo: ShotInfo | null = null;
    let r = 0;

    if (idx < data.index.length - 1) {
      nextInfo = getShotInfo(idx + 1);
      const startTime = data.index[idx];
      const endTime = data.index[idx + 1];
      const duration = endTime - startTime;
      if (duration > 0) {
        r = (targetTime - startTime) / duration;
      }
    }

    return { current: curInfo, next: nextInfo, ratio: r };
  }, [data, targetTime, duration]);

  // 使用 SharedValue 来平滑 ratio 的变化（避免由于 currentTime 步进导致的微小跳动）
  const ratioSV = useSharedValue(0);
  useEffect(() => {
    // 这里使用 withTiming 可以让插值更平滑，
    // 但因为 currentTime 本身已经在更新，直接赋值其实也能形成线性动画。
    // 为了极致丝滑，我们给 ratio 加上微小的缓冲过渡。
    ratioSV.value = withTiming(ratio, { duration: 200 });
  }, [ratio, ratioSV]);

  // A层（当前快照）透明度：1 -> 0
  const styleA = useAnimatedStyle(() => ({
    opacity: (1 - ratioSV.value) * opacity,
  }));

  // B层（下一快照）透明度：0 -> 1
  const styleB = useAnimatedStyle(() => ({
    opacity: ratioSV.value * opacity,
  }));

  if (!current) return null;

  const renderLayer = (shot: ShotInfo | null, animatedStyle: any) => {
    if (!shot) return null;
    return (
      <Animated.View style={[styles.layer, animatedStyle]}>
        <View style={styles.cropWindow}>
          <Image
            source={{ uri: shot.uri, headers: { Referer: 'https://www.bilibili.com/' } }}
            style={{
              position: 'absolute',
              width: shot.widthStr as any,
              height: shot.heightStr as any,
              left: shot.leftStr as any,
              top: shot.topStr as any,
            }}
            blurRadius={Platform.OS === 'android' ? 30 : 60}
            resizeMode="stretch"
          />
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container} pointerEvents="none">
      {/* 始终渲染当前和下一帧，通过 ratio 进行线性透明度插值 */}
      {renderLayer(current, styleA)}
      {renderLayer(next, styleB)}
      <View style={styles.overlay} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
  },
  cropWindow: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
  }
});

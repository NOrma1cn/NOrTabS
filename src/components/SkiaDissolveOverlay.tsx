/**
 * Skia 消散动画覆盖层
 * 使用 react-native-skia 实现从左到右的像素消散效果
 * 替代 WebView Canvas 方案，提供原生性能和交互体验
 */

import React, { useEffect, useMemo } from 'react';
import { StyleSheet, PixelRatio } from 'react-native';
import {
  Canvas,
  Image,
  Shader,
  Skia,
} from '@shopify/react-native-skia';
import type { SkImage } from '@shopify/react-native-skia';

// ============== SKSL Shaders ==============

/**
 * 消散效果 Shader
 * 基于 x 坐标从左到右扫描，带像素化飞散效果
 */
const DISSOLVE_SHADER = Skia.RuntimeEffect.Make(`
uniform shader image;      // 原图像
uniform float progress;    // 动画进度 0-1
uniform float time;        // 时间（用于动画细节）
uniform vec2 resolution;   // 分辨率
uniform float seed;        // 随机种子

// 伪随机函数
float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

// 简化的噪声函数
float noise(vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);
  float a = random(i);
  float b = random(i + vec2(1.0, 0.0));
  float c = random(i + vec2(0.0, 1.0));
  float d = random(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a)* u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

half4 main(vec2 pos) {
  // 归一化坐标
  vec2 uv = pos / resolution;

  // 获取原始颜色
  half4 original = image.eval(pos);

  // 从左到右扫描线位置
  float scanX = progress * resolution.x;

  // 当前像素到扫描线的距离
  float distToScan = pos.x - scanX;

  // 像素块大小（用于像素化效果）
  float pixelSize = 6.0;
  vec2 pixelatedPos = floor(pos / pixelSize) * pixelSize;

  // 基于位置的随机值
  float rand = random(pixelatedPos + seed);

  // 扫描线前方的像素消散宽度
  float dissolveWidth = 50.0; // 消散过渡区宽度
  float edgeWidth = 40.0; // 边缘像素化宽度

  if (distToScan < -dissolveWidth) {
    // 扫描线后方：完全透明（已消散）
    return half4(0.0);
  } else if (distToScan < 0.0) {
    // 过渡区：逐渐消散 + 像素化闪烁
    float transition = smoothstep(-dissolveWidth, 0.0, distToScan);

    // 像素化闪烁效果
    float flicker = step(0.5, noise(pixelatedPos * 0.1 + time * 2.0));

    // 在扫描线附近增强闪烁
    float scanEffect = 1.0 - smoothstep(-dissolveWidth, 0.0, distToScan);
    flicker = mix(flicker, 1.0, scanEffect * 0.5);

    // 根据随机值和过渡决定是否显示
    float dissolveThreshold = 0.2 + transition * 0.6;
    float visible = step(rand, dissolveThreshold) * transition;

    return original * visible;
  } else if (distToScan < edgeWidth) {
    // 扫描线前方边缘：轻微像素化
    float edgeEffect = 1.0 - smoothstep(0.0, edgeWidth, distToScan);

    // 简单的像素化：采样像素块中心
    vec2 sampledPos = pixelatedPos + pixelSize * 0.5;
    half4 pixelated = image.eval(sampledPos);

    return mix(pixelated, original, 1.0 - edgeEffect * 0.6);
  } else {
    // 未扫描区域：保持原图
    return original;
  }
}
`)!;

// ============== 组件 Props ==============

export interface DissolveItem {
  image: SkImage | null;
  x: number;
  y: number;
  width: number;
  height: number;
  startTime: number;
  seed: number;
}

interface SkiaDissolveOverlayProps {
  items: DissolveItem[];
  currentTime: number;
}

// ============== 组件实现 ==============

export function SkiaDissolveOverlay({ items, currentTime }: SkiaDissolveOverlayProps) {
  const pd = PixelRatio.get();

  if (items.length === 0) return null;

  console.log('[SkiaDissolveOverlay] Rendering', items.length, 'items, currentTime:', currentTime);

  return (
    <Canvas style={StyleSheet.absoluteFill}>
      {items.map((item, index) => {
        if (!item.image) {
          console.log('[SkiaDissolveOverlay] Skipping item without image');
          return null;
        }

        const elapsed = currentTime - item.startTime;
        const progress = Math.min(1, Math.max(0, elapsed / 500));

        console.log('[SkiaDissolveOverlay] Item', index, 'elapsed:', elapsed, 'progress:', progress);

        if (progress >= 1) {
          console.log('[SkiaDissolveOverlay] Item', index, 'animation complete');
          return null;
        }

        return (
          <Image
            key={item.startTime}
            image={item.image}
            x={item.x}
            y={item.y}
            width={item.width / pd}
            height={item.height / pd}
          >
            <Shader source={DISSOLVE_SHADER} uniforms={{
              progress: progress,
              time: elapsed / 1000,
              resolution: [item.width, item.height],
              seed: item.seed,
            }} />
          </Image>
        );
      })}
    </Canvas>
  );
}

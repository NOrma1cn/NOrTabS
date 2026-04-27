import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import {
  Canvas,
  Circle,
  ColorMatrix,
  Group,
  LinearGradient,
  Paint,
  Path,
  Rect,
  RoundedRect,
  Blur,
  vec,
} from '@shopify/react-native-skia';
import qrcode from 'qrcode-generator';

export type SkiaQrStyle = 'liquid' | 'dots' | 'rounded';

const GITHUB_MARK_PATH_1 =
  'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4';
const GITHUB_MARK_PATH_2 = 'M9 18c-4.51 2-5-2-7-2';

function generateMatrix(data: string) {
  const qr = qrcode(0, 'M');
  qr.addData(data);
  qr.make();

  const count = qr.getModuleCount();
  const matrix: boolean[][] = [];
  for (let r = 0; r < count; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < count; c++) {
      row.push(qr.isDark(r, c));
    }
    matrix.push(row);
  }

  return { matrix, count };
}

function isMarkerCell(r: number, c: number, count: number) {
  const inTL = r < 7 && c < 7;
  const inTR = r < 7 && c >= count - 7;
  const inBL = r >= count - 7 && c < 7;
  return inTL || inTR || inBL;
}

export function SkiaStylizedQr({
  data,
  size,
  padding = 10,
  style = 'liquid',
  colors = ['#FB7299', '#00AEEC'],
  centerLogo = 'github',
}: {
  data: string;
  size: number;
  padding?: number;
  style?: SkiaQrStyle;
  colors?: [string, string] | string[];
  centerLogo?: 'github' | null;
}) {
  const { matrix, count } = useMemo(() => generateMatrix(data), [data]);

  const innerSize = Math.max(1, size - padding * 2);
  const cellSize = innerSize / count;

  const paintGradient = (
    <Paint>
      <LinearGradient start={vec(0, 0)} end={vec(innerSize, innerSize)} colors={colors} />
    </Paint>
  );

  if (style === 'dots') {
    return (
      <Canvas style={[styles.canvas, { width: size, height: size }]}>
        <Rect x={0} y={0} width={size} height={size} color="#fff" />
        <Group transform={[{ translateX: padding }, { translateY: padding }]}>
          {paintGradient}
          {matrix.map((row, r) =>
            row.map((isDark, c) => {
              if (!isDark) return null;

              const marker = isMarkerCell(r, c, count);
              if (marker) {
                return (
                  <RoundedRect
                    key={`${r}-${c}`}
                    x={c * cellSize}
                    y={r * cellSize}
                    width={cellSize}
                    height={cellSize}
                    r={2}
                  />
                );
              }

              return (
                <Circle
                  key={`${r}-${c}`}
                  cx={c * cellSize + cellSize / 2}
                  cy={r * cellSize + cellSize / 2}
                  r={cellSize * 0.42}
                />
              );
            })
          )}
        </Group>
      </Canvas>
    );
  }

  if (style === 'rounded') {
    const gap = cellSize * 0.1;
    const blockSize = cellSize - gap;
    const cornerRadius = blockSize * 0.35;

    return (
      <Canvas style={[styles.canvas, { width: size, height: size }]}>
        <Rect x={0} y={0} width={size} height={size} color="#fff" />
        <Group transform={[{ translateX: padding }, { translateY: padding }]}>
          {paintGradient}
          {matrix.map((row, rowIdx) =>
            row.map((isDark, c) => {
              if (!isDark) return null;

              const marker = isMarkerCell(rowIdx, c, count);
              if (marker) {
                return (
                  <Rect
                    key={`${rowIdx}-${c}`}
                    x={c * cellSize}
                    y={rowIdx * cellSize}
                    width={cellSize}
                    height={cellSize}
                  />
                );
              }

              return (
                <RoundedRect
                  key={`${rowIdx}-${c}`}
                  x={c * cellSize + gap / 2}
                  y={rowIdx * cellSize + gap / 2}
                  width={blockSize}
                  height={blockSize}
                  r={cornerRadius}
                />
              );
            })
          )}
        </Group>
      </Canvas>
    );
  }

  // Liquid style (gooey): we render a colorful gooey layer + a crisp black core.
  // This keeps QR scanner reliability while still making the style visible.
  // Contrast formula: (a - 0.5) * c + 0.5 => a*c + (0.5 - 0.5*c)
  const blurRadius = 1.5;
  const alphaContrast = 20;
  const alphaBias = 0.5 - 0.5 * alphaContrast;
  const gooeyMatrix = [
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, alphaContrast, alphaBias,
  ];

  return (
    <Canvas style={[styles.canvas, { width: size, height: size }]}>
      <Rect x={0} y={0} width={size} height={size} color="#fff" />

      <Group transform={[{ translateX: padding }, { translateY: padding }]}>
        {/* Gooey gradient layer (visible style). */}
        <Group
          layer={
            <Paint>
              <Blur blur={blurRadius} mode="clamp" />
              <ColorMatrix matrix={gooeyMatrix} />
            </Paint>
          }
          opacity={0.95}
        >
          {paintGradient}
          {matrix.map((row, r) =>
            row.map((isDark, c) => {
              if (!isDark) return null;

              return (
                <Rect
                  key={`${r}-${c}`}
                  x={c * cellSize + cellSize * 0.06}
                  y={r * cellSize + cellSize * 0.06}
                  width={cellSize * 0.88}
                  height={cellSize * 0.88}
                />
              );
            })
          )}
        </Group>

        {/* Crisp black core (scan reliability). All modules share the same treatment (no marker special-casing). */}
        {matrix.map((row, r) =>
          row.map((isDark, c) => {
            if (!isDark) return null;

            const inset = cellSize * 0.2;
            const s = cellSize - inset * 2;
            const rr = s * 0.35;
            return (
              <RoundedRect
                key={`b-${r}-${c}`}
                x={c * cellSize + inset}
                y={r * cellSize + inset}
                width={s}
                height={s}
                r={rr}
                color="#000"
              />
            );
          })
        )}

        {/* Center Logo: GitHub (uses error correction; keep it modest) */}
        {centerLogo === 'github' && (() => {
          const bgSize = Math.min(innerSize * 0.32, innerSize - cellSize * 6);
          const bgX = innerSize / 2 - bgSize / 2;
          const bgY = innerSize / 2 - bgSize / 2;
          const radius = bgSize * 0.22;

          const iconBox = bgSize * 0.62;
          const iconScale = iconBox / 24;
          const iconX = bgX + (bgSize - iconBox) / 2;
          const iconY = bgY + (bgSize - iconBox) / 2;

          return (
            <>
              {/* Knockout */}
              {/*
                Use a square fill first so the rounded corners don't \"leak\" the QR behind
                (rounded rect corners are transparent by definition).
              */}
              <Rect x={bgX} y={bgY} width={bgSize} height={bgSize} color="#fff" />
              <RoundedRect x={bgX} y={bgY} width={bgSize} height={bgSize} r={radius} color="#fff" />
              <RoundedRect
                x={bgX}
                y={bgY}
                width={bgSize}
                height={bgSize}
                r={radius}
                style="stroke"
                strokeWidth={1}
                color="#00000000"
              />

              <Group transform={[{ translateX: iconX }, { translateY: iconY }, { scale: iconScale }]}>
                <Path
                  path={GITHUB_MARK_PATH_1}
                  style="stroke"
                  strokeWidth={2.3}
                  strokeCap="round"
                  strokeJoin="round"
                  color="#0b0b0b"
                />
                <Path
                  path={GITHUB_MARK_PATH_2}
                  style="stroke"
                  strokeWidth={2.3}
                  strokeCap="round"
                  strokeJoin="round"
                  color="#0b0b0b"
                />
              </Group>
            </>
          );
        })()}
      </Group>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  canvas: {
    backgroundColor: 'transparent',
  },
});

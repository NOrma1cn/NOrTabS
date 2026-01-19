import React, { useRef, useCallback, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

interface ColorWheelProps {
  size?: number;
  value: { h: number; s: number; l: number }; // hue 0-360, saturation 0-100, lightness 0-100
  onChange: (value: { h: number; s: number; l: number }) => void;
}

// HSL 转 RGB hex
function hslToHex(h: number, s: number, l: number): string {
  // h: 0-360, s: 0-100, l: 0-100
  s /= 100;
  l /= 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r = 0, g = 0, b = 0;

  if (h >= 0 && h < 60) {
    r = c; g = x; b = 0;
  } else if (h >= 60 && h < 120) {
    r = x; g = c; b = 0;
  } else if (h >= 120 && h < 180) {
    r = 0; g = c; b = x;
  } else if (h >= 180 && h < 240) {
    r = 0; g = x; b = c;
  } else if (h >= 240 && h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      background: transparent;
      overflow: hidden;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }
    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
    }
    .wheel-wrapper {
      width: 70%;
      aspect-ratio: 1;
      position: relative;
      margin-top: 5%;
    }
    .wheel-canvas {
      width: 100%;
      height: 100%;
      border-radius: 50%;
    }
    .mask {
      position: absolute;
      top: 15%; left: 15%; width: 70%; height: 70%;
      background: transparent;
      border-radius: 50%;
      pointer-events: none;
    }
    .handle {
      width: 12px;
      height: 12px;
      background: white;
      border: 2px solid #000;
      border-radius: 50%;
      position: absolute;
      transform: translate(-50%, -50%);
      pointer-events: none;
      box-shadow: 0 0 4px rgba(255,255,255,0.8);
    }
    .arc-slider {
      position: relative;
      width: 90%;
      height: 25%;
      margin-top: 2%;
    }
    .arc-slider svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    .arc-handle {
      width: 14px;
      height: 14px;
      background: white;
      border: 2px solid #000;
      border-radius: 50%;
      position: absolute;
      transform: translate(-50%, -50%);
      pointer-events: none;
      box-shadow: 0 0 4px rgba(255,255,255,0.8);
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="wheel-wrapper" id="wheelWrapper">
      <canvas class="wheel-canvas" id="wheelCanvas"></canvas>
      <div class="mask"></div>
      <div class="handle" id="handle"></div>
    </div>
    <div class="arc-slider" id="arcSlider">
      <svg viewBox="0 0 200 60" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="lumGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#888"/>
            <stop offset="100%" stop-color="#fff"/>
          </linearGradient>
        </defs>
        <path id="arcTrack" d="M 20 15 Q 100 55 180 15" stroke="url(#lumGrad)" stroke-width="12" fill="none" stroke-linecap="round"/>
      </svg>
      <div class="arc-handle" id="arcHandle"></div>
    </div>
  </div>
  <script>
    const wheelWrapper = document.getElementById('wheelWrapper');
    const canvas = document.getElementById('wheelCanvas');
    const ctx = canvas.getContext('2d');
    const handle = document.getElementById('handle');
    const arcSlider = document.getElementById('arcSlider');
    const arcHandle = document.getElementById('arcHandle');

    let currentHue = 0;
    let currentSat = 0;
    let currentLum = 100;
    let canvasSize = 0;

    // HSL 转 RGB
    function hslToRgb(h, s, l) {
      s /= 100;
      l /= 100;
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = l - c / 2;
      let r = 0, g = 0, b = 0;
      if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
      else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
      else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
      else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
      else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
      else { r = c; g = 0; b = x; }
      return [
        Math.round((r + m) * 255),
        Math.round((g + m) * 255),
        Math.round((b + m) * 255)
      ];
    }

    // 绘制色轮
    function drawWheel(lightness) {
      const size = canvasSize;
      const cx = size / 2;
      const cy = size / 2;
      const radius = size / 2;

      const imageData = ctx.createImageData(size, size);
      const data = imageData.data;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist <= radius) {
            // 计算色相 (角度)
            let angle = Math.atan2(dy, -dx) * 180 / Math.PI;
            if (angle < 0) angle += 360;

            // 计算饱和度 (距离中心的比例)
            const sat = (dist / radius) * 100;

            // 使用当前亮度值
            const [r, g, b] = hslToRgb(angle, sat, lightness);

            const idx = (y * size + x) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    }

    function initCanvas() {
      const rect = wheelWrapper.getBoundingClientRect();
      canvasSize = Math.floor(rect.width * window.devicePixelRatio);
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      drawWheel(currentLum);
    }

    function postColor() {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        h: Math.round(currentHue),
        s: Math.round(currentSat),
        l: Math.round(currentLum)
      }));
    }

    function setColor(h, s, l) {
      currentHue = h;
      currentSat = s;
      currentLum = l;

      // 重新绘制色轮
      drawWheel(l);

      // 更新色轮手柄
      const angle = h * Math.PI / 180;
      const r = (s / 100) * 50;
      handle.style.left = (50 - r * Math.cos(angle)) + '%';
      handle.style.top = (50 + r * Math.sin(angle)) + '%';

      // 更新亮度手柄
      updateArcHandle(l);
    }

    function updateArcHandle(l) {
      const path = document.getElementById('arcTrack');
      const totalLength = path.getTotalLength();
      // 亮度 50-100 映射到 0-1
      const t = (l - 50) / 50;
      const point = path.getPointAtLength(Math.max(0, Math.min(1, t)) * totalLength);

      const svg = arcSlider.querySelector('svg');
      const svgRect = svg.getBoundingClientRect();
      const sliderRect = arcSlider.getBoundingClientRect();

      const scaleX = svgRect.width / 200;
      const scaleY = svgRect.height / 60;

      const offsetX = (svgRect.left - sliderRect.left) + point.x * scaleX;
      const offsetY = (svgRect.top - sliderRect.top) + point.y * scaleY;

      arcHandle.style.left = offsetX + 'px';
      arcHandle.style.top = offsetY + 'px';
    }

    // 色轮拖动
    function onWheelMove(x, y) {
      const rect = wheelWrapper.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.min(Math.sqrt(dx*dx + dy*dy), cx);
      let angle = Math.atan2(dy, -dx) * 180 / Math.PI;
      if (angle < 0) angle += 360;
      currentHue = angle;
      currentSat = (dist / cx) * 100;

      // 更新手柄位置
      const r = (currentSat / 100) * 50;
      handle.style.left = (50 - r * Math.cos(angle * Math.PI / 180)) + '%';
      handle.style.top = (50 + r * Math.sin(angle * Math.PI / 180)) + '%';

      postColor();
    }

    // 弧形滑条拖动
    function onArcMove(clientX) {
      const path = document.getElementById('arcTrack');
      const svg = arcSlider.querySelector('svg');
      const svgRect = svg.getBoundingClientRect();

      const relX = clientX - svgRect.left;
      const viewBoxX = (relX / svgRect.width) * 200;

      const clampedX = Math.max(20, Math.min(180, viewBoxX));
      let t = (clampedX - 20) / 160;
      t = Math.max(0, Math.min(1, t));

      // 亮度范围 50-100
      currentLum = 50 + t * 50;

      // 重新绘制色轮
      drawWheel(currentLum);

      // 更新弧形手柄
      const totalLength = path.getTotalLength();
      const point = path.getPointAtLength(t * totalLength);

      const scaleX = svgRect.width / 200;
      const scaleY = svgRect.height / 60;
      const sliderRect = arcSlider.getBoundingClientRect();

      const offsetX = (svgRect.left - sliderRect.left) + point.x * scaleX;
      const offsetY = (svgRect.top - sliderRect.top) + point.y * scaleY;

      arcHandle.style.left = offsetX + 'px';
      arcHandle.style.top = offsetY + 'px';

      postColor();
    }

    let wheelDragging = false;
    let arcDragging = false;

    // 色轮事件
    wheelWrapper.ontouchstart = (e) => {
      wheelDragging = true;
      const t = e.touches[0];
      const rect = wheelWrapper.getBoundingClientRect();
      onWheelMove(t.clientX - rect.left, t.clientY - rect.top);
      e.preventDefault();
    };
    wheelWrapper.onmousedown = (e) => {
      wheelDragging = true;
      onWheelMove(e.offsetX, e.offsetY);
    };

    // 弧形滑条事件
    arcSlider.ontouchstart = (e) => {
      arcDragging = true;
      const t = e.touches[0];
      onArcMove(t.clientX);
      e.preventDefault();
    };
    arcSlider.onmousedown = (e) => {
      arcDragging = true;
      onArcMove(e.clientX);
    };

    // 全局移动和结束
    document.ontouchmove = (e) => {
      const t = e.touches[0];
      if (wheelDragging) {
        const rect = wheelWrapper.getBoundingClientRect();
        onWheelMove(t.clientX - rect.left, t.clientY - rect.top);
      }
      if (arcDragging) {
        onArcMove(t.clientX);
      }
      e.preventDefault();
    };
    document.onmousemove = (e) => {
      if (wheelDragging) {
        const rect = wheelWrapper.getBoundingClientRect();
        onWheelMove(e.clientX - rect.left, e.clientY - rect.top);
      }
      if (arcDragging) {
        onArcMove(e.clientX);
      }
    };
    document.ontouchend = () => { wheelDragging = false; arcDragging = false; };
    document.onmouseup = () => { wheelDragging = false; arcDragging = false; };

    // 初始化
    window.onload = () => {
      initCanvas();
    };
    window.initColor = (h, s, l) => {
      if (canvasSize === 0) {
        initCanvas();
      }
      setColor(h, s, l);
    };
  </script>
</body>
</html>
`;

export const ColorWheel: React.FC<ColorWheelProps> = ({ size = 180, value, onChange }) => {
  const webViewRef = useRef<WebView>(null);

  const handleMessage = useCallback(
    (event: any) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (typeof data.h === 'number' && typeof data.s === 'number' && typeof data.l === 'number') {
          onChange({ h: data.h, s: data.s, l: data.l });
        }
      } catch (e) {
        // ignore
      }
    },
    [onChange]
  );

  // 初始化时设置颜色
  const injectedJs = useMemo(
    () => `window.initColor && window.initColor(${value.h}, ${value.s}, ${value.l}); true;`,
    [] // 只在首次渲染时注入
  );

  return (
    <View style={[styles.container, { width: size, height: size * 1.3 }]}>
      <WebView
        ref={webViewRef}
        source={{ html: HTML }}
        style={styles.webview}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={handleMessage}
        injectedJavaScript={injectedJs}
        javaScriptEnabled
        originWhitelist={['*']}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

export { hslToHex };

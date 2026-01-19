import React, { useEffect, useRef, useState } from 'react';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { SkImage } from '@shopify/react-native-skia';

export interface DissolveItem {
  image: SkImage | null;
  x: number;
  y: number;
  width: number;
  height: number;
  startTime: number;
  seed: number;
  id: string;
}

interface WebViewDissolveOverlayProps {
  items: DissolveItem[];
}

const HTML_TEMPLATE = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0,user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      background: transparent;
      overflow: hidden;
      width: 100vw;
      height: 100vh;
    }
    #canvas {
      position: absolute;
      top: 0;
      left: 0;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <script>
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    let animations = [];

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    }
    resize();
    window.addEventListener('resize', resize);

    function createChunks(img, anim) {
      const dpr = window.devicePixelRatio || 1;
      const blockSize = 8 * dpr;
      const chunks = [];

      // 将传入图片画到离屏画布，便于取色
      const off = document.createElement('canvas');
      off.width = img.width;
      off.height = img.height;
      const octx = off.getContext('2d');
      octx.drawImage(img, 0, 0, img.width, img.height);

      for (let y = 0; y < img.height; y += blockSize) {
        for (let x = 0; x < img.width; x += blockSize) {
          const pixel = octx.getImageData(x + blockSize / 2, y + blockSize / 2, 1, 1).data;
          if (pixel[3] <= 20) continue; // 跳过透明块

          const color = \`rgb(\${pixel[0]},\${pixel[1]},\${pixel[2]})\`;
          chunks.push({
            // 目标位置（屏幕坐标，已是 dp）
            x: anim.x + x / dpr,
            y: anim.y + y / dpr,
            // 源采样区域（像素）
            sx: x,
            sy: y,
            size: blockSize / dpr,
            color,
            startTime: (x / img.width) * 700 + Math.random() * 100,
            vx: (Math.random() * 3 + 1.5) * dpr,
            vy: (Math.random() - 0.5) * 2 * dpr,
            rot: Math.random() * 0.2,
            angle: 0,
            life: 1.0
          });
        }
      }
      return chunks;
    }

    function handleMessage(e) {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'add') {
          const img = new Image();
          img.onload = function() {
            animations.push({
              id: data.item.id,
              x: data.item.x,
              y: data.item.y,
              startTime: performance.now(),
              image: img,
              chunks: createChunks(img, data.item)
            });
            if (animations.length === 1) {
              requestAnimationFrame(render);
            }
          };
          img.onerror = function(err) {
            console.error('Failed to load image', err);
          };
          img.src = data.dataUrl;
        } else if (data.type === 'clear') {
          animations = animations.filter(a => a.id !== data.id);
        }
      } catch (err) {
        console.error('Error parsing message:', err);
      }
    }

    window.addEventListener('message', handleMessage);
    document.addEventListener('message', handleMessage);

    function render(now) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let active = false;
      const dpr = window.devicePixelRatio || 1;

      animations = animations.filter(anim => {
        const elapsed = now - anim.startTime;
        // 粗略上限：最长块延时约 800ms，生命周期 ~ (1/0.012)*16ms ≈ 1300ms
        if (elapsed >= 2100) return false;

        let animActive = false;
        anim.chunks.forEach(p => {
          const local = elapsed - p.startTime;
          if (local < 0) {
            // 阶段 1：原图块
            ctx.drawImage(
              anim.image,
              p.sx, p.sy, p.size * dpr, p.size * dpr,
              p.x, p.y, p.size, p.size
            );
            animActive = true;
          } else if (local < 120) {
            // 阶段 2：明显像素块（稍放大）
            const boost = 1.1;
            const delta = p.size * (boost - 1) / 2;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - delta, p.y - delta, p.size * boost, p.size * boost);
            animActive = true;
          } else {
            // 阶段 3：飞散并衰减
            p.life -= 0.012;
            if (p.life > 0) {
              p.x += p.vx * (1 + (1 - p.life)) / dpr;
              p.y += p.vy / dpr;
              p.angle += p.rot;
              ctx.save();
              ctx.translate(p.x + p.size / 2, p.y + p.size / 2);
              ctx.rotate(p.angle);
              ctx.fillStyle = p.color;
              ctx.globalAlpha = p.life;
              const s = p.size * (0.3 + p.life * 0.7);
              ctx.fillRect(-s / 2, -s / 2, s, s);
              ctx.restore();
              ctx.globalAlpha = 1.0;
              animActive = true;
            }
          }
        });

        active = active || animActive;
        return animActive;
      });

      if (active) requestAnimationFrame(render);
      else ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }

    // 预留给 RN 调试时注入
    window.ReactNativeWebView = window.ReactNativeWebView || {
      postMessage: function(data) {
        document.dispatchEvent(new MessageEvent('message', { data }));
      }
    };
  </script>
</body>
</html>
`;

export function WebViewDissolveOverlay({ items }: WebViewDissolveOverlayProps) {
  const webViewRef = useRef<WebView>(null);
  const [processedItems, setProcessedItems] = useState<Set<string>>(new Set());
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    items.forEach((item) => {
      if (!item.image || processedItems.has(item.id) || !isLoaded) return;

      setProcessedItems(prev => new Set(prev).add(item.id));

      try {
        const bytes = item.image.encodeToBytes();
        const base64 = Array.from(bytes)
          .map(b => String.fromCharCode(b))
          .join('');
        const dataUrl = `data:image/png;base64,${btoa(base64)}`;

        // 直接推送 add，动画完成后自动清理
        webViewRef.current?.postMessage(JSON.stringify({
          type: 'add',
          item: {
            id: item.id,
            x: item.x,
            y: item.y
          },
          dataUrl
        }));

        // 回收 processed 标记，便于后续同 id 重用
        setTimeout(() => {
          setProcessedItems(prev => {
            const next = new Set(prev);
            next.delete(item.id);
            return next;
          });
        }, 2500);
      } catch (e) {
        console.error('[WebViewDissolveOverlay] Failed to encode image:', e);
      }
    });
  }, [items, isLoaded]);

  return (
    <WebView
      ref={webViewRef}
      source={{ html: HTML_TEMPLATE, baseUrl: '' }}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'transparent' }}
      javaScriptEnabled={true}
      domStorageEnabled={true}
      scalesPageToFit={false}
      scrollEnabled={false}
      pointerEvents="none"
      originWhitelist={['*']}
      allowUniversalAccessFromFileURLs={true}
      allowFileAccess={true}
      onLoad={() => setIsLoaded(true)}
      onMessage={(e: WebViewMessageEvent) => {}}
    />
  );
}

import React, { useRef, useEffect, memo } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

interface AmbientGlowWebViewProps {
  colors: number[][] | null;
  reduceMotion?: boolean;
}

// 使用 memo 避免不必要的重渲染
export const AmbientGlowWebView = memo(function AmbientGlowWebView({ colors, reduceMotion }: AmbientGlowWebViewProps) {
  const webviewRef = useRef<WebView>(null);
  const isReadyRef = useRef(false);
  const pendingColorsRef = useRef<number[][] | null>(null);

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: transparent;
    }
    .glow-engine {
      position: absolute;
      top: 0;
      left: -10%;
      right: -10%;
      bottom: 0;
      filter: blur(100px) saturate(180%);
      pointer-events: none;
      -webkit-mask-image: linear-gradient(to bottom, black 0%, rgba(0,0,0,0.6) 40%, transparent 95%);
      mask-image: linear-gradient(to bottom, black 0%, rgba(0,0,0,0.6) 40%, transparent 95%);
    }
    .blob {
      position: absolute;
      border-radius: 50%;
      opacity: 0.6;
      /* 移除 will-change - 与 filter:blur 结合使用时会导致 Android WebView 渲染闪烁 */
      background-color: rgb(30,30,50);
    }
    .b1 { width: 80%; height: 100%; left: -10%; bottom: 10%; }
    .b2 { width: 70%; height: 90%; left: 25%; bottom: 5%; }
    .b3 { width: 80%; height: 100%; right: -10%; bottom: 15%; }
    .b4 { width: 60%; height: 80%; left: 15%; bottom: -5%; }
    .b5 { width: 70%; height: 90%; left: 45%; bottom: 10%; }
    .b6 { width: 60%; height: 80%; right: 12%; bottom: 0%; }
  </style>
</head>
<body>
  <div class="glow-engine">
    <div class="blob b1" id="b1"></div>
    <div class="blob b2" id="b2"></div>
    <div class="blob b3" id="b3"></div>
    <div class="blob b4" id="b4"></div>
    <div class="blob b5" id="b5"></div>
    <div class="blob b6" id="b6"></div>
  </div>
  <script>
    var blobs = [
      document.getElementById('b1'),
      document.getElementById('b2'),
      document.getElementById('b3'),
      document.getElementById('b4'),
      document.getElementById('b5'),
      document.getElementById('b6')
    ];
    // 初始化随机偏移
    for (var i = 0; i < 6; i++) {
      var x = Math.random() * 60 - 30;
      var y = Math.random() * 60 - 30;
      var s = 0.85 + Math.random() * 0.4;
      blobs[i].style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    }

    // 当前显示的颜色 (用于动画插值)
    var currentColors = [
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50},
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50}
    ];
    // 目标颜色
    var targetColors = [
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50},
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50}
    ];

    var animationId = null;
    var LERP_SPEED = 0.015; // 每帧插值速度，越小越慢越平滑

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function animate() {
      var allDone = true;
      for (var i = 0; i < 6; i++) {
        var cur = currentColors[i];
        var tar = targetColors[i];

        // 插值
        cur.r = lerp(cur.r, tar.r, LERP_SPEED);
        cur.g = lerp(cur.g, tar.g, LERP_SPEED);
        cur.b = lerp(cur.b, tar.b, LERP_SPEED);

        // 检查是否还需要继续动画
        if (Math.abs(cur.r - tar.r) > 0.5 || Math.abs(cur.g - tar.g) > 0.5 || Math.abs(cur.b - tar.b) > 0.5) {
          allDone = false;
        }

        // 更新 DOM
        var r = Math.round(cur.r);
        var g = Math.round(cur.g);
        var b = Math.round(cur.b);
        blobs[i].style.backgroundColor = 'rgb(' + r + ',' + g + ',' + b + ')';

        // 亮度控制透明度
        var brightness = (r + g + b) / 3;
        blobs[i].style.opacity = brightness > 20 ? 0.6 : 0.15;
      }

      if (!allDone) {
        animationId = requestAnimationFrame(animate);
      } else {
        animationId = null;
      }
    }

    function startAnimation() {
      if (!animationId) {
        animationId = requestAnimationFrame(animate);
      }
    }

    window.setColors = function(arr) {
      if (!arr || arr.length !== 6) return;

      // 只更新目标颜色，动画会自动平滑过渡
      for (var i = 0; i < 6; i++) {
        var c = arr[i];
        if (c && c.length === 3) {
          targetColors[i] = { r: c[0], g: c[1], b: c[2] };
        }
      }

      // 启动动画
      startAnimation();
    };

    // 通知 RN 已准备好
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));
  </script>
</body>
</html>
  `;

  const handleMessage = (event: { nativeEvent: { data: string } }) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        isReadyRef.current = true;
        // 如果有待处理的颜色，立即发送
        if (pendingColorsRef.current && webviewRef.current) {
          webviewRef.current.injectJavaScript(
            `window.setColors(${JSON.stringify(pendingColorsRef.current)});true;`
          );
          pendingColorsRef.current = null;
        }
      }
    } catch (e) {
      // 静默处理
    }
  };

  useEffect(() => {
    if (!colors) return;

    // 调试：打印收到的颜色数据
    console.log('[Glow-RN] 收到颜色数据:', JSON.stringify(colors));

    // 检查颜色数据是否有效
    if (colors.length !== 6) {
      console.log('[Glow-RN] 错误: 颜色数组长度不是6, 实际长度:', colors.length);
      return;
    }

    for (let i = 0; i < 6; i++) {
      const c = colors[i];
      if (!Array.isArray(c) || c.length !== 3) {
        console.log(`[Glow-RN] 错误: colors[${i}] 格式异常:`, c);
        return;
      }
      if (c[0] < 0 || c[0] > 255 || c[1] < 0 || c[1] > 255 || c[2] < 0 || c[2] > 255) {
        console.log(`[Glow-RN] 警告: colors[${i}] 值超出范围:`, c);
      }
    }

    if (isReadyRef.current && webviewRef.current) {
      // WebView 已准备好，直接发送
      const js = `window.setColors(${JSON.stringify(colors)});true;`;
      console.log('[Glow-RN] 注入JS:', js.substring(0, 100));
      webviewRef.current.injectJavaScript(js);
    } else {
      // WebView 未准备好，保存待处理
      console.log('[Glow-RN] WebView未准备好，缓存颜色数据');
      pendingColorsRef.current = colors;
    }
  }, [colors]);

  // 减少动效时不渲染
  if (reduceMotion) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      <WebView
        ref={webviewRef}
        source={{ html }}
        style={styles.webview}
        javaScriptEnabled
        scalesPageToFit={false}
        scrollEnabled={false}
        pointerEvents="none"
        onMessage={handleMessage}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: -10,
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

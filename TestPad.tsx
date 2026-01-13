import React, { memo, useState, useRef, useEffect } from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { WebView } from 'react-native-webview';

// 测试版本 v7：模拟实际场景 - 两个 WebView 之间通信
// 播放器 WebView 发送颜色 → RN 层 → Glow WebView 接收

// ========== 模拟播放器 WebView ==========
const MockPlayerWebView = memo(function MockPlayerWebView({
  onGlowColors
}: {
  onGlowColors: (colors: number[][]) => void
}) {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; background: #000; display: flex; align-items: center; justify-content: center; height: 100vh; }
    .player { width: 90%; height: 80%; background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1, #96ceb4); background-size: 400% 400%; animation: gradient 8s ease infinite; border-radius: 8px; }
    @keyframes gradient { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
    .info { position: absolute; top: 10px; left: 10px; color: #fff; font-size: 12px; background: rgba(0,0,0,0.5); padding: 5px 10px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="player"></div>
  <div class="info" id="info">模拟播放器</div>
  <script>
    var sendCount = 0;
    var GLOW_INTERVAL = 3000;

    function generateRandomColors() {
      var colors = [];
      for (var i = 0; i < 6; i++) {
        colors.push([
          Math.floor(Math.random() * 256),
          Math.floor(Math.random() * 256),
          Math.floor(Math.random() * 256)
        ]);
      }
      return colors;
    }

    function sendGlowColors() {
      sendCount++;
      var colors = generateRandomColors();
      document.getElementById('info').textContent = '发送 #' + sendCount;

      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'glow_colors',
            colors: colors
          }));
        }
      } catch (e) {}
    }

    // 每3秒发送一次
    setInterval(sendGlowColors, GLOW_INTERVAL);
    setTimeout(sendGlowColors, 500);

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));
  </script>
</body>
</html>
  `;

  const handleMessage = (event: { nativeEvent: { data: string } }) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'glow_colors' && Array.isArray(msg.colors)) {
        console.log('[MockPlayer] 发送颜色:', JSON.stringify(msg.colors[0]));
        onGlowColors(msg.colors);
      }
    } catch (e) {}
  };

  return (
    <WebView
      source={{ html }}
      style={styles.playerWebview}
      javaScriptEnabled
      onMessage={handleMessage}
    />
  );
});

// ========== Glow WebView（和实际代码一样） ==========
const GlowWebView = memo(function GlowWebView({ colors }: { colors: number[][] | null }) {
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
    html, body { width: 100%; height: 100%; overflow: hidden; background: transparent; }
    .glow-engine {
      position: absolute;
      top: 0; left: -10%; right: -10%; bottom: 0;
      filter: blur(100px) saturate(180%);
      pointer-events: none;
      -webkit-mask-image: linear-gradient(to bottom, black 0%, rgba(0,0,0,0.6) 40%, transparent 95%);
      mask-image: linear-gradient(to bottom, black 0%, rgba(0,0,0,0.6) 40%, transparent 95%);
    }
    .blob {
      position: absolute;
      border-radius: 50%;
      opacity: 0.6;
      /* 移除 will-change - 这是导致闪烁的原因 */
      background-color: rgb(30,30,50);
    }
    .b1 { width: 80%; height: 100%; left: -10%; bottom: 10%; }
    .b2 { width: 70%; height: 90%; left: 25%; bottom: 5%; }
    .b3 { width: 80%; height: 100%; right: -10%; bottom: 15%; }
    .b4 { width: 60%; height: 80%; left: 15%; bottom: -5%; }
    .b5 { width: 70%; height: 90%; left: 45%; bottom: 10%; }
    .b6 { width: 60%; height: 80%; right: 12%; bottom: 0%; }
    .debug-info {
      position: fixed; top: 5px; left: 5px;
      color: #fff; font-size: 10px; font-family: monospace;
      background: rgba(0,0,0,0.7); padding: 3px 6px; border-radius: 3px; z-index: 999;
    }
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
  <div class="debug-info" id="debug">等待...</div>

  <script>
    var blobs = [
      document.getElementById('b1'), document.getElementById('b2'),
      document.getElementById('b3'), document.getElementById('b4'),
      document.getElementById('b5'), document.getElementById('b6')
    ];
    var debug = document.getElementById('debug');

    for (var i = 0; i < 6; i++) {
      var x = Math.random() * 60 - 30;
      var y = Math.random() * 60 - 30;
      var s = 0.85 + Math.random() * 0.4;
      blobs[i].style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    }

    var currentColors = [
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50},
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50}
    ];
    var targetColors = [
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50},
      {r:30,g:30,b:50}, {r:30,g:30,b:50}, {r:30,g:30,b:50}
    ];

    var animationId = null;
    var LERP_SPEED = 0.015;
    var updateCount = 0;

    function lerp(a, b, t) { return a + (b - a) * t; }

    function animate() {
      var allDone = true;
      for (var i = 0; i < 6; i++) {
        var cur = currentColors[i];
        var tar = targetColors[i];
        cur.r = lerp(cur.r, tar.r, LERP_SPEED);
        cur.g = lerp(cur.g, tar.g, LERP_SPEED);
        cur.b = lerp(cur.b, tar.b, LERP_SPEED);
        if (Math.abs(cur.r - tar.r) > 0.5 || Math.abs(cur.g - tar.g) > 0.5 || Math.abs(cur.b - tar.b) > 0.5) {
          allDone = false;
        }
        var r = Math.round(cur.r);
        var g = Math.round(cur.g);
        var b = Math.round(cur.b);
        blobs[i].style.backgroundColor = 'rgb(' + r + ',' + g + ',' + b + ')';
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
      updateCount++;
      for (var i = 0; i < 6; i++) {
        var c = arr[i];
        if (c && c.length === 3) {
          targetColors[i] = { r: c[0], g: c[1], b: c[2] };
        }
      }
      debug.textContent = '接收 #' + updateCount;
      startAnimation();
    };

    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));
  </script>
</body>
</html>
  `;

  const handleMessage = (event: { nativeEvent: { data: string } }) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ready') {
        console.log('[GlowWV] 准备好');
        isReadyRef.current = true;
        if (pendingColorsRef.current && webviewRef.current) {
          webviewRef.current.injectJavaScript(
            `window.setColors(${JSON.stringify(pendingColorsRef.current)});true;`
          );
          pendingColorsRef.current = null;
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (!colors) return;
    console.log('[GlowWV] 收到颜色:', JSON.stringify(colors[0]));

    if (isReadyRef.current && webviewRef.current) {
      webviewRef.current.injectJavaScript(
        `window.setColors(${JSON.stringify(colors)});true;`
      );
    } else {
      pendingColorsRef.current = colors;
    }
  }, [colors]);

  return (
    <WebView
      ref={webviewRef}
      source={{ html }}
      style={styles.glowWebview}
      javaScriptEnabled
      scalesPageToFit={false}
      scrollEnabled={false}
      onMessage={handleMessage}
    />
  );
});

// ========== 主测试组件 ==========
export default function TestPad() {
  const [glowColors, setGlowColors] = useState<number[][] | null>(null);
  const [receiveCount, setReceiveCount] = useState(0);

  const handleGlowColors = (colors: number[][]) => {
    setGlowColors(colors);
    setReceiveCount(c => c + 1);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>测试 v7: 双 WebView 通信</Text>
        <Text style={styles.counter}>接收: {receiveCount}</Text>
      </View>

      {/* 模拟播放器区域 */}
      <View style={styles.playerArea}>
        <MockPlayerWebView onGlowColors={handleGlowColors} />
      </View>

      {/* Glow 区域（和实际布局一样，在播放器下方） */}
      <View style={styles.glowArea}>
        <GlowWebView colors={glowColors} />
      </View>

      <View style={styles.infoArea}>
        <Text style={styles.infoTitle}>测试说明</Text>
        <Text style={styles.hint}>
          模拟实际场景：{'\n'}
          - 播放器 WebView 每3秒发送颜色{'\n'}
          - RN 层接收并传递给 Glow WebView{'\n'}
          - Glow WebView 使用 rAF + lerp 动画{'\n\n'}
          这是最接近实际使用的测试
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a1a1a' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    backgroundColor: '#222',
  },
  title: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  counter: { color: '#4e9cff', fontSize: 14 },
  playerArea: {
    height: 200,
    backgroundColor: '#000',
  },
  playerWebview: { flex: 1 },
  glowArea: {
    height: 100,
    backgroundColor: 'transparent',
    marginTop: -10,
  },
  glowWebview: { flex: 1, backgroundColor: 'transparent' },
  infoArea: { flex: 1, padding: 20, backgroundColor: '#222', margin: 15, borderRadius: 10 },
  infoTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 10 },
  hint: { color: '#888', fontSize: 13, lineHeight: 20 },
});

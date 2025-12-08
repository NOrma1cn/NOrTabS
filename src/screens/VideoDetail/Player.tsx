import React, { useMemo, useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { getDanmakuEngineCode } from './PlayerDanmaku';

interface PlayerProps {
  playUrl: string;
  danmakus: Array<{ time: number; text: string; color: string; mode: number; size: number }>;
  showDanmaku: boolean;
  onReady: () => void;
  onMessage: (data: any) => void;
  onLoadEnd: () => void;
}

export const Player = React.forwardRef<WebView, PlayerProps>(
  ({ playUrl, danmakus, showDanmaku, onReady, onMessage, onLoadEnd }, ref) => {
    const playerHtml = useMemo(() => {
      const escapedUrl = playUrl ? playUrl.replace(/\"/g, '&quot;') : '';
      const danmakuCode = getDanmakuEngineCode();

      return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <script src="https://cdn.jsdelivr.net/npm/flv.js@latest"></script>
    <script src="https://cdn.jsdelivr.net/npm/pixi.js@7.x/dist/browser/pixi.min.js"></script>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');

      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 100%; height: 100%; background: #000; }

      #playerRoot {
        position: relative;
        width: 100%;
        height: 100%;
        background: #000;
        display: flex;
        flex-direction: column;
      }

      #videoElement {
        flex: 1;
        width: 100%;
        background: #000;
      }

      #danmakuLayer {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 10;
      }

      .ui-layer {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 20;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        pointer-events: none;
      }

      .touch-area {
        flex: 1;
        width: 100%;
      }

      .bottom-bar {
        width: 100%;
        background: linear-gradient(to top, rgba(0,0,0,0.6), transparent);
        padding: 12px 16px;
        pointer-events: auto;
      }

      .progress-bar {
        width: 100%;
        height: 3px;
        background: rgba(255,255,255,0.3);
        cursor: pointer;
        margin-bottom: 8px;
      }

      .progress-fill {
        height: 100%;
        background: #ff6b6b;
      }

      .controls {
        display: flex;
        justify-content: space-between;
        align-items: center;
        color: #fff;
        font-size: 12px;
        font-family: Roboto, sans-serif;
      }

      .time-display {
        min-width: 80px;
      }

      .hidden { display: none !important; }
    </style>
  </head>
  <body>
    <div id="playerRoot">
      <video id="videoElement" playsinline webkit-playsinline></video>
      <div id="danmakuLayer"></div>
      <div class="ui-layer">
        <div class="touch-area"></div>
        <div class="bottom-bar">
          <div class="progress-bar">
            <div class="progress-fill" style="width: 0%"></div>
          </div>
          <div class="controls">
            <div class="time-display"><span id="currentTime">00:00</span> / <span id="duration">00:00</span></div>
          </div>
        </div>
      </div>
    </div>

    <script>
      (function() {
        var video = document.getElementById('videoElement');
        var seekBar = document.querySelector('.progress-bar');
        var progressFill = document.querySelector('.progress-fill');
        var currentTimeEl = document.getElementById('currentTime');
        var durationEl = document.getElementById('duration');
        var uiLayer = document.querySelector('.ui-layer');
        var touchArea = document.querySelector('.touch-area');

        var TOTAL_SECONDS = 0;
        var isDragging = false;
        var lastPercent = 0;
        var hideTimer = null;
        var isPlaying = false;

        function formatTime(seconds) {
          if (!isFinite(seconds) || seconds < 0) return '00:00';
          var h = Math.floor(seconds / 3600);
          var m = Math.floor((seconds % 3600) / 60);
          var s = Math.floor(seconds % 60);
          var mm = (m < 10 ? '0' : '') + m;
          var ss = (s < 10 ? '0' : '') + s;
          return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
        }

        function syncFromVideo() {
          var base = TOTAL_SECONDS || video.duration || 0;
          if (base <= 0) return;
          var pct = (video.currentTime / base) * 100;
          lastPercent = pct;
          progressFill.style.width = pct + '%';
          currentTimeEl.textContent = formatTime(video.currentTime);
        }

        function scheduleHide() {
          if (hideTimer) clearTimeout(hideTimer);
          hideTimer = setTimeout(function() {
            uiLayer.classList.add('hidden');
          }, 3000);
        }

        function showUI() {
          uiLayer.classList.remove('hidden');
        }

        function toggleUI() {
          if (uiLayer.classList.contains('hidden')) {
            showUI();
            if (isPlaying) scheduleHide();
          } else {
            if (isPlaying) uiLayer.classList.add('hidden');
          }
        }

        function startDrag(e) {
          isDragging = true;
          clearTimeout(hideTimer);
          handleDrag(e);
          document.addEventListener('touchmove', handleDrag, { passive: false });
          document.addEventListener('touchend', endDrag);
          document.addEventListener('mousemove', handleDrag);
          document.addEventListener('mouseup', endDrag);
        }

        function handleDrag(e) {
          if (!isDragging) return;
          if (e.type === 'touchmove' && e.preventDefault) e.preventDefault();
          var clientX = e.type.indexOf('touch') !== -1 ? e.touches[0].clientX : e.clientX;
          var rect = seekBar.getBoundingClientRect();
          if (!rect || !rect.width) return;
          var percentage = ((clientX - rect.left) / rect.width) * 100;
          lastPercent = Math.max(0, Math.min(100, percentage));
          progressFill.style.width = lastPercent + '%';
        }

        function endDrag() {
          if (!isDragging) return;
          isDragging = false;
          var base = TOTAL_SECONDS || video.duration || 0;
          if (base > 0) {
            video.currentTime = (lastPercent / 100) * base;
          }
          if (isPlaying) scheduleHide();
          document.removeEventListener('touchmove', handleDrag);
          document.removeEventListener('touchend', endDrag);
          document.removeEventListener('mousemove', handleDrag);
          document.removeEventListener('mouseup', endDrag);
        }

        seekBar.addEventListener('touchstart', startDrag, { passive: false });
        seekBar.addEventListener('mousedown', startDrag);

        var lastTapTime = 0;
        var singleTapTimer = null;

        touchArea.addEventListener('touchend', function(e) {
          if (e && e.preventDefault) e.preventDefault();
          var now = Date.now();
          if (now - lastTapTime < 260) {
            lastTapTime = 0;
            if (singleTapTimer) {
              clearTimeout(singleTapTimer);
              singleTapTimer = null;
            }
            if (video.paused) {
              var p = video.play();
              if (p && p.catch) p.catch(function(){});
            } else {
              video.pause();
            }
          } else {
            lastTapTime = now;
            singleTapTimer = setTimeout(function() {
              toggleUI();
              singleTapTimer = null;
              lastTapTime = 0;
            }, 260);
          }
        });

        video.addEventListener('play', function() {
          isPlaying = true;
          scheduleHide();
        });

        video.addEventListener('pause', function() {
          isPlaying = false;
          showUI();
          clearTimeout(hideTimer);
        });

        video.addEventListener('durationchange', function() {
          if (isFinite(video.duration) && video.duration > 0) {
            TOTAL_SECONDS = video.duration;
            durationEl.textContent = formatTime(video.duration);
          }
        });

        video.addEventListener('timeupdate', syncFromVideo);

        // 播放视频
        var url = "${escapedUrl}";
        if (url) {
          var isFlv = url.indexOf('.flv') !== -1;

          function playDirect() {
            video.src = url;
            var p = video.play();
            if (p && p.catch) p.catch(function(){});
          }

          if (isFlv && window.flvjs && window.flvjs.isSupported()) {
            var flvPlayer = window.flvjs.createPlayer({ type: 'flv', url: url });
            flvPlayer.attachMediaElement(video);
            flvPlayer.load();
            flvPlayer.play();
          } else {
            playDirect();
          }
        } else {
          console.log('No playUrl provided');
        }

        // 弹幕引擎
        ${danmakuCode}
      })();
    </script>
  </body>
</html>`;
    }, [playUrl]);

    const handleWebMessage = useCallback(
      (event: any) => {
        try {
          const data =
            typeof event?.nativeEvent?.data === 'string' ? JSON.parse(event.nativeEvent.data) : null;
          if (!data) return;
          if (data.type === 'player_ready') {
            onReady();
          }
          onMessage(data);
        } catch {
          // ignore
        }
      },
      [onReady, onMessage]
    );


    return (
      <View style={styles.container}>
        {playerHtml ? (
          <WebView
            ref={ref}
            source={{ html: playerHtml, baseUrl: 'https://www.bilibili.com' }}
            style={styles.webview}
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            onMessage={handleWebMessage}
            nestedScrollEnabled={false}
            bounces={false}
            onLoadEnd={onLoadEnd}
          />
        ) : (
          <View style={styles.fallback} />
        )}
      </View>
    );
  }
);

Player.displayName = 'Player';

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000',
  },
  fallback: {
    flex: 1,
    backgroundColor: '#000',
  },
});

/**
 * 播放器 HTML 组装入口
 * 按正确顺序组装所有模块，生成完整的播放器 HTML
 */

import { getPlayerStyles } from './styles';
import { getPlayerTemplate } from './template';
import { getVariablesCode } from './variables';
import { getUtilsCode } from './utils';
import { getControlsCode } from './controls';
import { getFullscreenControlsCode } from './controlsFullscreen';
import { getQualityPanelCode } from './qualityPanel';
import { getDanmakuSettingsCode } from './danmakuSettings';
import { getDashPlayerCode } from './dashPlayer';
import { getMessageHandlerCode } from './messageHandler';

/**
 * 构建完整的播放器 HTML
 * @param url 视频地址（已转义）
 * @returns 完整的 HTML 字符串
 */
export function buildPlayerHtml(escapedUrl: string): string {
  const consoleInterceptor = `
    <script>
      (function() {
        function wrapConsole(level) {
          var orig = console[level];
          console[level] = function() {
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                var args = Array.prototype.slice.call(arguments);
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'console', level: level, args: args }));
              }
            } catch(_) {}
            try { orig && orig.apply(console, arguments); } catch(_) {}
          };
        }
        wrapConsole('log'); wrapConsole('warn'); wrapConsole('error');
      })();
    </script>
  `;

  const videoEventsCode = `
        // 视频事件处理
        video.addEventListener('play', function() {
          isPlaying = true;
          resetEndedFlag();
          updatePlayIcon();
          scheduleHide();
          startGlowCapture();

          try {
            if (document.getAnimations) {
              document.getAnimations().forEach(function (a) {
                try { a.play(); } catch (e) {}
              });
            }
          } catch (e) {}
        });

        video.addEventListener('pause', function() {
          isPlaying = false;
          updatePlayIcon();
          showUI();
          clearTimeout(hideTimer);
          stopGlowCapture();

          try {
            if (document.getAnimations) {
              document.getAnimations().forEach(function (a) {
                try { a.pause(); } catch (e) {}
              });
            }
          } catch (e) {}
        });

        video.addEventListener('durationchange', function() {
          if (isFinite(video.duration) && video.duration > 0) {
            TOTAL_SECONDS = video.duration;
            durationText.textContent = formatTime(video.duration);
          }
        });

        video.addEventListener('timeupdate', function() {
          syncFromVideo();
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(
                JSON.stringify({ type: 'time', currentTime: video.currentTime || 0 })
              );
            }
          } catch (e) {}
        });
        video.addEventListener('waiting', function(){ showLoading(); });
        video.addEventListener('seeking', function(){ showLoading(); });
        video.addEventListener('stalled', function(){ showLoading(); try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'playback_error', reason: 'stalled' })); } catch(_) {} });
        video.addEventListener('error', function(){ showLoading(); try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'playback_error', reason: 'error', code: (video && video.error && video.error.code) || null })); } catch(_) {} });
        video.addEventListener('ended', function(){
          stopGlowCapture();
          notifyEnded('video_event');
        });
        video.addEventListener('playing', function(){ hideLoading(); });
        video.addEventListener('canplay', function(){ hideLoading(); });
        video.addEventListener('progress', function(){ updateBufferProgress(); });
  `;

  const initCode = `
        // 初始化播放
        var flvPlayer = null;
        var isFlv = url.indexOf('.flv') !== -1;

        // 弹幕引擎由 Canvas 版本处理（在 FocusPlayer.tsx 注入）

        function playDirect() {
          if (!url) return;
          resetEndedFlag();
          video.src = url;
          var p = video.play();
          if (p && p.catch) p.catch(function(){});
        }

        function switchToUrl(newUrl, seekTime) {
          currentUrl = newUrl;
          try {
            if (flvPlayer) { flvPlayer.destroy(); flvPlayer = null; }
            if (dashPlayer && dashPlayer.reset) { dashPlayer.reset(); dashPlayer = null; }
          } catch(_) {}
          resetEndedFlag();
          video.src = newUrl;
          video.currentTime = seekTime || 0;
          var p = video.play();
          if (p && p.catch) p.catch(function(){});
        }

        if (url) {
          if (isFlv && window.flvjs && window.flvjs.isSupported()) {
            flvPlayer = window.flvjs.createPlayer({ type: 'flv', url: url });
            flvPlayer.attachMediaElement(video);
            flvPlayer.load();
            flvPlayer.play();
            try {
              if (window.flvjs && window.flvjs.Events && flvPlayer.on) {
                flvPlayer.on(window.flvjs.Events.LOADING_COMPLETE, function(){ notifyEnded('flv_loading_complete'); });
              }
            } catch (_) {}
          } else {
            playDirect();
          }
        } else {
          try { video.removeAttribute('src'); video.load(); } catch(e) {}
        }

        // ========== 溢光捕获 - 5秒间隔采样 ==========
        var glowIntervalId = null;
        var GLOW_INTERVAL = 5000; // 5秒间隔
        var lastCaptureTime = 0;
        var lastDataHash = '';
        var captureCount = 0;
        var sendCount = 0;

        function glowLog(msg) {
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              var ts = new Date().toISOString().substr(11, 12); // HH:MM:SS.mmm
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[Glow-Player][' + ts + '] ' + msg] }));
            }
          } catch (e) {}
        }

        function captureGlow() {
          if (!video || video.paused || video.ended) {
            glowLog('skip: paused or ended');
            return;
          }
          if (video.videoWidth === 0 || video.videoHeight === 0) {
            glowLog('skip: no video dimensions');
            return;
          }

          var now = Date.now();
          // 严格间隔 5 秒
          if (now - lastCaptureTime < GLOW_INTERVAL) {
            glowLog('skip: too soon, elapsed: ' + (now - lastCaptureTime));
            return;
          }

          captureCount++;
          glowLog('capturing #' + captureCount);

          var canvas = document.createElement('canvas');
          // 3x2 像素采样，对应 6 个 blob
          canvas.width = 3;
          canvas.height = 2;
          var ctx = canvas.getContext('2d', { alpha: false });

          // 采样视频中心区域
          var cx = video.videoWidth * 0.2;
          var cy = video.videoHeight * 0.2;
          var cw = video.videoWidth * 0.6;
          var ch = video.videoHeight * 0.6;
          ctx.drawImage(video, cx, cy, cw, ch, 0, 0, 3, 2);

          // 计算数据哈希，避免发送相同数据
          var imgData = ctx.getImageData(0, 0, 3, 2).data;
          var hash = '';
          for (var i = 0; i < imgData.length; i += 4) {
            hash += imgData[i] + ',' + imgData[i+1] + ',' + imgData[i+2] + '|';
          }
          if (hash === lastDataHash) {
            glowLog('skip: same data as before');
            return;
          }
          lastDataHash = hash;

          lastCaptureTime = now;

          // 发送颜色数组到 RN 层
          var colors = [];
          for (var i = 0; i < 6; i++) {
            colors.push([imgData[i * 4], imgData[i * 4 + 1], imgData[i * 4 + 2]]);
          }

          sendCount++;
          glowLog('sending #' + sendCount);

          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'glow_colors', colors: colors }));
            }
          } catch (e) {
            glowLog('postMessage error: ' + e);
          }
        }

        function startGlowCapture() {
          if (glowIntervalId) clearInterval(glowIntervalId);
          lastCaptureTime = 0;
          lastDataHash = '';
          captureCount = 0;
          sendCount = 0;
          glowLog('startGlowCapture');
          captureGlow(); // 立即采样一次
          glowIntervalId = setInterval(captureGlow, GLOW_INTERVAL);
        }

        function stopGlowCapture() {
          if (glowIntervalId) {
            clearInterval(glowIntervalId);
            glowIntervalId = null;
          }
          lastCaptureTime = 0;
          lastDataHash = '';
          glowLog('stopGlowCapture');
        }

        // 监听 seek 事件，立即更新（但有最小间隔限制）
        var MIN_SEEK_INTERVAL = 1000; // seek 事件最小间隔 1 秒
        var lastSeekTime = 0;
        video.addEventListener('seeking', function() {
          var now = Date.now();
          if (now - lastSeekTime < MIN_SEEK_INTERVAL) {
            glowLog('onseeking: skip (too soon)');
            return;
          }
          lastSeekTime = now;
          glowLog('onseeking: capturing');
          lastCaptureTime = 0;
          lastDataHash = '';
          captureGlow();
        });
  `;

  // 将 escapedUrl 注入到变量代码中
  const variablesWithUrl = getVariablesCode().replace('escapedUrl', `"${escapedUrl}"`);

  return `
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    ${consoleInterceptor}
    <style>
      ${getPlayerStyles()}
    </style>
  </head>
  <body>
    ${getPlayerTemplate()}

    <script>
      (function() {
        ${variablesWithUrl}
        ${getUtilsCode()}
        ${getDashPlayerCode()}
        ${getQualityPanelCode()}
        ${getDanmakuSettingsCode()}
        ${getControlsCode()}
        ${videoEventsCode}
        ${getMessageHandlerCode()}
        ${initCode}
      })();
    </script>
  </body>
</html>
  `.trim();
}

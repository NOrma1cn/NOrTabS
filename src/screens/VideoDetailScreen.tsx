import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions, Pressable, Image, Animated, Modal } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { WebView } from 'react-native-webview';
import { colors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { fetchVideoDetail, fetchPopularVideos, fetchVideoPlayUrl } from '../api/bilibili';
import type { VideoCard } from '../types/video';

type Route = RouteProp<RootStackParamList, 'VideoDetail'>;

interface DetailState {
  title: string;
  desc: string;
  upName: string;
  play: number;
  danmaku: number;
  cid?: number;
}

export default function VideoDetailScreen() {
  const route = useRoute<Route>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { video } = route.params;
  const { width } = useWindowDimensions();
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [upNext, setUpNext] = useState<VideoCard[]>([]);
  const [coverVisible, setCoverVisible] = useState(true);
  const coverOpacity = useRef(new Animated.Value(1)).current;
  const [playUrl, setPlayUrl] = useState<string | null>(null);
  const [playUrlTried, setPlayUrlTried] = useState(false);
  const [infoVisible, setInfoVisible] = useState(false);
  const [commentsVisible, setCommentsVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isNarrow = width < 900;

  useEffect(() => {
    let mounted = true;
    fetchVideoDetail(video.bvid)
      .then((view) => {
        if (!mounted) return;
        const firstPage = view.pages?.[0];
        setDetail({
          title: view.title,
          desc: view.desc,
          upName: view.owner?.name ?? video.upName,
          play: view.stat?.view ?? video.play,
          danmaku: view.stat?.danmaku ?? video.danmaku,
          cid: firstPage?.cid,
        });
      })
      .catch((e) => {
        console.warn('detail error', e);
      });
    return () => {
      mounted = false;
    };
  }, [video]);

  useEffect(() => {
    let cancelled = false;
    fetchPopularVideos(1, 8)
      .then((list) => {
        if (cancelled) return;
        setUpNext(list.filter((v) => v.bvid !== video.bvid));
      })
      .catch((e) => console.warn('upNext error', e));
    return () => {
      cancelled = true;
    };
  }, [video.bvid]);

  const merged = {
    title: detail?.title ?? video.title,
    upName: detail?.upName ?? video.upName,
    play: detail?.play ?? video.play,
    danmaku: detail?.danmaku ?? video.danmaku,
    desc: detail?.desc ?? '',
    cid: detail?.cid,
  };

  useEffect(() => {
    let cancelled = false;
    setPlayUrl(null);
    setPlayUrlTried(false);

    const cidToUse = merged.cid;
    if (!cidToUse) {
      return;
    }

    fetchVideoPlayUrl({ bvid: video.bvid, aid: video.aid, cid: cidToUse })
      .then((url) => {
        if (cancelled) return;
        setPlayUrl(url);
        setPlayUrlTried(true);
      })
      .catch((e) => {
        console.warn('playUrl fetch error', e);
        if (!cancelled) {
          setPlayUrl(null);
          setPlayUrlTried(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [merged.cid, video.aid, video.bvid]);

  const playerHtml = useMemo(() => {
    if (!playUrl) return null;
    const escapedUrl = playUrl.replace(/"/g, '&quot;');
    return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <script src="https://cdn.jsdelivr.net/npm/flv.js@latest"></script>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');

      :root {
        --md-primary: #D0BCFF;
        --md-surface: #1E1E1E;
        --white: #FDFDFD;
        --radius-track: 4px;
      }

      * {
        box-sizing: border-box;
        -webkit-tap-highlight-color: transparent;
      }

      body {
        background-color: #000;
        margin: 0;
        display: flex;
        justify-content: center;
        align-items: center;
        height: 100vh;
        width: 100vw;
        font-family: 'Roboto', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        overflow: hidden;
        touch-action: none;
        overscroll-behavior: none;
      }

      .player-root {
        position: relative;
        width: 100%;
        height: 100%;
        background: #000;
        overflow: hidden;
        user-select: none;
        max-width: 100%;
        max-height: 100%;
      }

      .video-surface {
        width: 100%;
        height: 100%;
        background: radial-gradient(circle at center, #2a2a2a, #111);
        display: flex;
        justify-content: center;
        align-items: center;
        position: relative;
        touch-action: none;
      }

      #videoElement {
        width: 100%;
        height: 100%;
        background: #000;
        object-fit: contain;
      }

      .scrub-time-display {
        position: absolute;
        top: 30%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: 48px;
        font-weight: 700;
        color: rgba(255, 255, 255, 0.9);
        text-shadow: 0 4px 12px rgba(0,0,0,0.5);
        opacity: 0;
        transition: opacity 0.2s;
        pointer-events: none;
        z-index: 20;
        font-variant-numeric: tabular-nums;
      }

      .sys-indicator {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        padding: 8px 16px;
        border-radius: 999px;
        background: rgba(0,0,0,0.75);
        color: #fff;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease-out;
        z-index: 21;
      }

      .sys-indicator.show {
        opacity: 1;
      }

      .ui-overlay {
        position: absolute;
        inset: 0;
        z-index: 10;
        transition: opacity 0.2s ease-out;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }

      .ui-overlay.hidden {
        opacity: 0;
        pointer-events: none;
      }

      .player-root.is-scrubbing .top-bar,
      .player-root.is-scrubbing .center-controls,
      .player-root.is-scrubbing .time-row,
      .player-root.is-scrubbing .dt-panel {
        opacity: 0 !important;
        pointer-events: none;
      }

      .player-root.is-scrubbing .bottom-bar {
        background: transparent;
      }

      .player-root.is-scrubbing .scrub-time-display {
        opacity: 1;
      }

      .player-root.is-scrubbing .seek-wrapper {
        transform: scaleY(1.2) translateY(-20px);
      }

      .player-root.is-scrubbing .seek-thumb-rect {
        transform: translate(-50%, -50%) scale(1.5);
        box-shadow: 0 0 0 8px rgba(208, 188, 255, 0.3);
      }

      .top-bar {
        padding: 16px 24px;
        background: linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%);
        display: flex;
        justify-content: space-between;
        align-items: center;
        transition: opacity 0.2s;
      }

      .video-title { color: var(--white); font-size: 15px; font-weight: 500; }

      .btn-rect {
        background: transparent;
        border: none;
        color: var(--white);
        display: flex; justify-content: center; align-items: center;
        cursor: pointer; position: relative;
      }

      .btn-icon-sm { width: 40px; height: 40px; border-radius: 8px; }

      .center-controls {
        position: absolute;
        top: 50%; left: 50%;
        transform: translate(-50%, -50%);
        display: flex; align-items: center; gap: 32px;
        transition: opacity 0.2s;
      }

      .btn-control-lg {
        width: 64px; height: 64px; border-radius: 16px;
        background: rgba(40, 40, 40, 0.6); backdrop-filter: blur(8px);
        border: 1px solid rgba(255,255,255,0.05);
      }

      .btn-play-primary {
        width: 80px; height: 80px; background: var(--md-primary);
        color: #000; border-radius: 24px;
        border: none;
        box-shadow: 0 8px 24px rgba(0,0,0,0.5);
      }

      .btn-play-primary svg { width: 36px; height: 36px; fill: currentColor; }
      .btn-control-lg svg { width: 28px; height: 28px; fill: var(--white); }

      .bottom-bar {
        padding: 12px 24px 28px 24px;
        background: linear-gradient(0deg, rgba(0,0,0,0.9) 0%, transparent 100%);
        display: flex; flex-direction: column; gap: 14px;
        transition: background 0.2s;
      }

      .time-row {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 13px; color: #ddd; margin-bottom: -4px;
        font-variant-numeric: tabular-nums;
        transition: opacity 0.2s;
      }

      .seek-wrapper {
        width: 100%;
        height: 30px;
        display: flex; align-items: center;
        cursor: pointer; position: relative;
        touch-action: none;
        transition: transform 0.2s cubic-bezier(0.2, 0, 0, 1);
      }

      .seek-track {
        width: 100%; height: 6px;
        background: rgba(255,255,255,0.2);
        border-radius: var(--radius-track);
        position: relative; overflow: hidden;
      }

      .seek-fill {
        height: 100%; width: 0%;
        background: var(--md-primary);
        border-radius: var(--radius-track) 0 0 var(--radius-track);
      }

      .seek-thumb-rect {
        position: absolute; left: 0%; top: 50%;
        transform: translate(-50%, -50%);
        width: 14px; height: 14px;
        background: var(--white);
        border-radius: 4px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.5);
        transition: transform 0.2s, box-shadow 0.2s;
        z-index: 2;
      }

      .mini-progress {
        position: absolute; bottom: 0; left: 0; width: 100%; height: 4px;
        background: rgba(255,255,255,0.1); z-index: 5; pointer-events: none;
        transition: opacity 0.3s;
      }

      .mini-fill { width: 0%; height: 100%; background: var(--md-primary); border-radius: 0 4px 4px 0; }
      .ui-overlay:not(.hidden) ~ .mini-progress { opacity: 0; }

      .dt-panel {
        position: absolute; top: 20px; bottom: 20px; width: 40%;
        display: flex; flex-direction: column; justify-content: center; align-items: center;
        z-index: 5; opacity: 0; pointer-events: none; color: white;
        background: rgba(255, 255, 255, 0.08); backdrop-filter: blur(2px);
      }

      .dt-left { left: 16px; border-radius: 16px; }
      .dt-right { right: 16px; border-radius: 16px; }

      .dt-active { animation: panelFlash 0.4s ease-out forwards; }

      @keyframes panelFlash { 0% { opacity: 0; } 20% { opacity: 1; } 100% { opacity: 0; } }
    </style>
  </head>
  <body>
    <div class="player-root" id="playerRoot">
      <div class="video-surface" id="touchArea">
        <video
          id="videoElement"
          playsinline
          webkit-playsinline
          preload="auto"
        ></video>
      </div>

      <div class="scrub-time-display" id="scrubTime">00:00</div>

      <div class="sys-indicator" id="brightnessIndicator">亮度 100%</div>
      <div class="sys-indicator" id="volumeIndicator">音量 100%</div>

      <div class="dt-panel dt-left" id="seekBack">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>
      </div>
      <div class="dt-panel dt-right" id="seekFwd">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>
      </div>

      <div class="ui-overlay hidden" id="uiLayer">
        <div class="top-bar">
          <button class="btn-rect btn-icon-sm">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
          </button>
          <div class="video-title">Bilibili Focus Player</div>
          <button class="btn-rect btn-icon-sm" id="fullscreenBtn">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M7 14h2v3h3v2H7v-5zm0-4h2V7h3V5H7v5zm9 7v-3h2v5h-5v-2h3zm-3-12v-2h5v5h-2V7h-3z"/></svg>
          </button>
        </div>

        <div class="center-controls">
          <button class="btn-rect btn-control-lg">
            <svg viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>
          </button>
          <button class="btn-rect btn-play-primary" id="btnPlay">
            <svg viewBox="0 0 24 24" id="iconPlay"><path d="M8 5v14l11-7z"/></svg>
          </button>
          <button class="btn-rect btn-control-lg">
            <svg viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>
          </button>
        </div>

        <div class="bottom-bar">
          <div class="time-row" id="smallTimeRow">
            <span id="currentTimeText">00:00</span>
            <span id="durationText" style="opacity:0.7">--:--</span>
          </div>

          <div class="seek-wrapper" id="seekBar">
            <div class="seek-track">
              <div class="seek-fill" id="seekFill"></div>
            </div>
            <div class="seek-thumb-rect" id="seekThumb"></div>
          </div>
        </div>
      </div>

      <div class="mini-progress"><div class="mini-fill" id="miniFill"></div></div>
    </div>

    <script>
      (function() {
        var url = "${escapedUrl}";
        var playerRoot = document.getElementById('playerRoot');
        var touchArea = document.getElementById('touchArea');
        var uiLayer = document.getElementById('uiLayer');
        var btnPlay = document.getElementById('btnPlay');
        var iconPlay = document.getElementById('iconPlay');
        var seekBar = document.getElementById('seekBar');
        var seekFill = document.getElementById('seekFill');
        var seekThumb = document.getElementById('seekThumb');
        var miniFill = document.getElementById('miniFill');
        var scrubTime = document.getElementById('scrubTime');
        var currentTimeText = document.getElementById('currentTimeText');
        var durationText = document.getElementById('durationText');
        var seekBack = document.getElementById('seekBack');
        var seekFwd = document.getElementById('seekFwd');
        var video = document.getElementById('videoElement');
        var fullscreenBtn = document.getElementById('fullscreenBtn');
        var brightnessIndicator = document.getElementById('brightnessIndicator');
        var volumeIndicator = document.getElementById('volumeIndicator');

        var isPlaying = false;
        var hideTimer = null;
        var isDragging = false;
        var TOTAL_SECONDS = 0;
        var lastPercent = 0;
        var brightnessLevel = 1;
        var volumeLevel = (typeof video.volume === 'number') ? video.volume : 1;
        var indicatorTimer = null;
        var gestureActive = false;
        var gestureMode = null; // 'brightness' | 'volume'
        var startX = 0;
        var startY = 0;
        var lastTapTime = 0;
        var singleTapTimer = null;

        function formatTime(seconds) {
          if (!isFinite(seconds) || seconds < 0) return '00:00';
          var h = Math.floor(seconds / 3600);
          var m = Math.floor((seconds % 3600) / 60);
          var s = Math.floor(seconds % 60);
          var mm = (m < 10 ? '0' : '') + m;
          var ss = (s < 10 ? '0' : '') + s;
          if (h > 0) {
            var hh = (h < 10 ? '0' : '') + h;
            return hh + ':' + mm + ':' + ss;
          }
          return mm + ':' + ss;
        }

        function updateProgress(percent) {
          percent = Math.max(0, Math.min(100, percent));
          lastPercent = percent;
          seekFill.style.width = percent + '%';
          seekThumb.style.left = percent + '%';
          miniFill.style.width = percent + '%';

          var base = TOTAL_SECONDS || video.duration || 0;
          var currentSec = base > 0 ? (percent / 100) * base : (video.currentTime || 0);
          var timeStr = formatTime(currentSec);
          scrubTime.textContent = timeStr;
          currentTimeText.textContent = timeStr;
        }

        function syncFromVideo() {
          var base = TOTAL_SECONDS || video.duration || 0;
          if (!base) return;
          var percent = (video.currentTime || 0) / base * 100;
          updateProgress(percent);
        }

        function showIndicator(el, text) {
          if (!el) return;
          el.textContent = text;
          el.classList.add('show');
          // 为每个元素单独保存定时器，避免两个 HUD 互相覆盖状态
          if (el.__timerId) {
            clearTimeout(el.__timerId);
          }
          el.__timerId = setTimeout(function() {
            el.classList.remove('show');
            el.__timerId = null;
          }, 800);
        }

        function scheduleHide() {
          clearTimeout(hideTimer);
          hideTimer = setTimeout(function() {
            if (isPlaying && !isDragging) {
              uiLayer.classList.add('hidden');
            }
          }, 3000);
        }

        function updatePlayIcon() {
          if (isPlaying) {
            iconPlay.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
          } else {
            iconPlay.innerHTML = '<path d="M8 5v14l11-7z"/>';
          }
        }

        btnPlay.addEventListener('click', function(e) {
          e.stopPropagation();
          if (video.paused) {
            var p = video.play();
            if (p && p.catch) p.catch(function(){});
          } else {
            video.pause();
          }
        });

        if (fullscreenBtn) {
          fullscreenBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_fullscreen' }));
              }
            } catch (err) {
              // ignore
            }
          });
        }

        function startDrag(e) {
          isDragging = true;
          clearTimeout(hideTimer);
          playerRoot.classList.add('is-scrubbing');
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
          updateProgress(percentage);
        }

        function endDrag() {
          if (!isDragging) return;
          isDragging = false;
          playerRoot.classList.remove('is-scrubbing');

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

        function nudge(delta) {
          var base = TOTAL_SECONDS || video.duration || 0;
          if (!base) return;
          var next = (video.currentTime || 0) + delta;
          if (next < 0) next = 0;
          if (next > base) next = base;
          video.currentTime = next;
          syncFromVideo();
        }

        function bindPanel(panel, delta) {
          if (!panel) return;
          function trigger() {
            panel.classList.add('dt-active');
            setTimeout(function() { panel.classList.remove('dt-active'); }, 400);
            nudge(delta);
          }
          panel.addEventListener('click', function(e) {
            e.stopPropagation();
            trigger();
          });
          panel.addEventListener('touchend', function(e) {
            if (e.preventDefault) e.preventDefault();
            trigger();
          });
        }

        bindPanel(seekBack, -10);
        bindPanel(seekFwd, 10);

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

        touchArea.addEventListener('touchstart', function(e) {
          if (e && e.preventDefault) e.preventDefault();
          if (!e.touches || !e.touches.length) return;
          var t = e.touches[0];
          startX = t.clientX;
          startY = t.clientY;
          gestureActive = false;
          gestureMode = null;
        });

        touchArea.addEventListener('touchmove', function(e) {
          if (!e.touches || !e.touches.length) return;
          var t = e.touches[0];
          var dx = t.clientX - startX;
          var dy = t.clientY - startY;

          if (!gestureActive) {
            if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) {
              gestureActive = true;
              var rect = playerRoot.getBoundingClientRect();
              var mid = rect.left + rect.width / 2;
              gestureMode = t.clientX < mid ? 'brightness' : 'volume';
            } else {
              return;
            }
          }

          if (e.preventDefault) e.preventDefault();

          var delta = -dy / 120; // 提高灵敏度
          if (gestureMode === 'brightness') {
            brightnessLevel += delta;
            if (brightnessLevel < 0.1) brightnessLevel = 0.1;
            if (brightnessLevel > 1.6) brightnessLevel = 1.6;
            video.style.filter = 'brightness(' + brightnessLevel.toFixed(2) + ')';
            var pctB = Math.round((brightnessLevel - 0.3) / (1.3 - 0.3) * 100);
            showIndicator(brightnessIndicator, '亮度 ' + pctB + '%');
          } else if (gestureMode === 'volume') {
            volumeLevel += delta;
            if (volumeLevel < 0) volumeLevel = 0;
            if (volumeLevel > 1) volumeLevel = 1;
            video.volume = volumeLevel;
            var pctV = Math.round(volumeLevel * 100);
            showIndicator(volumeIndicator, '音量 ' + pctV + '%');
          }

          startY = t.clientY;
        });

        touchArea.addEventListener('touchend', function(e) {
          if (e && e.preventDefault) e.preventDefault();
          if (gestureActive) {
            gestureActive = false;
            gestureMode = null;
            return;
          }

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

        var bottomBar = document.querySelector('.bottom-bar');
        if (bottomBar) {
          bottomBar.addEventListener('click', function(e) {
            e.stopPropagation();
            if (isPlaying) scheduleHide();
          });
        }

        video.addEventListener('play', function() {
          isPlaying = true;
          updatePlayIcon();
          scheduleHide();
        });

        video.addEventListener('pause', function() {
          isPlaying = false;
          updatePlayIcon();
          showUI();
          clearTimeout(hideTimer);
        });

        video.addEventListener('durationchange', function() {
          if (isFinite(video.duration) && video.duration > 0) {
            TOTAL_SECONDS = video.duration;
            durationText.textContent = formatTime(video.duration);
          }
        });

        video.addEventListener('timeupdate', function() {
          syncFromVideo();
        });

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
      })();
    </script>
  </body>
</html>`;
  }, [playUrl]);

  const handleSelectUpNext = (item: VideoCard) => {
    navigation.push('VideoDetail', { video: item });
  };

  const handlePlayerLoaded = () => {
    Animated.timing(coverOpacity, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start(() => setCoverVisible(false));
  };

  const handleWebMessage = useCallback((event: any) => {
    try {
      const data = typeof event?.nativeEvent?.data === 'string' ? JSON.parse(event.nativeEvent.data) : null;
      if (!data) return;
      if (data.type === 'toggle_fullscreen') {
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      // ignore
    }
  }, []);

  return (
    <View style={[styles.root, isNarrow && styles.rootNarrow]}>
      <View
        style={[
          styles.mainStage,
          isNarrow && styles.mainStageNarrow,
          isFullscreen && styles.mainStageFullscreen,
        ]}
      >
        <View style={styles.videoContainer}>
          {playerHtml ? (
            <WebView
              source={{ html: playerHtml, baseUrl: 'https://www.bilibili.com' }}
              style={styles.webview}
              allowsFullscreenVideo
              mediaPlaybackRequiresUserAction={false}
              javaScriptEnabled
              onMessage={handleWebMessage}
              nestedScrollEnabled={false}
              bounces={false}
              onLoadEnd={handlePlayerLoaded}
            />
          ) : (
            <View style={styles.videoFallback}>
              <Text style={styles.videoFallbackText}>
                {playUrlTried ? '视频解析失败，请检查登录状态或稍后重试' : '正在解析视频地址…'}
              </Text>
            </View>
          )}
          {coverVisible && video.cover ? (
            <Animated.Image
              source={{ uri: video.cover }}
              style={[styles.coverOverlay, { opacity: coverOpacity }]}
              resizeMode="cover"
            />
          ) : null}
        </View>
        {!isFullscreen && (
          <View style={styles.infoBlock}>
            <Text style={styles.title} numberOfLines={2}>
              {merged.title}
            </Text>
            <View style={styles.metaLine}>
              <Text style={styles.metaText}>{merged.upName}</Text>
              <Text style={styles.metaText}>{formatCount(merged.play)} 次观看</Text>
              <Text style={styles.metaText}>弹幕 {formatCount(merged.danmaku)}</Text>
            </View>
            <View style={styles.actionBar}>
              <Pressable style={[styles.btn, styles.btnPrimary]} android_ripple={{ color: 'rgba(0,0,0,0.1)' }}>
                <Text style={[styles.btnText, styles.btnTextPrimary]}>关注</Text>
              </Pressable>
              <Pressable style={styles.btn} android_ripple={{ color: 'rgba(255,255,255,0.08)' }}>
                <Text style={styles.btnText}>点赞</Text>
              </Pressable>
              <Pressable style={styles.btn} android_ripple={{ color: 'rgba(255,255,255,0.08)' }}>
                <Text style={styles.btnText}>转发</Text>
              </Pressable>
              <Pressable style={styles.btn} android_ripple={{ color: 'rgba(255,255,255,0.08)' }}>
                <Text style={styles.btnText}>稍后再看</Text>
              </Pressable>
            </View>
            <View style={styles.infoActionsRow}>
              {merged.desc ? (
                <Pressable style={styles.infoActionButton} onPress={() => setInfoVisible(true)}>
                  <Text style={styles.infoActionText}>简介</Text>
                </Pressable>
              ) : null}
              <Pressable style={styles.infoActionButton} onPress={() => setCommentsVisible(true)}>
                <Text style={styles.infoActionText}>评论</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
      {!isFullscreen && (
        <ScrollView style={[styles.sidebar, isNarrow && styles.sidebarNarrow]} contentContainerStyle={styles.sidebarContent}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>接下来播放</Text>
            <Text style={styles.sectionSubtitle}>自动播放</Text>
          </View>
          {upNext.map((item) => (
            <Pressable
              key={item.bvid}
              style={styles.videoItem}
              android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
              onPress={() => handleSelectUpNext(item)}
            >
              <View style={styles.thumbBox}>
                <Image source={{ uri: item.cover }} style={styles.thumbImage} />
              </View>
              <View style={styles.itemInfo}>
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.itemMeta} numberOfLines={1}>
                  {item.upName}
                </Text>
                <Text style={styles.itemMeta}>{formatCount(item.play)} 次观看</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Modal
        visible={infoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>简介</Text>
            {merged.desc ? (
              <ScrollView style={styles.modalScroll}>
                <Text style={styles.modalText}>{merged.desc}</Text>
              </ScrollView>
            ) : (
              <Text style={styles.modalText}>暂无简介</Text>
            )}
            <Pressable style={styles.modalCloseButton} onPress={() => setInfoVisible(false)}>
              <Text style={styles.modalCloseText}>关闭</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        visible={commentsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCommentsVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>评论</Text>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalText}>评论模块暂未接入 B 站 API，后续可以展示真实评论列表。</Text>
            </ScrollView>
            <Pressable style={styles.modalCloseButton} onPress={() => setCommentsVisible(false)}>
              <Text style={styles.modalCloseText}>关闭</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function formatCount(value: number): string {
  if (value >= 100000000) return (value / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
  if (value >= 10000) return (value / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  return String(value ?? 0);
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  rootNarrow: {
    flexDirection: 'column',
  },
  mainStage: {
    flex: 0,
    width: '75%',
    paddingLeft: 0,
    paddingRight: 16,
    paddingTop: 0,
  },
  mainStageNarrow: {
    paddingHorizontal: 0,
  },
  mainStageFullscreen: {
    width: '100%',
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
  },
  mainStageContent: {
    paddingBottom: 40,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
    marginBottom: 16,
  },
  videoFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  videoFallbackText: {
    fontSize: 14,
    color: '#fff',
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  webview: {
    flex: 1,
  },
  infoBlock: {
    width: '100%',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  metaText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginRight: 12,
  },
  actionBar: {
    flexDirection: 'row',
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingBottom: 16,
    columnGap: 12,
    rowGap: 12,
    flexWrap: 'wrap',
  },
  btn: {
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 4,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnPrimary: {
    backgroundColor: colors.textPrimary,
  },
  btnText: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  btnTextPrimary: {
    color: colors.background,
  },
  descText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  infoActionsRow: {
    flexDirection: 'row',
    columnGap: 12,
    marginTop: 20,
  },
  infoActionButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  infoActionText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  sidebar: {
    flex: 0,
    width: '25%',
    borderLeftWidth: 1,
    borderLeftColor: colors.borderSoft,
    backgroundColor: '#050608',
  },
  sidebarNarrow: {
    width: '100%',
  },
  sidebarContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  videoItem: {
    flexDirection: 'row',
    columnGap: 12,
    marginBottom: 12,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 6,
  },
  thumbBox: {
    width: 120,
    aspectRatio: 16 / 9,
    backgroundColor: '#222',
    borderRadius: 2,
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '60%',
    maxHeight: '70%',
    borderRadius: 16,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  modalScroll: {
    maxHeight: '60%',
  },
  modalText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  modalCloseButton: {
    alignSelf: 'flex-end',
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.textPrimary,
  },
  modalCloseText: {
    fontSize: 14,
    color: colors.background,
  },
});

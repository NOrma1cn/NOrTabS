import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

interface LiveFocusPlayerProps {
  playUrl: string | null;
  qualities?: Array<{ qn: number; desc: string }>;
  currentQuality?: number;
  onLog?: (payload: any) => void;
  onSelectQuality?: (qn: number) => void;
}

export const LiveFocusPlayer = React.forwardRef<WebView, LiveFocusPlayerProps>(
  ({ playUrl, qualities, currentQuality, onLog, onSelectQuality }, ref) => {
  const innerRef = useRef<WebView>(null);
  const didInjectRef = useRef(false);
  const pendingUrlRef = useRef<string>('');
  const pendingQualityRef = useRef<{ qualities: Array<{ qn: number; desc: string }>; currentQuality?: number } | null>(null);

  useEffect(() => {
    console.log('[LIVE_FOCUS_PLAYER] mount', { hasUrl: !!String(playUrl || '').trim() });
    return () => {
      console.log('[LIVE_FOCUS_PLAYER] unmount');
    };
  }, []);

  useEffect(() => {
    const url = String(playUrl || '').trim();
    pendingUrlRef.current = url;
    if (!innerRef.current) return;
    if (!didInjectRef.current) return;
    innerRef.current.postMessage(
      JSON.stringify({
        type: 'set_url',
        url,
      })
    );
  }, [playUrl]);

  useEffect(() => {
    const qList = Array.isArray(qualities) ? qualities : [];
    pendingQualityRef.current = { qualities: qList, currentQuality };
    if (!innerRef.current) return;
    if (!didInjectRef.current) return;
    try {
      innerRef.current.postMessage(
        JSON.stringify({
          type: 'set_quality',
          qualities: qList,
          currentQuality,
        })
      );
    } catch {}
  }, [qualities, currentQuality]);

  const minimalHtml = useMemo(() => {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Live Player</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html, body {
      width: 100%;
      height: 100%;
    }
    body {
      background-color: #0e0e10;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #efeff1;
      margin: 0;
      padding: 0;
      overflow: hidden;
    }
    .player-wrapper {
      position: relative;
      width: 100vw;
      height: 100vh;
      background: #000;
      overflow: hidden;
    }
    #___live_video {
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
      height: 100%;
      background: #000;
      object-fit: contain;
    }
    .ui-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: rgba(0,0,0,0);
      transition: opacity 0.3s ease;
      opacity: 1;
    }
    .ui-overlay.hidden { opacity: 0; pointer-events: none; }
    .top-bar {
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: linear-gradient(to bottom, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 100%);
    }
    .streamer-info { display: flex; align-items: center; gap: 10px; }
    .avatar { width: 32px; height: 32px; border-radius: 50%; background-color: #9146FF; border: 2px solid #9146FF; overflow: hidden; }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .info-text { display: flex; flex-direction: column; }
    .streamer-name { font-weight: 700; font-size: 14px; text-shadow: 0 1px 2px rgba(0,0,0,0.8); }
    .stream-category { font-size: 11px; color: #adadb8; text-shadow: 0 1px 2px rgba(0,0,0,0.8); }
    .live-badges { display: flex; align-items: center; gap: 8px; }
    .badge-live { background-color: #eb0400; color: white; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; letter-spacing: 0.5px; }
    .viewer-count { display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; background: rgba(0,0,0,0.4); padding: 2px 6px; border-radius: 4px; }
    .viewer-dot { width: 6px; height: 6px; background-color: #eb0400; border-radius: 50%; }
    .center-area { flex: 1; display: flex; justify-content: center; align-items: center; }
    .big-play-btn { display: none; width: 60px; height: 60px; background: rgba(0,0,0,0.6); border-radius: 50%; justify-content: center; align-items: center; backdrop-filter: blur(4px); }
    .bottom-bar {
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: linear-gradient(to top, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0) 100%);
    }
    .left-controls, .right-controls { display: flex; align-items: center; gap: 20px; }
    .control-btn {
      background: none;
      border: none;
      color: #efeff1;
      cursor: pointer;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.1s, color 0.2s;
    }
    .control-btn:active { transform: scale(0.9); }
    .control-btn:hover { color: #9146FF; }
    .control-btn svg { width: 24px; height: 24px; fill: currentColor; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.5)); }
    .settings-badge { background: #9146FF; color: white; font-size: 10px; padding: 2px 4px; border-radius: 2px; position: absolute; top: -5px; right: -5px; }
    .quality-menu {
      position: absolute;
      right: 12px;
      bottom: 64px;
      background: rgba(20,20,22,0.96);
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 10px;
      padding: 8px;
      min-width: 160px;
      max-height: 40vh;
      overflow: auto;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
      display: none;
      z-index: 20;
    }
    .quality-menu.show { display: block; }
    .quality-item {
      width: 100%;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.10);
      color: #efeff1;
      border-radius: 8px;
      padding: 10px 10px;
      font-size: 13px;
      font-weight: 700;
      text-align: left;
      margin: 6px 0;
    }
    .quality-item.active {
      background: rgba(145,70,255,0.22);
      border-color: rgba(145,70,255,0.55);
    }
    #___live_hint {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%,-50%);
      padding: 8px 14px;
      border-radius: 999px;
      background: rgba(0,0,0,0.65);
      color: rgba(255,255,255,0.92);
      font-family: system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
      font-size: 12px;
      font-weight: 600;
      border: 1px solid rgba(255,255,255,0.12);
      max-width: 80vw;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: none;
      z-index: 10;
    }
    @media (orientation: portrait) {
      .player-wrapper { width: 100vw; height: 100vh; }
    }
  </style>
</head>
<body>
  <div class="player-wrapper" id="player">
    <video id="___live_video" playsinline webkit-playsinline></video>
    <div id="___live_hint"></div>
    <div class="ui-overlay" id="uiOverlay">
      <div class="top-bar">
        <div class="streamer-info">
          <div class="avatar">
            <img src="https://ui-avatars.com/api/?name=Live&background=9146FF&color=fff" alt="Avatar">
          </div>
          <div class="info-text">
            <span class="streamer-name">直播</span>
            <span class="stream-category">Bilibili Live</span>
          </div>
        </div>
        <div class="live-badges">
          <div class="viewer-count"><div class="viewer-dot"></div><span id="viewerCount">LIVE</span></div>
          <div class="badge-live">LIVE</div>
        </div>
      </div>

      <div class="center-area">
        <div class="big-play-btn" id="bigPlayBtn">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="white"><path d="M8 5v14l11-7z"/></svg>
        </div>
      </div>

      <div class="bottom-bar">
        <div class="left-controls">
          <button class="control-btn" id="playBtn">
            <svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
          </button>
          <button class="control-btn" id="muteBtn">
            <svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
          </button>
        </div>

        <div class="right-controls">
          <button class="control-btn" style="position: relative;" id="settingsBtn">
            <svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L5.09 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>
            <span class="settings-badge" id="qualityBadge">AUTO</span>
          </button>
          <button class="control-btn" id="fullscreenBtn">
            <svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
          </button>
        </div>
      </div>
      <div class="quality-menu" id="qualityMenu"></div>
    </div>
  </div>
</body>
</html>`;
  }, []);

  const injectedBefore = useMemo(() => {
    return `
      (function(){
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'boot_pre', ts: Date.now() }));
          }
        } catch(e) {}
      })();
      true;
    `;
  }, []);

  const injected = useMemo(() => {
    const url = String(playUrl || '').trim().replace(/\\/g, '\\\\').replace(/`/g, '\\`');
    // 关键：WebView 先加载 live.bilibili.com 形成正确的 origin/referer；
    // 再在该 origin 下动态加载 flv.js 并拉取 flv。
    return `
      (function(){
        function post(level, message, extra) {
          try {
            var payload = { type: 'log', level: level, message: String(message || ''), extra: extra || null, ts: Date.now() };
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify(payload));
            }

          } catch(e) {}
        }

        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'boot', ts: Date.now(), href: String(location && location.href ? location.href : '') }));
          }
        } catch(e) {}

        try {
          window.addEventListener('error', function(ev){
            try {
              var msg = ev && (ev.message || (ev.error && ev.error.message)) ? (ev.message || (ev.error && ev.error.message)) : 'window.error';
              post('error', '[window.onerror] ' + String(msg), {
                filename: ev && ev.filename,
                lineno: ev && ev.lineno,
                colno: ev && ev.colno,
              });
            } catch(e) {}
          });
          window.addEventListener('unhandledrejection', function(ev){
            try {
              var r = ev && ev.reason;
              var msg2 = r && (r.message || r.toString) ? (r.message || String(r)) : 'unhandledrejection';
              post('error', '[unhandledrejection] ' + String(msg2));
            } catch(e) {}
          });
        } catch(e) {}

        (function hijackConsole() {
          try {
            var rawLog = console.log;
            var rawWarn = console.warn;
            var rawErr = console.error;
            console.log = function() { try { post('log', Array.prototype.join.call(arguments, ' ')); } catch(e) {} try { rawLog.apply(console, arguments); } catch(e) {} };
            console.warn = function() { try { post('warn', Array.prototype.join.call(arguments, ' ')); } catch(e) {} try { rawWarn.apply(console, arguments); } catch(e) {} };
            console.error = function() { try { post('error', Array.prototype.join.call(arguments, ' ')); } catch(e) {} try { rawErr.apply(console, arguments); } catch(e) {} };
          } catch(e) {}
        })();

        function loadHlsJs(cb){
          try {
            if (window.Hls) return cb();
          } catch(e) {}
          var s = document.getElementById('___hlsjs');
          if (s) {
            s.addEventListener('load', cb);
            return;
          }
          s = document.createElement('script');
          s.id = '___hlsjs';
          s.src = 'https://cdn.jsdelivr.net/npm/hls.js@latest';
          s.onload = cb;
          s.onerror = function(){ console.error('[LIVE_WEB] hls.js load failed'); };
          document.head.appendChild(s);
        }

        try {
          document.documentElement.style.background = '#000';
          document.body.style.background = '#000';
          document.body.style.margin = '0';
          document.body.style.overflow = 'hidden';
        } catch(e) {}

        function ensureRoot(){
          var root = document.getElementById('player');
          if (root) return root;
          root = document.getElementById('___live_root');
          if (!root) {
            root = document.createElement('div');
            root.id = '___live_root';
            root.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:#000;';
            document.body.appendChild(root);
          }
          return root;
        }

        function ensureUI(){
          var root = ensureRoot();
          var video = document.getElementById('___live_video');
          if (!video) {
            video = document.createElement('video');
            video.id = '___live_video';
            root.appendChild(video);
          }

          try {
            video.setAttribute('playsinline','');
            video.setAttribute('webkit-playsinline','');
            video.setAttribute('autoplay','');
            video.setAttribute('muted','');
            video.muted = true;
            video.autoplay = true;
            video.controls = false;
          } catch(e) {}

          var hint = document.getElementById('___live_hint');
          if (!hint) {
            hint = document.createElement('div');
            hint.id = '___live_hint';
            root.appendChild(hint);
          }

          try {
            if (!window.__LIVE_UI_BOUND__) {
              window.__LIVE_UI_BOUND__ = true;
              var wrapper = document.getElementById('player') || root;
              var uiOverlay = document.getElementById('uiOverlay');
              var playBtn = document.getElementById('playBtn');
              var bigPlayBtn = document.getElementById('bigPlayBtn');
              var muteBtn = document.getElementById('muteBtn');
              var fullscreenBtn = document.getElementById('fullscreenBtn');
              var settingsBtn = document.getElementById('settingsBtn');
              var qualityBadge = document.getElementById('qualityBadge');
              var qualityMenu = document.getElementById('qualityMenu');

              var currentQn = null;
              var qualityList = [];

              var hideTimeout = null;
              function showUI(){ try { uiOverlay && uiOverlay.classList.remove('hidden'); } catch(e) {} resetTimer(); }
              function hideUI(){ try { uiOverlay && uiOverlay.classList.add('hidden'); } catch(e) {} }
              function resetTimer(){
                try { if (hideTimeout) clearTimeout(hideTimeout); } catch(e) {}
                hideTimeout = setTimeout(hideUI, 4000);
              }

              function updateQualityUI(){
                try {
                  if (qualityBadge) {
                    var label = 'AUTO';
                    if (qualityList && qualityList.length && currentQn) {
                      var found = null;
                      for (var i = 0; i < qualityList.length; i++) {
                        if (Number(qualityList[i].qn) === Number(currentQn)) { found = qualityList[i]; break; }
                      }
                      label = found && found.desc ? String(found.desc) : String(currentQn);
                    }
                    qualityBadge.textContent = label;
                  }
                } catch(e) {}

                try {
                  if (!qualityMenu) return;
                  qualityMenu.innerHTML = '';
                  for (var j = 0; j < qualityList.length; j++) {
                    (function(it){
                      var btn = document.createElement('button');
                      btn.className = 'quality-item' + (Number(it.qn) === Number(currentQn) ? ' active' : '');
                      btn.textContent = String(it.desc || it.qn);
                      btn.addEventListener('click', function(ev){
                        try { ev.stopPropagation(); } catch(x){}
                        try {
                          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select_qn', qn: Number(it.qn) }));
                          }
                        } catch(e) {}
                        try { qualityMenu.classList.remove('show'); } catch(e2) {}
                        resetTimer();
                      });
                      qualityMenu.appendChild(btn);
                    })(qualityList[j]);
                  }
                } catch(e) {}
              }

              window.__LIVE_SET_QUALITY__ = function(payload){
                try {
                  var list = payload && payload.qualities && payload.qualities.length ? payload.qualities : [];
                  qualityList = list;
                  var cq = payload ? Number(payload.currentQuality) : NaN;
                  if (isFinite(cq) && cq > 0) currentQn = cq;
                  updateQualityUI();
                } catch(e) {}
              };

              function setPlayIcon(isPlaying){
                try {
                  var svg = playBtn ? playBtn.querySelector('path') : null;
                  if (!svg) return;
                  svg.setAttribute('d', isPlaying ? 'M6 19h4V5H6v14zm8-14v14h4V5h-4z' : 'M8 5v14l11-7z');
                } catch(e) {}
                try {
                  if (bigPlayBtn) bigPlayBtn.style.display = isPlaying ? 'none' : 'flex';
                } catch(e) {}
              }

              function togglePlay(){
                try {
                  if (video.paused) {
                    var p = video.play();
                    if (p && p.catch) p.catch(function(e){});
                  } else {
                    video.pause();
                  }
                } catch(e) {}
                try { setPlayIcon(!video.paused); } catch(e) {}
              }

              if (wrapper) {
                wrapper.addEventListener('click', function(){
                  try {
                    if (uiOverlay && uiOverlay.classList.contains('hidden')) showUI();
                    else hideUI();
                  } catch(e) {}
                });
              }
              if (playBtn) {
                playBtn.addEventListener('click', function(e){ try{ e.stopPropagation(); } catch(x){} togglePlay(); resetTimer(); });
              }
              if (bigPlayBtn) {
                bigPlayBtn.addEventListener('click', function(e){ try{ e.stopPropagation(); } catch(x){} togglePlay(); resetTimer(); });
              }
              if (muteBtn) {
                muteBtn.addEventListener('click', function(e){
                  try { e.stopPropagation(); } catch(x){}
                  try { video.muted = !video.muted; } catch(err) {}
                  resetTimer();
                });
              }
              if (fullscreenBtn) {
                fullscreenBtn.addEventListener('click', function(e){
                  try { e.stopPropagation(); } catch(x){}
                  try {
                    if (!document.fullscreenElement && wrapper.requestFullscreen) wrapper.requestFullscreen();
                    else if (document.exitFullscreen) document.exitFullscreen();
                  } catch(err) {}
                  resetTimer();
                });
              }

              if (settingsBtn) {
                settingsBtn.addEventListener('click', function(e){
                  try { e.stopPropagation(); } catch(x){}
                  try {
                    if (!qualityMenu) return;
                    if (qualityMenu.classList.contains('show')) qualityMenu.classList.remove('show');
                    else qualityMenu.classList.add('show');
                  } catch(err) {}
                  resetTimer();
                });
              }

              video.addEventListener('play', function(){ setPlayIcon(true); });
              video.addEventListener('pause', function(){ setPlayIcon(false); });
              setPlayIcon(!video.paused);
              showUI();
            }
          } catch(e) {}

          try {
            if (!window.__LIVE_VIDEO_LOG_BOUND__) {
              window.__LIVE_VIDEO_LOG_BOUND__ = true;
              video.addEventListener('error', function(){
                try {
                  var e = video.error;
                  console.error('[LIVE_WEB][video][error]', e ? (e.code + ':' + e.message) : 'unknown');
                } catch(err) {
                  console.error('[LIVE_WEB][video][error]', 'unknown');
                }
              });
              video.addEventListener('loadedmetadata', function(){ console.log('[LIVE_WEB][video] loadedmetadata'); });
              video.addEventListener('canplay', function(){ console.log('[LIVE_WEB][video] canplay'); });
              video.addEventListener('playing', function(){ console.log('[LIVE_WEB][video] playing'); });
              video.addEventListener('stalled', function(){ console.warn('[LIVE_WEB][video] stalled'); });
              video.addEventListener('waiting', function(){ console.warn('[LIVE_WEB][video] waiting'); });
            }
          } catch(e) {}
        }

        function showHint(t){
          try {
            var hint = document.getElementById('___live_hint');
            if (!hint) return;
            hint.textContent = String(t || '');
            hint.style.display = 'block';
          } catch(e) {}
        }

        function hideHint(){
          try {
            var hint = document.getElementById('___live_hint');
            if (!hint) return;
            hint.style.display = 'none';
          } catch(e) {}
        }

        function loadFlvJs(cb){
          try {
            if (window.flvjs && window.flvjs.isSupported) return cb();
          } catch(e) {}
          var s = document.getElementById('___flvjs');
          if (s) {
            s.addEventListener('load', cb);
            return;
          }
          s = document.createElement('script');
          s.id = '___flvjs';
          s.src = 'https://cdn.jsdelivr.net/npm/flv.js@latest';
          s.onload = cb;
          s.onerror = function(){ console.error('[LIVE_WEB] flv.js load failed'); };
          document.head.appendChild(s);
        }

        function cleanup(){
          try {
            if (window.__LIVE_FLV_PLAYER__) {
              try { window.__LIVE_FLV_PLAYER__.pause && window.__LIVE_FLV_PLAYER__.pause(); } catch(e) {}
              try { window.__LIVE_FLV_PLAYER__.unload && window.__LIVE_FLV_PLAYER__.unload(); } catch(e) {}
              try { window.__LIVE_FLV_PLAYER__.detachMediaElement && window.__LIVE_FLV_PLAYER__.detachMediaElement(); } catch(e) {}
              try { window.__LIVE_FLV_PLAYER__.destroy && window.__LIVE_FLV_PLAYER__.destroy(); } catch(e) {}
            }
          } catch(e) {}
          window.__LIVE_FLV_PLAYER__ = null;

          try {
            if (window.__LIVE_HLS__) {
              try { window.__LIVE_HLS__.destroy && window.__LIVE_HLS__.destroy(); } catch(e) {}
            }
          } catch(e) {}
          window.__LIVE_HLS__ = null;
        }

        function play(nextUrl, force){
          var u = String(nextUrl || '').trim();
          var f = !!force;
          try {
            if (!f && window.__LIVE_LAST_URL__ && String(window.__LIVE_LAST_URL__) === u) {
              return;
            }
          } catch(e) {}
          cleanup();
          ensureUI();
          var video = document.getElementById('___live_video');
          if (!video) return;
          if (!u) {
            showHint('暂无直播流');
            return;
          }

          try { window.__LIVE_LAST_URL__ = u; } catch(e) {}

          hideHint();
          console.log('[LIVE_WEB] origin', location.origin);
          console.log('[LIVE_WEB] play', u.slice(0, 160));

          var low = (u || '').toLowerCase();
          if (low.indexOf('.m3u8') !== -1) {
            try {
              fetch(u, { method: 'GET', mode: 'cors' })
                .then(function(r){
                  console.log('[LIVE_WEB][hls][probe]', 'ok=' + r.ok, 'status=' + r.status, 'type=' + r.type);
                  return null;
                })
                .catch(function(err){
                  console.error('[LIVE_WEB][hls][probe][error]', String(err && err.message ? err.message : err));
                });
            } catch(e) {}

            loadHlsJs(function(){
              try {
                if (!window.Hls) {
                  showHint('hls.js 加载失败');
                  return;
                }
                if (video.canPlayType && video.canPlayType('application/vnd.apple.mpegurl')) {
                  video.src = u;
                  var p2 = video.play();
                  if (p2 && p2.catch) p2.catch(function(e){ console.warn('[LIVE_WEB] play() rejected', String(e && e.message ? e.message : e)); });
                  return;
                }
                if (!window.Hls.isSupported || !window.Hls.isSupported()) {
                  showHint('HLS 不支持');
                  return;
                }
                var hls = new window.Hls({
                  enableWorker: true,
                  lowLatencyMode: true,
                  backBufferLength: 30,
                });
                window.__LIVE_HLS__ = hls;
                hls.on(window.Hls.Events.ERROR, function(event, data){
                  try {
                    console.error('[LIVE_WEB][hls][ERROR]',
                      'fatal=' + (data && data.fatal),
                      'type=' + (data && data.type),
                      'details=' + (data && data.details),
                      'code=' + (data && data.response && data.response.code),
                      'text=' + (data && data.response && data.response.text)
                    );
                  } catch(e) {}
                });
                hls.loadSource(u);
                hls.attachMedia(video);
                hls.on(window.Hls.Events.MANIFEST_PARSED, function(){
                  var p3 = video.play();
                  if (p3 && p3.catch) p3.catch(function(e){ console.warn('[LIVE_WEB] play() rejected', String(e && e.message ? e.message : e)); });
                });
              } catch(e) {
                console.error('[LIVE_WEB] hls exception', String(e && e.message ? e.message : e));
                showHint('播放失败');
              }
            });
            return;
          }

          loadFlvJs(function(){
            try {
              console.log('[LIVE_WEB] flvjs', { supported: !!(window.flvjs && window.flvjs.isSupported && window.flvjs.isSupported()) });
              if (!window.flvjs || !window.flvjs.isSupported || !window.flvjs.isSupported()) {
                showHint('flv.js 不支持');
                return;
              }
              var player = window.flvjs.createPlayer({ type: 'flv', url: u, isLive: true, cors: true }, {
                enableStashBuffer: false,
                stashInitialSize: 128,
                lazyLoad: false,
                autoCleanupSourceBuffer: true,
                autoCleanupMaxBackwardDuration: 30,
                autoCleanupMinBackwardDuration: 15,
              });
              window.__LIVE_FLV_PLAYER__ = player;
              try {
                player.on(window.flvjs.Events.ERROR, function(t, d){ console.error('[LIVE_WEB][flvjs][ERROR]', t, d); });
              } catch(e) {}
              player.attachMediaElement(video);
              player.load();
              var p = player.play();
              if (p && p.catch) p.catch(function(e){ console.warn('[LIVE_WEB] play() rejected', String(e && e.message ? e.message : e)); });
            } catch(e) {
              console.error('[LIVE_WEB] createPlayer exception', String(e && e.message ? e.message : e));
              showHint('播放失败');
            }
          });
        }

        window.__LIVE_SET_URL__ = play;
        play(\`${url}\`);

        document.addEventListener('message', function(ev) {
          try {
            var data = JSON.parse(ev.data);
            if (data && data.type === 'set_url') play(data.url, data.force);
            if (data && data.type === 'set_quality') {
              try { window.__LIVE_SET_QUALITY__ && window.__LIVE_SET_QUALITY__(data); } catch(e) {}
            }
          } catch(e) {}
        });
        window.addEventListener('message', function(ev) {
          try {
            var data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
            if (data && data.type === 'set_url') play(data.url, data.force);
            if (data && data.type === 'set_quality') {
              try { window.__LIVE_SET_QUALITY__ && window.__LIVE_SET_QUALITY__(data); } catch(e) {}
            }
          } catch(e) {}
        });
      })();
      true;
    `;
  }, [playUrl]);

  return (
    <View style={styles.root}>
      <WebView
        ref={(node) => {
          innerRef.current = node;
          if (typeof ref === 'function') ref(node as any);
          else if (ref && typeof ref === 'object') (ref as any).current = node;
        }}
        originWhitelist={['*']}
        source={{ html: minimalHtml, baseUrl: 'https://live.bilibili.com/' }}
        injectedJavaScriptBeforeContentLoaded={injectedBefore}
        injectedJavaScript={'true;'}
        style={styles.web}
        userAgent="Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mixedContentMode="always"
        allowsFullscreenVideo
        onLoadStart={() => {
          console.log('[LIVE_WEBVIEW] onLoadStart');
          didInjectRef.current = false;
        }}
        onLoadProgress={(ev) => {
          const p = (ev as any)?.nativeEvent?.progress;
          if (typeof p === 'number') console.log('[LIVE_WEBVIEW] onLoadProgress', p);
        }}
        onLoad={() => {
          console.log('[LIVE_WEBVIEW] onLoad');
        }}
        onMessage={(ev) => {
          const data = ev?.nativeEvent?.data;
          if (!data) return;
          try {
            const parsed = JSON.parse(data);
            if (parsed?.type === 'log') {
              const level = String(parsed?.level || 'log');
              const msg = String(parsed?.message || '');
              if (level === 'error') console.log('[LIVE_WEB][error]', msg);
              else if (level === 'warn') console.log('[LIVE_WEB][warn]', msg);
              else console.log('[LIVE_WEB]', msg);
            } else {
              console.log('[LIVE_WEB][msg]', parsed);
            }
            onLog?.(parsed);

            if (parsed?.type === 'select_qn') {
              const qn = Number(parsed?.qn);
              if (Number.isFinite(qn) && qn > 0) onSelectQuality?.(qn);
            }
          } catch {
            console.log('[LIVE_WEB][raw]', data);
          }
        }}
        onLoadEnd={() => {
          console.log('[LIVE_WEBVIEW] onLoadEnd');
          try {
            if (!didInjectRef.current) {
              didInjectRef.current = true;
              const wrapped = `(function(){\n` +
                `  try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'inject_start',ts:Date.now()}));}catch(e){}\n` +
                `  try{\n` +
                `    var __code__ = ${JSON.stringify(injected)};\n` +
                `    eval(__code__);\n` +
                `    try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'inject_ok',ts:Date.now()}));}catch(e){}\n` +
                `  }catch(e){\n` +
                `    try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'inject_error',ts:Date.now(),message:String(e&&e.message?e.message:e)}));}catch(e2){}\n` +
                `  }\n` +
                `})();\ntrue;`;
              innerRef.current?.injectJavaScript(wrapped);
            }

            innerRef.current?.injectJavaScript(
              `try{window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:'rn_inject_test',ts:Date.now()}));}catch(e){} true;`
            );

            const url = String(pendingUrlRef.current || '').trim();
            if (url) {
              innerRef.current?.postMessage(JSON.stringify({ type: 'set_url', url, force: true }));
            }

            const q = pendingQualityRef.current;
            if (q && Array.isArray(q.qualities)) {
              innerRef.current?.postMessage(
                JSON.stringify({
                  type: 'set_quality',
                  qualities: q.qualities,
                  currentQuality: q.currentQuality,
                })
              );
            }
          } catch {}
        }}
        onError={(ev) => {
          console.log('[LIVE_WEBVIEW][onError]', ev?.nativeEvent);
        }}
        onHttpError={(ev) => {
          console.log('[LIVE_WEBVIEW][onHttpError]', ev?.nativeEvent);
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  web: {
    flex: 1,
    backgroundColor: '#000',
  },
});

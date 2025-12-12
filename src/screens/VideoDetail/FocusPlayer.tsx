import React, { useMemo, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { getDanmakuEngineCode } from './PlayerDanmaku';

interface DanmakuItem {
  time: number;
  text: string;
  color: string;
  mode: number;
  size: number;
}

interface FocusPlayerProps {
  playUrl: string | null;
  danmakus: DanmakuItem[];
  showDanmaku: boolean;
  onReady: () => void;
  onMessage: (data: any) => void;
  onLoadEnd: () => void;
  refererBvid?: string;
}

export const FocusPlayer = React.forwardRef<WebView, FocusPlayerProps>(
  ({ playUrl, danmakus, showDanmaku, onReady, onMessage, onLoadEnd, refererBvid }, ref) => {
    const playerHtml = useMemo(() => {
      if (!playUrl) return null;
      const escapedUrl = playUrl.replace(/"/g, '&quot;');
      const danmakuCode = getDanmakuEngineCode();

      return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <meta name="referrer" content="origin" />
    <script src="https://cdn.jsdelivr.net/npm/flv.js@latest"></script>
    <script src="https://cdn.jsdelivr.net/npm/dashjs@latest/dist/dash.all.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/pixi.js@7.x/dist/browser/pixi.min.js"></script>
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

      .danmaku-layer {
        position: absolute;
        inset: 0;
        pointer-events: none;
        overflow: hidden;
        z-index: 30;
      }

      .danmaku-layer canvas {
        width: 100%;
        height: 100%;
        display: block;
      }

      .danmaku-item {
        position: absolute;
        white-space: nowrap;
        color: #fff;
        font-weight: 600;
        text-shadow: 1px 1px 2px rgba(0,0,0,0.7);
        animation: fly linear forwards;
        will-change: transform;
        left: 100%;
        z-index: 99;
      }

      @keyframes fly {
        from { transform: translateX(0); }
        to { transform: translateX(-220%); }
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

      .loading-spinner {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 44px;
        height: 44px;
        border: 4px solid rgba(255,255,255,0.2);
        border-top-color: #fff;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
        z-index: 60;
      }
      .loading-spinner.hidden { display: none; }
      @keyframes spin { to { transform: translate(-50%, -50%) rotate(360deg); } }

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

      .right-tools { display: flex; align-items: center; gap: 12px; }
      /* icon-only button for quality */
      .btn-icon-sm { width: 40px; height: 40px; border-radius: 8px; }

      /* Dynamic Island (quality) */
      .quality-island-wrapper { position: absolute; inset: 0; z-index: 200; pointer-events: none; }
      .quality-island-wrapper.open { pointer-events: auto; }
      .quality-island-backdrop { position: absolute; inset: 0; }
      .quality-island-box {
        position: absolute;
        top: 56px; right: 24px; transform: translateY(8px) scale(0.98);
        width: 320px; max-height: 70vh; border-radius: 16px;
        background: rgba(20,20,20,0.85);
        -webkit-backdrop-filter: blur(24px);
        backdrop-filter: blur(24px);
        border: 1px solid rgba(255,255,255,0.1);
        box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        opacity: 0;
        transition: opacity .25s cubic-bezier(0.25,0.8,0.25,1), transform .25s cubic-bezier(0.25,0.8,0.25,1);
        pointer-events: auto;
        overflow: hidden;
      }
      .quality-island-wrapper.open .quality-island-box { opacity: 1; transform: translateY(0) scale(1); }

      .island-content { width: 100%; height: 100%; padding: 20px; display: flex; flex-direction: column; }
      .quality-list { flex: 1; display: flex; flex-direction: column; gap: 2px; overflow-y: auto; }
      .quality-list::-webkit-scrollbar { display: none; }
      .dm-settings { border-top: 1px solid rgba(255,255,255,0.08); padding-top: 10px; margin-top: 8px; display: flex; flex-direction: column; gap: 8px; }
      .dm-row { display: flex; flex-direction: column; gap: 4px; }
      .dm-row-header { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #ccc; }
      .dm-label { font-size: 12px; color: #eee; }
      .dm-value { font-size: 11px; color: #aaa; }
      .dm-slider { width: 100%; }
      .dm-toggle-row { margin-top: 2px; }
      .dm-toggle-group { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
      .dm-toggle { border-radius: 999px; border: 1px solid rgba(255,255,255,0.25); padding: 2px 8px; background: transparent; color: #ddd; font-size: 11px; cursor: pointer; }
      .dm-toggle.active { background: rgba(255,255,255,0.2); color: #fff; border-color: rgba(255,255,255,0.5); }
      .dm-header { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; }
      .dm-header-btn { background: transparent; color: #ddd; font-size: 12px; border: 1px solid rgba(255,255,255,0.25); padding: 6px 10px; border-radius: 8px; cursor: pointer; }
      .dm-settings.collapsed { display: none; }
      .q-item { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-radius: 8px; cursor: pointer; transition: .2s; color: #fff; }
      .q-item:hover { background: rgba(255,255,255,0.1); }
      .q-item:active { background: rgba(255,255,255,0.15); transform: scale(0.99); }
      .q-item.active { background: rgba(255,255,255,0.1); }
      .q-name { font-size: 15px; font-weight: 400; display: flex; align-items: center; gap: 8px; }
      .q-check { opacity: 0; color: #00AEEC; font-size: 14px; }
      .q-item.active .q-check { opacity: 1; }
      .tag { font-size: 10px; padding: 1px 5px; border-radius: 4px; font-weight: 600; }
      .tag-vip { background: rgba(251, 114, 153, 0.2); color: #FB7299; border: 1px solid rgba(251, 114, 153, 0.3); }
      .tag-hq { background: rgba(0, 174, 236, 0.2); color: #00AEEC; border: 1px solid rgba(0, 174, 236, 0.3); }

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

      /* ===== Twitch 风格 Chat UI ===== */
      :root {
        --twitch-bg: #18181b;
        --twitch-bg-alt: #0e0e10;
        --twitch-border: #2f2f35;
        --twitch-text: #efeff1;
        --twitch-purple: #9147ff;
        --twitch-purple-hover: #772ce8;
        --twitch-input-bg: #18181b;
        --twitch-input-border: #5a5a5e;
      }

      .chat-container {
        position: absolute;
        top: 6%;
        right: 2%;
        width: 320px;
        height: 60%;
        background-color: rgba(24, 24, 27, 0.96);
        border-radius: 8px;
        border: 1px solid var(--twitch-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 40;
        pointer-events: auto;
        display: none; /* 外部已有聊天面板，这里隐藏避免遮挡画面 */
      }

      .chat-header {
        height: 36px;
        border-bottom: 1px solid var(--twitch-border);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--twitch-text);
        font-weight: 600;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        flex-shrink: 0;
      }

      .chat-messages {
        flex-grow: 1;
        overflow-y: auto;
        padding: 8px 8px 0 8px;
        font-size: 12px;
        line-height: 18px;
        scrollbar-width: thin;
        scrollbar-color: #38383b transparent;
      }

      .chat-messages::-webkit-scrollbar {
        width: 6px;
      }
      .chat-messages::-webkit-scrollbar-thumb {
        background-color: #38383b;
        border-radius: 3px;
      }

      .message-line {
        margin-bottom: 4px;
        word-wrap: break-word;
        color: var(--twitch-text);
        animation: fadeIn 0.12s ease-out;
      }

      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      .badges {
        display: inline-flex;
        vertical-align: middle;
        margin-right: 4px;
        align-items: center;
      }
      .badge {
        width: 16px;
        height: 16px;
        border-radius: 2px;
        margin-right: 2px;
        background-size: contain;
        display: inline-block;
      }

      .badge-mod {
        background-color: #00ad03;
      }

      .badge-prime {
        background-color: #3b99ff;
      }

      .username {
        font-weight: 700;
        cursor: pointer;
      }

      .colon {
        color: var(--twitch-text);
        margin: 0 2px;
      }

      .chat-input-area {
        padding: 6px 8px 8px 8px;
        background-color: var(--twitch-bg);
        border-top: 1px solid var(--twitch-border);
        flex-shrink: 0;
      }

      .input-wrapper {
        background-color: var(--twitch-input-bg);
        border: 1px solid var(--twitch-input-border);
        border-radius: 4px;
        padding: 2px;
      }

      .input-wrapper:focus-within {
        border-color: var(--twitch-purple);
        background-color: #000;
      }

      .chat-textarea {
        width: 100%;
        max-height: 46px;
        min-height: 30px;
        background-color: transparent;
        color: var(--twitch-text);
        border: none;
        resize: none;
        outline: none;
        font-size: 12px;
        padding: 3px;
        line-height: 1.4;
      }

      .chat-textarea::placeholder {
        color: #adadb8;
      }

      .chat-controls {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        margin-top: 4px;
        column-gap: 6px;
      }

      .chat-btn {
        background-color: var(--twitch-purple);
        color: white;
        border: none;
        padding: 4px 8px;
        border-radius: 4px;
        font-weight: 600;
        font-size: 11px;
        cursor: pointer;
        transition: background 0.2s;
      }

      .chat-btn:hover {
        background-color: var(--twitch-purple-hover);
      }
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
          <div class="video-title">Bilibili Focus Player</div>
          <div class="right-tools">
            <button class="btn-rect btn-icon-sm" id="qualityIconBtn">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M10 3H3v7h7V3zm0 11H3v7h7v-7zm11-11h-7v7h7V3zm0 11h-7v7h7v-7z"/></svg>
            </button>
            <button class="btn-rect btn-icon-sm" id="fullscreenBtn">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M7 14h2v3h3v2H7v-5zm0-4h2V7h3V5H7v5zm9 7v-3h2v5h-5v-2h3zm-3-12v-2h5v5h-2V7h-3z"/></svg>
            </button>
          </div>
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

      <!-- In-player Dynamic Island for Quality -->
      <div class="quality-island-wrapper" id="qiWrap">
        <div class="quality-island-backdrop" id="qiBackdrop"></div>
        <div class="quality-island-box">
          <div class="island-content">
            <div class="quality-list" id="qiList"></div>
            <div class="dm-header">
              <div class="dm-label">弹幕设置</div>
              <button class="dm-header-btn" id="dmSettingsToggleBtn">展开</button>
            </div>
            <div class="dm-settings collapsed" id="dmSettings">
              <div class="dm-row">
                <div class="dm-row-header">
                  <span class="dm-label">弹幕透明度</span>
                  <span class="dm-value" id="dmOpacityLabel">100%</span>
                </div>
                <input type="range" min="30" max="100" value="100" id="dmOpacitySlider" class="dm-slider" />
              </div>
              <div class="dm-row">
                <div class="dm-row-header">
                  <span class="dm-label">弹幕密度</span>
                  <span class="dm-value" id="dmDensityLabel">默认</span>
                </div>
                <input type="range" min="0" max="60" value="0" id="dmDensitySlider" class="dm-slider" />
              </div>
              <div class="dm-row">
                <div class="dm-row-header">
                  <span class="dm-label">显示区域</span>
                  <span class="dm-value" id="dmAreaLabel">100%</span>
                </div>
                <input type="range" min="50" max="100" value="100" id="dmAreaSlider" class="dm-slider" />
              </div>
              <div class="dm-row dm-toggle-row">
                <div class="dm-row-header">
                  <span class="dm-label">屏蔽类型</span>
                  <span class="dm-value"></span>
                </div>
                <div class="dm-toggle-group">
                  <button class="dm-toggle" id="dmBlockScrollBtn">滚动</button>
                  <button class="dm-toggle" id="dmBlockTopBtn">顶部</button>
                  <button class="dm-toggle" id="dmBlockBottomBtn">底部</button>
                  <button class="dm-toggle" id="dmBlockColorBtn">彩色</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="mini-progress"><div class="mini-fill" id="miniFill"></div></div>
      <div class="danmaku-layer" id="danmakuLayer"></div>
      <div id="loadingSpinner" class="loading-spinner hidden"></div>

      <!-- 右上角 Twitch 风格聊天面板 -->
      <div class="chat-container">
        <div class="chat-header">弹幕聊天</div>
        <div class="chat-messages" id="chatMessages">
          <div class="message-line">
            <span class="text" style="color:#adadb8;">欢迎来到聊天室，弹幕将以聊天形式展示</span>
          </div>
        </div>
        <div class="chat-input-area">
          <div class="input-wrapper">
            <textarea id="chatInput" class="chat-textarea" placeholder="发送消息（本地）..."></textarea>
          </div>
          <div class="chat-controls">
            <button class="chat-btn" id="chatSendBtn">发送</button>
          </div>
        </div>
      </div>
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
        var qualityIconBtn = document.getElementById('qualityIconBtn');
        var qiWrap = document.getElementById('qiWrap');
        var qiBackdrop = document.getElementById('qiBackdrop');
        var qiList = document.getElementById('qiList');
        var currentQualityLabel = 'HD';
        var qualityOptions = [];
        var selectedQn = null;
        var brightnessIndicator = document.getElementById('brightnessIndicator');
        var volumeIndicator = document.getElementById('volumeIndicator');
        var danmakuLayer = document.getElementById('danmakuLayer');
        var chatMessages = document.getElementById('chatMessages');
        var chatInput = document.getElementById('chatInput');
        var chatSendBtn = document.getElementById('chatSendBtn');
        var loadingEl = document.getElementById('loadingSpinner');

        var danmakuConfig = {
          opacity: 1,
          area: 1,
          density: 0,
          blockScroll: false,
          blockTop: false,
          blockBottom: false,
          blockColor: false
        };
        var dmOpacitySlider = null;
        var dmDensitySlider = null;
        var dmAreaSlider = null;
        var dmBlockScrollBtn = null;
        var dmBlockTopBtn = null;
        var dmBlockBottomBtn = null;
        var dmBlockColorBtn = null;
        var dmOpacityLabel = null;
        var dmDensityLabel = null;
        var dmAreaLabel = null;

        var isPlaying = false;
        var hideTimer = null;
        var isDragging = false;
        var TOTAL_SECONDS = 0;
        var lastPercent = 0;
        var brightnessLevel = 1;
        var volumeLevel = (typeof video.volume === 'number') ? video.volume : 1;
        var gestureActive = false;
        var gestureMode = null;
        var startX = 0;
        var startY = 0;
        var lastTapTime = 0;
        var singleTapTimer = null;

        // Twitch chat 风格：用户名 & 颜色池
        var chatUsernames = [
          'PogChampUser', 'Kappa123', 'LULFan', 'TwitchViewer',
          'GamerPro', 'CatLover', 'SpeedRunner', 'JustWatching',
          'DanmakuFan', 'LiveUser'
        ];

        var chatColors = [
          '#ff0000', '#0000ff', '#008000', '#b22222', '#ff7f50',
          '#9acd32', '#ff4500', '#2e8b57', '#daa520', '#d2691e',
          '#5f9ea0', '#1e90ff', '#ff69b4', '#8a2be2', '#00ff7f'
        ];

        function scrollChatToBottom() {
          if (!chatMessages) return;
          chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        function appendChatFromDanmaku(item) {
          if (!chatMessages || !item || !item.text) return;
          var text = String(item.text || '');
          if (!text) return;

          // 根据 time 做一个伪随机索引用于稳定用户名/颜色
          var idxBase = Math.abs(Math.floor(item.time * 10)) || 0;
          var uname = chatUsernames[idxBase % chatUsernames.length];
          var ucolor = chatColors[idxBase % chatColors.length];

          var div = document.createElement('div');
          div.className = 'message-line';
          div.innerHTML =
            '<span class="badges"></span>' +
            '<span class="username" style="color:' + ucolor + '">' + uname + '</span>' +
            '<span class="colon">:</span>' +
            '<span class="text">' + text.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</span>';

          chatMessages.appendChild(div);
          scrollChatToBottom();
        }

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
          if (el.__timerId) {
            clearTimeout(el.__timerId);
          }
          el.__timerId = setTimeout(function() {
            el.classList.remove('show');
            el.__timerId = null;
          }, 800);
        }

        function showLoading() { if (loadingEl) loadingEl.classList.remove('hidden'); }
        function hideLoading() { if (loadingEl) loadingEl.classList.add('hidden'); }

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
            } catch (err) {}
          });
        }

        var dmSettingsEl = null;
        var dmSettingsToggleBtn = null;
        var dmSettingsCollapsed = true;
        var resDebug = null;

        function qnOrder(q){ q=Number(q||0); if (q>=120) return 0; if (q>=112) return 1; if (q>=80) return 2; if (q>=64) return 3; if (q>=32) return 4; return 5; }
        function normalizeQualityOptions(opts){
          var arr = Array.isArray(opts) ? opts.slice() : [];
          // dedup by qn keep first
          var seen = {};
          var out = [];
          for (var i=0;i<arr.length;i++){ var o=arr[i]||{}; var k=Number(o.qn||o.id||0)||0; if (!seen[k]){ seen[k]=1; out.push({ qn:k, text: o.text || o.name || qnToLabel(k), tag: o.tag }); } }
          out.sort(function(a,b){ return qnOrder(a.qn) - qnOrder(b.qn); });
          return out;
        }
        function refreshOptionsFromDash(){
          if (!lastDashVideoList || !Array.isArray(lastDashVideoList)) return;
          var seen = {};
          var built = [];
          for (var i=0;i<lastDashVideoList.length;i++){ var id=Number(lastDashVideoList[i].id||0)||0; if (!seen[id]){ seen[id]=1; built.push({ qn:id, text: qnToLabel(id) }); } }
          qualityOptions = normalizeQualityOptions(built);
          renderQualityIsland();
        }

        function updateDmSettingsCollapse() {
          if (!dmSettingsEl || !dmSettingsToggleBtn) return;
          if (dmSettingsCollapsed) {
            dmSettingsEl.classList.add('collapsed');
            dmSettingsToggleBtn.textContent = '展开';
          } else {
            dmSettingsEl.classList.remove('collapsed');
            dmSettingsToggleBtn.textContent = '收起';
          }
        }

        function renderQualityIsland() {
          if (!qiList) return;
          qiList.innerHTML = '';
          var activeQn = selectedQn;
          if (!activeQn && currentQualityLabel) {
            for (var i = 0; i < qualityOptions.length; i++) {
              if ((qualityOptions[i].text || '').indexOf(currentQualityLabel) !== -1) { activeQn = qualityOptions[i].qn; break; }
            }
          }
          // 若仍未确定，则尝试读取 dash 当前轨的 qn（通过带宽映射）
          if (!activeQn) {
            var curQnGuess = getQnForCurrentIndex();
            if (curQnGuess) { activeQn = curQnGuess; selectedQn = activeQn; }
          }
          for (var i = 0; i < qualityOptions.length; i++) {
            (function(opt){
              var row = document.createElement('div');
              row.className = 'q-item' + ((activeQn && opt.qn === activeQn) ? ' active' : '');
              var name = document.createElement('div');
              name.className = 'q-name';
              name.textContent = opt.text || '';
              if (opt.tag) {
                var tag = document.createElement('span');
                tag.className = 'tag ' + (opt.tag === 'VIP' ? 'tag-vip' : (opt.tag === 'HQ' ? 'tag-hq' : ''));
                tag.textContent = opt.tag;
                name.appendChild(tag);
              }
              var check = document.createElement('i');
              check.className = 'q-check'; check.textContent = '✓';
              row.appendChild(name);
              row.appendChild(check);
              row.addEventListener('click', function(e){
                e.stopPropagation();
                // 先在 WebView 侧即时切换（若 dash 存在），保证观感与调试同步
                try {
                  if (dashPlayer && lastDashVideoList && lastDashVideoList.length) {
                    var idxOpt = getDashIndexForQn(opt.qn);
                    if (idxOpt >= 0 && dashPlayer.setQualityFor) {
                      if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false);
                      dashPlayer.setQualityFor('video', idxOpt);
                      setTimeout(refreshResDebug, 120);
                    }
                  }
                } catch(_) {}
                // 仍然通知 RN，同步全局状态与后续会话
                try {
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select_quality', qn: opt.qn }));
                  }
                } catch (e) {}
                selectedQn = opt.qn;
                if (qiWrap) setTimeout(function(){ qiWrap.classList.remove('open'); }, 200);
              });
              qiList.appendChild(row);
            })(qualityOptions[i]);
          }
          // no auto option
        }

        function openQualityIsland() {
          renderQualityIsland();
          dmSettingsCollapsed = true;
          updateDmSettingsCollapse();
          if (qiWrap) qiWrap.classList.add('open');
        }

        function syncDmUIFromConfig() {
          if (dmOpacitySlider) {
            var ov = Math.round((danmakuConfig.opacity || 1) * 100);
            if (!isFinite(ov)) ov = 100;
            if (ov < 30) ov = 30;
            if (ov > 100) ov = 100;
            dmOpacitySlider.value = String(ov);
            if (dmOpacityLabel) dmOpacityLabel.textContent = ov + '%';
          }
          if (dmAreaSlider) {
            var av = Math.round((danmakuConfig.area || 1) * 100);
            if (!isFinite(av)) av = 100;
            if (av < 50) av = 50;
            if (av > 100) av = 100;
            dmAreaSlider.value = String(av);
            if (dmAreaLabel) dmAreaLabel.textContent = av + '%';
          }
          if (dmDensitySlider) {
            var dv = typeof danmakuConfig.density === 'number' ? danmakuConfig.density : 0;
            if (!isFinite(dv) || dv < 0) dv = 0;
            if (dv > 60) dv = 60;
            dmDensitySlider.value = String(dv);
            if (dmDensityLabel) {
              dmDensityLabel.textContent = dv === 0 ? '默认' : ('最多 ' + dv + ' 条同屏');
            }
          }
          function applyToggle(btn, on) {
            if (!btn) return;
            if (on) btn.classList.add('active'); else btn.classList.remove('active');
          }
          applyToggle(dmBlockScrollBtn, !!danmakuConfig.blockScroll);
          applyToggle(dmBlockTopBtn, !!danmakuConfig.blockTop);
          applyToggle(dmBlockBottomBtn, !!danmakuConfig.blockBottom);
          applyToggle(dmBlockColorBtn, !!danmakuConfig.blockColor);
        }

        function emitDanmakuSettingChange(patch) {
          if (!patch) patch = {};
          for (var k in patch) {
            if (Object.prototype.hasOwnProperty.call(patch, k)) {
              danmakuConfig[k] = patch[k];
            }
          }
          syncDmUIFromConfig();
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'danmaku_setting_change',
                payload: patch
              }));
            }
          } catch (e) {}
        }

        function initDanmakuSettingsUI() {
          dmOpacitySlider = document.getElementById('dmOpacitySlider');
          dmDensitySlider = document.getElementById('dmDensitySlider');
          dmAreaSlider = document.getElementById('dmAreaSlider');
          dmBlockScrollBtn = document.getElementById('dmBlockScrollBtn');
          dmBlockTopBtn = document.getElementById('dmBlockTopBtn');
          dmBlockBottomBtn = document.getElementById('dmBlockBottomBtn');
          dmBlockColorBtn = document.getElementById('dmBlockColorBtn');
          dmOpacityLabel = document.getElementById('dmOpacityLabel');
          dmDensityLabel = document.getElementById('dmDensityLabel');
          dmAreaLabel = document.getElementById('dmAreaLabel');
          dmSettingsEl = document.getElementById('dmSettings');
          dmSettingsToggleBtn = document.getElementById('dmSettingsToggleBtn');

          syncDmUIFromConfig();
          updateDmSettingsCollapse();

          if (dmSettingsToggleBtn) {
            dmSettingsToggleBtn.addEventListener('click', function(e){
              e.stopPropagation();
              dmSettingsCollapsed = !dmSettingsCollapsed;
              updateDmSettingsCollapse();
            });
          }

          if (dmOpacitySlider) {
            dmOpacitySlider.addEventListener('input', function(e) {
              e.stopPropagation();
              var v = Number(dmOpacitySlider.value || 100);
              if (!isFinite(v)) v = 100;
              if (v < 30) v = 30;
              if (v > 100) v = 100;
              var alpha = v / 100;
              emitDanmakuSettingChange({ opacity: alpha });
            });
          }

          if (dmAreaSlider) {
            dmAreaSlider.addEventListener('input', function(e) {
              e.stopPropagation();
              var v = Number(dmAreaSlider.value || 100);
              if (!isFinite(v)) v = 100;
              if (v < 50) v = 50;
              if (v > 100) v = 100;
              var area = v / 100;
              emitDanmakuSettingChange({ area: area });
            });
          }

          if (dmDensitySlider) {
            dmDensitySlider.addEventListener('input', function(e) {
              e.stopPropagation();
              var v = Number(dmDensitySlider.value || 0);
              if (!isFinite(v) || v < 0) v = 0;
              if (v > 60) v = 60;
              emitDanmakuSettingChange({ density: v });
            });
          }

          function bindToggle(btn, key) {
            if (!btn) return;
            btn.addEventListener('click', function(e) {
              e.stopPropagation();
              var next = !danmakuConfig[key];
              var patch = {};
              patch[key] = next;
              emitDanmakuSettingChange(patch);
            });
          }

          bindToggle(dmBlockScrollBtn, 'blockScroll');
          bindToggle(dmBlockTopBtn, 'blockTop');
          bindToggle(dmBlockBottomBtn, 'blockBottom');
          bindToggle(dmBlockColorBtn, 'blockColor');
        }

        initDanmakuSettingsUI();

        function qnToLabel(id) {
          id = Number(id||0) || 0;
          if (id >= 120) return '4K 超清';
          if (id >= 112) return '1080P+ 60帧';
          if (id >= 80) return '1080P 高清';
          if (id >= 64) return '720P';
          if (id >= 32) return '480P';
          return '360P';
        }

        function heightToQn(h) {
          h = Number(h||0) || 0;
          if (h >= 2000) return 120;
          if (h >= 1080) return 80;
          if (h >= 720) return 64;
          if (h >= 480) return 32;
          return 16;
        }

        function refreshResDebug() {
          if (!resDebug) return;
          var vw = 0, vh = 0; var curQn = null; var idxCur = null; var curBw = null;
          try {
            if (dashPlayer && lastDashVideoList) {
              var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
              var idxq = dashPlayer.getQualityFor && dashPlayer.getQualityFor('video');
              if (typeof idxq === 'number' && idxq >= 0 && idxq < infos.length) {
                curBw = Number(infos[idxq].bitrate || 0) || 0;
                idxCur = idxq;
                // 在 lastDashVideoList 中找带宽最接近的表示
                var pick = null, bestDiff = 1e15;
                for (var li=0; li<lastDashVideoList.length; li++) {
                  var rep = lastDashVideoList[li] || {};
                  var bw = Number(rep.bandwidth || 0) || 0;
                  var d = Math.abs(bw - curBw);
                  if (d < bestDiff) { bestDiff = d; pick = rep; }
                }
                if (pick) {
                  vw = Number(pick.width || 0) || 0;
                  vh = Number(pick.height || 0) || 0;
                  curQn = Number(pick.id || 0) || null;
                }
              }
            }
          } catch (e) {}
          if (!(vw && vh)) {
            vw = Number(video.videoWidth || 0) || 0;
            vh = Number(video.videoHeight || 0) || 0;
          }
          var text = (vw>0 && vh>0) ? (vw + 'x' + vh) : '--';
          if (curQn) {
            text += ' • ' + qnToLabel(curQn);
          }
          if (idxCur != null) {
            text += ' • idx ' + idxCur;
          }
          if (curQn) {
            text += ' • id ' + curQn;
          }
          if (curBw) {
            text += ' • ' + Math.round(curBw/1000) + 'kbps';
          }
          resDebug.textContent = text;
        }

        function debugLogState(tag) {
          try {
            var info = { tag: String(tag||'') };
            var idx = null, qn = null, vw = null, vh = null, bw = null;
            if (dashPlayer) {
              var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
              var i = dashPlayer.getQualityFor && dashPlayer.getQualityFor('video');
              if (typeof i === 'number') idx = i;
              if (typeof i === 'number' && i >= 0 && i < infos.length) {
                bw = Number(infos[i].bitrate || 0) || 0;
              }
              var guessQn = getQnForCurrentIndex();
              if (guessQn) qn = guessQn;
            }
            vw = Number(video && video.videoWidth || 0) || 0;
            vh = Number(video && video.videoHeight || 0) || 0;
            var options = [];
            if (Array.isArray(lastDashVideoList)) {
              for (var k=0;k<lastDashVideoList.length;k++) {
                var r = lastDashVideoList[k] || {};
                options.push({ i:k, id: r.id, w: r.width, h: r.height, kbps: r.bandwidth ? Math.round(r.bandwidth/1000) : null });
              }
            }
            info['idx'] = idx; info['id'] = qn; info['videoWH'] = vw + 'x' + vh; info['kbps'] = bw ? Math.round(bw/1000) : null; info['options'] = options;
            try { console.log('[DASH_DEBUG]', info); } catch(e) {}
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'debug', payload: info }));
              }
            } catch(e) {}
          } catch(e) {}
        }

        if (qualityIconBtn) {
          qualityIconBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            openQualityIsland();
          });
        }
        if (qiBackdrop) {
          qiBackdrop.addEventListener('click', function(){ if (qiWrap) qiWrap.classList.remove('open'); });
        }
        var qiBox = document.querySelector('.quality-island-box');
        if (qiBox) {
          ['click','mousedown','mouseup','touchstart','touchend','touchmove'].forEach(function(evName){
            qiBox.addEventListener(evName, function(ev){ ev.stopPropagation(); });
          });
        }

        // 刷新实际分辨率显示
        video.addEventListener('loadedmetadata', refreshResDebug);
        video.addEventListener('timeupdate', function(){
          if ((video.currentTime||0) % 1 < 0.05) refreshResDebug();
        });
        try { setInterval(refreshResDebug, 1500); } catch(e) {}
        

        function notifyActualQuality(tag) {
          try {
            var qn = null;
            if (dashPlayer && lastDashVideoList) {
              qn = getQnForCurrentIndex();
            }
            if (!qn) {
              var vh = Number(video && video.videoHeight || 0) || 0;
              qn = heightToQn(vh);
            }
            if (qn) {
              selectedQn = qn;
              try { if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'quality_actual', qn: qn, tag: tag })); } } catch(e) {}
            }
          } catch(e) {}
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

          var delta = -dy / 120;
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

        // 监听来自 RN 的消息，更新清晰度标签
        // DASH support helpers: select preferred codec family to avoid mixed-codec AdaptationSet
        function _codecFamily(codecs) {
          var c = String(codecs || '').toLowerCase();
          if (c.indexOf('avc') !== -1) return 'avc';
          if (c.indexOf('hvc') !== -1 || c.indexOf('hevc') !== -1 || c.indexOf('hev1') !== -1 || c.indexOf('h265') !== -1) return 'hevc';
          if (c.indexOf('av01') !== -1 || c.indexOf('av1') !== -1) return 'av1';
          return 'other';
        }
        function _familyPref(f) { if (f === 'avc') return 0; if (f === 'hevc') return 1; if (f === 'av1') return 2; return 3; }
        function filterPreferredVideoList(list) {
          var arr = Array.isArray(list) ? list.slice() : [];
          // 仅保留带有明确 codecs 的条目
          arr = arr.filter(function(x){ return x && typeof x.codecs === 'string' && x.codecs; });
          if (!arr.length) return arr;
          // 先按族分组，再在族内按“完全相同的 codecs 字符串”分组，挑出 max 带宽最高的 codecs 组
          var famBuckets = {};
          for (var i=0;i<arr.length;i++){
            var it = arr[i];
            var fam = _codecFamily(it.codecs);
            (famBuckets[fam]||(famBuckets[fam]=[])).push(it);
          }
          var fams = Object.keys(famBuckets).sort(function(a,b){ return _familyPref(a)-_familyPref(b); });
          var bestGroup = [];
          var bestFamIdx = 999;
          var bestFamMax = -1;
          for (var fi=0; fi<fams.length; fi++){
            var fam = fams[fi];
            var listInFam = famBuckets[fam];
            // codecs 精确分组
            var codecMap = {};
            for (var j=0;j<listInFam.length;j++){
              var cstr = String(listInFam[j].codecs||'');
              (codecMap[cstr]||(codecMap[cstr]=[])).push(listInFam[j]);
            }
            var keys = Object.keys(codecMap);
            // 计算每个 codecs 组的最大带宽
            var pick = null; var pickMax = -1;
            for (var k=0;k<keys.length;k++){
              var g = codecMap[keys[k]];
              var mx = -1;
              for (var t=0;t<g.length;t++){ var bw = Number(g[t].bandwidth||0)||0; if (bw>mx) mx=bw; }
              if (mx>pickMax){ pickMax=mx; pick=g; }
            }
            if (pick && (fi<bestFamIdx || (fi===bestFamIdx && pickMax>bestFamMax))){
              bestFamIdx = fi; bestFamMax = pickMax; bestGroup = pick;
            }
          }
          // 保持返回的原始 codecs 字符串，不做转换，避免与初始化段不一致
          bestGroup.sort(function(a,b){ return (Number(b.bandwidth||0)||0) - (Number(a.bandwidth||0)||0); });
          return bestGroup;
        }
        function filterPreferredAudioList(list) {
          var arr = Array.isArray(list) ? list.slice() : [];
          // 仅保留有明确 codecs 的条目
          arr = arr.filter(function(x){ return x && typeof x.codecs === 'string' && x.codecs; });
          if (!arr.length) return arr;
          // 先优先 mp4a 族，再回退其它；在选定族内，确保所有条目 codecs 字符串完全一致
          var aac = arr.filter(function(x){ return String(x.codecs||'').toLowerCase().indexOf('mp4a')!==-1; });
          var pool = aac.length ? aac : arr;
          var codecMap = {};
          for (var i=0;i<pool.length;i++){ var c=String(pool[i].codecs||''); (codecMap[c]||(codecMap[c]=[])).push(pool[i]); }
          var keys = Object.keys(codecMap);
          var best = null; var bestMax=-1;
          for (var k=0;k<keys.length;k++){
            var g = codecMap[keys[k]];
            var mx=-1; for (var t=0;t<g.length;t++){ var bw=Number(g[t].bandwidth||0)||0; if (bw>mx) mx=bw; }
            if (mx>bestMax){ bestMax=mx; best=g; }
          }
          best.sort(function(a,b){ return (Number(b.bandwidth||0)||0) - (Number(a.bandwidth||0)||0); });
          return best;
        }

        // DASH support: build a minimal MPD from Bilibili dash JSON（单一编解码族，避免 MSE codec mismatch）
        function buildMPDFromDash(dash) {
          if (!dash) return '';
          var videoList = filterPreferredVideoList(dash.video);
          var audioList = filterPreferredAudioList(dash.audio);
          var mpd = [];
          mpd.push('<?xml version="1.0" encoding="UTF-8"?>');
          var dur = Number(dash.duration || 0) || 0;
          var minbt = Number(dash.minBufferTime || 1.5) || 1.5;
          var durIso = dur > 0 ? ('PT' + dur.toFixed(2) + 'S') : 'PT0H30M0.00S';
          var minBufStr = 'PT' + minbt.toFixed(2) + 'S';
          mpd.push('<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" minBufferTime="'+minBufStr+'" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011" mediaPresentationDuration="'+durIso+'">');
          mpd.push('<Period>');
          if (videoList.length) {
            mpd.push('<AdaptationSet mimeType="video/mp4" contentType="video">');
            for (var i=0;i<videoList.length;i++) {
              var v = videoList[i];
              var bw = v.bandwidth || 0;
              var w = v.width || 0;
              var h = v.height || 0;
              var codecs = v.codecs || 'avc1.640028';
              var base = (v.baseUrl || v.base_url || '').replace(/&/g,'&amp;');
              var seg = v.SegmentBase || v.segmentBase || v.segment_base || {};
              var initRange = (seg.Initialization && (seg.Initialization.range || seg.Initialization)) || '';
              var indexRange = seg.indexRange || seg.index_range || '';
              mpd.push('<Representation id="v'+i+'" bandwidth="'+bw+'" width="'+w+'" height="'+h+'" codecs="'+codecs+'">');
              mpd.push('<BaseURL>'+ base +'</BaseURL>');
              if (indexRange || initRange) {
                var segBase = '<SegmentBase';
                if (indexRange) segBase += ' indexRange="'+String(indexRange)+'"';
                segBase += '>';
                mpd.push(segBase);
                if (initRange) mpd.push('<Initialization range="'+String(initRange)+'"/>' );
                mpd.push('</SegmentBase>');
              }
              mpd.push('</Representation>');
            }
            mpd.push('</AdaptationSet>');
          }
          if (audioList.length) {
            mpd.push('<AdaptationSet mimeType="audio/mp4" contentType="audio">');
            for (var j=0;j<audioList.length;j++) {
              var a = audioList[j];
              var abw = a.bandwidth || 0;
              var acodecs = a.codecs || 'mp4a.40.2';
              var abase = (a.baseUrl || a.base_url || '').replace(/&/g,'&amp;');
              var aseg = a.SegmentBase || a.segmentBase || a.segment_base || {};
              var ainitRange = (aseg.Initialization && (aseg.Initialization.range || aseg.Initialization)) || '';
              var aindexRange = aseg.indexRange || aseg.index_range || '';
              mpd.push('<Representation id="a'+j+'" bandwidth="'+abw+'" codecs="'+acodecs+'">');
              mpd.push('<BaseURL>'+ abase +'</BaseURL>');
              if (aindexRange || ainitRange) {
                var aSegBase = '<SegmentBase';
                if (aindexRange) aSegBase += ' indexRange="'+String(aindexRange)+'"';
                aSegBase += '>';
                mpd.push(aSegBase);
                if (ainitRange) mpd.push('<Initialization range="'+String(ainitRange)+'"/>' );
                mpd.push('</SegmentBase>');
              }
              mpd.push('</Representation>');
            }
            mpd.push('</AdaptationSet>');
          }
          mpd.push('</Period>');
          mpd.push('</MPD>');
          return mpd.join('');
        }

        var dashPlayer = null;
        var lastDashVideoList = null; // filtered list used to build MPD
        var lastDashRaw = null;       // original dash json from API
        var lastDashDesiredQn = null; // desired qn passed from RN
        function getDashIndexForQn(qn) {
          try {
            if (!dashPlayer || !lastDashVideoList) return -1;
            // 在相同 qn 中优先选择 AVC 轨，次选 HEVC，再选 AV1；同类按带宽最高
            var cands = [];
            for (var i=0;i<lastDashVideoList.length;i++) {
              var rep = lastDashVideoList[i];
              if (Number(rep.id||0) === Number(qn)) cands.push(rep);
            }
            if (!cands.length) return -1;
            cands.sort(function(a,b){
              function pref(v){ var c = String(v && v.codecs || '').toLowerCase(); if (c.indexOf('avc')!==-1) return 0; if (c.indexOf('hvc')!==-1||c.indexOf('hevc')!==-1||c.indexOf('hev1')!==-1) return 1; if (c.indexOf('av01')!==-1||c.indexOf('av1')!==-1) return 2; return 3; }
              var pa = pref(a) - pref(b); if (pa!==0) return pa; return (Number(b.bandwidth||0)||0) - (Number(a.bandwidth||0)||0);
            });
            var target = cands[0];
            var bw = Number(target.bandwidth || 0) || 0;
            var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
            var idx = -1, bestDiff = 1e15;
            for (var j=0;j<infos.length;j++) {
              var b = Number(infos[j].bitrate || 0) || 0;
              var d = Math.abs(b - bw);
              if (d < bestDiff) { bestDiff = d; idx = j; }
            }
            return idx;
          } catch(e) { return -1; }
        }
        function getQnForCurrentIndex() {
          try {
            if (!dashPlayer || !lastDashVideoList) return null;
            var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
            var idx = dashPlayer.getQualityFor && dashPlayer.getQualityFor('video');
            if (typeof idx !== 'number' || idx < 0 || idx >= infos.length) return null;
            var curBw = Number(infos[idx].bitrate || 0) || 0;
            // 找最接近带宽的条目
            var pick = null, bestDiff = 1e15;
            for (var i=0;i<lastDashVideoList.length;i++) {
              var b = Number(lastDashVideoList[i].bandwidth || 0) || 0;
              var d = Math.abs(b - curBw);
              if (d < bestDiff) { bestDiff = d; pick = lastDashVideoList[i]; }
            }
            return pick ? Number(pick.id || 0) || null : null;
          } catch(e) { return null; }
        }
        function initDash(xmlString, startTime) {
          if (!window.dashjs || !video) return;
          try { if (dashPlayer && dashPlayer.reset) { dashPlayer.reset(); dashPlayer = null; } } catch(e) {}
          var blob = new Blob([xmlString], { type: 'application/dash+xml' });
          var url = URL.createObjectURL(blob);
          dashPlayer = window.dashjs.MediaPlayer().create();
          // 先关闭 ABR，再初始化，确保不被自动切换干扰
          dashPlayer.updateSettings({
            'xhr': { 'withCredentials': true },
            'streaming': {
              'abr': { 'autoSwitchBitrate': { 'video': false } },
              'fastSwitchEnabled': true,
              'buffer': {
                'stableBufferTime': 12,
                'bufferTimeAtTopQuality': 20,
                'bufferTimeAtTopQualityLongForm': 60
              }
            }
          });
          try { video.pause(); video.removeAttribute('src'); video.load(); } catch(e) {}
          dashPlayer.initialize(video, url, false);
          try { if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false); } catch(e) {}
          try {
            var evs = window.dashjs && window.dashjs.MediaPlayer && window.dashjs.MediaPlayer.events;
            if (dashPlayer && evs) {
              dashPlayer.on(evs.QUALITY_CHANGE_RENDERED, function(){ setTimeout(function(){ refreshResDebug(); notifyActualQuality('dash_rendered'); }, 50); });
              dashPlayer.on(evs.QUALITY_CHANGE_REQUESTED, function(){ setTimeout(function(){ refreshResDebug(); notifyActualQuality('dash_requested'); }, 50); });
              dashPlayer.on(evs.STREAM_INITIALIZED, function(){ setTimeout(function(){ refreshResDebug(); notifyActualQuality('dash_init'); }, 100); });
              dashPlayer.on(evs.BUFFER_LEVEL_STATE_CHANGED, function(e){ try { if (e && e.mediaType === 'video') { if (e.state === 'BUFFER_EMPTY') { showLoading(); } else if (e.state === 'BUFFER_LOADED') { hideLoading(); } } } catch(_) {} });
              dashPlayer.on(evs.PLAYBACK_STALLED, function(){ showLoading(); });
              dashPlayer.on(evs.PLAYBACK_PLAYING, function(){ hideLoading(); });
              // 详细错误与片段加载失败日志
              dashPlayer.on(evs.ERROR, function(e){
                try {
                  var payload = { dash_error: true };
                  try { payload['code'] = e && e.error && e.error.code; } catch(_) {}
                  try { payload['msg'] = e && e.error && e.error.message; } catch(_) {}
                  try { payload['status'] = e && e.error && e.error.data && e.error.data.response && e.error.data.response.status; } catch(_) {}
                  try { payload['url'] = e && e.error && e.error.data && e.error.data.request && e.error.data.request.url; } catch(_) {}
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'debug', payload: payload }));
                  }
                } catch(_) {}
                // 针对 SourceBuffer codecs 不匹配，降级为“单表示 MPD”以避免混编解码不一致
                try {
                  var msg = (e && e.error && e.error.message) ? String(e.error.message) : '';
                  if (msg && (msg.indexOf('SourceBuffer codecs') !== -1 || msg.indexOf('codecs') !== -1 || msg.indexOf('CHUNK_DEMUXER_ERROR_APPEND_FAILED') !== -1)) {
                    if (lastDashRaw && lastDashVideoList && lastDashVideoList.length) {
                      var ct = Number(video.currentTime || 0) || 0;
                      // 选择当前 qn 对应的最佳表示，否则用 filtered 列表首个
                      var chosenIdx = (typeof lastDashDesiredQn === 'number') ? getDashIndexForQn(lastDashDesiredQn) : 0;
                      if (!(typeof chosenIdx === 'number' && chosenIdx >= 0)) chosenIdx = 0;
                      var rep = lastDashVideoList[chosenIdx] || lastDashVideoList[0];
                      // 优先整个 AVC 组（若存在），否则以被选表示的 codecs 为锚组装同一 codecs 组
                      var sameCodecVideos = [];
                      try {
                        var allVideos = Array.isArray(lastDashRaw.video) ? lastDashRaw.video : [];
                        var avcCodecs = null;
                        // 找到 AVC 的某个 codecs 字符串（完全匹配）
                        for (var av=0; av<allVideos.length; av++) {
                          var c0 = String(allVideos[av] && allVideos[av].codecs || '').toLowerCase();
                          if (c0.indexOf('avc') !== -1) { avcCodecs = String(allVideos[av].codecs||''); break; }
                        }
                        var targetCodecs = avcCodecs || String(rep && rep.codecs || '');
                        for (var sv=0; sv<allVideos.length; sv++) {
                          var v0 = allVideos[sv] || {};
                          if (String(v0.codecs||'') === targetCodecs) {
                            sameCodecVideos.push({ id: v0.id, bandwidth: v0.bandwidth, width: v0.width, height: v0.height, codecs: v0.codecs, baseUrl: v0.baseUrl || v0.base_url, SegmentBase: v0.SegmentBase || v0.segmentBase || v0.segment_base });
                          }
                        }
                        sameCodecVideos.sort(function(a,b){ return (Number(b.bandwidth||0)||0) - (Number(a.bandwidth||0)||0); });
                      } catch(_) {}
                      if (!sameCodecVideos.length && rep) {
                        sameCodecVideos = [ { id: rep.id, bandwidth: rep.bandwidth, width: rep.width, height: rep.height, codecs: rep.codecs, baseUrl: rep.baseUrl || rep.base_url, SegmentBase: rep.SegmentBase || rep.segmentBase || rep.segment_base } ];
                      }
                      var singleAudioList = filterPreferredAudioList(lastDashRaw.audio);
                      var xml2 = buildMPDFromDash({ video: sameCodecVideos, audio: singleAudioList, duration: lastDashRaw.duration, minBufferTime: lastDashRaw.minBufferTime });
                      try { if (dashPlayer && dashPlayer.reset) dashPlayer.reset(); } catch(_) {}
                      initDash(xml2, ct);
                      lastDashVideoList = sameCodecVideos;
                      try { console.log('[WV] dash_fallback_single_rep'); } catch(_) {}
                      refreshOptionsFromDash();
                      try {
                        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'dash_fatal', reason: 'codec_mismatch_single_rep_applied' }));
                        }
                      } catch(_) {}
                    }
                  }
                } catch(_) {}
              });
              if (evs.FRAGMENT_LOADING_COMPLETED) {
                dashPlayer.on(evs.FRAGMENT_LOADING_COMPLETED, function(e){ hideLoading(); });
              }
            }
          } catch(e) {}
          if (typeof startTime === 'number' && startTime > 0) {
            dashPlayer.seek(startTime);
          }
          var p = video.play(); if (p && p.catch) p.catch(function(){});
        }

        window.addEventListener('message', function(ev) {
          try {
            var data = ev && ev.data ? JSON.parse(ev.data) : null;
            if (!data || !data.type) return;
            if (data.type === 'quality_label') {
              currentQualityLabel = String(data.payload || 'HD');
              var matched = null;
              for (var i=0;i<qualityOptions.length;i++) {
                if ((qualityOptions[i].text||'').indexOf(currentQualityLabel) !== -1) { matched = qualityOptions[i]; break; }
              }
              if (matched) selectedQn = matched.qn;
              renderQualityIsland();
            } else if (data.type === 'quality_options') {
              var incoming = Array.isArray(data.payload) ? data.payload : [];
              // 如果已有 dash 过滤列表，仅保留可用 qn；否则先做去重与排序
              if (lastDashVideoList && Array.isArray(lastDashVideoList) && lastDashVideoList.length){
                var avail = {}; for (var i=0;i<lastDashVideoList.length;i++){ var id=Number(lastDashVideoList[i].id||0)||0; avail[id]=1; }
                incoming = (incoming||[]).filter(function(o){ var k=Number(o.qn||o.id||0)||0; return !!avail[k]; });
              }
              qualityOptions = normalizeQualityOptions(incoming);
              renderQualityIsland();
              try { console.log('[WV] quality_options', Array.isArray(qualityOptions) ? qualityOptions.length : 0, qualityOptions); } catch(e) {}
            } else if (data.type === 'danmaku_config') {
              var cfg = data.payload || {};
              if (typeof cfg.opacity === 'number') danmakuConfig.opacity = cfg.opacity;
              if (typeof cfg.area === 'number') danmakuConfig.area = cfg.area;
              if (typeof cfg.density === 'number') danmakuConfig.density = cfg.density;
              if (typeof cfg.blockScroll === 'boolean') danmakuConfig.blockScroll = cfg.blockScroll;
              if (typeof cfg.blockTop === 'boolean') danmakuConfig.blockTop = cfg.blockTop;
              if (typeof cfg.blockBottom === 'boolean') danmakuConfig.blockBottom = cfg.blockBottom;
              if (typeof cfg.blockColor === 'boolean') danmakuConfig.blockColor = cfg.blockColor;
              syncDmUIFromConfig();
            } else if (data.type === 'switch_url') {
              var nu = data.url || '';
              var tt = Number(data.time || 0) || 0;
              try { console.log('[WV] switch_url', { time: tt, hasUrl: !!nu }); } catch(e) {}
              switchToUrl(nu, tt);
            } else if (data.type === 'dash_sources') {
              // payload: { dash: { video:[], audio:[] }, time?: number, qn?: number }
              var dash = data.payload && (data.payload.dash || data.payload);
              var desiredQn = (data.payload && data.payload.qn) || null;
              if (dash) {
                // 先过滤出单一编码族，保持与 MPD 一致
                var filteredVideos = filterPreferredVideoList(dash.video);
                var xml = buildMPDFromDash({ video: filteredVideos, audio: filterPreferredAudioList(dash.audio), duration: dash.duration, minBufferTime: dash.minBufferTime });
                initDash(xml, Number(data.payload && data.payload.time || 0) || 0);
                lastDashVideoList = Array.isArray(filteredVideos) ? filteredVideos : null;
                lastDashRaw = dash;
                lastDashDesiredQn = desiredQn;
                // 以实际可用轨刷新质量选项，避免展示不可用项
                refreshOptionsFromDash();
                try { console.log('[WV] dash_sources', { v: (dash.video||[]).length, a: (dash.audio||[]).length }); } catch(e) {}
                if (desiredQn && Array.isArray(dash.video) && dash.video.length && dashPlayer) {
                  var idx = getDashIndexForQn(desiredQn);
                  if (idx >= 0) {
                    setTimeout(function(){
                      try {
                        if (dashPlayer && dashPlayer.setQualityFor) {
                          if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false);
                          dashPlayer.setQualityFor('video', idx);
                          refreshResDebug();
                          notifyActualQuality('dash_select_apply');
                        }
                      } catch(e) {}
                    }, 150);
                  }
                }
              }
            } else if (data.type === 'set_dash_quality') {
              var qn = Number(data.qn || 0) || 0;
              if (dashPlayer && lastDashVideoList && lastDashVideoList.length) {
                var idx2 = getDashIndexForQn(qn);
                try { console.log('[WV] set_dash_quality', { qn: qn, idx: idx2 }); } catch(e) {}
                if (idx2 >= 0) {
                  try {
                    if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false);
                    dashPlayer.setQualityFor('video', idx2);
                    setTimeout(function(){ refreshResDebug(); notifyActualQuality('dash_set_quality'); }, 200);
                  } catch(e) {}
                }
              }
            } else if (data.type === 'pause_video') {
              try { video && video.pause && video.pause(); } catch(e) {}
            } else if (data.type === 'play_video') {
              try {
                if (video && video.play) {
                  var p = video.play();
                  if (p && p.catch) p.catch(function(){});
                }
              } catch(e) {}
            } else if (data.type === 'set_video_muted') {
              try {
                var m = !!(data.muted);
                if (video) {
                  video.muted = m;
                  if (m) { try { video.volume = 0; } catch(_) {} } else { try { video.volume = 1; } catch(_) {} }
                }
              } catch(e) {}
            }
          } catch (e) {}
        });

        // 通知 React Native：播放器 UI 初始化完成
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'player_ready' }));
          }
        } catch (e) {}

        function initPixi() {
          if (!danmakuLayer || pixiApp || !window.PIXI) return;
          pixiApp = new PIXI.Application({
            resizeTo: danmakuLayer,
            backgroundAlpha: 0,
            antialias: true,
          });
          danmakuLayer.innerHTML = '';
          danmakuLayer.appendChild(pixiApp.view);
          dmContainer = new PIXI.Container();
          pixiApp.stage.addChild(dmContainer);
          lastByLane = [];
          for (var i = 0; i < laneCount; i++) lastByLane.push(null);

          pixiApp.ticker.add(function() {
            var timelineNow = video.currentTime || 0;
            var viewWidth = pixiApp.renderer.width || danmakuLayer.clientWidth || 1;

            for (var i = activeBullets.length - 1; i >= 0; i--) {
              var b = activeBullets[i];
              var elapsed = Math.max(0, timelineNow - b.startTime);
              var progress = b.duration > 0 ? elapsed / b.duration : 1;
              var w = b.width || b.sprite.width || 0;
              var totalDistance = viewWidth + w + 80;
              var currentX = viewWidth + 40 - totalDistance * progress;
              b.sprite.x = currentX;

              if (currentX < -b.sprite.width - 20) {
                if (dmContainer && b.sprite.parent === dmContainer) {
                  dmContainer.removeChild(b.sprite);
                }
                activeBullets.splice(i, 1);
                if (lastByLane[b.lane] === b) {
                  lastByLane[b.lane] = null;
                }
              }
            }

            var nowTs = performance.now();

            function updateFixed(list) {
              for (var j = list.length - 1; j >= 0; j--) {
                var fb = list[j];
                var life = (nowTs - fb.startAt) / 1000;
                if (life > fb.duration) {
                  if (dmContainer && fb.sprite.parent === dmContainer) {
                    dmContainer.removeChild(fb.sprite);
                  }
                  list.splice(j, 1);
                } else if (life > fb.duration - 0.5) {
                  fb.sprite.alpha = Math.max(0, (fb.duration - life) / 0.5);
                }
              }
            }

            updateFixed(fixedTopBullets);
            updateFixed(fixedBottomBullets);
          });
        }

        function pickLaneForScroll(sprite) {
          if (!pixiApp) return 0;
          var width = pixiApp.renderer.width || danmakuLayer.clientWidth || 1;
          var timelineNow = video.currentTime || 0;
          var bestLane = -1;
          var bestSpace = -Infinity;
          var gap = Math.max(sprite.width + 40, 80);

          for (var i = 0; i < laneCount; i++) {
            var last = lastByLane[i];
            if (!last) return i;

            var lastTotal = width + last.width + 80;
            var lastElapsed = Math.max(0, timelineNow - last.startTime);
            var lastProgress = last.duration > 0 ? lastElapsed / last.duration : 1;
            var lastX = width + 40 - lastTotal * lastProgress;
            var space = lastX - gap;

            if (lastX < width - gap) {
              return i;
            }
            if (space > bestSpace) {
              bestSpace = space;
              bestLane = i;
            }
          }
          return bestSpace < 0 ? -1 : bestLane;
        }

        function spawnScrollDanmaku(item) {
          if (!pixiApp || !dmContainer) return;
          var textStr = String(item.text || '');
          if (!textStr) return;

          var style = {
            fill: item.color || '#ffffff',
            fontSize: item.size || 24,
            fontFamily: 'SimHei, Arial, sans-serif',
            fontWeight: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
            padding: 4,
          };
          var sprite = new PIXI.Text(textStr, style);
          if (sprite.updateText) sprite.updateText(true);

          var width = pixiApp.renderer.width || danmakuLayer.clientWidth || 1;
          var height = pixiApp.renderer.height || danmakuLayer.clientHeight || 1;

          var lane = pickLaneForScroll(sprite);
          if (lane === -1) {
            return;
          }
          var laneH = height / laneCount;
          sprite.y = laneH * lane + laneH * 0.15;

          var startX = width + 40;
          sprite.x = startX;

          var fixedDuration = 3.2 + textStr.length * 0.04;
          fixedDuration = Math.min(6.5, Math.max(2.8, fixedDuration));

          dmContainer.addChild(sprite);
          var measuredWidth = (sprite.getBounds && sprite.getBounds().width) || sprite.width;
          var bullet = {
            sprite: sprite,
            lane: lane,
            width: measuredWidth,
            duration: fixedDuration,
            startTime: video.currentTime || 0,
          };
          activeBullets.push(bullet);
          lastByLane[lane] = bullet;
        }

        function spawnFixedDanmaku(item, mode) {
          if (!pixiApp || !dmContainer) return;
          var textStr = String(item.text || '');
          if (!textStr) return;

          var style = {
            fill: item.color || '#ffffff',
            fontSize: (item.size || 25) + 2,
            fontFamily: 'Arial, system-ui, -apple-system, BlinkMacSystemFont',
            fontWeight: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
          };
          var sprite = new PIXI.Text(textStr, style);
          var width = pixiApp.renderer.width || danmakuLayer.clientWidth || 1;
          var height = pixiApp.renderer.height || danmakuLayer.clientHeight || 1;

          sprite.x = (width - sprite.width) / 2;
          var margin = 24;
          var duration = 4;

          if (mode === 5) {
            sprite.y = margin;
            fixedTopBullets.push({ sprite: sprite, startAt: performance.now(), duration: duration });
          } else {
            sprite.y = height - sprite.height - margin;
            fixedBottomBullets.push({ sprite: sprite, startAt: performance.now(), duration: duration });
          }

          sprite.alpha = 1;
          dmContainer.addChild(sprite);
        }

        // 简单 DOM 弹幕引擎：
        // - 速度随文字长度变化（越长越慢）
        // - 垂直位置在可视高度内连续随机分布
        function spawnDanmaku(item) {
          // 旧的 DOM 弹幕实现已废弃，保留空函数占位，避免影响其它逻辑。
        }

        video.addEventListener('play', function() {
          isPlaying = true;
          updatePlayIcon();
          scheduleHide();

          // 恢复所有 DOM 弹幕动画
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

          // 暂停所有 DOM 弹幕动画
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
        video.addEventListener('playing', function(){ hideLoading(); });
        video.addEventListener('canplay', function(){ hideLoading(); });

        var flvPlayer = null;
        var isFlv = url.indexOf('.flv') !== -1;
        function playDirect() {
          video.src = url;
          var p = video.play();
          if (p && p.catch) p.catch(function(){});
        }

        if (isFlv && window.flvjs && window.flvjs.isSupported()) {
          flvPlayer = window.flvjs.createPlayer({ type: 'flv', url: url });
          flvPlayer.attachMediaElement(video);
          flvPlayer.load();
          flvPlayer.play();
        } else {
          playDirect();
        }

        function switchToUrl(nextUrl, time) {
          if (!nextUrl) return;
          var nextIsFlv = nextUrl.indexOf('.flv') !== -1;
          try {
            if (flvPlayer) {
              try { flvPlayer.unload && flvPlayer.unload(); } catch(e) {}
              try { flvPlayer.detachMediaElement && flvPlayer.detachMediaElement(); } catch(e) {}
              try { flvPlayer.destroy && flvPlayer.destroy(); } catch(e) {}
            }
          } catch(e) {}
          flvPlayer = null;

          function seekAndPlay() {
            function doSeek() {
              try { if (isFinite(time) && time > 0) video.currentTime = Math.max(0, Math.min(time, video.duration || time)); } catch(e) {}
              var p = video.play(); if (p && p.catch) p.catch(function(){});
            }
            if (video.readyState >= 1) doSeek();
            else {
              var onReady = function(){
                video.removeEventListener('loadedmetadata', onReady);
                video.removeEventListener('canplay', onReady);
                doSeek();
              };
              video.addEventListener('loadedmetadata', onReady);
              video.addEventListener('canplay', onReady);
            }
          }

          if (nextIsFlv && window.flvjs && window.flvjs.isSupported()) {
            try {
              flvPlayer = window.flvjs.createPlayer({ type: 'flv', url: nextUrl });
              flvPlayer.attachMediaElement(video);
              flvPlayer.load();
              flvPlayer.play();
              seekAndPlay();
            } catch(e) {
              video.src = nextUrl; seekAndPlay();
            }
          } else {
            video.src = nextUrl;
            seekAndPlay();
          }
        }

        function renderDanmaku() {
          if (!danmakuEnabled) return;
          var now = video.currentTime || 0;
          if (!isPlaying) {
            lastDmTime = now;
            return;
          }

          // 后退：时间轴回跳，重置索引并清空弹幕
          if (now + 0.5 < lastDmTime) {
            danmakuIdx = 0;
            if (dmContainer) dmContainer.removeChildren();
            activeBullets = [];
            fixedTopBullets = [];
            fixedBottomBullets = [];
            for (var i = 0; i < lastByLane.length; i++) lastByLane[i] = null;
          }
          // 大幅快进：清空屏幕，并把索引跳到当前时间附近
          else if (now - lastDmTime > 1.0) {
            if (dmContainer) dmContainer.removeChildren();
            activeBullets = [];
            fixedTopBullets = [];
            fixedBottomBullets = [];
            for (var i = 0; i < lastByLane.length; i++) lastByLane[i] = null;
            while (danmakuIdx < danmakuQueue.length && danmakuQueue[danmakuIdx].time < now) {
              danmakuIdx++;
            }
          }

          lastDmTime = now;

          // 根据时间轴调度 Pixi 弹幕（滚动/顶/底）
          while (
            danmakuIdx < danmakuQueue.length &&
            danmakuQueue[danmakuIdx].time <= now + 0.25
          ) {
            var item = danmakuQueue[danmakuIdx];
            danmakuIdx++;

            var mode = item.mode || 1;
            if (mode === 4 || mode === 5) {
              spawnFixedDanmaku(item, mode);
            } else {
              spawnScrollDanmaku(item);
            }
          }
        }

        // 弹幕由共享引擎 PlayerDanmaku 负责
        ${danmakuCode}
      })();
    </script>
  </body>
</html>`;
    }, [playUrl, danmakus, showDanmaku]);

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

    const webBaseUrl = useMemo(() => {
      const b = (refererBvid || '').trim();
      return b ? `https://www.bilibili.com/video/${b}` : 'https://www.bilibili.com';
    }, [refererBvid]);

    return (
      <View style={styles.container}>
        {playerHtml ? (
          <WebView
            ref={ref}
            source={{ html: playerHtml, baseUrl: webBaseUrl }}
            style={styles.webview}
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            onMessage={handleWebMessage}
            nestedScrollEnabled={false}
            bounces={false}
            userAgent={
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0 Safari/537.36'
            }
            onLoadEnd={onLoadEnd}
          />
        ) : (
          <View style={styles.fallback} />
        )}
      </View>
    );
  }
);

FocusPlayer.displayName = 'FocusPlayer';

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

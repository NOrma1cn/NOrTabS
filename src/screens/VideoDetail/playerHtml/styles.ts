/**
 * 播放器 CSS 样式
 */

export function getPlayerStyles(): string {
  return `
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
      background-color: transparent;
      margin: 0;
      padding: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100%;
      width: 100%;
      font-family: 'Roboto', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      overflow: visible;
      touch-action: none;
      overscroll-behavior: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
    }

    html {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: transparent;
    }

    .player-root {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 100%;
      background: transparent;
      overflow: visible;
      user-select: none;
    }

    /* ===== 全屏动画系统 ===== */
    :root {
      --player-width: 100%;
      --player-height: 100%;
      --fs-duration: 0.5s;
      --fs-curve: cubic-bezier(0.4, 0, 0.2, 1);
    }

    /* 全屏容器：通过 width/height CSS transition 实现动画 */
    .fullscreen-container {
      position: absolute;
      top: 0;
      left: 0;
      width: var(--player-width);
      height: var(--player-height);
      background: #000;
      overflow: hidden;
      transition:
        width var(--fs-duration) var(--fs-curve),
        height var(--fs-duration) var(--fs-curve);
    }

    /* 全屏激活状态 */
    .fullscreen-container.is-fullscreen {
      width: 100% !important;
      height: 100% !important;
    }

    /* 内容盒：包含视频和所有 UI */
    .content-box {
      position: absolute;
      width: 100%;
      height: 100%;
      top: 0;
      left: 0;
    }

    .video-surface {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: #000;
      display: flex;
      justify-content: center;
      align-items: center;
      touch-action: none;
      overflow: hidden;
    }

    #videoElement {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      background: #000;
      object-fit: contain !important;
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

    .res-debug {
      position: absolute;
      left: 16px;
      top: 16px;
      padding: 6px 10px;
      border-radius: 10px;
      background: rgba(0,0,0,0.65);
      color: rgba(255,255,255,0.92);
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      border: 1px solid rgba(255,255,255,0.12);
      -webkit-backdrop-filter: blur(10px);
      backdrop-filter: blur(10px);
      z-index: 250;
      pointer-events: none;
      max-width: 70vw;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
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
      pointer-events: none;
    }

    .ui-overlay.hidden {
      opacity: 0;
      pointer-events: none !important;
    }

    .ui-overlay.hidden * {
      pointer-events: none !important;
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
      pointer-events: auto;
    }

    .video-title { color: var(--white); font-size: 15px; font-weight: 500; }

    /* 全屏返回按钮 */
    .fullscreen-back-btn {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.1);
      border: none;
      display: none; /* 默认隐藏，全屏时显示 */
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.2s;
      margin-right: 12px;
      flex-shrink: 0;
    }

    .fullscreen-back-btn:hover {
      background: rgba(255, 255, 255, 0.2);
    }

    .fullscreen-back-btn:active {
      background: rgba(255, 255, 255, 0.25);
      transform: scale(0.95);
    }

    .fullscreen-back-btn svg {
      width: 24px;
      height: 24px;
      fill: var(--white);
    }

    /* 全屏模式下显示返回按钮 */
    .player-root.is-fullscreen-mode .fullscreen-back-btn {
      display: flex;
    }

    .right-tools { display: flex; align-items: center; gap: 12px; }
    /* icon-only button for quality */
    .btn-icon-sm { width: 40px; height: 40px; border-radius: 8px; }

    /* Dynamic Island (quality) */
    .quality-island-wrapper { position: absolute; inset: 0; z-index: 200; pointer-events: none; display: none; }
    .quality-island-wrapper.open { pointer-events: auto; display: block; }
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
    .q-item.disabled { opacity: 0.35; cursor: not-allowed; }
    .q-item.disabled:hover { background: transparent; }
    .q-item.disabled:active { background: transparent; transform: none; }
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

    .center-controls {
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      display: flex; align-items: center; gap: 32px;
      transition: opacity 0.2s;
      pointer-events: auto;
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
      pointer-events: auto;
    }

    .time-row {
      display: flex; justify-content: space-between; align-items: center;
      font-size: 13px; color: #ddd; margin-bottom: -4px;
      font-variant-numeric: tabular-nums;
      transition: opacity 0.2s;
    }

    .seek-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .seek-wrapper {
      flex: 1;
      height: 30px;
      display: flex; align-items: center;
      cursor: pointer; position: relative;
      touch-action: none;
      transition: transform 0.2s cubic-bezier(0.2, 0, 0, 1);
    }

    .btn-fullscreen {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.1);
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.2s;
      flex-shrink: 0;
    }

    .btn-fullscreen:hover {
      background: rgba(255, 255, 255, 0.2);
    }

    .btn-fullscreen:active {
      background: rgba(255, 255, 255, 0.25);
      transform: scale(0.95);
    }

    .btn-fullscreen svg {
      width: 22px;
      height: 22px;
      fill: var(--white);
    }

    .seek-track {
      width: 100%; height: 6px;
      background: rgba(255,255,255,0.2);
      border-radius: var(--radius-track);
      position: relative; overflow: hidden;
    }

    .seek-buffer {
      position: absolute; left: 0; top: 0;
      height: 100%; width: 0%;
      background: rgba(255,255,255,0.3);
      border-radius: var(--radius-track);
      z-index: 0;
    }

    .seek-fill {
      position: relative;
      height: 100%; width: 0%;
      background: var(--md-primary);
      border-radius: var(--radius-track) 0 0 var(--radius-track);
      z-index: 1;
    }

    .seek-track.cancel {
      background: linear-gradient(90deg, rgba(255,77,79,0.25) 0%, rgba(255,106,106,0.6) 100%);
    }
    .seek-fill.cancel {
      background: linear-gradient(90deg, #ff5f6d 0%, #ffb199 100%);
    }
    .seek-thumb-rect.cancel {
      background: #ff5f6d;
      box-shadow: 0 2px 10px rgba(255,95,109,0.5);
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

    /* ===== 右侧滑出设置面板 ===== */
    .settings-panel {
      position: absolute;
      inset: 0;
      z-index: 300;
      pointer-events: none;
      display: flex;
      justify-content: flex-end;
    }

    .settings-panel.open {
      pointer-events: auto;
    }

    .settings-panel-backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0);
      transition: background 0.3s ease;
    }

    .settings-panel.open .settings-panel-backdrop {
      background: rgba(0, 0, 0, 0.5);
    }

    .settings-panel-content {
      position: relative;
      width: 340px;
      height: 100%;
      background: rgba(18, 18, 20, 0.98);
      -webkit-backdrop-filter: blur(32px);
      backdrop-filter: blur(32px);
      border-left: 1px solid rgba(255, 255, 255, 0.08);
      transform: translateX(100%);
      transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      pointer-events: auto;
    }

    .settings-panel.open .settings-panel-content {
      transform: translateX(0);
    }

    .settings-panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
    }

    .settings-panel-title {
      font-size: 16px;
      font-weight: 600;
      color: #fff;
    }

    .settings-panel-close {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.08);
      border: none;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.2s;
    }

    .settings-panel-close:hover {
      background: rgba(255, 255, 255, 0.15);
    }

    .settings-panel-content > .settings-section:first-of-type {
      flex: 1;
      overflow-y: auto;
    }

    .settings-section {
      padding: 16px 20px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .settings-section:last-child {
      border-bottom: none;
    }

    .settings-section-title {
      font-size: 12px;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.5);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 12px;
    }

    .settings-quality-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
      max-height: 200px;
      overflow-y: auto;
    }

    .settings-quality-list::-webkit-scrollbar {
      width: 4px;
    }

    .settings-quality-list::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 2px;
    }

    .settings-q-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s;
      color: rgba(255, 255, 255, 0.9);
    }

    .settings-q-item:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    .settings-q-item:active {
      background: rgba(255, 255, 255, 0.12);
    }

    .settings-q-item.active {
      background: rgba(78, 156, 255, 0.15);
    }

    .settings-q-item.disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .settings-q-item.disabled:hover {
      background: transparent;
    }

    .settings-q-name {
      font-size: 14px;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .settings-q-check {
      opacity: 0;
      color: #4e9cff;
      font-size: 16px;
    }

    .settings-q-item.active .settings-q-check {
      opacity: 1;
    }

    .settings-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 0;
      min-height: 40px;
    }

    .settings-row.clickable {
      padding: 12px;
      margin: 0 -12px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s;
    }

    .settings-row.clickable:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    .settings-row-label {
      font-size: 14px;
      color: rgba(255, 255, 255, 0.9);
      flex-shrink: 0;
    }

    .settings-slider-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      margin-left: 16px;
    }

    .settings-slider {
      flex: 1;
      height: 4px;
      -webkit-appearance: none;
      appearance: none;
      background: rgba(255, 255, 255, 0.2);
      border-radius: 2px;
      outline: none;
    }

    .settings-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 16px;
      height: 16px;
      background: #fff;
      border-radius: 50%;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
    }

    .settings-slider-value {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.6);
      min-width: 40px;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    .settings-toggle-group {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .settings-toggle {
      padding: 6px 12px;
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: transparent;
      color: rgba(255, 255, 255, 0.8);
      font-size: 12px;
      cursor: pointer;
      transition: all 0.15s;
    }

    .settings-toggle:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.3);
    }

    .settings-toggle.active {
      background: rgba(78, 156, 255, 0.2);
      border-color: #4e9cff;
      color: #4e9cff;
    }

    /* ===== CC 字幕按钮 ===== */
    .cc-button {
      margin-left: auto;
      padding: 6px 12px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.15);
      border: 1.5px solid rgba(255, 255, 255, 0.3);
      cursor: pointer;
      transition: all 0.2s ease;
      pointer-events: auto;
    }

    .cc-button:hover {
      background: rgba(255, 255, 255, 0.25);
      border-color: rgba(255, 255, 255, 0.5);
    }

    .cc-button.active {
      background: #4e9cff;
      border-color: #4e9cff;
    }

    .cc-button .cc-text {
      color: #fff;
      font-size: 13px;
      font-weight: 700;
      font-family: 'Roboto', sans-serif;
    }

    .cc-button.active .cc-text {
      color: #000;
    }


    /* ===== 溢光效果 ===== */
    .glow-engine {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: 100px;
      z-index: -1;
      filter: blur(50px) saturate(200%);
      pointer-events: none;
    }
    .glow-blob {
      position: absolute;
      border-radius: 50%;
      opacity: 0.8;
      transition: background-color 5s ease, opacity 5s ease;
      will-change: background-color, opacity;
      background-color: rgb(100, 50, 150);
    }
    .glow-b1 { width: 50%; height: 100%; left: 0; bottom: 0; }
    .glow-b2 { width: 40%; height: 80%; left: 15%; bottom: 0; }
    .glow-b3 { width: 50%; height: 100%; right: 0; bottom: 0; }
    .glow-b4 { width: 35%; height: 70%; left: 25%; bottom: 0; }
    .glow-b5 { width: 40%; height: 80%; left: 45%; bottom: 0; }
    .glow-b6 { width: 35%; height: 70%; right: 15%; bottom: 0; }

  `;
}

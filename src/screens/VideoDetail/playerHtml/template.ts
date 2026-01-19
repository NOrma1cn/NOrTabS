/**
 * 播放器 HTML 结构模板
 *
 * 双层架构说明：
 * - fullscreen-container: 外层容器，处理缩放、位移、裁剪（clip-path）
 * - content-box: 内层内容盒（16:9 视频区域），包含视频和所有 UI
 *   这样裁剪外层黑边时，UI 不会被裁掉
 */

export function getPlayerTemplate(): string {
  return `
    <!-- 全屏动画容器：用于 clip-path 动画，处理缩放、位移、裁剪 -->
    <div class="fullscreen-container" id="fullscreenContainer">

      <!-- 内容盒：16:9 视频区域，所有 UI 都在这里面，裁剪外层黑边时 UI 不会被裁掉 -->
      <div class="content-box" id="contentBox">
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
          <div class="sys-indicator" id="seekIndicator">+10s</div>
          <div class="sys-indicator" id="qualityIndicator">切换中...</div>

          <div class="res-debug" id="resDebug">--</div>

          <div class="ui-overlay hidden" id="uiLayer">
            <div class="top-bar">
              <!-- 全屏模式返回按钮 -->
              <button class="fullscreen-back-btn" id="fullscreenBackBtn">
                <svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
              </button>
              <div class="video-title">Bilibili Focus Player</div>
              <!-- CC 字幕按钮 - 右上角，跟随 UI 层显示 -->
              <button class="cc-button" id="btnCC" style="display:none;">
                <span class="cc-text">CC</span>
              </button>
            </div>

            <div class="center-controls">
              <button class="btn-rect btn-control-lg" id="btnDanmakuToggle" title="弹幕开关">
                <svg viewBox="0 0 24 24" id="iconDanmaku"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/></svg>
              </button>
              <button class="btn-rect btn-play-primary" id="btnPlay">
                <svg viewBox="0 0 24 24" id="iconPlay"><path d="M8 5v14l11-7z"/></svg>
              </button>
              <button class="btn-rect btn-control-lg" id="btnSettings" title="设置">
                <svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>
              </button>
            </div>

            <div class="bottom-bar">
              <div class="time-row" id="smallTimeRow">
                <span id="currentTimeText">00:00</span>
                <span id="durationText" style="opacity:0.7">--:--</span>
              </div>

              <div class="seek-row">
                <div class="seek-wrapper" id="seekBar">
                  <div class="seek-track" id="seekTrack">
                    <div class="seek-buffer" id="seekBuffer"></div>
                    <div class="seek-fill" id="seekFill"></div>
                  </div>
                  <div class="seek-thumb-rect" id="seekThumb"></div>
                </div>
                <button class="btn-fullscreen" id="btnFullscreen" title="全屏">
                  <svg viewBox="0 0 24 24" id="iconFullscreen"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
                </button>
              </div>
            </div>
          </div>

          <!-- In-player Dynamic Island for Quality (保留但不再从按钮打开) -->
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

          <!-- 右侧滑出设置面板 -->
          <div class="settings-panel" id="settingsPanel">
            <div class="settings-panel-backdrop" id="settingsPanelBackdrop"></div>
            <div class="settings-panel-content">
              <div class="settings-panel-header">
                <span class="settings-panel-title">设置</span>
                <button class="settings-panel-close" id="settingsPanelClose">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                </button>
              </div>

              <!-- 清晰度选择 -->
              <div class="settings-section">
                <div class="settings-section-title">画质</div>
                <div class="settings-quality-list" id="settingsQualityList"></div>
              </div>

              <!-- 弹幕设置 -->
              <div class="settings-section">
                <div class="settings-section-title">弹幕</div>

                <div class="settings-row">
                  <span class="settings-row-label">透明度</span>
                  <div class="settings-slider-wrap">
                    <input type="range" min="30" max="100" value="100" id="settingsOpacitySlider" class="settings-slider" />
                    <span class="settings-slider-value" id="settingsOpacityLabel">100%</span>
                  </div>
                </div>

                <div class="settings-row">
                  <span class="settings-row-label">密度</span>
                  <div class="settings-slider-wrap">
                    <input type="range" min="0" max="60" value="0" id="settingsDensitySlider" class="settings-slider" />
                    <span class="settings-slider-value" id="settingsDensityLabel">默认</span>
                  </div>
                </div>

                <div class="settings-row">
                  <span class="settings-row-label">显示区域</span>
                  <div class="settings-slider-wrap">
                    <input type="range" min="50" max="100" value="100" id="settingsAreaSlider" class="settings-slider" />
                    <span class="settings-slider-value" id="settingsAreaLabel">100%</span>
                  </div>
                </div>

                <div class="settings-row">
                  <span class="settings-row-label">屏蔽类型</span>
                  <div class="settings-toggle-group">
                    <button class="settings-toggle" id="settingsBlockScrollBtn">滚动</button>
                    <button class="settings-toggle" id="settingsBlockTopBtn">顶部</button>
                    <button class="settings-toggle" id="settingsBlockBottomBtn">底部</button>
                    <button class="settings-toggle" id="settingsBlockColorBtn">彩色</button>
                  </div>
                </div>
              </div>

              <!-- 播放设置 -->
              <div class="settings-section">
                <div class="settings-section-title">播放</div>
                <div class="settings-row clickable" id="settingsFullscreenBtn">
                  <span class="settings-row-label">全屏播放</span>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" style="opacity:0.7"><path d="M7 14h2v3h3v2H7v-5zm0-4h2V7h3V5H7v5zm9 7v-3h2v5h-5v-2h3zm-3-12v-2h5v5h-2V7h-3z"/></svg>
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
      </div>
    </div>
  `;
}

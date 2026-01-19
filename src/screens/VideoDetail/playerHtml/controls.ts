/**
 * 播放控制和手势处理
 */

export function getControlsCode(): string {
  return `
        // 播放/暂停按钮
        btnPlay.addEventListener('click', function(e) {
          e.stopPropagation();
          if (video.paused) {
            var p = video.play();
            if (p && p.catch) p.catch(function(){});
          } else {
            video.pause();
          }
        });

        // 弹幕开关按钮
        function updateDanmakuIcon() {
          if (!iconDanmaku) return;
          if (danmakuEnabled) {
            // 弹幕开启图标
            iconDanmaku.innerHTML = '<path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/>';
            iconDanmaku.parentElement.style.opacity = '1';
          } else {
            // 弹幕关闭图标（带斜线）
            iconDanmaku.innerHTML = '<path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/><path d="M2.5 2.5l19 19" stroke="currentColor" stroke-width="2"/>';
            iconDanmaku.parentElement.style.opacity = '0.5';
          }
        }
        if (btnDanmakuToggle) {
          btnDanmakuToggle.addEventListener('click', function(e) {
            e.stopPropagation();
            danmakuEnabled = !danmakuEnabled;
            updateDanmakuIcon();
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_danmaku', enabled: danmakuEnabled }));
              }
            } catch (err) {}
          });
        }

        // 设置按钮 - 打开侧边设置面板
        if (btnSettings) {
          btnSettings.addEventListener('click', function(e) {
            e.stopPropagation();
            openSettingsPanel();
          });
        }

        // 侧边设置面板控制
        function openSettingsPanel() {
          if (settingsPanel) {
            settingsPanel.classList.add('open');
            clearTimeout(hideTimer);
            renderSettingsQualityList();
            syncSettingsUIFromConfig();
          }
        }

        function closeSettingsPanel() {
          if (settingsPanel) {
            settingsPanel.classList.remove('open');
            if (isPlaying) scheduleHide();
          }
        }

        if (settingsPanelBackdrop) {
          settingsPanelBackdrop.addEventListener('click', function(e) {
            e.stopPropagation();
            closeSettingsPanel();
          });
        }

        if (settingsPanelClose) {
          settingsPanelClose.addEventListener('click', function(e) {
            e.stopPropagation();
            closeSettingsPanel();
          });
        }

        // 全屏按钮（在设置面板中）
        if (settingsFullscreenBtn) {
          settingsFullscreenBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_fullscreen' }));
              }
            } catch (err) {}
            closeSettingsPanel();
          });
        }

        // 底部全屏按钮
        var btnFullscreen = document.getElementById('btnFullscreen');
        var iconFullscreen = document.getElementById('iconFullscreen');
        var isFullscreenMode = false;

        function updateFullscreenIcon() {
          if (!iconFullscreen) return;
          if (isFullscreenMode) {
            // 退出全屏图标
            iconFullscreen.innerHTML = '<path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/>';
          } else {
            // 进入全屏图标
            iconFullscreen.innerHTML = '<path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/>';
          }
        }

        if (btnFullscreen) {
          btnFullscreen.addEventListener('click', function(e) {
            e.stopPropagation();
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_fullscreen' }));
              }
            } catch (err) {}
          });
        }

        // 全屏返回按钮
        var fullscreenBackBtn = document.getElementById('fullscreenBackBtn');
        if (fullscreenBackBtn) {
          fullscreenBackBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_fullscreen' }));
              }
            } catch (err) {}
          });
        }

        // 设置全屏 UI 模式（控制播放器内部 UI 显示）
        function setFullscreenMode(state) {
          isFullscreenMode = !!state;
          updateFullscreenIcon();
          if (playerRoot) {
            if (isFullscreenMode) {
              playerRoot.classList.add('is-fullscreen-mode');
            } else {
              playerRoot.classList.remove('is-fullscreen-mode');
            }
          }
        }

        // 暴露给全局
        window.setFullscreenMode = setFullscreenMode;

        // 进度条拖拽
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
          var clientY = e.type.indexOf('touch') !== -1 ? e.touches[0].clientY : e.clientY;
          var rect = seekBar.getBoundingClientRect();
          if (!rect || !rect.width) return;
          // 上划取消：离开进度条区域一定距离则取消本次拖动，不改进度
          if (clientY < rect.top - 40) {
            dragCancel = true;
            if (seekTrack) seekTrack.classList.add('cancel');
            if (seekFill) seekFill.classList.add('cancel');
            if (seekThumb) seekThumb.classList.add('cancel');
          } else {
            dragCancel = false;
            if (seekTrack) seekTrack.classList.remove('cancel');
            if (seekFill) seekFill.classList.remove('cancel');
            if (seekThumb) seekThumb.classList.remove('cancel');
          }
          var percentage = ((clientX - rect.left) / rect.width) * 100;
          updateProgress(percentage);
        }

        function endDrag() {
          if (!isDragging) return;
          isDragging = false;
          playerRoot.classList.remove('is-scrubbing');

          var base = TOTAL_SECONDS || video.duration || 0;
          if (base > 0 && !dragCancel) {
            video.currentTime = (lastPercent / 100) * base;
          }
          dragCancel = false;
          if (seekTrack) seekTrack.classList.remove('cancel');
          if (seekFill) seekFill.classList.remove('cancel');
          if (seekThumb) seekThumb.classList.remove('cancel');
          try { syncFromVideo(); } catch(_) {}

          if (isPlaying) scheduleHide();

          document.removeEventListener('touchmove', handleDrag);
          document.removeEventListener('touchend', endDrag);
          document.removeEventListener('mousemove', handleDrag);
          document.removeEventListener('mouseup', endDrag);
        }

        seekBar.addEventListener('touchstart', startDrag, { passive: false });
        seekBar.addEventListener('mousedown', startDrag);

        // 快进/快退
        function nudge(delta) {
          var base = TOTAL_SECONDS || video.duration || 0;
          if (!base) return;
          var next = (video.currentTime || 0) + delta;
          if (next < 0) next = 0;
          if (next > base) next = base;
          video.currentTime = next;
          syncFromVideo();
        }

        // UI 显示/隐藏
        var uiForceHideUntil = 0;

        function showUI() {
          if (uiForceHideUntil && Date.now() < uiForceHideUntil) return;
          uiLayer.classList.remove('hidden');
        }

        function toggleUI() {
          if (uiLayer.classList.contains('hidden')) {
            showUI();
            if (isPlaying) scheduleHide();
          } else {
            uiLayer.classList.add('hidden');
            uiForceHideUntil = Date.now() + 400; // 防止同一次点击引起的回弹
            clearTimeout(hideTimer);
            try { closeQualityIsland(); } catch(_) {}
          }
        }

        // 单击/双击处理
        var suppressClickUntil = 0;
        document.addEventListener('click', function(e){
          try {
            if (suppressClickUntil && Date.now() < suppressClickUntil) {
              if (e && e.preventDefault) e.preventDefault();
              if (e && e.stopPropagation) e.stopPropagation();
              return false;
            }
          } catch(_) {}
        }, true);

        touchArea.addEventListener('touchstart', function(e) {
          if (e && e.preventDefault) e.preventDefault();
          if (!e.touches || !e.touches.length) return;
          var t = e.touches[0];
          startX = t.clientX;
          startY = t.clientY;
          lastTapX = t.clientX;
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

          // 如果清晰度窗口仍处于 open，单击优先关闭它
          try {
            if (qiWrap && qiWrap.classList && qiWrap.classList.contains('open')) {
              closeQualityIsland();
              return;
            }
          } catch(_) {}

          var now = Date.now();
          if (now - lastTapTime < 260) {
            lastTapTime = 0;
            if (singleTapTimer) {
              clearTimeout(singleTapTimer);
              singleTapTimer = null;
            }
            // 双击：左右区域快进/快退 10s
            var rect = playerRoot.getBoundingClientRect();
            var midX = rect.left + rect.width / 2;
            if (lastTapX < midX) {
              nudge(-10);
              showIndicator(seekIndicator, '-10s');
            } else {
              nudge(10);
              showIndicator(seekIndicator, '+10s');
            }
          } else {
            lastTapTime = now;
            singleTapTimer = setTimeout(function() {
              try {
                if (uiLayer && uiLayer.classList && uiLayer.classList.contains('hidden')) {
                  suppressClickUntil = Date.now() + 450;
                } else {
                  suppressClickUntil = 0;
                }
              } catch(_) { suppressClickUntil = 0; }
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

        // CC 字幕按钮
        function updateCCButtonState() {
          if (!btnCC) return;
          if (subtitleEnabled) {
            btnCC.classList.add('active');
          } else {
            btnCC.classList.remove('active');
          }
        }

        if (btnCC) {
          btnCC.addEventListener('click', function(e) {
            e.stopPropagation();
            subtitleEnabled = !subtitleEnabled;
            updateCCButtonState();
            // 通知 RN 端状态变化
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_subtitle', enabled: subtitleEnabled }));
              }
            } catch (err) {}
          });
        }

  `;
}

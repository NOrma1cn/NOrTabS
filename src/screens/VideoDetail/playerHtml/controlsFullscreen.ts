/**
 * 全屏模式专用控制逻辑
 * 包含锁定、倍速、手势等全屏专属功能
 */

export function getFullscreenControlsCode(): string {
  return `
        // ===== 全屏模式状态 =====
        var isFullscreenMode = false;
        var isUILocked = false;
        var currentSpeed = 1.0;
        var speedOptions = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

        // ===== 全屏模式切换 =====
        function setFullscreenMode(enabled) {
          isFullscreenMode = enabled;
          if (enabled) {
            document.body.classList.add('fullscreen-mode');
          } else {
            document.body.classList.remove('fullscreen-mode');
            // 退出全屏时解除锁定
            if (isUILocked) {
              toggleUILock();
            }
          }
          updateFullscreenIcon();
        }

        // ===== UI 锁定功能 =====
        var lockBtn = document.getElementById('fullscreenLockBtn');
        var lockIcon = document.getElementById('lockIcon');

        function toggleUILock() {
          isUILocked = !isUILocked;
          if (isUILocked) {
            document.body.classList.add('ui-locked');
            if (lockBtn) lockBtn.classList.add('locked');
            updateLockIcon();
            // 锁定时隐藏 UI
            uiLayer.classList.add('hidden');
          } else {
            document.body.classList.remove('ui-locked');
            if (lockBtn) lockBtn.classList.remove('locked');
            updateLockIcon();
          }
        }

        function updateLockIcon() {
          if (!lockIcon) return;
          if (isUILocked) {
            // 锁定图标
            lockIcon.innerHTML = '<path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>';
          } else {
            // 解锁图标
            lockIcon.innerHTML = '<path d="M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-9h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6h1.9c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm0 12H6V10h12v10z"/>';
          }
        }

        if (lockBtn) {
          lockBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleUILock();
          });
        }

        // 锁定状态下点击屏幕只显示锁定按钮
        document.addEventListener('touchend', function(e) {
          if (isUILocked && isFullscreenMode) {
            // 如果点击的是锁定按钮，不处理
            if (lockBtn && lockBtn.contains(e.target)) return;
            // 显示锁定按钮一段时间
            if (lockBtn) {
              lockBtn.style.opacity = '1';
              setTimeout(function() {
                if (isUILocked) {
                  lockBtn.style.opacity = '0.3';
                }
              }, 2000);
            }
            e.preventDefault();
            e.stopPropagation();
          }
        }, true);

        // ===== 返回按钮 =====
        var backBtn = document.getElementById('fullscreenBackBtn');
        if (backBtn) {
          backBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            // 通知 RN 退出全屏
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_fullscreen' }));
              }
            } catch (err) {}
          });
        }

        // ===== 倍速控制 =====
        var speedSelector = document.getElementById('fullscreenSpeedSelector');
        var speedBtn = document.getElementById('quickSpeedBtn');

        function showSpeedSelector() {
          if (speedSelector) {
            speedSelector.classList.add('visible');
            renderSpeedOptions();
          }
        }

        function hideSpeedSelector() {
          if (speedSelector) {
            speedSelector.classList.remove('visible');
          }
        }

        function renderSpeedOptions() {
          if (!speedSelector) return;
          speedSelector.innerHTML = '';
          speedOptions.forEach(function(speed) {
            var btn = document.createElement('button');
            btn.className = 'speed-option' + (speed === currentSpeed ? ' active' : '');
            btn.textContent = speed === 1.0 ? '1x' : speed + 'x';
            btn.addEventListener('click', function(e) {
              e.stopPropagation();
              setPlaybackSpeed(speed);
              hideSpeedSelector();
            });
            speedSelector.appendChild(btn);
          });
        }

        function setPlaybackSpeed(speed) {
          currentSpeed = speed;
          if (video) {
            video.playbackRate = speed;
          }
          // 更新按钮状态
          if (speedBtn) {
            var label = speedBtn.querySelector('.speed-label');
            if (label) {
              label.textContent = speed === 1.0 ? '1x' : speed + 'x';
            }
          }
          // 通知 RN
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'speed_change', speed: speed }));
            }
          } catch (err) {}
        }

        if (speedBtn) {
          speedBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            if (speedSelector && speedSelector.classList.contains('visible')) {
              hideSpeedSelector();
            } else {
              showSpeedSelector();
            }
          });
        }

        // 点击其他区域关闭倍速选择器
        document.addEventListener('click', function(e) {
          if (speedSelector && speedSelector.classList.contains('visible')) {
            if (!speedSelector.contains(e.target) && e.target !== speedBtn) {
              hideSpeedSelector();
            }
          }
        });

        // ===== 快捷弹幕按钮 =====
        var quickDanmakuBtn = document.getElementById('quickDanmakuBtn');
        if (quickDanmakuBtn) {
          quickDanmakuBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            danmakuEnabled = !danmakuEnabled;
            updateDanmakuIcon();
            updateQuickDanmakuBtn();
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'toggle_danmaku', enabled: danmakuEnabled }));
              }
            } catch (err) {}
          });
        }

        function updateQuickDanmakuBtn() {
          if (!quickDanmakuBtn) return;
          if (danmakuEnabled) {
            quickDanmakuBtn.classList.add('active');
          } else {
            quickDanmakuBtn.classList.remove('active');
          }
        }

        // ===== 全屏手势增强 =====
        var gestureHintLeft = document.getElementById('gestureHintLeft');
        var gestureHintRight = document.getElementById('gestureHintRight');

        function showGestureHint(side, text) {
          var hint = side === 'left' ? gestureHintLeft : gestureHintRight;
          if (!hint) return;
          hint.textContent = text;
          hint.classList.add('show');
          setTimeout(function() {
            hint.classList.remove('show');
          }, 800);
        }

        // 全屏模式下的长按快进
        var longPressTimer = null;
        var isLongPressing = false;
        var originalSpeed = 1.0;

        function startLongPress() {
          if (!isFullscreenMode) return;
          longPressTimer = setTimeout(function() {
            isLongPressing = true;
            originalSpeed = video.playbackRate;
            video.playbackRate = 2.0;
            showIndicator(seekIndicator, '2x 快进中...');
          }, 500);
        }

        function endLongPress() {
          if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
          }
          if (isLongPressing) {
            isLongPressing = false;
            video.playbackRate = originalSpeed;
            showIndicator(seekIndicator, '恢复 ' + originalSpeed + 'x');
          }
        }

        // 在全屏模式下，中央区域长按触发快进
        touchArea.addEventListener('touchstart', function(e) {
          if (!isFullscreenMode || isUILocked) return;
          var rect = playerRoot.getBoundingClientRect();
          var x = e.touches[0].clientX;
          var centerStart = rect.left + rect.width * 0.3;
          var centerEnd = rect.left + rect.width * 0.7;
          if (x > centerStart && x < centerEnd) {
            startLongPress();
          }
        }, { passive: true });

        touchArea.addEventListener('touchend', function() {
          endLongPress();
        }, { passive: true });

        touchArea.addEventListener('touchcancel', function() {
          endLongPress();
        }, { passive: true });

        // ===== 初始化 =====
        updateLockIcon();
        updateQuickDanmakuBtn();
  `;
}

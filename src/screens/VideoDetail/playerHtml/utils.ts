/**
 * 播放器工具函数
 */

export function getUtilsCode(): string {
  return `
        function notifyEnded(tag) {
          if (endedNotified) return;
          endedNotified = true;
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ended', tag: tag || 'video' }));
            }
          } catch (_) {}
        }

        function resetEndedFlag() {
          endedNotified = false;
        }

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

        function updateBufferProgress() {
          if (!video || !seekBuffer) return;
          var base = TOTAL_SECONDS || video.duration || 0;
          if (!base) return;
          var buffered = video.buffered;
          if (!buffered || buffered.length === 0) {
            seekBuffer.style.width = '0%';
            return;
          }
          // 找到包含当前播放位置的缓冲区段，或者最远的缓冲结束点
          var currentTime = video.currentTime || 0;
          var bufferEnd = 0;
          for (var i = 0; i < buffered.length; i++) {
            var start = buffered.start(i);
            var end = buffered.end(i);
            // 如果当前时间在这个区段内，使用这个区段的结束点
            if (currentTime >= start && currentTime <= end) {
              bufferEnd = end;
              break;
            }
            // 否则记录最远的缓冲点
            if (end > bufferEnd) {
              bufferEnd = end;
            }
          }
          var bufferPercent = (bufferEnd / base) * 100;
          seekBuffer.style.width = Math.min(100, bufferPercent) + '%';
        }

        function syncFromVideo() {
          if (isDragging) return; // 拖拽期间不要被播放器时间回写打断
          var base = TOTAL_SECONDS || video.duration || 0;
          if (!base) return;
          var percent = (video.currentTime || 0) / base * 100;
          updateProgress(percent);
          updateBufferProgress();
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
              try { closeQualityIsland && closeQualityIsland(); } catch(_) {}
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
  `;
}

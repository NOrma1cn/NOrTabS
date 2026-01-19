/**
 * RN 消息处理逻辑
 */

export function getMessageHandlerCode(): string {
  return `
        // ===== 全屏动画系统 (scale + clip-path 方案) =====
        var fullscreenContainer = document.getElementById('fullscreenContainer');
        var isFullscreenMode = false;

        /**
         * 设置播放器尺寸参数（CSS 变量）
         */
        function setPlayerSize(width, height) {
          var root = document.documentElement;
          root.style.setProperty('--player-width', width);
          root.style.setProperty('--player-height', height);
        }

        /**
         * 切换全屏状态（通过 CSS class 触发 transition 动画）
         */
        function setFullscreenState(toFullscreen) {
          if (!fullscreenContainer) return;
          isFullscreenMode = toFullscreen;

          if (toFullscreen) {
            fullscreenContainer.classList.add('is-fullscreen');
          } else {
            fullscreenContainer.classList.remove('is-fullscreen');
          }
        }

        // 暴露给全局
        window.setPlayerSize = setPlayerSize;
        window.setFullscreenState = setFullscreenState;

        // 消息处理函数 - 暴露到全局以支持 injectJavaScript 调用
        function handleIncomingMessage(ev) {
          try {
            var rawData = ev && ev.data;

            // 调试：记录原始数据类型和长度
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                var dataType = typeof rawData;
                var len = typeof rawData === 'string' ? rawData.length : 0;
                var preview = typeof rawData === 'string' ? rawData.substring(0, 50) : String(rawData).substring(0, 50);
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-MSG] raw data type:', dataType, 'length:', len, 'preview:', preview] }));
              }
            } catch(_) {}

            // 跳过非字符串数据（如来自其他源的 MessageEvent）
            if (typeof rawData !== 'string') return;

            var data = rawData ? JSON.parse(rawData) : null;
            if (!data || !data.type) return;

            // 调试日志
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-MSG] received:', data.type] }));
              }
            } catch(_) {}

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
              qualityOptions = normalizeQualityOptions(incoming);
              if (!selectedQn && qualityOptions.length > 0) {
                for (var qi = 0; qi < qualityOptions.length; qi++) {
                  if (!qualityOptions[qi].disabled) {
                    selectedQn = qualityOptions[qi].qn;
                    break;
                  }
                }
              }
              renderQualityIsland();
            } else if (data.type === 'danmaku' && Array.isArray(data.payload)) {
              // 接收弹幕池数据
              if (typeof setDanmakuPool === 'function') {
                setDanmakuPool(data.payload);
              }
            } else if (data.type === 'danmaku_config') {
              var cfg = data.payload || {};
              if (typeof cfg.opacity === 'number') danmakuConfig.opacity = cfg.opacity;
              if (typeof cfg.fontSize === 'number') danmakuConfig.fontSize = cfg.fontSize;
              if (typeof cfg.area === 'number') danmakuConfig.area = cfg.area;
              if (typeof cfg.density === 'number') danmakuConfig.density = cfg.density;
              if (typeof cfg.blockScroll === 'boolean') danmakuConfig.blockScroll = cfg.blockScroll;
              if (typeof cfg.blockTop === 'boolean') danmakuConfig.blockTop = cfg.blockTop;
              if (typeof cfg.blockBottom === 'boolean') danmakuConfig.blockBottom = cfg.blockBottom;
              if (typeof cfg.blockColor === 'boolean') danmakuConfig.blockColor = cfg.blockColor;
              // 更新轨道数量
              if (typeof updateLaneCount === 'function') updateLaneCount();
              syncDmUIFromConfig();
            } else if (data.type === 'switch_url') {
              var nu = data.url || '';
              var tt = Number(data.time || 0) || 0;
              switchToUrl(nu, tt);
            } else if (data.type === 'dash_sources') {
              try {
                if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-DASH] processing dash_sources'] }));
                }
              } catch(_) {}
              var dash = data.payload && (data.payload.dash || data.payload);
              var desiredQn = Number(data.payload && data.payload.qn) || 0;
              var codecPref = (data.payload && data.payload.codecPreference) || 'auto';
              userCodecPreference = codecPref;
              var audioPref = Number(data.payload && data.payload.audioPreferId) || 0;
              audioPreferredId = audioPref > 0 ? audioPref : null;
              if (dash) {
                try {
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-DASH] has dash data, video:', (dash.video||[]).length, 'audio:', (dash.audio||[]).length] }));
                  }
                } catch(_) {}
                var filteredVideos = filterPreferredVideoList(dash.video, codecPref);
                filteredVideos = filteredVideos.slice().sort(function(a,b){ return (Number(a.bandwidth||0)||0) - (Number(b.bandwidth||0)||0); });
                lastDashAudioList = filterPreferredAudioList(dash.audio);
                var xml = buildMPDFromDash({ __preserveVideoOrder: true, video: filteredVideos, __preserveAudioOrder: true, audio: lastDashAudioList, duration: dash.duration, minBufferTime: dash.minBufferTime });
                lastDashVideoList = filteredVideos;
                lastDashIndexByQn = null;
                lastDashRaw = dash;
                lastDashDesiredQn = desiredQn;
                try {
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-DASH] calling initDash, filteredVideos:', filteredVideos.length, 'xml length:', xml.length] }));
                  }
                } catch(_) {}
                initDash(xml, Number(data.payload && data.payload.time || 0) || 0);
                try {
                  if (!qualityOptions || !Array.isArray(qualityOptions) || qualityOptions.length === 0) {
                    refreshOptionsFromDash();
                  }
                } catch(_) {}
              }
            } else if (data.type === 'set_dash_quality') {
              var qn = Number(data.qn || 0) || 0;
              var instant = !!(data.instant);
              lastDashDesiredQn = qn;
              if (dashPlayer && lastDashVideoList && lastDashVideoList.length) {
                if (dashAutoPlayPending) {
                  return;
                }
                var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
                var targetH = 0;
                if (qn >= 120) targetH = 2160;
                else if (qn >= 116) targetH = 1440;
                else if (qn >= 80) targetH = 1080;
                else if (qn >= 64) targetH = 720;
                else if (qn >= 32) targetH = 480;
                else targetH = 360;

                var idx2 = -1;
                var bestBw2 = -1;
                for (var mi2 = 0; mi2 < infos.length; mi2++) {
                  var info2 = infos[mi2] || {};
                  if (Number(info2.height || 0) === targetH) {
                    var bw2 = Number(info2.bitrate || 0) || 0;
                    if (bw2 > bestBw2) { bestBw2 = bw2; idx2 = mi2; }
                  }
                }

                var targetLabel = qnToLabel(qn);
                showIndicator(qualityIndicator, '切换至 ' + targetLabel);

                if (idx2 >= 0) {
                  try {
                    if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false);
                    dashPlayer.setQualityFor('video', idx2, instant);
                    setTimeout(function(){
                      refreshResDebug();
                      notifyActualQuality('dash_set_quality_seamless');
                    }, 500);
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
            } else if (data.type === 'reload') {
              try { showLoading(); } catch(_) {}
              if (lastDashRaw && lastDashVideoList) {
                try {
                  var xml2 = buildMPDFromDash({ __preserveVideoOrder: true, video: lastDashVideoList, __preserveAudioOrder: true, audio: filterPreferredAudioList(lastDashRaw.audio || []), duration: lastDashRaw.duration, minBufferTime: lastDashRaw.minBufferTime });
                  initDash(xml2, Math.max(video.currentTime || 0, 0));
                } catch(_) {}
              } else if (currentUrl) {
                switchToUrl(currentUrl, Math.max(video.currentTime || 0, 0));
              } else if (url) {
                switchToUrl(url, Math.max(video.currentTime || 0, 0));
              }
            } else if (data.type === 'subtitle_available') {
              // 显示 CC 按钮（有字幕可用）
              console.log('[Player] received subtitle_available, btnCC:', !!btnCC);
              hasSubtitle = true;
              if (btnCC) {
                btnCC.style.display = 'block';
                console.log('[Player] CC button shown');
              }
            } else if (data.type === 'subtitle_data') {
              // 接收字幕内容数据（不影响按钮显示状态）
              var subs = Array.isArray(data.payload) ? data.payload : [];
              subtitleData = subs;
            } else if (data.type === 'set_subtitle_enabled') {
              // 设置字幕开关状态
              subtitleEnabled = !!(data.enabled);
              if (typeof updateCCButtonState === 'function') updateCCButtonState();
            } else if (data.type === 'set_fullscreen') {
              // 同步全屏状态到 WebView
              var fsState = !!(data.state);

              // 触发状态切换（CSS transition 动画）
              if (typeof setFullscreenMode === 'function') {
                setFullscreenMode(fsState);
              }
              if (typeof window.setFullscreenState === 'function') {
                window.setFullscreenState(fsState);
              }
            } else if (data.type === 'init_player_size') {
              // 初始化播放器尺寸参数（不切换状态）
              var playerWidth = data.width || '100%';
              var playerHeight = data.height || '100%';

              if (typeof window.setPlayerSize === 'function') {
                window.setPlayerSize(playerWidth, playerHeight);
              }
            }
          } catch (e) {}
        }

        // 暴露 handleIncomingMessage 到全局，以支持 injectJavaScript 调用
        window.handleIncomingMessage = handleIncomingMessage;

        // RN -> Web 双通道监听
        window.addEventListener('message', handleIncomingMessage);
        if (document && document.addEventListener) {
          document.addEventListener('message', handleIncomingMessage);
        }

        // 通知 React Native：播放器 UI 初始化完成
        // 等待 dash.js 加载完成后再发送 player_ready
        var dashCheckCount = 0;
        function checkAndNotifyReady() {
          dashCheckCount++;
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-READY] check #' + dashCheckCount + ', dashjs:', !!window.dashjs, 'flvjs:', !!window.flvjs] }));
            }
          } catch(_) {}

          if (window.dashjs) {
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'player_ready' }));
              }
            } catch (e) {}
          } else if (dashCheckCount < 50) {
            // dash.js 还没加载完成，等待 100ms 后重试（最多等待 5 秒）
            setTimeout(checkAndNotifyReady, 100);
          } else {
            // 超时，仍然发送 player_ready，但记录警告
            try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'error', args: ['[WV-READY] dash.js load timeout after 5s'] }));
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'player_ready' }));
              }
            } catch (e) {}
          }
        }
        checkAndNotifyReady();
  `;
}

/**
 * 清晰度面板逻辑
 */

export function getQualityPanelCode(): string {
  return `
        // 清晰度标签映射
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
          if (h >= 2000) return 120;   // 8K/4K
          if (h >= 1440) return 116;   // 1080P60/高帧率大多在此以上
          if (h >= 1080) return 80;    // 1080P
          if (h >= 540)  return 64;    // 720P 变体有时是 540/544
          if (h >= 400)  return 32;    // 480P
          if (h >= 280)  return 16;    // 360P
          return 6;
        }

        function qnOrder(q){ q=Number(q||0); return -q; } // 按 qn 从高到低排序

        function normalizeQualityOptions(opts){
          var arr = Array.isArray(opts) ? opts.slice() : [];
          // dedup by qn keep first
          var seen = {};
          var out = [];
          for (var i=0;i<arr.length;i++){
            var o=arr[i]||{};
            var k=Number(o.qn||o.id||0)||0;
            if (k > 0 && !seen[k]){
              seen[k]=1;
              out.push({ qn:k, text: o.text || o.name || qnToLabel(k), tag: o.tag, disabled: !!o.disabled });
            }
          }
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
              row.className = 'q-item' + ((activeQn && opt.qn === activeQn) ? ' active' : '') + (opt.disabled ? ' disabled' : '');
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
                if (opt.disabled) return;
                // 【无感切换】：检查目标 qn 是否在当前 MPD 中
                var qnInCurrent = false;
                if (lastDashVideoList && lastDashVideoList.length) {
                  for (var cc = 0; cc < lastDashVideoList.length; cc++) {
                    if (Number(lastDashVideoList[cc] && lastDashVideoList[cc].id || 0) === opt.qn) { qnInCurrent = true; break; }
                  }
                }
                // 先在 WebView 侧即时切换（若 dash 存在且 qn 在当前 MPD 中）
                try {
                  if (dashPlayer && qnInCurrent) {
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
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select_quality', qn: opt.qn, tag: opt.tag || null }));
                  }
                } catch (e) {}
                selectedQn = opt.qn;
                lastDashDesiredQn = opt.qn;
                if (qiWrap) setTimeout(function(){ try { closeQualityIsland(); } catch(_) {} }, 200);
              });
              qiList.appendChild(row);
            })(qualityOptions[i]);
          }
        }

        function openQualityIsland() {
          renderQualityIsland();
          dmSettingsCollapsed = true;
          updateDmSettingsCollapse();
          if (qiWrap) {
            try { qiWrap.style.display = 'block'; } catch(_) {}
            qiWrap.classList.add('open');
          }
        }

        function closeQualityIsland() {
          try {
            if (qiWrap) {
              qiWrap.classList.remove('open');
              qiWrap.style.display = 'none';
            }
          } catch(_) {}
          // 关闭时复位弹幕设置折叠
          try {
            dmSettingsCollapsed = true;
            updateDmSettingsCollapse();
          } catch(_) {}
        }

        function toggleQualityIsland() {
          if (qiWrap && qiWrap.classList && qiWrap.classList.contains('open')) {
            closeQualityIsland();
          } else {
            openQualityIsland();
          }
        }

        if (qiBackdrop) {
          qiBackdrop.addEventListener('click', function(){ try { closeQualityIsland(); } catch(_) {} });
        }
        var qiBox = document.querySelector('.quality-island-box');
        if (qiBox) {
          ['click','mousedown','mouseup','touchstart','touchend','touchmove'].forEach(function(evName){
            qiBox.addEventListener(evName, function(ev){ ev.stopPropagation(); });
          });
        }

        // 刷新实际分辨率显示
        function refreshResDebug() {
          if (!resDebug) return;
          var vw = 0, vh = 0; var curQn = null; var idxCur = null; var curBw = null;
          try {
            if (dashPlayer && lastDashVideoList) {
              var idxq = dashPlayer.getQualityFor && dashPlayer.getQualityFor('video');
              if (typeof idxq === 'number' && idxq >= 0) {
                idxCur = idxq;
                var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
                var info = (infos && infos.length) ? (infos[idxq] || null) : null;
                var rep = info ? pickDashRepForInfo(info) : null;
                if (rep) {
                  curQn = Number(rep.id || 0) || null;
                  curBw = Number((info && info.bitrate) || rep.bandwidth || 0) || 0;
                }
              }
            }
          } catch (e) {}
          // 分辨率以 video 元素的真实解码尺寸为准
          vw = Number(video.videoWidth || 0) || 0;
          vh = Number(video.videoHeight || 0) || 0;
          var actualQn = (vh > 0) ? heightToQn(vh) : null;
          var text = (vw>0 && vh>0) ? (vw + 'x' + vh) : '--';
          if (actualQn) {
            text += ' • ' + qnToLabel(actualQn);
          }
          if (idxCur != null) {
            text += ' • idx ' + idxCur;
          }
          if (curQn && (!actualQn || curQn !== actualQn)) {
            text += ' • 轨 ' + qnToLabel(curQn);
            text += ' • id ' + curQn;
          }
          if (curBw) {
            text += ' ? ' + Math.round(curBw/1000) + 'kbps';
          }
          // 音频码率调试
          var audioInfo = null;
          try {
            if (dashPlayer && lastDashAudioList && lastDashAudioList.length) {
              var aidx = dashPlayer.getQualityFor && dashPlayer.getQualityFor('audio');
              if (typeof aidx === 'number' && aidx >= 0) {
                var aInfos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('audio')) || [];
                var aInfo = (aInfos && aInfos.length) ? (aInfos[aidx] || null) : null;
                var repA = lastDashAudioList[Math.min(aidx, lastDashAudioList.length - 1)] || null;
                var abw = Number((aInfo && aInfo.bitrate) || (repA && repA.bandwidth) || 0) || 0;
                var aid = Number(repA && repA.id || 0) || null;
                var acodec = repA ? (repA.codecs || '') : '';
                if (abw > 0 || aid || acodec) {
                  audioInfo = { id: aid, bitrateKbps: Math.round(abw/1000), codec: acodec };
                }
              }
            }
          } catch (_) {}
          if (audioInfo && audioInfo.bitrateKbps) {
            text += ' | audio ' + audioInfo.bitrateKbps + 'kbps';
            if (audioInfo.id) text += ' id ' + audioInfo.id;
          }
          resDebug.textContent = text;
          // 同步实际清晰度给 RN
          notifyActualQuality('res_debug');
          if (audioInfo) {
            try {
              var nowA = Date.now();
              var sameAudio = lastActualAudioSent && lastActualAudioSent.id === audioInfo.id && lastActualAudioSent.bitrateKbps === audioInfo.bitrateKbps;
              if (!sameAudio || (nowA - (lastActualAudioSentAt || 0)) > 800) {
                lastActualAudioSent = audioInfo;
                lastActualAudioSentAt = nowA;
                if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'audio_actual', id: audioInfo.id, bitrate: audioInfo.bitrateKbps, codec: audioInfo.codec || null }));
                }
              }
            } catch (_) {}
          }
        }

        function debugLogState(tag) {
          // 精简调试，仅在需要时调用
        }

        // 刷新事件绑定
        video.addEventListener('loadedmetadata', refreshResDebug);
        video.addEventListener('timeupdate', function(){
          if ((video.currentTime||0) % 1 < 0.05) refreshResDebug();
        });
        try { setInterval(refreshResDebug, 1500); } catch(e) {}

        var lastActualQnSent = null;
        var lastActualSentAt = 0;
        var lastActualAudioSent = null;
        var lastActualAudioSentAt = 0;

        function notifyActualQuality(tag) {
          try {
            var qn = null;
            var vh = Number(video && video.videoHeight || 0) || 0;
            // 优先用 dash.js 当前 Representation 的 qn
            if (dashPlayer && lastDashVideoList) {
              qn = getQnForCurrentIndex();
            }
            if (!qn && vh > 0) {
              // 尝试匹配离实际高度最近的轨道
              if (lastDashVideoList && lastDashVideoList.length) {
                var best = null, bestDiff = 1e9;
                for (var kk=0; kk<lastDashVideoList.length; kk++) {
                  var it = lastDashVideoList[kk] || {};
                  var hh = Number(it.height || 0) || 0;
                  var diff = Math.abs(hh - vh);
                  if (diff < bestDiff) { bestDiff = diff; best = it; }
                }
                if (best && best.height) {
                  qn = Number(best.id || 0) || null;
                }
              }
            }
            if (!qn && vh > 0) {
              qn = heightToQn(vh);
            }
            if (qn) {
              try {
                var now = Date.now();
                if (lastActualQnSent === qn && (now - (lastActualSentAt || 0)) < 800) return;
                if (lastActualQnSent !== null && (now - (lastActualSentAt || 0)) < 220) return;
                lastActualQnSent = qn;
                lastActualSentAt = now;
              } catch(_) {}
              // 不要用"实际清晰度"覆盖用户的目标清晰度
              try {
                if (!(typeof lastDashDesiredQn === 'number' && lastDashDesiredQn > 0)) {
                  selectedQn = qn;
                }
              } catch(_) {}
              try { if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'quality_actual', qn: qn, tag: tag })); } } catch(e) {}
            }
          } catch(e) {}
        }

        // ===== 侧边设置面板：清晰度列表渲染 =====
        function renderSettingsQualityList() {
          if (!settingsQualityList) return;
          settingsQualityList.innerHTML = '';
          var activeQn = selectedQn;
          if (!activeQn && currentQualityLabel) {
            for (var i = 0; i < qualityOptions.length; i++) {
              if ((qualityOptions[i].text || '').indexOf(currentQualityLabel) !== -1) { activeQn = qualityOptions[i].qn; break; }
            }
          }
          if (!activeQn) {
            var curQnGuess = getQnForCurrentIndex();
            if (curQnGuess) { activeQn = curQnGuess; selectedQn = activeQn; }
          }
          for (var i = 0; i < qualityOptions.length; i++) {
            (function(opt){
              var row = document.createElement('div');
              row.className = 'settings-q-item' + ((activeQn && opt.qn === activeQn) ? ' active' : '') + (opt.disabled ? ' disabled' : '');
              var name = document.createElement('div');
              name.className = 'settings-q-name';
              name.textContent = opt.text || '';
              if (opt.tag) {
                var tag = document.createElement('span');
                tag.className = 'tag ' + (opt.tag === 'VIP' ? 'tag-vip' : (opt.tag === 'HQ' ? 'tag-hq' : ''));
                tag.textContent = opt.tag;
                name.appendChild(tag);
              }
              var check = document.createElement('span');
              check.className = 'settings-q-check'; check.textContent = '✓';
              row.appendChild(name);
              row.appendChild(check);
              row.addEventListener('click', function(e){
                e.stopPropagation();
                if (opt.disabled) return;
                // 无感切换
                var qnInCurrent = false;
                if (lastDashVideoList && lastDashVideoList.length) {
                  for (var cc = 0; cc < lastDashVideoList.length; cc++) {
                    if (Number(lastDashVideoList[cc] && lastDashVideoList[cc].id || 0) === opt.qn) { qnInCurrent = true; break; }
                  }
                }
                try {
                  if (dashPlayer && qnInCurrent) {
                    var idxOpt = getDashIndexForQn(opt.qn);
                    if (idxOpt >= 0 && dashPlayer.setQualityFor) {
                      if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false);
                      dashPlayer.setQualityFor('video', idxOpt);
                      setTimeout(refreshResDebug, 120);
                    }
                  }
                } catch(_) {}
                // 通知 RN
                try {
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select_quality', qn: opt.qn, tag: opt.tag || null }));
                  }
                } catch (e) {}
                selectedQn = opt.qn;
                lastDashDesiredQn = opt.qn;
                // 更新列表选中态
                renderSettingsQualityList();
                // 显示切换提示
                showIndicator(qualityIndicator, '切换至 ' + (opt.text || qnToLabel(opt.qn)));
              });
              settingsQualityList.appendChild(row);
            })(qualityOptions[i]);
          }
        }
  `;
}


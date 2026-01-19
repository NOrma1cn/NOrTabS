/**
 * DASH 播放器逻辑
 * 包含：codec 过滤、MPD 生成、质量切换、索引映射
 */

export function getDashPlayerCode(): string {
  return `
        // DASH support helpers: select preferred codec family to avoid mixed-codec AdaptationSet
        var userCodecPreference = 'auto'; // 用户编码偏好，从 dash_sources 消息更新
        var audioPreferredId = null;      // 用户音质偏好（30216/30232/30280 等）
        var lastDashAudioList = null;
        var lastDashRaw = null;       // original dash json from API
        var lastDashDesiredQn = null; // desired qn passed from RN
        var lastDashPendingSeekTime = 0;
        var lastDashIndexByQn = null; // map qn->dash qualityIndex
        var dashAutoPlayPending = false;
        var dashEnsureTimer = null;
        var dashEnsureTries = 0;
        var dashEnsureStartAt = 0;

        function _codecFamily(codecs) {
          var c = String(codecs || '').toLowerCase();
          if (c.indexOf('avc') !== -1) return 'avc';
          if (c.indexOf('hvc') !== -1 || c.indexOf('hevc') !== -1 || c.indexOf('hev1') !== -1 || c.indexOf('h265') !== -1) return 'hevc';
          if (c.indexOf('av01') !== -1 || c.indexOf('av1') !== -1) return 'av1';
          return 'other';
        }

        function _familyPref(f, userPref) {
          // 用户偏好优先级：如果用户指定了偏好，将其排在最前
          if (userPref && userPref !== 'auto') {
            if (f === userPref) return -1; // 用户偏好的编码优先级最高
          }
          // 默认优先级：AVC > HEVC > AV1
          if (f === 'avc') return 0;
          if (f === 'hevc') return 1;
          if (f === 'av1') return 2;
          return 3;
        }

        function filterPreferredVideoList(list, codecPref) {
          var arr = Array.isArray(list) ? list.slice() : [];
          var pref = codecPref || userCodecPreference || 'auto';
          // 仅保留带有明确 codecs 的条目
          arr = arr.filter(function(x){ return x && typeof x.codecs === 'string' && x.codecs; });
          if (!arr.length) return arr;
          // 先按族分组，再在族内按"完全相同的 codecs 字符串"分组，挑出 max 带宽最高的 codecs 组
          var famBuckets = {};
          for (var i=0;i<arr.length;i++){
            var it = arr[i];
            var fam = _codecFamily(it.codecs);
            (famBuckets[fam]||(famBuckets[fam]=[])).push(it);
          }
          var fams = Object.keys(famBuckets).sort(function(a,b){ return _familyPref(a, pref)-_familyPref(b, pref); });
          var bestGroup = [];
          var bestFamIdx = 999;
          var bestFamMax = -1;
          for (var fi=0; fi<fams.length; fi++){
            var fam = fams[fi];
            var listInFam = famBuckets[fam];
            var mx = -1;
            for (var t=0; t<listInFam.length; t++){
              var bw = Number(listInFam[t] && listInFam[t].bandwidth || 0) || 0;
              if (bw > mx) mx = bw;
            }
            if (mx >= 0 && (fi < bestFamIdx || (fi === bestFamIdx && mx > bestFamMax))) {
              bestFamIdx = fi;
              bestFamMax = mx;
              bestGroup = listInFam;
            }
          }
          bestGroup.sort(function(a,b){ return (Number(b.bandwidth||0)||0) - (Number(a.bandwidth||0)||0); });
          return bestGroup;
        }

        function filterPreferredAudioList(list) {
          var arr = Array.isArray(list) ? list.slice() : [];
          arr = arr.filter(function(x){ return x && typeof x.codecs === 'string' && x.codecs; });
          if (!arr.length) return arr;
          var preferId = (typeof audioPreferredId === 'number' && audioPreferredId > 0) ? audioPreferredId : null;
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
          best.sort(function(a,b){
            var aPref = preferId && Number(a.id||0) === preferId;
            var bPref = preferId && Number(b.id||0) === preferId;
            if (aPref && !bPref) return -1;
            if (bPref && !aPref) return 1;
            return (Number(b.bandwidth||0)||0) - (Number(a.bandwidth||0)||0);
          });
          if (preferId && !best.some(function(x){ return Number(x && x.id || 0) === preferId; })) {
            var found = pool.find(function(x){ return Number(x && x.id || 0) === preferId; });
            if (found) best.unshift(found);
          }
          return best;
        }

        // DASH support: build a minimal MPD from Bilibili dash JSON
        function buildMPDFromDash(dash) {
          if (!dash) return '';
          var videoList = (dash && dash.__preserveVideoOrder) ? (Array.isArray(dash.video) ? dash.video : []) : filterPreferredVideoList(dash.video);
          var audioList = (dash && dash.__preserveAudioOrder) ? (Array.isArray(dash.audio) ? dash.audio : []) : filterPreferredAudioList(dash.audio);

          if (!(dash && dash.__preserveVideoOrder)) {
            videoList = videoList.slice().sort(function(a,b){ return (Number(a.bandwidth||0)||0) - (Number(b.bandwidth||0)||0); });
          }
          if (!(dash && dash.__preserveAudioOrder)) {
            audioList = audioList.slice().sort(function(a,b){ return (Number(a.bandwidth||0)||0) - (Number(b.bandwidth||0)||0); });
          }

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

        function startEnsureDesiredQuality(tag) {
          try {
            if (dashEnsureTimer) { clearInterval(dashEnsureTimer); dashEnsureTimer = null; }
            dashEnsureTries = 0;
            dashEnsureStartAt = Date.now();
            dashEnsureTimer = setInterval(function(){
              try {
                if (!dashPlayer || typeof lastDashDesiredQn !== 'number' || !(lastDashDesiredQn > 0)) {
                  clearInterval(dashEnsureTimer); dashEnsureTimer = null; return;
                }
                var elapsed = Date.now() - (dashEnsureStartAt || 0);
                if (elapsed > 12000 || dashEnsureTries >= 10) {
                  clearInterval(dashEnsureTimer); dashEnsureTimer = null; return;
                }
                dashEnsureTries++;
                var vh = Number(video && video.videoHeight || 0) || 0;
                var aq = vh > 0 ? heightToQn(vh) : null;
                var iq = null;
                try { iq = getQnForCurrentIndex(); } catch(_) {}
                if ((aq && aq === lastDashDesiredQn) || (iq && iq === lastDashDesiredQn)) {
                  clearInterval(dashEnsureTimer); dashEnsureTimer = null; return;
                }
                var idx = getDashIndexForQn(lastDashDesiredQn);
                if (idx >= 0 && dashPlayer.setQualityFor) {
                  if (dashPlayer.setAutoSwitchQualityFor) dashPlayer.setAutoSwitchQualityFor('video', false);
                  dashPlayer.setQualityFor('video', idx);
                  setTimeout(function(){ try { refreshResDebug(); } catch(_) {} }, 180);
                }
              } catch(_) {}
            }, 900);
          } catch(_) {}
        }

        function pickDashRepForInfo(info) {
          try {
            if (!info || !lastDashVideoList || !lastDashVideoList.length) return null;
            var iw = Number(info.width || 0) || 0;
            var ih = Number(info.height || 0) || 0;
            var ib = Number(info.bitrate || 0) || 0;
            if (!(iw > 0 && ih > 0) && !(ib > 0)) return null;
            var best = null;
            var bestScore = 1e18;
            for (var i=0; i<lastDashVideoList.length; i++) {
              var rep = lastDashVideoList[i] || {};
              var rw = Number(rep.width || 0) || 0;
              var rh = Number(rep.height || 0) || 0;
              var rb = Number(rep.bandwidth || 0) || 0;
              var score = 0;
              if (iw && ih && rw && rh) {
                if (iw === rw && ih === rh) {
                  score += 0;
                } else {
                  score += 1e6 + Math.abs(iw - rw) + Math.abs(ih - rh);
                }
              } else {
                score += 2e6;
              }
              if (ib && rb) score += Math.abs(ib - rb) / 1000;
              if (score < bestScore) { bestScore = score; best = rep; }
            }
            return best;
          } catch(e) { return null; }
        }

        function rebuildDashIndexMap() {
          try {
            if (!dashPlayer || !lastDashVideoList || !lastDashVideoList.length) { lastDashIndexByQn = null; return; }
            var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
            if (!infos || !infos.length) { lastDashIndexByQn = null; return; }
            var map = {};
            for (var i=0; i<infos.length; i++) {
              var info = infos[i] || {};
              var qIndex = (typeof info.qualityIndex === 'number') ? info.qualityIndex : i;
              var rep = pickDashRepForInfo(info);
              if (!rep) continue;
              var qn = Number(rep.id || 0) || 0;
              if (!qn) continue;
              var prev = map[String(qn)];
              if (!(typeof prev === 'number' && prev >= 0)) {
                map[String(qn)] = qIndex;
              } else {
                try {
                  var pb = Number(infos[prev] && infos[prev].bitrate || 0) || 0;
                  var nb = Number(info.bitrate || 0) || 0;
                  if (nb > pb) map[String(qn)] = qIndex;
                } catch(_) {}
              }
            }
            lastDashIndexByQn = map;
          } catch(e) { lastDashIndexByQn = null; }
        }

        function fallbackDashIndexForQn(qn) {
          try {
            if (!dashPlayer || !lastDashVideoList || !lastDashVideoList.length) return -1;
            var q = Number(qn || 0) || 0;
            if (!q) return -1;
            var repIndex = -1;
            var bestBw = -1;
            for (var i = 0; i < lastDashVideoList.length; i++) {
              var r = lastDashVideoList[i] || {};
              if (Number(r.id || 0) === q) {
                var bw = Number(r.bandwidth || 0) || 0;
                if (bw > bestBw) { bestBw = bw; repIndex = i; }
              }
            }
            if (repIndex < 0) return -1;
            var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
            if (!infos || !infos.length) return (lastDashVideoList.length - 1 - repIndex);
            if (infos.length !== lastDashVideoList.length) return (lastDashVideoList.length - 1 - repIndex);
            var info0 = infos[0] || {};
            var b0 = Number(info0.bitrate || 0) || 0;
            if (!(b0 > 0)) {
              var iw0 = Number(info0.width || 0) || 0;
              var ih0 = Number(info0.height || 0) || 0;
              if (iw0 > 0 && ih0 > 0) {
                var rep0wh = lastDashVideoList[0] || {};
                var repLastwh = lastDashVideoList[lastDashVideoList.length - 1] || {};
                var dForwardWh = Math.abs(iw0 - (Number(rep0wh.width || 0) || 0)) + Math.abs(ih0 - (Number(rep0wh.height || 0) || 0));
                var dReverseWh = Math.abs(iw0 - (Number(repLastwh.width || 0) || 0)) + Math.abs(ih0 - (Number(repLastwh.height || 0) || 0));
                if (dForwardWh <= dReverseWh) return repIndex;
                return (infos.length - 1 - repIndex);
              }
              return (infos.length - 1 - repIndex);
            }
            var rep0 = lastDashVideoList[0] || {};
            var repLast = lastDashVideoList[lastDashVideoList.length - 1] || {};
            var dForward = Math.abs(b0 - (Number(rep0.bandwidth || 0) || 0));
            var dReverse = Math.abs(b0 - (Number(repLast.bandwidth || 0) || 0));
            if (dForward <= dReverse) return repIndex;
            return (infos.length - 1 - repIndex);
          } catch (e) { return -1; }
        }

        function getDashIndexForQn(qn) {
          try {
            if (!dashPlayer || !lastDashVideoList) return -1;
            if (lastDashIndexByQn && Object.prototype.hasOwnProperty.call(lastDashIndexByQn, String(qn))) {
              var v = lastDashIndexByQn[String(qn)];
              if (typeof v === 'number' && v >= 0) return v;
            }
            rebuildDashIndexMap();
            if (lastDashIndexByQn && Object.prototype.hasOwnProperty.call(lastDashIndexByQn, String(qn))) {
              var v2 = lastDashIndexByQn[String(qn)];
              if (typeof v2 === 'number' && v2 >= 0) return v2;
            }
            var fb = fallbackDashIndexForQn(qn);
            if (typeof fb === 'number' && fb >= 0) return fb;
            return -1;
          } catch(e) { return -1; }
        }

        function getQnForCurrentIndex() {
          try {
            if (!dashPlayer || !lastDashVideoList) return null;
            var idx = dashPlayer.getQualityFor && dashPlayer.getQualityFor('video');
            if (typeof idx !== 'number' || idx < 0) return null;
            var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
            var info = (infos && infos.length) ? (infos[idx] || null) : null;
            var rep = info ? pickDashRepForInfo(info) : null;
            return rep ? (Number(rep.id || 0) || null) : null;
          } catch(e) { return null; }
        }

        function initDash(xmlString, startTime) {
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'wv_log', level: 'log', args: ['[WV-initDash] called, dashjs available:', !!window.dashjs, 'video:', !!video] }));
            }
          } catch(_) {}
          if (!window.dashjs || !video) return;
          try { if (dashPlayer && dashPlayer.reset) { dashPlayer.reset(); dashPlayer = null; } } catch(e) {}
          var blob = new Blob([xmlString], { type: 'application/dash+xml' });
          var url = URL.createObjectURL(blob);
          dashPlayer = window.dashjs.MediaPlayer().create();

          // 计算目标清晰度对应的码率
          var desiredBwKbps = 0;
          try {
            if (typeof lastDashDesiredQn === 'number' && lastDashDesiredQn > 0 && lastDashVideoList && lastDashVideoList.length) {
              for (var bb = 0; bb < lastDashVideoList.length; bb++) {
                var rr = lastDashVideoList[bb] || {};
                if (Number(rr.id || 0) === Number(lastDashDesiredQn || 0)) {
                  var bw2 = Number(rr.bandwidth || 0) || 0;
                  if (bw2 > desiredBwKbps) {
                    desiredBwKbps = Math.round(bw2 / 1000);
                  }
                }
              }
            }
          } catch(_) {}

          lastDashPendingSeekTime = (typeof startTime === 'number' && startTime > 0) ? startTime : 0;

          var settings = {
            'streaming': {
              'abr': {
                'autoSwitchBitrate': { 'video': false, 'audio': false },
                'initialBitrate': { 'video': desiredBwKbps > 0 ? desiredBwKbps : 5000 }
              },
              'buffer': {
                'stableBufferTime': 12,
                'bufferTimeAtTopQuality': 20,
                'bufferTimeAtTopQualityLongForm': 60,
                'flushBufferAtTrackSwitch': false
              }
            }
          };
          dashPlayer.updateSettings(settings);

          if (desiredBwKbps > 0 && dashPlayer.setInitialBitrateFor) {
            dashPlayer.setInitialBitrateFor('video', desiredBwKbps);
          }

          try { video.pause(); video.removeAttribute('src'); video.load(); resetEndedFlag(); } catch(e) {}

          dashPlayer.initialize(video, url, false);

          try { 
            if (dashPlayer.setAutoSwitchQualityFor) {
              dashPlayer.setAutoSwitchQualityFor('video', false);
              dashPlayer.setAutoSwitchQualityFor('audio', false);
            }
            // 按偏好锁定音频轨道（列表已按偏好排序）
            if (dashPlayer.setQualityFor && lastDashAudioList && lastDashAudioList.length) {
              var audioIdx = 0;
              if (typeof audioPreferredId === 'number' && audioPreferredId > 0) {
                for (var ai = 0; ai < lastDashAudioList.length; ai++) {
                  if (Number(lastDashAudioList[ai] && lastDashAudioList[ai].id || 0) === audioPreferredId) { audioIdx = ai; break; }
                }
              }
              dashPlayer.setQualityFor('audio', audioIdx, true);
            }
          } catch(e) {}

          dashAutoPlayPending = true;
          try {
            var evs = window.dashjs && window.dashjs.MediaPlayer && window.dashjs.MediaPlayer.events;
            if (dashPlayer && evs) {
              dashPlayer.on(evs.QUALITY_CHANGE_RENDERED, function(){ setTimeout(function(){ refreshResDebug(); notifyActualQuality('dash_rendered'); }, 120); });
              dashPlayer.on(evs.QUALITY_CHANGE_REQUESTED, function(){ setTimeout(function(){ refreshResDebug(); }, 50); });
              if (evs.PLAYBACK_ENDED) {
                dashPlayer.on(evs.PLAYBACK_ENDED, function(){ notifyEnded('dash_event'); });
              }
              dashPlayer.on(evs.STREAM_INITIALIZED, function(){
                setTimeout(function(){
                  try {
                    if (dashPlayer && typeof lastDashPendingSeekTime === 'number' && lastDashPendingSeekTime > 0) {
                      dashPlayer.seek(lastDashPendingSeekTime);
                    }
                  } catch(_) {}
                  rebuildDashIndexMap();
                  try {
                    if (dashPlayer && typeof lastDashDesiredQn === 'number' && lastDashDesiredQn > 0) {
                      if (dashPlayer.setAutoSwitchQualityFor) {
                        dashPlayer.setAutoSwitchQualityFor('video', false);
                      }
                      var infos = (dashPlayer.getBitrateInfoListFor && dashPlayer.getBitrateInfoListFor('video')) || [];
                      var targetIdx = -1;
                      var targetH = 0;
                      if (lastDashDesiredQn >= 120) targetH = 2160;
                      else if (lastDashDesiredQn >= 116) targetH = 1440;
                      else if (lastDashDesiredQn >= 80) targetH = 1080;
                      else if (lastDashDesiredQn >= 64) targetH = 720;
                      else if (lastDashDesiredQn >= 32) targetH = 480;
                      else targetH = 360;
                      var bestBw = -1;
                      for (var mi = 0; mi < infos.length; mi++) {
                        var info = infos[mi] || {};
                        if (Number(info.height || 0) === targetH) {
                          var bw = Number(info.bitrate || 0) || 0;
                          if (bw > bestBw) { bestBw = bw; targetIdx = mi; }
                        }
                      }
                      if (targetIdx >= 0 && dashPlayer.setQualityFor) {
                        dashPlayer.setQualityFor('video', targetIdx, true);
                      }
                    }
                  } catch(_) {}
                  refreshResDebug();
                  try {
                    if (dashAutoPlayPending) {
                      dashAutoPlayPending = false;
                      var p2 = video.play();
                      if (p2 && p2.catch) p2.catch(function(){});
                    }
                  } catch(_) {}
                  try { setTimeout(function(){ notifyActualQuality('dash_init'); }, 900); } catch(_) {}
                }, 120);
              });
              dashPlayer.on(evs.BUFFER_LEVEL_STATE_CHANGED, function(e){ try { if (e && e.mediaType === 'video') { if (e.state === 'BUFFER_EMPTY') { showLoading(); } else if (e.state === 'BUFFER_LOADED') { hideLoading(); } } } catch(_) {} });
              dashPlayer.on(evs.PLAYBACK_STALLED, function(){ showLoading(); });
              dashPlayer.on(evs.PLAYBACK_PLAYING, function(){ hideLoading(); });
              dashPlayer.on(evs.ERROR, function(e){
                try {
                  var payload = { dash_error: true };
                  try { payload['code'] = e && e.error && e.error.code; } catch(_) {}
                  try { payload['msg'] = e && e.error && e.error.message; } catch(_) {}
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'debug', payload: payload }));
                  }
                } catch(_) {}
              });
              if (evs.FRAGMENT_LOADING_COMPLETED) {
                dashPlayer.on(evs.FRAGMENT_LOADING_COMPLETED, function(e){ hideLoading(); });
              }
            }
          } catch(e) {}
          try {
            if (!dashAutoPlayPending) {
              var p = video.play();
              if (p && p.catch) p.catch(function(){});
            }
          } catch(_) {}
        }
  `;
}

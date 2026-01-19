/**
 * 弹幕设置 UI 逻辑
 */

export function getDanmakuSettingsCode(): string {
  return `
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

        // ===== 侧边设置面板：弹幕设置控件 =====
        function syncSettingsUIFromConfig() {
          // 透明度
          if (settingsOpacitySlider) {
            var ov = Math.round((danmakuConfig.opacity || 1) * 100);
            if (!isFinite(ov)) ov = 100;
            if (ov < 30) ov = 30;
            if (ov > 100) ov = 100;
            settingsOpacitySlider.value = String(ov);
            if (settingsOpacityLabel) settingsOpacityLabel.textContent = ov + '%';
          }
          // 显示区域
          if (settingsAreaSlider) {
            var av = Math.round((danmakuConfig.area || 1) * 100);
            if (!isFinite(av)) av = 100;
            if (av < 50) av = 50;
            if (av > 100) av = 100;
            settingsAreaSlider.value = String(av);
            if (settingsAreaLabel) settingsAreaLabel.textContent = av + '%';
          }
          // 密度
          if (settingsDensitySlider) {
            var dv = typeof danmakuConfig.density === 'number' ? danmakuConfig.density : 0;
            if (!isFinite(dv) || dv < 0) dv = 0;
            if (dv > 60) dv = 60;
            settingsDensitySlider.value = String(dv);
            if (settingsDensityLabel) {
              settingsDensityLabel.textContent = dv === 0 ? '默认' : (dv + '条');
            }
          }
          // 屏蔽开关
          function applySettingsToggle(btn, on) {
            if (!btn) return;
            if (on) btn.classList.add('active'); else btn.classList.remove('active');
          }
          applySettingsToggle(settingsBlockScrollBtn, !!danmakuConfig.blockScroll);
          applySettingsToggle(settingsBlockTopBtn, !!danmakuConfig.blockTop);
          applySettingsToggle(settingsBlockBottomBtn, !!danmakuConfig.blockBottom);
          applySettingsToggle(settingsBlockColorBtn, !!danmakuConfig.blockColor);
        }

        function initSettingsPanelDanmaku() {
          // 透明度滑块
          if (settingsOpacitySlider) {
            settingsOpacitySlider.addEventListener('input', function(e) {
              e.stopPropagation();
              var v = Number(settingsOpacitySlider.value || 100);
              if (!isFinite(v)) v = 100;
              if (v < 30) v = 30;
              if (v > 100) v = 100;
              var alpha = v / 100;
              emitDanmakuSettingChange({ opacity: alpha });
              syncSettingsUIFromConfig();
            });
          }

          // 区域滑块
          if (settingsAreaSlider) {
            settingsAreaSlider.addEventListener('input', function(e) {
              e.stopPropagation();
              var v = Number(settingsAreaSlider.value || 100);
              if (!isFinite(v)) v = 100;
              if (v < 50) v = 50;
              if (v > 100) v = 100;
              var area = v / 100;
              emitDanmakuSettingChange({ area: area });
              syncSettingsUIFromConfig();
            });
          }

          // 密度滑块
          if (settingsDensitySlider) {
            settingsDensitySlider.addEventListener('input', function(e) {
              e.stopPropagation();
              var v = Number(settingsDensitySlider.value || 0);
              if (!isFinite(v) || v < 0) v = 0;
              if (v > 60) v = 60;
              emitDanmakuSettingChange({ density: v });
              syncSettingsUIFromConfig();
            });
          }

          // 屏蔽开关
          function bindSettingsToggle(btn, key) {
            if (!btn) return;
            btn.addEventListener('click', function(e) {
              e.stopPropagation();
              var next = !danmakuConfig[key];
              var patch = {};
              patch[key] = next;
              emitDanmakuSettingChange(patch);
              syncSettingsUIFromConfig();
            });
          }

          bindSettingsToggle(settingsBlockScrollBtn, 'blockScroll');
          bindSettingsToggle(settingsBlockTopBtn, 'blockTop');
          bindSettingsToggle(settingsBlockBottomBtn, 'blockBottom');
          bindSettingsToggle(settingsBlockColorBtn, 'blockColor');
        }

        initSettingsPanelDanmaku();
  `;
}

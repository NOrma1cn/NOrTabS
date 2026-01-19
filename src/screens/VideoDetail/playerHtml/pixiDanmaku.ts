/**
 * PixiJS 弹幕渲染逻辑
 */

export function getPixiDanmakuCode(): string {
  return `
        // ===== 调试日志 =====
        function dmLog(msg) {
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'dm_debug', msg: msg }));
            }
          } catch(e) {}
        }

        // PixiJS 弹幕相关变量
        var pixiApp = null;
        var dmContainer = null;
        var activeBullets = [];
        var fixedTopBullets = [];
        var fixedBottomBullets = [];
        var laneCount = 12;
        var lastByLane = [];

        // ===== 弹幕池与调度 =====
        var dmPool = [];
        var dmPointer = 0;
        var lastScheduleTime = -1;

        function setDanmakuPool(items) {
          dmLog('[DM] setDanmakuPool called with ' + (items ? items.length : 0) + ' items');
          if (!Array.isArray(items)) {
            dmPool = [];
            dmPointer = 0;
            return;
          }
          dmPool = items
            .map(function(d) {
              return {
                text: String(d.text || ''),
                time: Number(d.time) || 0,
                mode: Number(d.mode) || 1,
                color: typeof d.color === 'string' ? d.color : '#ffffff',
              };
            })
            .filter(function(d) { return !!d.text; })
            .sort(function(a, b) { return a.time - b.time; });

          // 初始化指针到当前时间
          var currentTime = (video && video.currentTime) || 0;
          dmPointer = 0;
          while (dmPointer < dmPool.length && dmPool[dmPointer].time < currentTime) {
            dmPointer++;
          }
          dmLog('[DM] Pool ready: ' + dmPool.length + ' items, pointer=' + dmPointer + ', time=' + currentTime.toFixed(2));
        }

        function scheduleDanmaku() {
          if (!dmPool || dmPool.length === 0) return;
          var currentTime = (video && video.currentTime) || 0;

          // 检测 seek（跳转）
          if (lastScheduleTime >= 0 && Math.abs(currentTime - lastScheduleTime) > 1.5) {
            // 大幅跳转，重置指针
            dmPointer = 0;
            while (dmPointer < dmPool.length && dmPool[dmPointer].time < currentTime) {
              dmPointer++;
            }
            dmLog('[DM] Seek detected, reset pointer to ' + dmPointer);
          }
          lastScheduleTime = currentTime;

          // 发射时间窗口内的弹幕
          var shotCount = 0;
          var windowAhead = 0.3;
          while (dmPointer < dmPool.length) {
            var d = dmPool[dmPointer];
            if (d.time > currentTime + windowAhead) break;

            // 检查屏蔽
            if (danmakuEnabled && !checkDanmakuBlock(d)) {
              if (d.mode === 1 || d.mode === 2 || d.mode === 3) {
                spawnScrollDanmaku(d);
              } else if (d.mode === 5) {
                spawnFixedDanmaku(d, 5);
              } else if (d.mode === 4) {
                spawnFixedDanmaku(d, 4);
              }
              shotCount++;
            }
            dmPointer++;
          }

          if (shotCount > 0) {
            dmLog('[DM] Shot ' + shotCount + ' at time=' + currentTime.toFixed(2));
          }
        }

        function checkDanmakuBlock(d) {
          if (danmakuConfig.blockScroll && (d.mode === 1 || d.mode === 2 || d.mode === 3)) return true;
          if (danmakuConfig.blockTop && d.mode === 5) return true;
          if (danmakuConfig.blockBottom && d.mode === 4) return true;
          if (danmakuConfig.blockColor && d.color && d.color !== '#ffffff' && d.color !== '#000000') return true;
          return false;
        }

        // 根据字号更新轨道数量（保证是4的倍数，8-24之间）
        function updateLaneCount() {
          if (!pixiApp || !danmakuLayer) return;
          var height = pixiApp.renderer.height || danmakuLayer.clientHeight || 180;
          var fontSize = danmakuConfig.fontSize || 18;
          var lineHeight = fontSize * 1.4;
          var rawLanes = Math.floor(height / lineHeight);
          var newCount = Math.max(8, Math.min(24, Math.round(rawLanes / 4) * 4));
          if (newCount !== laneCount) {
            laneCount = newCount;
            // 重建轨道数组
            lastByLane = [];
            for (var i = 0; i < laneCount; i++) lastByLane.push(null);
          }
        }

        function initPixi() {
          if (!danmakuLayer || pixiApp || !window.PIXI) return;
          dmLog('[DM] initPixi called');
          pixiApp = new PIXI.Application({
            resizeTo: danmakuLayer,
            backgroundAlpha: 0,
            antialias: true,
          });
          danmakuLayer.innerHTML = '';
          danmakuLayer.appendChild(pixiApp.view);
          dmContainer = new PIXI.Container();
          pixiApp.stage.addChild(dmContainer);

          // 初始化时根据字号设置轨道数量
          updateLaneCount();
          dmLog('[DM] PixiJS initialized, laneCount=' + laneCount);

          pixiApp.ticker.add(function() {
            // 每帧调度弹幕发射
            scheduleDanmaku();

            var timelineNow = video.currentTime || 0;
            var viewWidth = pixiApp.renderer.width || danmakuLayer.clientWidth || 1;

            // 计算当前显示区域的最大轨道数
            var maxVisibleLane = Math.max(1, Math.min(laneCount, Math.round(laneCount * danmakuConfig.area / 4)));

            for (var i = activeBullets.length - 1; i >= 0; i--) {
              var b = activeBullets[i];
              var elapsed = Math.max(0, timelineNow - b.startTime);
              var progress = b.duration > 0 ? elapsed / b.duration : 1;
              var w = b.width || b.sprite.width || 0;
              var totalDistance = viewWidth + w + 80;
              var currentX = viewWidth + 40 - totalDistance * progress;
              b.sprite.x = currentX;

              // 根据显示区域设置透明度
              var baseOpacity = (danmakuConfig.opacity || 100) / 100;
              if (b.lane >= maxVisibleLane) {
                b.sprite.alpha = baseOpacity * 0.1; // 超出区域半透明
              } else {
                b.sprite.alpha = baseOpacity;
              }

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

          // 使用全局配置的字号
          var fontSize = danmakuConfig.fontSize || 18;

          var style = {
            fill: item.color || '#ffffff',
            fontSize: fontSize,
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

          // 设置初始透明度
          var maxVisibleLane = Math.max(1, Math.min(laneCount, Math.round(laneCount * danmakuConfig.area / 4)));
          var baseOpacity = (danmakuConfig.opacity || 100) / 100;
          sprite.alpha = lane >= maxVisibleLane ? baseOpacity * 0.1 : baseOpacity;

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

          // 使用全局配置的字号
          var fontSize = (danmakuConfig.fontSize || 18) + 2;

          var style = {
            fill: item.color || '#ffffff',
            fontSize: fontSize,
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

          // 设置透明度
          sprite.alpha = (danmakuConfig.opacity || 100) / 100;

          if (mode === 5) {
            sprite.y = margin;
            fixedTopBullets.push({ sprite: sprite, startAt: performance.now(), duration: duration });
          } else {
            sprite.y = height - sprite.height - margin;
            fixedBottomBullets.push({ sprite: sprite, startAt: performance.now(), duration: duration });
          }

          dmContainer.addChild(sprite);
        }
  `;
}

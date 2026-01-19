/**
 * 弹幕引擎（Canvas 版本）- 导出为字符串，注入到 WebView 中执行
 */

export function getDanmakuEngineCode(): string {
  return `
(function() {
  // ===== Canvas 弹幕引擎 =====
  class DanmakuEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');

      this.config = {
        opacity: 1.0,
        scale: 1.0,
        area: 1.0,
        speedFactor: 1.0,
        density: 0,
        blockScroll: false,
        blockTop: false,
        blockBottom: false,
        blockColor: false,
      };

      this.logicWidth = 0;
      this.logicHeight = 0;
      this.scrollTracks = [];
      this.pool = [];
      this.active = [];
      this.playing = false;
      this.time = 0;
      this.externalTime = null;
      this.lastExternalTime = null; // 上一次收到的外部时间
      this.lastExternalTimestamp = 0; // 上一次收到外部时间的时间戳
      this.lastFrame = 0;
      this.pointer = 0; // 指向下一个待发射弹幕的索引

      this.resize();
      this.loop = this.loop.bind(this);
    }

    resize() {
      const dpr = window.devicePixelRatio || 1;
      const rect = this.canvas.getBoundingClientRect();

      this.logicWidth = rect.width || 1;
      this.logicHeight = rect.height || 1;

      this.canvas.width = Math.round(rect.width * dpr) || 1;
      this.canvas.height = Math.round(rect.height * dpr) || 1;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.calcGlobalTrackParams();
    }

    calcGlobalTrackParams() {
      const baseSize = 25;
      this.globalFontSize = baseSize * this.config.scale;
      this.globalTrackHeight = this.globalFontSize * 1.2;
      this.totalTracks = Math.max(1, Math.floor(this.logicHeight / this.globalTrackHeight));

      if (!this.scrollTracks || this.scrollTracks.length !== this.totalTracks) {
        this.scrollTracks = new Array(this.totalTracks).fill(null);
      }
    }

    setPoolFromArray(items) {
      if (!Array.isArray(items)) {
        this.pool = [];
        return;
      }
      this.pool = items
        .map(function(d) {
          return {
            text: String(d.text || ''),
            time: Number(d.time) || 0,
            mode: Number(d.mode) || 1,
            size: Number(d.size) || 25,
            color: typeof d.color === 'string' ? d.color : '#ffffff',
            isColor: d.color && d.color !== '#ffffff' && d.color !== '#000000',
            sent: false,
          };
        })
        .filter(function(d) { return !!d.text; })
        .sort(function(a, b) { return a.time - b.time; });

      // 根据当前时间初始化指针，避免一次性重发历史弹幕
      this.pointer = 0;
      var currentTime = this.time || 0;
      while (this.pointer < this.pool.length && this.pool[this.pointer].time < currentTime) {
        this.pointer++;
      }

      this.reset();
    }

    reset() {
      // 只重置弹幕状态，不改变当前播放/暂停状态
      this.active = [];
      if (this.pool) {
        for (var i = 0; i < this.pool.length; i++) {
          this.pool[i].sent = false;
        }
      }
      this.ctx.clearRect(0, 0, this.logicWidth, this.logicHeight);
      this.scrollTracks = new Array(this.totalTracks || 1).fill(null);
    }

    play() {
      if (!this.playing) {
        this.playing = true;
        this.lastFrame = performance.now();
        // 重置时间戳基准，防止 elapsed 计算出错
        if (this.lastExternalTime != null) {
          this.lastExternalTimestamp = performance.now();
          this.time = this.lastExternalTime;
        }
        requestAnimationFrame(this.loop);
      }
    }

    pause() {
      this.playing = false;
    }

    setExternalTime(t) {
      if (typeof t === 'number' && isFinite(t)) {
        var now = performance.now();
        this.lastExternalTime = t;
        this.lastExternalTimestamp = now;
        // 只在首次或大幅跳转时直接设置时间
        if (this.externalTime == null || Math.abs(t - this.externalTime) > 1.0) {
          this.externalTime = t;
          this.time = t;
        }
      }
    }

    loop() {
      if (!this.playing) return;
      const now = performance.now();
      const dt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;

      // 平滑插值时间：基于上次外部时间 + 自然流逝
      // 如果还没收到外部时间，不更新 this.time，等待第一个 timeupdate
      if (this.lastExternalTime != null && this.lastExternalTimestamp > 0) {
        var elapsed = (now - this.lastExternalTimestamp) / 1000;
        var newTime = this.lastExternalTime + elapsed;

        this.time = newTime;
        // 同步 externalTime 用于 handleSeek 等判断
        this.externalTime = this.time;
      }
      // else: 等待第一个 setExternalTime，不自增时间

      if (this.onTimeUpdate) this.onTimeUpdate(this.time);

      // 发射新弹幕：基于时间指针
      // density: 1=极少(25%), 2=一半(50%), 3=均匀(75%), 4=无限制(100%)
      var windowAhead = 0.3;
      // 根据 density 计算发射概率
      var densityRates = [1, 0.25, 0.5, 0.75, 1]; // index 0 不用，1-4 对应概率
      var rate = densityRates[this.config.density] || 1;

      while (this.pointer < this.pool.length) {
        var d = this.pool[this.pointer];
        if (d.time > this.time + windowAhead) break;

        // 用 pointer 做稳定的稀释判断（同一条弹幕每次结果一致）
        var shouldShow = (this.pointer % 100) < (rate * 100);

        if (shouldShow && !this.checkBlock(d)) {
          this.shoot(d);
        }
        this.pointer++;
      }

      this.draw(dt);
      requestAnimationFrame(this.loop);
    }

    checkBlock(d) {
      if (this.config.blockColor && d.isColor) return true;
      if (d.mode === 1 && this.config.blockScroll) return true;
      if (d.mode === 5 && this.config.blockTop) return true;
      if (d.mode === 4 && this.config.blockBottom) return true;
      return false;
    }

    shoot(d) {
      d.sent = true;

      // 固化字体大小
      d.fixedFontSize = this.globalFontSize;
      this.ctx.font = 'bold ' + d.fixedFontSize + 'px SimHei, Arial';
      d.width = this.ctx.measureText(d.text).width;

      // 固化速度：5 秒飞完一屏，按 speedFactor 调整
      d.fixedSpeed = (this.logicWidth + d.width) / 5 * this.config.speedFactor;

      const currentTrackHeight = this.globalTrackHeight;
      const centerYOffset = currentTrackHeight / 2;

      if (d.mode === 1 || d.mode <= 3) {
        d.mode = 1;
        d.x = this.logicWidth;

        const maxTrack = Math.max(1, Math.floor(this.totalTracks * this.config.area));
        const availableTracks = maxTrack;

        const startIdx = Math.floor(Math.random() * availableTracks);
        let foundTrack = -1;

        for (let i = 0; i < availableTracks; i++) {
          const idx = (startIdx + i) % availableTracks;
          const lastD = this.scrollTracks[idx];
          if (!lastD || (lastD.x + lastD.width + 20 < this.logicWidth)) {
            foundTrack = idx;
            break;
          }
        }

        if (foundTrack !== -1) {
          d.y = foundTrack * currentTrackHeight + centerYOffset;
          this.scrollTracks[foundTrack] = d;
          this.active.push(d);
        }
      } else if (d.mode === 5) {
        d.x = (this.logicWidth - d.width) / 2;
        d.endTime = this.time + 4;

        let found = false;
        for (let r = 0; r < this.totalTracks; r++) {
          const testY = r * currentTrackHeight + centerYOffset;
          if (!this.checkFixedCollisionY(testY)) {
            d.y = testY;
            found = true;
            break;
          }
        }
        if (found) this.active.push(d);
      } else if (d.mode === 4) {
        d.x = (this.logicWidth - d.width) / 2;
        d.endTime = this.time + 4;

        let found = false;
        for (let r = 0; r < this.totalTracks; r++) {
          const testY = this.logicHeight - (r + 1) * currentTrackHeight + centerYOffset;
          if (!this.checkFixedCollisionY(testY)) {
            d.y = testY;
            found = true;
            break;
          }
        }
        if (found) this.active.push(d);
      }
    }

    checkFixedCollisionY(y) {
      for (let i = 0; i < this.active.length; i++) {
        const d = this.active[i];
        if (d.mode === 4 || d.mode === 5) {
          if (Math.abs(d.y - y) < 10) return true;
        }
      }
      return false;
    }

    draw(dt) {
      this.ctx.clearRect(0, 0, this.logicWidth, this.logicHeight);
      this.ctx.globalAlpha = this.config.opacity;

      this.ctx.textBaseline = 'middle';
      this.ctx.lineWidth = 2.5;
      this.ctx.strokeStyle = 'rgba(0,0,0,0.6)';

      for (let i = this.active.length - 1; i >= 0; i--) {
        const d = this.active[i];
        this.ctx.font = 'bold ' + d.fixedFontSize + 'px SimHei, Arial';
        this.ctx.fillStyle = d.color || '#ffffff';

        if (d.mode === 1) {
          d.x -= d.fixedSpeed * dt;
          if (d.x + d.width < 0) {
            this.active.splice(i, 1);
            continue;
          }
        } else {
          if (this.time > d.endTime) {
            this.active.splice(i, 1);
            continue;
          }
        }

        this.ctx.strokeText(d.text, d.x, d.y);
        this.ctx.fillText(d.text, d.x, d.y);
      }
    }

    updateConfig(key, val) {
      this.config[key] = val;
      if (key === 'scale') {
        this.calcGlobalTrackParams();
      }
    }

    // 处理进度条跳转：区分快进和快退
    handleSeek(newTime) {
      if (typeof newTime !== 'number' || !isFinite(newTime)) return;

      var oldTime = this.time || 0;
      this.time = newTime;
      this.externalTime = newTime;
      // 重置插值基准
      this.lastExternalTime = newTime;
      this.lastExternalTimestamp = performance.now();

      var delta = newTime - oldTime;

      // 快退：清屏，并从新时间开始重新调度
      if (delta < -0.5) {
        this.active = [];
        this.scrollTracks = new Array(this.totalTracks || 1).fill(null);
        this.pointer = 0;
        while (this.pointer < this.pool.length && this.pool[this.pointer].time < newTime) {
          this.pointer++;
        }
      }
      // 大幅快进：不清屏，只跳过时间轴之前的弹幕
      else if (delta > 1.0) {
        this.pointer = 0;
        while (this.pointer < this.pool.length && this.pool[this.pointer].time < newTime) {
          this.pointer++;
        }
        // 保留当前 active，让已经在屏幕上的弹幕自然飞出
      }
      // 小幅拖动：忽略，交由正常 timeupdate 驱动
    }
  }

  // ===== 绑定到当前页面 =====
  function initCanvasDanmaku() {
    var video = document.getElementById('videoElement');
    var danmakuLayer = document.getElementById('danmakuLayer');
    if (!video || !danmakuLayer) {
      return;
    }

    danmakuLayer.innerHTML = '';
    var canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.pointerEvents = 'none';
    danmakuLayer.appendChild(canvas);

    var engine = new DanmakuEngine(canvas);

    window.addEventListener('resize', function() {
      engine.resize();
    });

    video.addEventListener('play', function() {
      engine.play();
    });

    video.addEventListener('pause', function() {
      engine.pause();
    });

    video.addEventListener('seeking', function() {
      engine.handleSeek(video.currentTime || 0);
    });

    video.addEventListener('timeupdate', function() {
      engine.setExternalTime(video.currentTime || 0);
    });

    function handleRNMessage(event) {
      try {
        var data = typeof event.data === 'string' ? JSON.parse(event.data) : null;
        if (!data) return;

        if (data.type === 'danmaku' && Array.isArray(data.payload)) {
          engine.setPoolFromArray(data.payload);
        }

        if (data.type === 'danmaku_config' && data.payload) {
          var cfg = data.payload || {};
          if (typeof cfg.show === 'boolean') {
            danmakuLayer.style.display = cfg.show ? 'block' : 'none';
            if (!cfg.show) {
              engine.reset();
            }
          }
          if (typeof cfg.opacity === 'number') engine.updateConfig('opacity', cfg.opacity);
          if (typeof cfg.scale === 'number') engine.updateConfig('scale', cfg.scale);
          if (typeof cfg.density === 'number') engine.updateConfig('density', cfg.density);
          if (typeof cfg.speedFactor === 'number') engine.updateConfig('speedFactor', cfg.speedFactor);
          if (typeof cfg.area === 'number') engine.updateConfig('area', cfg.area);
          if (typeof cfg.blockScroll === 'boolean') engine.updateConfig('blockScroll', cfg.blockScroll);
          if (typeof cfg.blockTop === 'boolean') engine.updateConfig('blockTop', cfg.blockTop);
          if (typeof cfg.blockBottom === 'boolean') engine.updateConfig('blockBottom', cfg.blockBottom);
          if (typeof cfg.blockColor === 'boolean') engine.updateConfig('blockColor', cfg.blockColor);
        }
      } catch (err) {}
    }

    document.addEventListener('message', handleRNMessage);
    window.addEventListener('message', handleRNMessage);

    // 通知 RN 已准备
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'player_ready' }));
      }
    } catch (err) {}
  }

  // 初始化
  initCanvasDanmaku();
})();
  `;
}

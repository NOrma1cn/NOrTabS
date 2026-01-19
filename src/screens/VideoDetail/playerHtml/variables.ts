/**
 * 播放器全局变量初始化
 */

export function getVariablesCode(): string {
  return `
        var url = escapedUrl;
        var playerRoot = document.getElementById('playerRoot');
        var touchArea = document.getElementById('touchArea');
        var uiLayer = document.getElementById('uiLayer');
        var btnPlay = document.getElementById('btnPlay');
        var iconPlay = document.getElementById('iconPlay');
        var btnDanmakuToggle = document.getElementById('btnDanmakuToggle');
        var iconDanmaku = document.getElementById('iconDanmaku');
        var btnSettings = document.getElementById('btnSettings');
        var seekBar = document.getElementById('seekBar');
        var seekTrack = document.getElementById('seekTrack');
        var seekBuffer = document.getElementById('seekBuffer');
        var seekFill = document.getElementById('seekFill');
        var seekThumb = document.getElementById('seekThumb');
        var miniFill = document.getElementById('miniFill');
        var scrubTime = document.getElementById('scrubTime');
        var currentTimeText = document.getElementById('currentTimeText');
        var durationText = document.getElementById('durationText');
        var video = document.getElementById('videoElement');
        var qiWrap = document.getElementById('qiWrap');
        var qiBackdrop = document.getElementById('qiBackdrop');
        var qiList = document.getElementById('qiList');
        var currentQualityLabel = 'HD';

        try { if (qiWrap) qiWrap.style.display = 'none'; } catch(_) {}
        var qualityOptions = [];
        var selectedQn = null;
        var endedNotified = false;
        var brightnessIndicator = document.getElementById('brightnessIndicator');
        var volumeIndicator = document.getElementById('volumeIndicator');
        var danmakuLayer = document.getElementById('danmakuLayer');
        var chatMessages = document.getElementById('chatMessages');
        var chatInput = document.getElementById('chatInput');
        var chatSendBtn = document.getElementById('chatSendBtn');
        var loadingEl = document.getElementById('loadingSpinner');
        var seekIndicator = document.getElementById('seekIndicator');
        var qualityIndicator = document.getElementById('qualityIndicator');

        var danmakuConfig = {
          opacity: 100,
          fontSize: 18,
          area: 4,
          density: 4,
          blockScroll: false,
          blockTop: false,
          blockBottom: false,
          blockColor: false
        };
        var dmOpacitySlider = null;
        var dmDensitySlider = null;
        var dmAreaSlider = null;
        var dmBlockScrollBtn = null;
        var dmBlockTopBtn = null;
        var dmBlockBottomBtn = null;
        var dmBlockColorBtn = null;
        var dmOpacityLabel = null;
        var dmDensityLabel = null;
        var dmAreaLabel = null;

        var isPlaying = false;
        var hideTimer = null;
        var isDragging = false;
        var dragCancel = false;
        var TOTAL_SECONDS = 0;
        var lastPercent = 0;
        var brightnessLevel = 1;
        var volumeLevel = (typeof video.volume === 'number') ? video.volume : 1;
        var gestureActive = false;
        var gestureMode = null;
        var startX = 0;
        var startY = 0;
        var lastTapTime = 0;
        var lastTapX = 0;
        var singleTapTimer = null;
        var currentUrl = url || '';

        // Twitch chat 风格：用户名 & 颜色池
        var chatUsernames = [
          'PogChampUser', 'Kappa123', 'LULFan', 'TwitchViewer',
          'GamerPro', 'CatLover', 'SpeedRunner', 'JustWatching',
          'DanmakuFan', 'LiveUser'
        ];

        var chatColors = [
          '#ff0000', '#0000ff', '#008000', '#b22222', '#ff7f50',
          '#9acd32', '#ff4500', '#2e8b57', '#daa520', '#d2691e',
          '#5f9ea0', '#1e90ff', '#ff69b4', '#8a2be2', '#00ff7f'
        ];

        // DASH 相关变量
        var dashPlayer = null;
        var lastDashVideoList = null;
        var lastDashAudioList = null;
        var pendingQnSwitch = null;
        var lockQnActive = false;
        var lockedQn = null;
        var qnToIndexMap = {};
        var indexToQnMap = {};
        var actualQnForStream = null;
        var streamSwitchPending = false;

        // 弹幕开关
        var danmakuEnabled = true;

        // 弹幕设置面板
        var dmSettingsEl = null;
        var dmSettingsToggleBtn = null;
        var dmSettingsCollapsed = true;
        var resDebug = null;
        try { resDebug = document.getElementById('resDebug'); } catch(e) {}

        // 侧边设置面板
        var settingsPanel = document.getElementById('settingsPanel');
        var settingsPanelBackdrop = document.getElementById('settingsPanelBackdrop');
        var settingsPanelClose = document.getElementById('settingsPanelClose');
        var settingsQualityList = document.getElementById('settingsQualityList');
        var settingsOpacitySlider = document.getElementById('settingsOpacitySlider');
        var settingsDensitySlider = document.getElementById('settingsDensitySlider');
        var settingsAreaSlider = document.getElementById('settingsAreaSlider');
        var settingsOpacityLabel = document.getElementById('settingsOpacityLabel');
        var settingsDensityLabel = document.getElementById('settingsDensityLabel');
        var settingsAreaLabel = document.getElementById('settingsAreaLabel');
        var settingsBlockScrollBtn = document.getElementById('settingsBlockScrollBtn');
        var settingsBlockTopBtn = document.getElementById('settingsBlockTopBtn');
        var settingsBlockBottomBtn = document.getElementById('settingsBlockBottomBtn');
        var settingsBlockColorBtn = document.getElementById('settingsBlockColorBtn');
        var settingsFullscreenBtn = document.getElementById('settingsFullscreenBtn');

        // CC 字幕相关
        var btnCC = document.getElementById('btnCC');
        var subtitleEnabled = false;
        var subtitleData = []; // [{from, to, content}]
        var hasSubtitle = false;
  `;
}

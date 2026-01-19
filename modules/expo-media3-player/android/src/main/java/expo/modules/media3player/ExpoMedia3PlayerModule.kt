package expo.modules.media3player

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoMedia3PlayerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoMedia3Player")

    // 定义视图组件
    View(Media3PlayerView::class) {
      // 视频源 URI
      Prop("source") { view: Media3PlayerView, source: Map<String, Any>? ->
        source?.let { view.setSource(it) }
      }

      // 是否暂停
      Prop("paused") { view: Media3PlayerView, paused: Boolean ->
        view.setPaused(paused)
      }

      // 音量 (0.0 - 1.0)
      Prop("volume") { view: Media3PlayerView, volume: Float ->
        view.setVolume(volume)
      }

      // 是否静音
      Prop("muted") { view: Media3PlayerView, muted: Boolean ->
        view.setMuted(muted)
      }

      // 是否循环播放
      Prop("repeat") { view: Media3PlayerView, repeat: Boolean ->
        view.setRepeat(repeat)
      }

      // 缩放模式: "contain", "cover", "stretch"
      Prop("resizeMode") { view: Media3PlayerView, mode: String ->
        view.setResizeMode(mode)
      }

      // 播放速率
      Prop("rate") { view: Media3PlayerView, rate: Float ->
        view.setRate(rate)
      }

      // ============ 弹幕相关 Props ============

      // 弹幕列表
      Prop("danmakus") { view: Media3PlayerView, danmakus: List<Map<String, Any>>? ->
        danmakus?.let { view.setDanmakus(it) }
      }

      // 是否显示弹幕
      Prop("showDanmaku") { view: Media3PlayerView, show: Boolean ->
        view.setShowDanmaku(show)
      }

      // 弹幕透明度
      Prop("danmakuOpacity") { view: Media3PlayerView, opacity: Float ->
        view.setDanmakuOpacity(opacity)
      }

      // 弹幕缩放
      Prop("danmakuScale") { view: Media3PlayerView, scale: Float ->
        view.setDanmakuScale(scale)
      }

      // 弹幕显示区域
      Prop("danmakuArea") { view: Media3PlayerView, area: Float ->
        view.setDanmakuArea(area)
      }

      // 弹幕速度
      Prop("danmakuSpeed") { view: Media3PlayerView, speed: Float ->
        view.setDanmakuSpeed(speed)
      }

      // 弹幕动画状态（全屏动画期间隐藏弹幕）
      Prop("danmakuAnimating") { view: Media3PlayerView, animating: Boolean ->
        view.setDanmakuAnimating(animating)
      }

      // ============ 字幕相关 Props ============

      // 字幕数据列表
      Prop("subtitles") { view: Media3PlayerView, subtitles: List<Map<String, Any>>? ->
        subtitles?.let { view.setSubtitles(it) }
      }

      // 是否显示字幕
      Prop("showSubtitle") { view: Media3PlayerView, show: Boolean ->
        view.setShowSubtitle(show)
      }

      // 字幕缩放
      Prop("subtitleScale") { view: Media3PlayerView, scale: Float ->
        view.setSubtitleScale(scale)
      }

      // 字幕最大宽度 (dp)
      Prop("subtitleMaxWidth") { view: Media3PlayerView, maxWidth: Int ->
        view.setSubtitleMaxWidth(maxWidth)
      }

      // 字幕位置
      Prop("subtitlePosition") { view: Media3PlayerView, position: String ->
        view.setSubtitlePosition(position)
      }

      // 字幕动画状态（全屏动画期间隐藏字幕）
      Prop("subtitleAnimating") { view: Media3PlayerView, animating: Boolean ->
        view.setSubtitleAnimating(animating)
      }

      // 辉光颜色采样开关
      Prop("glowEnabled") { view: Media3PlayerView, enabled: Boolean ->
        view.setGlowEnabled(enabled)
      }

      // 事件回调
      Events(
        "onLoad",
        "onLoadStart",
        "onProgress",
        "onBuffer",
        "onEnd",
        "onError",
        "onSeek",
        "onPlaybackStateChanged",
        "onGlowColors"
      )

      // 跳转到指定时间 (毫秒)
      AsyncFunction("seekTo") { view: Media3PlayerView, positionMs: Long ->
        view.seekTo(positionMs)
      }

      // 获取当前播放位置 (毫秒)
      AsyncFunction("getCurrentPosition") { view: Media3PlayerView ->
        view.getCurrentPosition()
      }

      // 获取视频时长 (毫秒)
      AsyncFunction("getDuration") { view: Media3PlayerView ->
        view.getDuration()
      }
    }
  }
}

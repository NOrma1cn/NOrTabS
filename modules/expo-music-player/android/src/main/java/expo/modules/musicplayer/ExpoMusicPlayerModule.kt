package expo.modules.musicplayer

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoMusicPlayerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoMusicPlayer")

    View(MusicPlayerView::class) {
      // 音频 URL
      Prop("audioUrl") { view: MusicPlayerView, url: String? ->
        url?.let { view.setAudioUrl(it) }
      }

      // 封面图片
      Prop("coverUrl") { view: MusicPlayerView, url: String? ->
        view.setCoverUrl(url)
      }

      // 标题
      Prop("title") { view: MusicPlayerView, title: String? ->
        view.setTitle(title)
      }

      // 艺术家
      Prop("artist") { view: MusicPlayerView, artist: String? ->
        view.setArtist(artist)
      }

      // 是否播放
      Prop("isPlaying") { view: MusicPlayerView, playing: Boolean ->
        view.setPlaying(playing)
      }

      // 当前进度 (毫秒)
      Prop("currentTime") { view: MusicPlayerView, time: Double ->
        view.seekTo(time.toLong())
      }

      // 总时长 (毫秒)
      Prop("duration") { view: MusicPlayerView, dur: Double ->
        view.setDuration(dur.toLong())
      }

      // 播放速率
      Prop("rate") { view: MusicPlayerView, rate: Float ->
        view.setRate(rate)
      }

      // 音量 (0.0 - 1.0)
      Prop("volume") { view: MusicPlayerView, volume: Float ->
        view.setVolume(volume)
      }

      // 播放列表
      Prop("playlist") { view: MusicPlayerView, playlist: List<Map<String, Any>>? ->
        view.setPlaylist(playlist)
      }

      // 当前索引
      Prop("currentIndex") { view: MusicPlayerView, index: Int ->
        view.setCurrentIndex(index)
      }

      // 评论数据
      Prop("comments") { view: MusicPlayerView, comments: List<Map<String, Any>>? ->
        view.setComments(comments)
      }

      // 评分数据
      Prop("rating") { view: MusicPlayerView, rating: Map<String, Any>? ->
        view.setRating(rating)
      }

      // 是否显示评论
      Prop("showComments") { view: MusicPlayerView, show: Boolean ->
        view.setShowComments(show)
      }

      // 事件回调
      Events(
        "onPlay",
        "onPause",
        "onSeek",
        "onProgress",
        "onEnd",
        "onError",
        "onTimeUpdate"
      )

      // 异步方法
      AsyncFunction("play") { view: MusicPlayerView ->
        view.play()
      }

      AsyncFunction("pause") { view: MusicPlayerView ->
        view.pause()
      }

      AsyncFunction("togglePlay") { view: MusicPlayerView ->
        view.togglePlay()
      }

      AsyncFunction("seekTo") { view: MusicPlayerView, positionMs: Long ->
        view.seekTo(positionMs)
      }

      AsyncFunction("getCurrentPosition") { view: MusicPlayerView ->
        view.getCurrentPosition()
      }

      AsyncFunction("getDuration") { view: MusicPlayerView ->
        view.getDuration()
      }

      AsyncFunction("next") { view: MusicPlayerView ->
        view.next()
      }

      AsyncFunction("previous") { view: MusicPlayerView ->
        view.previous()
      }

      AsyncFunction("loadComments") { view: MusicPlayerView, page: Int ->
        view.loadComments(page)
      }

      AsyncFunction("release") { view: MusicPlayerView ->
        view.release()
      }
    }
  }
}

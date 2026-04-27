package expo.modules.musicplayer.ui

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.palette.graphics.Palette
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

data class MusicTrack(
  val audioUrl: String,
  val coverUrl: String = "",
  val title: String = "",
  val artist: String = "",
  val aid: Long = 0,
  val cid: Long = 0
)

data class MusicComment(
  val id: Long,
  val uname: String,
  val avatar: String = "",
  val message: String,
  val like: Int = 0,
  val time: String = ""
)

data class MusicRating(
  val average: Double = 0.0,
  val count: Int = 0,
  val hottestReply: String = "",
  val aiCriticism: String = ""
)

data class MusicPlayerState(
  val isPlaying: Boolean = false,
  val currentTime: Long = 0,
  val duration: Long = 0,
  val volume: Float = 1.0f,
  val rate: Float = 1.0f,
  val playlist: List<MusicTrack> = emptyList(),
  val currentIndex: Int = 0,
  val showComments: Boolean = true,
  val comments: List<MusicComment> = emptyList(),
  val rating: MusicRating = MusicRating(),
  val isLoading: Boolean = false,
  val error: String? = null,
  val extractedColors: List<Int> = emptyList() // 存储提取的 3-4 种颜色
) {
  val progress: Float
    get() = if (duration > 0) currentTime.toFloat() / duration.toFloat() else 0f
}

class MusicPlayerViewModel : ViewModel() {
  private val _state = MutableStateFlow(MusicPlayerState())
  val state: StateFlow<MusicPlayerState> = _state.asStateFlow()

  private var exoPlayer: ExoPlayer? = null
  private var timeUpdateJob: Job? = null
  private var context: Context? = null
  private var audioManager: AudioManager? = null
  private var focusRequest: AudioFocusRequest? = null

  private val afChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
    when (focusChange) {
      AudioManager.AUDIOFOCUS_LOSS,
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        pause()
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
        setVolume(0.2f)
      }
      AudioManager.AUDIOFOCUS_GAIN -> {
        setVolume(1.0f)
        // 注意：不建议在获得焦点时自动恢复播放，除非是短暂丢失
      }
    }
  }

  fun initialize(context: Context) {
    if (exoPlayer == null) {
      this.context = context
      this.audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      
      // 配置 HTTP 数据源
      val httpDataSourceFactory = DefaultHttpDataSource.Factory()
        .setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .setDefaultRequestProperties(mapOf(
          "Referer" to "https://www.bilibili.com",
          "Origin" to "https://www.bilibili.com"
        ))
      
      val mediaSourceFactory = DefaultMediaSourceFactory(context)
        .setDataSourceFactory(httpDataSourceFactory)

      exoPlayer = ExoPlayer.Builder(context)
        .setMediaSourceFactory(mediaSourceFactory)
        .build().apply {
        addListener(object : Player.Listener {
          override fun onPlaybackStateChanged(playbackState: Int) {
            when (playbackState) {
              Player.STATE_ENDED -> {
                _state.value = _state.value.copy(isPlaying = false)
                next()
              }
              Player.STATE_READY -> {
                _state.value = _state.value.copy(
                  duration = exoPlayer?.duration ?: 0,
                  isLoading = false
                )
                if (_state.value.isPlaying) {
                  internalPlay()
                }
              }
              Player.STATE_BUFFERING -> {
                _state.value = _state.value.copy(isLoading = true)
              }
              else -> {}
            }
          }

          override fun onIsPlayingChanged(isPlaying: Boolean) {
            _state.value = _state.value.copy(isPlaying = isPlaying)
            if (isPlaying) {
              startTimeUpdates()
            } else {
              stopTimeUpdates()
            }
          }

          override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
            _state.value = _state.value.copy(
              error = error.message,
              isLoading = false,
              isPlaying = false
            )
          }
        })
      }
    }
  }

  private fun requestAudioFocus(): Boolean {
    val am = audioManager ?: return false
    
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      if (focusRequest == null) {
        val playbackAttributes = AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build()
        focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
          .setAudioAttributes(playbackAttributes)
          .setAcceptsDelayedFocusGain(true)
          .setOnAudioFocusChangeListener(afChangeListener)
          .build()
      }
      am.requestAudioFocus(focusRequest!!) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    } else {
      @Suppress("DEPRECATION")
      am.requestAudioFocus(afChangeListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }
  }

  private fun abandonAudioFocus() {
    val am = audioManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest?.let { am.abandonAudioFocusRequest(it) }
    } else {
      @Suppress("DEPRECATION")
      am.abandonAudioFocus(afChangeListener)
    }
  }

  private fun startTimeUpdates() {
    stopTimeUpdates()
    timeUpdateJob = viewModelScope.launch {
      while (isActive) {
        exoPlayer?.let { player ->
          val currentPos = player.currentPosition
          val duration = player.duration.coerceAtLeast(0)
          if (currentPos != _state.value.currentTime || duration != _state.value.duration) {
            _state.value = _state.value.copy(
              currentTime = currentPos,
              duration = duration
            )
          }
        }
        delay(200)
      }
    }
  }

  private fun stopTimeUpdates() {
    timeUpdateJob?.cancel()
    timeUpdateJob = null
  }

  fun setAudioUrl(url: String) {
    if (url.isEmpty()) return
    exoPlayer?.let { player ->
      val mediaItem = MediaItem.fromUri(Uri.parse(url))
      player.setMediaItem(mediaItem)
      player.prepare()
    }
  }

  fun setCoverUrl(url: String) {
    _state.value = _state.value.copy(
      playlist = _state.value.playlist.map { track ->
        track.copy(coverUrl = url)
      }
    )
  }

  fun setTitle(title: String) {
    _state.value = _state.value.copy(
      playlist = _state.value.playlist.mapIndexed { index, track ->
        if (index == _state.value.currentIndex) track.copy(title = title) else track
      }
    )
  }

  fun setArtist(artist: String) {
    _state.value = _state.value.copy(
      playlist = _state.value.playlist.mapIndexed { index, track ->
        if (index == _state.value.currentIndex) track.copy(artist = artist) else track
      }
    )
  }

  fun updateExtractedColors(bitmap: android.graphics.Bitmap) {
    Log.d("MusicPlayer", "Starting color extraction for bitmap: ${bitmap.width}x${bitmap.height}")
    Palette.from(bitmap).generate { palette ->
      val colors = mutableListOf<Int>()
      
      palette?.dominantSwatch?.rgb?.let { 
        colors.add(it) 
        Log.d("MusicPlayer", "Extracted Dominant: ${Integer.toHexString(it)}")
      }
      palette?.vibrantSwatch?.rgb?.let { 
        colors.add(it) 
        Log.d("MusicPlayer", "Extracted Vibrant: ${Integer.toHexString(it)}")
      }
      palette?.mutedSwatch?.rgb?.let { 
        colors.add(it) 
        Log.d("MusicPlayer", "Extracted Muted: ${Integer.toHexString(it)}")
      }
      palette?.darkVibrantSwatch?.rgb?.let { 
        colors.add(it) 
        Log.d("MusicPlayer", "Extracted DarkVibrant: ${Integer.toHexString(it)}")
      }
      palette?.lightVibrantSwatch?.rgb?.let {
        colors.add(it)
        Log.d("MusicPlayer", "Extracted LightVibrant: ${Integer.toHexString(it)}")
      }
      
      if (colors.isNotEmpty()) {
        Log.d("MusicPlayer", "Extraction successful, total colors: ${colors.size}")
        _state.value = _state.value.copy(extractedColors = colors)
      } else {
        Log.w("MusicPlayer", "Extraction failed: No colors found in palette")
      }
    }
  }

  fun setPlaying(playing: Boolean) {
    if (playing) {
      play()
    } else {
      pause()
    }
  }

  fun seekTo(positionMs: Long) {
    exoPlayer?.seekTo(positionMs)
    _state.value = _state.value.copy(currentTime = positionMs)
  }

  fun setDuration(durationMs: Long) {
    _state.value = _state.value.copy(duration = durationMs)
  }

  fun setRate(rate: Float) {
    exoPlayer?.setPlaybackSpeed(rate)
    _state.value = _state.value.copy(rate = rate)
  }

  fun setVolume(volume: Float) {
    exoPlayer?.volume = volume.coerceIn(0f, 1f)
    _state.value = _state.value.copy(volume = volume)
  }

  fun setPlaylist(playlist: List<Map<String, Any>>?) {
    val tracks = playlist?.map { item ->
      MusicTrack(
        audioUrl = item["audioUrl"] as? String ?: "",
        coverUrl = item["coverUrl"] as? String ?: "",
        title = item["title"] as? String ?: "",
        artist = item["artist"] as? String ?: "",
        aid = (item["aid"] as? Number)?.toLong() ?: 0,
        cid = (item["cid"] as? Number)?.toLong() ?: 0
      )
    } ?: emptyList()

    _state.value = _state.value.copy(playlist = tracks)

    if (tracks.isNotEmpty()) {
      loadTrack(0)
    }
  }

  fun setCurrentIndex(index: Int) {
    if (index != _state.value.currentIndex && index in _state.value.playlist.indices) {
      _state.value = _state.value.copy(currentIndex = index)
      loadTrack(index)
    }
  }

  private fun loadTrack(index: Int) {
    val track = _state.value.playlist.getOrNull(index) ?: return
    setAudioUrl(track.audioUrl)
  }

  fun setComments(comments: List<Map<String, Any>>?) {
    val commentList = comments?.map { item ->
      MusicComment(
        id = (item["id"] as? Number)?.toLong() ?: 0,
        uname = item["uname"] as? String ?: "匿名用户",
        avatar = item["avatar"] as? String ?: "",
        message = item["message"] as? String ?: "",
        like = (item["like"] as? Number)?.toInt() ?: 0,
        time = item["time"] as? String ?: ""
      )
    } ?: emptyList()

    _state.value = _state.value.copy(comments = commentList)
  }

  fun setRating(rating: Map<String, Any>?) {
    val ratingData = MusicRating(
      average = (rating?.get("average") as? Number)?.toDouble() ?: 0.0,
      count = (rating?.get("count") as? Number)?.toInt() ?: 0,
      hottestReply = rating?.get("hottestReply") as? String ?: "",
      aiCriticism = rating?.get("aiCriticism") as? String ?: ""
    )
    _state.value = _state.value.copy(rating = ratingData)
  }

  fun setShowComments(show: Boolean) {
    _state.value = _state.value.copy(showComments = show)
  }

  fun play() {
    if (requestAudioFocus()) {
      internalPlay()
    }
  }

  private fun internalPlay() {
    _state.value = _state.value.copy(isPlaying = true)
    exoPlayer?.play()
  }

  fun pause() {
    _state.value = _state.value.copy(isPlaying = false)
    exoPlayer?.pause()
    abandonAudioFocus()
  }

  fun togglePlay() {
    exoPlayer?.let { player ->
      if (player.isPlaying) {
        pause()
      } else {
        play()
      }
    }
  }

  fun getCurrentPosition(): Long {
    return exoPlayer?.currentPosition ?: 0
  }

  fun getDuration(): Long {
    return exoPlayer?.duration ?: 0
  }

  fun next() {
    if (_state.value.playlist.isEmpty()) return
    val nextIndex = (_state.value.currentIndex + 1) % _state.value.playlist.size
    setCurrentIndex(nextIndex)
    play()
  }

  fun previous() {
    if (_state.value.playlist.isEmpty()) return
    val prevIndex = if (_state.value.currentIndex > 0) {
      _state.value.currentIndex - 1
    } else {
      _state.value.playlist.size - 1
    }
    setCurrentIndex(prevIndex)
    play()
  }

  fun loadComments(page: Int) {}

  fun release() {
    stopTimeUpdates()
    abandonAudioFocus()
    exoPlayer?.release()
    exoPlayer = null
  }

  override fun onCleared() {
    super.onCleared()
    release()
  }
}

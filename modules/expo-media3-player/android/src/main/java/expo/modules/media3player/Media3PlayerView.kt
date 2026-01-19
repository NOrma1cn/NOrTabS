package expo.modules.media3player

import android.content.Context
import android.os.Build
import android.util.Log
import android.view.View
import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import expo.modules.composesandbox.SubtitleOverlayView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

@OptIn(UnstableApi::class)
class Media3PlayerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {

  companion object {
    private const val TAG = "Media3Player"
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    val width = right - left
    val height = bottom - top
    for (i in 0 until childCount) {
      val child = getChildAt(i)
      if (child === playerView) {
        val widthSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.AT_MOST)
        val heightSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.AT_MOST)
        child.measure(widthSpec, heightSpec)
        val childWidth = child.measuredWidth
        val childHeight = child.measuredHeight
        val childLeft = ((width - childWidth) / 2).coerceAtLeast(0)
        val childTop = ((height - childHeight) / 2).coerceAtLeast(0)
        child.layout(childLeft, childTop, childLeft + childWidth, childTop + childHeight)
      } else {
        val widthSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY)
        val heightSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY)
        child.measure(widthSpec, heightSpec)
        child.layout(0, 0, width, height)
      }
    }
  }

  private val onLoad by EventDispatcher()
  private val onLoadStart by EventDispatcher()
  private val onProgress by EventDispatcher()
  private val onBuffer by EventDispatcher()
  private val onEnd by EventDispatcher()
  private val onError by EventDispatcher()
  private val onSeek by EventDispatcher()
  private val onPlaybackStateChanged by EventDispatcher()
  private val onGlowColors by EventDispatcher()

  private var player: ExoPlayer? = null
  private val playerView: PlayerView
  private val danmakuView: DanmakuView
  private val subtitleOverlayView: SubtitleOverlayView

  private var currentResizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
  private var isPaused = true
  private var isMuted = false
  private var volume = 1.0f
  private var rate = 1.0f
  private var repeatMode = Player.REPEAT_MODE_OFF
  private var currentSource: Map<String, Any>? = null
  private var pendingSource: Map<String, Any>? = null
  private var isPlayerViewReady = false
  private var allUrls: List<String> = emptyList()
  private var currentUrlIndex = 0
  private var currentHeaders: Map<String, String> = emptyMap()
  private var isRetrying = false

  private val progressHandler = android.os.Handler(android.os.Looper.getMainLooper())
  private var progressRunnable: Runnable? = null
  private val progressInterval = 250L

  private var glowEnabled = false
  private var glowRunnable: Runnable? = null
  private val glowInterval = 5000L
  private var lastGlowHash = ""

  init {
    playerView = PlayerView(context).apply {
      useController = false
      resizeMode = currentResizeMode
      setShutterBackgroundColor(android.graphics.Color.BLACK)
      setBackgroundColor(android.graphics.Color.BLACK)
    }

    danmakuView = DanmakuView(context)
    subtitleOverlayView = SubtitleOverlayView(context)

    addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    addView(danmakuView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    addView(subtitleOverlayView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))

    playerView.post {
      isPlayerViewReady = true
      pendingSource?.let {
        loadSource(it)
        pendingSource = null
      }
    }
  }

  private val playerListener = object : Player.Listener {
    override fun onPlaybackStateChanged(playbackState: Int) {
      val stateString = when (playbackState) {
        Player.STATE_IDLE -> "idle"
        Player.STATE_BUFFERING -> "buffering"
        Player.STATE_READY -> "ready"
        Player.STATE_ENDED -> "ended"
        else -> "unknown"
      }

      onPlaybackStateChanged(mapOf("state" to stateString))

      when (playbackState) {
        Player.STATE_BUFFERING -> {
          onBuffer(mapOf("isBuffering" to true))
        }
        Player.STATE_READY -> {
          onBuffer(mapOf("isBuffering" to false))
          playerView.resizeMode = currentResizeMode
          playerView.requestLayout()
          playerView.invalidate()
          player?.let { p ->
            onLoad(mapOf(
              "duration" to p.duration,
              "currentPosition" to p.currentPosition,
              "naturalSize" to mapOf(
                "width" to (p.videoFormat?.width ?: 0),
                "height" to (p.videoFormat?.height ?: 0)
              )
            ))
          }
        }
        Player.STATE_ENDED -> {
          onEnd(mapOf("didJustFinish" to true))
        }
      }
    }

    override fun onVideoSizeChanged(videoSize: VideoSize) {
      playerView.resizeMode = currentResizeMode
      playerView.requestLayout()
      playerView.invalidate()
    }

    override fun onIsPlayingChanged(isPlaying: Boolean) {
      onPlaybackStateChanged(mapOf(
        "isPlaying" to isPlaying,
        "state" to if (isPlaying) "playing" else "paused"
      ))
    }

    override fun onPlayerError(error: PlaybackException) {
      Log.e(TAG, "Player error: code=${error.errorCode}, ${error.message}")
      if (tryNextUrl()) return
      onError(mapOf(
        "error" to mapOf(
          "code" to error.errorCode,
          "message" to (error.message ?: "Unknown error"),
          "cause" to (error.cause?.message ?: "")
        )
      ))
    }
  }

  private fun tryNextUrl(): Boolean {
    currentUrlIndex++
    if (currentUrlIndex >= allUrls.size) return false
    isRetrying = true
    loadUrlDirectly(allUrls[currentUrlIndex], currentHeaders)
    return true
  }

  private fun startProgressUpdates() {
    stopProgressUpdates()
    progressRunnable = object : Runnable {
      override fun run() {
        player?.let { p ->
          val currentPosition = p.currentPosition
          onProgress(mapOf(
            "currentTime" to currentPosition,
            "duration" to p.duration,
            "playableDuration" to p.bufferedPosition
          ))
          danmakuView.updateTime(currentPosition / 1000f)
          subtitleOverlayView.setCurrentTime(currentPosition)
        }
        progressHandler.postDelayed(this, progressInterval)
      }
    }
    progressHandler.post(progressRunnable!!)
  }

  private fun stopProgressUpdates() {
    progressRunnable?.let { progressHandler.removeCallbacks(it) }
    progressRunnable = null
  }

  fun setGlowEnabled(enabled: Boolean) {
    glowEnabled = enabled
    if (enabled) startGlowCapture() else stopGlowCapture()
  }

  private fun startGlowCapture() {
    stopGlowCapture()
    if (!glowEnabled) return
    lastGlowHash = ""
    glowRunnable = object : Runnable {
      override fun run() {
        captureGlowColors()
        progressHandler.postDelayed(this, glowInterval)
      }
    }
    progressHandler.post(glowRunnable!!)
  }

  private fun stopGlowCapture() {
    glowRunnable?.let { progressHandler.removeCallbacks(it) }
    glowRunnable = null
  }

  private fun captureGlowColors() {
    if (!glowEnabled) return
    val p = player ?: return
    if (p.playbackState != Player.STATE_READY || !p.isPlaying) return

    try {
      if (!playerView.isAttachedToWindow || !playerView.isShown) return
      val surfaceView = playerView.videoSurfaceView as? android.view.SurfaceView ?: return
      if (!surfaceView.holder.surface.isValid) return
      val videoWidth = p.videoFormat?.width ?: return
      val videoHeight = p.videoFormat?.height ?: return
      if (videoWidth == 0 || videoHeight == 0) return
      if (surfaceView.width == 0 || surfaceView.height == 0) return

      val sampleWidth = 3
      val sampleHeight = 2

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        val bitmap = android.graphics.Bitmap.createBitmap(
          surfaceView.width, surfaceView.height, android.graphics.Bitmap.Config.ARGB_8888
        )
        android.view.PixelCopy.request(surfaceView, bitmap, { copyResult ->
          if (copyResult == android.view.PixelCopy.SUCCESS) {
            processGlowBitmap(bitmap, sampleWidth, sampleHeight)
          }
          bitmap.recycle()
        }, progressHandler)
      }
    } catch (e: Exception) {
      Log.e(TAG, "captureGlowColors error: ${e.message}")
    }
  }

  private fun processGlowBitmap(bitmap: android.graphics.Bitmap, sampleWidth: Int, sampleHeight: Int) {
    try {
      val scaledBitmap = android.graphics.Bitmap.createScaledBitmap(bitmap, sampleWidth, sampleHeight, true)
      val colors = mutableListOf<List<Int>>()
      var hash = ""
      for (y in 0 until sampleHeight) {
        for (x in 0 until sampleWidth) {
          val pixel = scaledBitmap.getPixel(x, y)
          val r = android.graphics.Color.red(pixel)
          val g = android.graphics.Color.green(pixel)
          val b = android.graphics.Color.blue(pixel)
          colors.add(listOf(r, g, b))
          hash += "$r,$g,$b|"
        }
      }
      scaledBitmap.recycle()
      if (hash == lastGlowHash) return
      lastGlowHash = hash
      onGlowColors(mapOf("colors" to colors))
    } catch (e: Exception) {
      Log.e(TAG, "processGlowBitmap error: ${e.message}")
    }
  }

  fun setSource(source: Map<String, Any>) {
    if (!isPlayerViewReady) {
      pendingSource = source
      return
    }
    loadSource(source)
  }

  private fun loadSource(source: Map<String, Any>) {
    currentSource = source
    val uri = source["uri"] as? String ?: return
    @Suppress("UNCHECKED_CAST")
    val headers = (source["headers"] as? Map<String, String>) ?: emptyMap()
    @Suppress("UNCHECKED_CAST")
    val backupUrls = (source["backupUrls"] as? List<String>) ?: emptyList()

    allUrls = listOf(uri) + backupUrls
    currentUrlIndex = 0
    currentHeaders = headers
    isRetrying = false

    onLoadStart(mapOf("uri" to uri))
    loadUrlDirectly(uri, headers)
  }

  private fun loadUrlDirectly(uri: String, headers: Map<String, String>) {
    player?.release()

    val dataSourceFactory = DefaultHttpDataSource.Factory()
      .setDefaultRequestProperties(headers)
      .setConnectTimeoutMs(15000)
      .setReadTimeoutMs(15000)
      .setAllowCrossProtocolRedirects(true)

    val audioAttributes = AudioAttributes.Builder()
      .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
      .setUsage(C.USAGE_MEDIA)
      .build()

    player = ExoPlayer.Builder(context)
      .setMediaSourceFactory(DefaultMediaSourceFactory(dataSourceFactory))
      .setAudioAttributes(audioAttributes, true)
      .build()
      .apply {
        addListener(playerListener)
        playWhenReady = !isPaused
        volume = this@Media3PlayerView.volume
        setPlaybackSpeed(rate)
        repeatMode = this@Media3PlayerView.repeatMode
        setVideoChangeFrameRateStrategy(C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF)
      }

    playerView.player = player
    startProgressUpdates()

    val mediaItem = MediaItem.Builder().setUri(uri).build()
    player?.apply {
      setMediaItem(mediaItem)
      prepare()
    }
    Log.d(TAG, "Loading URL: ${uri.take(100)}...")
  }

  fun setPaused(paused: Boolean) {
    isPaused = paused
    player?.playWhenReady = !paused
    danmakuView.setPlaying(!paused)
  }

  fun setVolume(vol: Float) {
    volume = vol.coerceIn(0f, 1f)
    if (!isMuted) player?.volume = volume
  }

  fun setMuted(muted: Boolean) {
    isMuted = muted
    player?.volume = if (muted) 0f else volume
  }

  fun setRepeat(repeat: Boolean) {
    repeatMode = if (repeat) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
    player?.repeatMode = repeatMode
  }

  fun setResizeMode(mode: String) {
    currentResizeMode = when (mode) {
      "contain", "fit" -> AspectRatioFrameLayout.RESIZE_MODE_FIT
      "cover", "fill" -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
      "stretch" -> AspectRatioFrameLayout.RESIZE_MODE_FILL
      else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
    }
    playerView.resizeMode = currentResizeMode
  }

  fun setRate(newRate: Float) {
    rate = newRate.coerceIn(0.25f, 4f)
    player?.setPlaybackSpeed(rate)
  }

  fun seekTo(positionMs: Long) {
    player?.let { p ->
      val seekPosition = positionMs.coerceIn(0, p.duration.coerceAtLeast(0))
      p.seekTo(seekPosition)
      onSeek(mapOf("currentTime" to seekPosition, "seekTime" to positionMs))
      danmakuView.updateTime(seekPosition / 1000f)
    }
  }

  fun getCurrentPosition(): Long = player?.currentPosition ?: 0
  fun getDuration(): Long = player?.duration ?: 0

  fun setDanmakus(danmakus: List<Map<String, Any>>) = danmakuView.setDanmakus(danmakus)
  fun setShowDanmaku(show: Boolean) { danmakuView.visibility = if (show) VISIBLE else GONE }
  fun setDanmakuOpacity(opacity: Float) { danmakuView.opacity = opacity }
  fun setDanmakuScale(scale: Float) { danmakuView.scale = scale }
  fun setDanmakuArea(area: Float) { danmakuView.area = area }
  fun setDanmakuSpeed(speed: Float) { danmakuView.speedFactor = speed }
  fun setDanmakuAnimating(animating: Boolean) { danmakuView.setAnimating(animating) }

  fun setSubtitles(subtitles: List<Map<String, Any>>) = subtitleOverlayView.setSubtitles(subtitles)
  fun setShowSubtitle(show: Boolean) = subtitleOverlayView.setShowSubtitle(show)
  fun setSubtitleScale(scale: Float) = subtitleOverlayView.setScale(scale)
  fun setSubtitleMaxWidth(maxWidthPercent: Int) = subtitleOverlayView.setMaxWidth(maxWidthPercent)
  fun setSubtitlePosition(position: String) = subtitleOverlayView.setPosition(position)
  fun setSubtitleAnimating(animating: Boolean) = subtitleOverlayView.setAnimating(animating)

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (glowEnabled) startGlowCapture()
  }

  override fun onDetachedFromWindow() {
    stopGlowCapture()
    super.onDetachedFromWindow()
  }

  fun release() {
    stopProgressUpdates()
    stopGlowCapture()
    playerView.player = null
    player?.release()
    player = null
    currentSource = null
    pendingSource = null
  }
}

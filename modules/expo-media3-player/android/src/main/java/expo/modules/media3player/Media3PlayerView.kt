package expo.modules.media3player

import android.content.Context
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.util.Log
import android.view.View
import android.util.Base64
import androidx.annotation.OptIn
import androidx.core.app.NotificationCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.MergingMediaSource
import androidx.media3.session.MediaSession
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import androidx.media3.ui.PlayerNotificationManager
import expo.modules.composesandbox.SubtitleOverlayView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.net.URL

@OptIn(UnstableApi::class)
class Media3PlayerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {

  companion object {
    private const val TAG = "Media3Player"
    // Bilibili CDN may return 403 to ExoPlayer's default UA. Use a browser-like UA by default.
    private const val DEFAULT_USER_AGENT =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    private const val NOTIFICATION_ID = 741_001
    private const val NOTIFICATION_CHANNEL_ID = "media3_player_playback"
  }

  /**
   * React Native 下 requestLayout() 往往不会触发新的 measure/layout（Yoga 仍以 shadow tree 为准）。
   * 我们只在“视频尺寸晚到（onVideoSizeChanged）”这种场景下强制走一次 measure/layout。
   *
   * 注意：千万不要在每次 requestLayout() 都强制 measure/layout；
   * 否则在全屏 width/height 动画期间会被频繁触发，造成严重掉帧。
   */
  private var isLayoutScheduled = false
  private var forceRelayoutOnce = false
  override fun requestLayout() {
    super.requestLayout()
    if (!forceRelayoutOnce) return
    if (isLayoutScheduled) return
    isLayoutScheduled = true
    post {
      isLayoutScheduled = false
      val w = width
      val h = height
      if (w <= 0 || h <= 0) return@post
      measure(
        View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY)
      )
      layout(left, top, right, bottom)
      forceRelayoutOnce = false
    }
  }

  private fun scheduleRelayoutOnce() {
    forceRelayoutOnce = true
    // 等待 RN 完成这次布局（拿到非 0 的 width/height）后再触发 requestLayout，
    // 否则可能会在首帧阶段提前触发，导致 relayout 没有真正发生。
    post { requestLayout() }
  }

  private fun computeChildSize(parentWidth: Int, parentHeight: Int): Pair<Int, Int> {
    if (parentWidth <= 0 || parentHeight <= 0) return Pair(parentWidth, parentHeight)

    val w = videoWidth
    val h = videoHeight
    if (w <= 0 || h <= 0) return Pair(parentWidth, parentHeight)

    val videoRatio = w.toFloat() / h.toFloat()
    val parentRatio = parentWidth.toFloat() / parentHeight.toFloat()

    return when (currentResizeMode) {
      AspectRatioFrameLayout.RESIZE_MODE_FILL -> Pair(parentWidth, parentHeight)

      // cover
      AspectRatioFrameLayout.RESIZE_MODE_ZOOM -> {
        if (videoRatio > parentRatio) {
          val childH = parentHeight
          val childW = (childH * videoRatio).toInt()
          Pair(childW, childH)
        } else {
          val childW = parentWidth
          val childH = (childW / videoRatio).toInt()
          Pair(childW, childH)
        }
      }

      // contain (default)
      else -> {
        if (videoRatio > parentRatio) {
          val childW = parentWidth
          val childH = (childW / videoRatio).toInt()
          Pair(childW, childH)
        } else {
          val childH = parentHeight
          val childW = (childH * videoRatio).toInt()
          Pair(childW, childH)
        }
      }
    }
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val parentWidth = View.MeasureSpec.getSize(widthMeasureSpec)
    val parentHeight = View.MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(parentWidth, parentHeight)

    val (childW, childH) = computeChildSize(parentWidth, parentHeight)
    val childWidthSpec = View.MeasureSpec.makeMeasureSpec(childW, View.MeasureSpec.EXACTLY)
    val childHeightSpec = View.MeasureSpec.makeMeasureSpec(childH, View.MeasureSpec.EXACTLY)
    aspectFrame.measure(childWidthSpec, childHeightSpec)

    // 叠加层使用父容器的完整尺寸，避免受视频原始比例限制
    val overlayWidthSpec = View.MeasureSpec.makeMeasureSpec(parentWidth, View.MeasureSpec.EXACTLY)
    val overlayHeightSpec = View.MeasureSpec.makeMeasureSpec(parentHeight, View.MeasureSpec.EXACTLY)
    danmakuView.measure(overlayWidthSpec, overlayHeightSpec)
    subtitleOverlayView.measure(overlayWidthSpec, overlayHeightSpec)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val width = right - left
    val height = bottom - top
    val childWidth = aspectFrame.measuredWidth
    val childHeight = aspectFrame.measuredHeight
    // allow negative offsets for cover-mode cropping
    val childLeft = (width - childWidth) / 2
    val childTop = (height - childHeight) / 2
    aspectFrame.layout(childLeft, childTop, childLeft + childWidth, childTop + childHeight)

    // 叠加层填充父级，保持全宽弹幕范围
    danmakuView.layout(0, 0, width, height)
    subtitleOverlayView.layout(0, 0, width, height)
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
  private val aspectFrame: AspectRatioFrameLayout
  private val playerView: PlayerView
  private val danmakuView: DanmakuView
  private val subtitleOverlayView: SubtitleOverlayView

  private var currentResizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
  private var currentSurfaceType: String = "surface"
  private var videoWidth = 0
  private var videoHeight = 0
  private var isPaused = true
  private var isMuted = false
  private var volume = 1.0f
  private var rate = 1.0f
  private var repeatMode = Player.REPEAT_MODE_OFF
  private var currentSource: Map<String, Any>? = null
  private var pendingSource: Map<String, Any>? = null
  private var isPlayerViewReady = false
  private var videoUrls: List<String> = emptyList()
  private var audioUrls: List<String> = emptyList()
  private var currentVideoUrlIndex = 0
  private var currentAudioUrlIndex = 0
  private var videoHeaders: Map<String, String> = emptyMap()
  private var audioHeaders: Map<String, String> = emptyMap()
  private var isRetrying = false
  private var pendingQualityQn: Int? = null
  private var currentMimeType: String? = null
  private var currentDashDataHash: String? = null  // 用于检测 DASH 数据是否变化
  private var mpdTempFile: java.io.File? = null    // 临时 MPD 文件

  private var mediaSession: MediaSession? = null
  private var notificationManager: PlayerNotificationManager? = null
  private var mediaTitle: String? = null
  private var mediaArtist: String? = null
  private var mediaArtwork: String? = null
  private var currentPlayer: ExoPlayer? = null
  private val notifScope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

  private val progressHandler = android.os.Handler(android.os.Looper.getMainLooper())
  private var progressRunnable: Runnable? = null
  private val progressInterval = 250L

  private var glowEnabled = false
  private var glowRunnable: Runnable? = null
  private val glowInterval = 5000L
  private var lastGlowHash = ""

  init {
    aspectFrame = AspectRatioFrameLayout(context).apply {
      resizeMode = currentResizeMode
      setBackgroundColor(android.graphics.Color.BLACK)
    }

    playerView = PlayerView(context).apply {
      useController = false
      resizeMode = currentResizeMode
      setShutterBackgroundColor(android.graphics.Color.BLACK)
      // 防止在切源/重置时黑屏闪烁，保留最后一帧直到新画面渲染
      setKeepContentOnPlayerReset(true)
      setBackgroundColor(android.graphics.Color.BLACK)
    }

    danmakuView = DanmakuView(context)
    subtitleOverlayView = SubtitleOverlayView(context)

    aspectFrame.addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    addView(aspectFrame, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    // 弹幕/字幕层覆盖整个播放器容器，而不是跟随视频内容实际尺寸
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
    override fun onTracksChanged(tracks: Tracks) {
      applyQualityOverride()
    }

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
          applyAspectRatioIfKnown("state_ready")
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
      var w = videoSize.width
      var h = videoSize.height
      val rotation = videoSize.unappliedRotationDegrees
      if (rotation == 90 || rotation == 270) {
        val tmp = w
        w = h
        h = tmp
      }
      if (w > 0 && h > 0) {
        videoWidth = w
        videoHeight = h
      }
      applyAspectRatioIfKnown("video_size_changed")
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
      val curVideo = videoUrls.getOrNull(currentVideoUrlIndex) ?: ""
      val curAudio = audioUrls.getOrNull(currentAudioUrlIndex) ?: ""
      Log.e(TAG, "Player error: code=${error.errorCode}, ${error.message}, video=$curVideo, audio=$curAudio")
      if (tryNextUrl()) return
      onError(mapOf(
        "error" to mapOf(
          "code" to error.errorCode,
          "message" to (error.message ?: "Unknown error"),
          "cause" to (error.cause?.message ?: ""),
          "videoUrl" to curVideo,
          "audioUrl" to curAudio
        )
      ))
    }
  }

  private fun tryNextUrl(): Boolean {
    // retry strategy: try next video url first, then next audio url
    if (currentVideoUrlIndex + 1 < videoUrls.size) {
      currentVideoUrlIndex++
    } else if (currentAudioUrlIndex + 1 < audioUrls.size) {
      currentAudioUrlIndex++
    } else {
      return false
    }
    isRetrying = true
    loadUrlDirectly(
      videoUrls.getOrNull(currentVideoUrlIndex) ?: return false,
      videoHeaders,
      audioUrls.getOrNull(currentAudioUrlIndex),
      audioHeaders,
      currentMimeType
    )
    return true
  }

  private fun applySurfaceType(type: String) {
    val normalized = when (type.lowercase()) {
      "texture" -> "texture"
      "surface" -> "surface"
      "default" -> "surface"
      else -> "surface"
    }
    if (normalized == currentSurfaceType) return
    currentSurfaceType = normalized

    val useTexture = normalized == "texture"

    // Keep compatibility across Media3 versions via reflection.
    try {
      val cls = PlayerView::class.java
      val fieldName = if (useTexture) "SURFACE_TYPE_TEXTURE_VIEW" else "SURFACE_TYPE_SURFACE_VIEW"
      val field = cls.getField(fieldName)
      val surfaceType = field.getInt(null)
      val method = cls.getMethod("setSurfaceType", Int::class.javaPrimitiveType)
      method.invoke(playerView, surfaceType)
      return
    } catch (_: Throwable) {
      // fallback below
    }

    try {
      val method = PlayerView::class.java.getMethod("setUseTextureView", Boolean::class.javaPrimitiveType)
      method.invoke(playerView, useTexture)
    } catch (_: Throwable) {
      // ignore
    }
  }

  fun setSurfaceType(type: String) {
    applySurfaceType(type)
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
      val videoWidth = p.videoFormat?.width ?: return
      val videoHeight = p.videoFormat?.height ?: return
      if (videoWidth == 0 || videoHeight == 0) return

      val sampleWidth = 3
      val sampleHeight = 2

      val surface = playerView.videoSurfaceView
      when (surface) {
        is android.view.TextureView -> {
          val bmp = surface.getBitmap(sampleWidth, sampleHeight) ?: return
          processGlowBitmap(bmp, sampleWidth, sampleHeight)
          bmp.recycle()
        }
        is android.view.SurfaceView -> {
          if (!surface.holder.surface.isValid) return
          if (surface.width == 0 || surface.height == 0) return
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val bitmap = android.graphics.Bitmap.createBitmap(
              surface.width, surface.height, android.graphics.Bitmap.Config.ARGB_8888
            )
            android.view.PixelCopy.request(surface, bitmap, { copyResult ->
              if (copyResult == android.view.PixelCopy.SUCCESS) {
                processGlowBitmap(bitmap, sampleWidth, sampleHeight)
              }
              bitmap.recycle()
            }, progressHandler)
          }
        }
        else -> return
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

  // ============ 媒体会话 / 通知 ============

  fun setMediaTitle(title: String?) {
    mediaTitle = title
    updateSessionMetadata()
    notificationManager?.invalidate()
  }

  fun setMediaArtist(artist: String?) {
    mediaArtist = artist
    updateSessionMetadata()
    notificationManager?.invalidate()
  }

  fun setMediaArtwork(artwork: String?) {
    mediaArtwork = artwork
    notificationManager?.invalidate()
  }

  private fun updateSessionMetadata() {
    notificationManager?.invalidate()
  }

  private fun ensureNotificationChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val existing = manager.getNotificationChannel(NOTIFICATION_CHANNEL_ID)
    if (existing != null) return
    val channel = NotificationChannel(
      NOTIFICATION_CHANNEL_ID,
      "媒体播放",
      NotificationManager.IMPORTANCE_LOW
    )
    channel.description = "播放 / 暂停 / 进度控制"
    channel.setShowBadge(false)
    manager.createNotificationChannel(channel)
  }

  private fun ensureMediaSession(player: ExoPlayer) {
    if (mediaSession == null) {
      mediaSession = MediaSession.Builder(context, player)
        .setId("media3player")
        .build()
      updateSessionMetadata()
    } else {
      mediaSession?.player = player
    }
  }

  private fun loadArtworkBitmap(): Bitmap? {
    val path = mediaArtwork ?: return null
    return when {
      path.startsWith("file://") -> BitmapFactory.decodeFile(path.removePrefix("file://"))
      path.startsWith("/") -> BitmapFactory.decodeFile(path)
      else -> null
    }
  }

  private fun createContentPendingIntent(): PendingIntent? {
    // Launch main activity when tapping notification
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    launchIntent.flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
    return PendingIntent.getActivity(
      context,
      0,
      launchIntent,
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      else PendingIntent.FLAG_UPDATE_CURRENT
    )
  }

  private fun ensureNotification(player: ExoPlayer) {
    ensureNotificationChannel()
    if (notificationManager == null) {
      notificationManager = PlayerNotificationManager.Builder(context, NOTIFICATION_ID, NOTIFICATION_CHANNEL_ID)
        .setMediaDescriptionAdapter(object : PlayerNotificationManager.MediaDescriptionAdapter {
          override fun getCurrentContentTitle(player: Player): CharSequence {
            return mediaTitle ?: currentSource?.get("title") as? String ?: "正在播放"
          }

          override fun createCurrentContentIntent(player: Player): android.app.PendingIntent? {
            return createContentPendingIntent()
          }

          override fun getCurrentContentText(player: Player): CharSequence {
            return mediaArtist ?: ""
          }

          override fun getCurrentSubText(player: Player): CharSequence? = null

          override fun getCurrentLargeIcon(
            player: Player,
            callback: PlayerNotificationManager.BitmapCallback
          ): Bitmap? {
            val localBmp = loadArtworkBitmap()
            if (localBmp != null) return localBmp

            // 异步下载远程封面（避免阻塞 UI 线程）
            val artworkUrl = mediaArtwork
            if (!artworkUrl.isNullOrBlank() && artworkUrl.startsWith("http")) {
              notifScope.launch {
                try {
                  val bytes = URL(artworkUrl).openStream().use { it.readBytes() }
                  val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                  if (bmp != null) {
                    callback.onBitmap(bmp)
                  }
                } catch (_: Exception) {
                  // ignore download errors
                }
              }
            }
            return null
          }
        })
        .setNotificationListener(object : PlayerNotificationManager.NotificationListener {
          override fun onNotificationCancelled(notificationId: Int, dismissedByUser: Boolean) {
            // 用户划掉通知时，不干预播放器；播放器继续播放/暂停状态。
          }
        })
        .build().apply {
          setUseNextAction(false)
          setUsePreviousAction(false)
          setUseFastForwardAction(false)
          setUseRewindAction(false)
          setUseStopAction(false)
          setUseChronometer(true)
          setSmallIcon(android.R.drawable.ic_media_play)
          setPriority(NotificationCompat.PRIORITY_HIGH)
        }
    }
    mediaSession?.let { session ->
      notificationManager?.setMediaSessionToken(session.platformToken)
    }
    notificationManager?.setPlayer(player)
    currentPlayer = player
  }

  fun setSource(source: Map<String, Any>) {
    if (!isPlayerViewReady) {
      pendingSource = source
      return
    }
    loadSource(source)
  }

  private fun loadSource(source: Map<String, Any>) {
    // 检查是否有 dashData（包含多个视频/音频轨道）
    @Suppress("UNCHECKED_CAST")
    val dashData = source["dashData"] as? Map<String, Any>

    if (dashData != null) {
      loadDashData(source, dashData)
      return
    }

    // 单一 URI 模式（回退方案）
    val uri = (source["uri"] as? String)?.trim() ?: return
    // RN 侧在"等待视频加载"阶段可能会传入空字符串；Media3/ExoPlayer 会把它当成本地文件路径，
    // 触发 FileNotFoundException (ENOENT)。这里把空/空白 uri 视为"清空源"，静默释放播放器。
    if (uri.isBlank()) {
      Log.w(TAG, "loadSource ignored blank uri")
      release()
      return
    }

    // 检查是否是相同的视频源，避免重复加载（React 可能因 prop 对象变化触发多次）
    val previousUri = (currentSource?.get("uri") as? String)?.trim()
    if (uri == previousUri && player != null) {
      Log.d(TAG, "loadSource: same URI, skipping reload")
      return
    }

    currentSource = source
    currentDashDataHash = null  // 清除 DASH 数据哈希

    @Suppress("UNCHECKED_CAST")
    val headers = (source["headers"] as? Map<String, String>) ?: emptyMap()
    @Suppress("UNCHECKED_CAST")
    val backupUrls = (source["backupUrls"] as? List<String>) ?: emptyList()

    val sourceWidth = (source["width"] as? Number)?.toInt() ?: 0
    val sourceHeight = (source["height"] as? Number)?.toInt() ?: 0
    if (sourceWidth > 0 && sourceHeight > 0) {
      videoWidth = sourceWidth
      videoHeight = sourceHeight
      applyAspectRatioIfKnown("source_preset")
    }

    val audioUrl = source["audioUrl"] as? String
    @Suppress("UNCHECKED_CAST")
    val audioHeadersRaw = (source["audioHeaders"] as? Map<String, String>) ?: emptyMap()
    @Suppress("UNCHECKED_CAST")
    val audioBackupUrls = (source["audioBackupUrls"] as? List<String>) ?: emptyList()

    // 从 source 中获取 mimeType/type，用于 DASH 等格式识别
    val mimeType = (source["mimeType"] as? String) ?: (source["type"] as? String)?.let {
      when (it.lowercase()) {
        "dash" -> "application/dash+xml"
        "hls" -> "application/x-mpegURL"
        else -> null
      }
    }
    currentMimeType = mimeType

    Log.d(TAG, "loadSource: uri=${uri.take(80)}..., type=${source["type"]}, mimeType=$mimeType, hasAudio=${!audioUrl.isNullOrBlank()}")

    videoUrls = listOf(uri) + backupUrls
    audioUrls = if (!audioUrl.isNullOrBlank()) listOf(audioUrl) + audioBackupUrls else emptyList()
    currentVideoUrlIndex = 0
    currentAudioUrlIndex = 0
    videoHeaders = headers
    audioHeaders = if (audioUrls.isNotEmpty()) audioHeadersRaw else emptyMap()
    isRetrying = false

    onLoadStart(mapOf("uri" to uri))
    loadUrlDirectly(uri, headers, audioUrls.firstOrNull(), audioHeaders, mimeType)
  }

  /**
   * 加载 DASH 数据（多轨道模式）
   * 生成临时 MPD 文件，让 ExoPlayer 管理画质切换，保留缓冲
   */
  private fun loadDashData(source: Map<String, Any>, dashData: Map<String, Any>) {
    @Suppress("UNCHECKED_CAST")
    val videoTracks = dashData["video"] as? List<Map<String, Any>> ?: emptyList()
    @Suppress("UNCHECKED_CAST")
    val audioTracks = dashData["audio"] as? List<Map<String, Any>> ?: emptyList()
    val duration = (dashData["duration"] as? Number)?.toDouble() ?: 0.0

    if (videoTracks.isEmpty()) {
      Log.w(TAG, "loadDashData: no video tracks")
      return
    }

    // 计算 DASH 数据哈希，如果没变化则只切换轨道
    val newHash = "${videoTracks.size}_${audioTracks.size}_${videoTracks.firstOrNull()?.get("baseUrl")?.toString()?.take(50)}"
    if (newHash == currentDashDataHash && player != null) {
      Log.d(TAG, "loadDashData: same DASH data, skipping reload (use setPreferredQuality to switch)")
      return
    }

    @Suppress("UNCHECKED_CAST")
    val headers = (source["headers"] as? Map<String, String>) ?: emptyMap()

    Log.d(TAG, "loadDashData: ${videoTracks.size} video tracks, ${audioTracks.size} audio tracks, duration=$duration")

    // 生成 MPD XML
    val mpd = generateMpdXml(videoTracks, audioTracks, duration)

    // 写入临时文件
    try {
      mpdTempFile?.delete()
      mpdTempFile = java.io.File.createTempFile("dash_", ".mpd", context.cacheDir)
      mpdTempFile!!.writeText(mpd)

      val mpdUri = mpdTempFile!!.toURI().toString()
      Log.d(TAG, "Generated MPD file: $mpdUri")

      currentSource = source
      currentDashDataHash = newHash
      currentMimeType = "application/dash+xml"
      videoHeaders = headers
      isRetrying = false

      onLoadStart(mapOf("uri" to mpdUri))
      loadMpdFile(mpdUri, headers)
    } catch (e: Exception) {
      Log.e(TAG, "Failed to create MPD file: ${e.message}")
      // 回退到第一个视频轨道
      val firstVideo = videoTracks.firstOrNull()
      val videoUrl = firstVideo?.get("baseUrl") as? String ?: return
      val firstAudio = audioTracks.firstOrNull()
      val audioUrl = firstAudio?.get("baseUrl") as? String
      loadUrlDirectly(videoUrl, headers, audioUrl, headers, null)
    }
  }

  /**
   * 生成 MPD XML
   */
  private fun generateMpdXml(
    videoTracks: List<Map<String, Any>>,
    audioTracks: List<Map<String, Any>>,
    duration: Double
  ): String {
    val durationStr = formatIsoDuration(duration)
    val minBufferTime = "PT1.5S"

    val videoReps = videoTracks.joinToString("\n") { v ->
      val id = (v["id"] as? Number)?.toInt() ?: 0
      val baseUrl = escapeXml(v["baseUrl"] as? String ?: "")
      val bandwidth = (v["bandwidth"] as? Number)?.toLong() ?: 0
      val codecs = v["codecs"] as? String ?: "avc1.640028"
      val mimeType = v["mimeType"] as? String ?: "video/mp4"
      val width = (v["width"] as? Number)?.toInt() ?: 1920
      val height = (v["height"] as? Number)?.toInt() ?: 1080
      val frameRate = v["frameRate"] as? String ?: "30"

      @Suppress("UNCHECKED_CAST")
      val segmentBase = v["segmentBase"] as? Map<String, Any>
      val initRange = segmentBase?.get("initialization") as? String ?: "0-999"
      val indexRange = segmentBase?.get("indexRange") as? String ?: "1000-1999"

      """
      <Representation id="$id" bandwidth="$bandwidth" codecs="$codecs"
                      mimeType="$mimeType" width="$width" height="$height" frameRate="$frameRate">
        <BaseURL>$baseUrl</BaseURL>
        <SegmentBase indexRange="$indexRange">
          <Initialization range="$initRange"/>
        </SegmentBase>
      </Representation>
      """.trimIndent()
    }

    val audioReps = if (audioTracks.isNotEmpty()) {
      val a = audioTracks.maxByOrNull { (it["bandwidth"] as? Number)?.toLong() ?: 0 } ?: audioTracks.first()
      val baseUrl = escapeXml(a["baseUrl"] as? String ?: "")
      val bandwidth = (a["bandwidth"] as? Number)?.toLong() ?: 0
      val codecs = a["codecs"] as? String ?: "mp4a.40.2"
      val mimeType = a["mimeType"] as? String ?: "audio/mp4"

      @Suppress("UNCHECKED_CAST")
      val segmentBase = a["segmentBase"] as? Map<String, Any>
      val initRange = segmentBase?.get("initialization") as? String ?: "0-999"
      val indexRange = segmentBase?.get("indexRange") as? String ?: "1000-1999"

      """
    <AdaptationSet contentType="audio" mimeType="$mimeType" lang="und">
      <Representation id="audio_0" bandwidth="$bandwidth" codecs="$codecs">
        <BaseURL>$baseUrl</BaseURL>
        <SegmentBase indexRange="$indexRange">
          <Initialization range="$initRange"/>
        </SegmentBase>
      </Representation>
    </AdaptationSet>
      """.trimIndent()
    } else ""

    val firstVideo = videoTracks.firstOrNull()
    val videoMimeType = firstVideo?.get("mimeType") as? String ?: "video/mp4"

    return """<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011"
     profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"
     type="static"
     mediaPresentationDuration="$durationStr"
     minBufferTime="$minBufferTime">
  <Period duration="$durationStr">
    <AdaptationSet contentType="video" mimeType="$videoMimeType">
      $videoReps
    </AdaptationSet>
    $audioReps
  </Period>
</MPD>""".trimIndent()
  }

  private fun formatIsoDuration(seconds: Double): String {
    val h = (seconds / 3600).toInt()
    val m = ((seconds % 3600) / 60).toInt()
    val s = seconds % 60
    return if (h > 0) "PT${h}H${m}M${String.format("%.3f", s)}S"
           else if (m > 0) "PT${m}M${String.format("%.3f", s)}S"
           else "PT${String.format("%.3f", s)}S"
  }

  private fun escapeXml(s: String): String {
    return s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&apos;")
  }

  /**
   * 加载 MPD 文件（DASH 多轨道模式）
   */
  private fun loadMpdFile(mpdUri: String, headers: Map<String, String>) {
    Log.d(TAG, "loadMpdFile: $mpdUri")

    val savedPosition = player?.currentPosition ?: 0L
    val savedDuration = player?.duration ?: 0L
    val wasPlaying = player?.isPlaying ?: !isPaused

    Log.d(TAG, "DASH load: savedPosition=${savedPosition}ms, duration=${savedDuration}ms")

    val userAgent = headers["User-Agent"] ?: headers["user-agent"] ?: DEFAULT_USER_AGENT
    val httpHeaders = headers.filterKeys { it.lowercase() != "user-agent" }
    val httpDataSourceFactory = DefaultHttpDataSource.Factory()
      .setUserAgent(userAgent)
      .setDefaultRequestProperties(httpHeaders)
      .setConnectTimeoutMs(15000)
      .setReadTimeoutMs(15000)
      .setAllowCrossProtocolRedirects(true)
    val dataSourceFactory = DefaultDataSource.Factory(context, httpDataSourceFactory)

    var p = player
    if (p == null) {
      val audioAttributes = AudioAttributes.Builder()
        .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
        .setUsage(C.USAGE_MEDIA)
        .build()

      val loadControl = DefaultLoadControl.Builder()
        .setBufferDurationsMs(50000, 50000, 1000, 1000)
        .build()

      p = ExoPlayer.Builder(context)
        .setMediaSourceFactory(DefaultMediaSourceFactory(dataSourceFactory))
        .setAudioAttributes(audioAttributes, true)
        .setLoadControl(loadControl)
        .build()
        .apply {
          addListener(playerListener)
          setPlaybackSpeed(rate)
          repeatMode = this@Media3PlayerView.repeatMode
          setVideoChangeFrameRateStrategy(C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF)
        }

      player = p
      playerView.player = p
      ensureMediaSession(p)
      ensureNotification(p)
    }

    val mediaItem = MediaItem.Builder()
      .setUri(mpdUri)
      .setMimeType("application/dash+xml")
      .build()

    p.playWhenReady = !isPaused
    p.setMediaItem(mediaItem, savedPosition)
    p.prepare()

    Log.d(TAG, "MPD player prepared, playWhenReady=${!isPaused}, savedPosition=$savedPosition")

    ensureMediaSession(p)
    ensureNotification(p)

    if (!isPaused) {
      startProgressUpdates()
    }

    // 应用待定的画质设置
    pendingQualityQn?.let { qn ->
      progressHandler.postDelayed({ applyQualityOverride() }, 500)
    }
  }

  private fun applyAspectRatioIfKnown(reason: String) {
    if (videoWidth <= 0 || videoHeight <= 0) return
    val ratio = videoWidth.toFloat() / videoHeight.toFloat()
    aspectFrame.setAspectRatio(ratio)
    aspectFrame.resizeMode = currentResizeMode
    aspectFrame.requestLayout()
    aspectFrame.invalidate()
    // 关键：通知 React Native 容器重新走一遍 measure/layout，否则首帧期间可能仍按旧尺寸绘制
    scheduleRelayoutOnce()
    invalidate()
  }

  private fun loadUrlDirectly(
    uri: String,
    headers: Map<String, String>,
    audioUri: String?,
    audioHeaders: Map<String, String>,
    mimeType: String?
  ) {
    Log.d(TAG, "loadUrlDirectly: uri=${uri.take(100)}..., mimeType=$mimeType, audioUri=${audioUri?.take(60)}")

    // 1. Capture current state to restore after source change (e.g. quality switch)
    val savedPosition = player?.currentPosition ?: 0L
    val savedDuration = player?.duration ?: 0L
    // If player exists, we want to maintain its playing state; otherwise default to !isPaused prop
    val wasPlaying = player?.isPlaying ?: !isPaused

    Log.d(TAG, "Quality switch: savedPosition=${savedPosition}ms, duration=${savedDuration}ms, wasPlaying=$wasPlaying")

    val userAgent = headers["User-Agent"] ?: headers["user-agent"] ?: DEFAULT_USER_AGENT
    val httpHeaders = headers.filterKeys { it.lowercase() != "user-agent" }
    val httpDataSourceFactory = DefaultHttpDataSource.Factory()
      .setUserAgent(userAgent)
      .setDefaultRequestProperties(httpHeaders)
      .setConnectTimeoutMs(15000)
      .setReadTimeoutMs(15000)
      .setAllowCrossProtocolRedirects(true)
    val dataSourceFactory = DefaultDataSource.Factory(context, httpDataSourceFactory)

    val audioDataSourceFactory = if (!audioUri.isNullOrBlank()) {
      val audioUserAgent = audioHeaders["User-Agent"] ?: audioHeaders["user-agent"] ?: userAgent
      val audioHttpHeaders = audioHeaders.filterKeys { it.lowercase() != "user-agent" }
      val audioHttpDataSourceFactory = DefaultHttpDataSource.Factory()
        .setUserAgent(audioUserAgent)
        .setDefaultRequestProperties(audioHttpHeaders)
        .setConnectTimeoutMs(15000)
        .setReadTimeoutMs(15000)
        .setAllowCrossProtocolRedirects(true)
      DefaultDataSource.Factory(context, audioHttpDataSourceFactory)
    } else {
      null
    }


    // 2. Reuse or Create Player
    var p = player
    if (p == null) {
        val audioAttributes = AudioAttributes.Builder()
          .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
          .setUsage(C.USAGE_MEDIA)
          .build()

        val loadControl = DefaultLoadControl.Builder()
          .setBufferDurationsMs(
            50000, // min buffer
            50000, // max buffer
            1000,  // buffer for playback (startup/seek) - reduced for faster switch
            1000   // buffer for rebuffer
          )
          .build()

        p = ExoPlayer.Builder(context)
          .setMediaSourceFactory(DefaultMediaSourceFactory(dataSourceFactory))
          .setAudioAttributes(audioAttributes, true)
          .setLoadControl(loadControl)
          .build()
          .apply {
            addListener(playerListener)
            setPlaybackSpeed(rate)
            repeatMode = this@Media3PlayerView.repeatMode
            setVideoChangeFrameRateStrategy(C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF)
          }

        player = p
        playerView.player = p
        ensureMediaSession(p)
        ensureNotification(p)
    }

    // 3. Create MediaSource with proper MIME type for DASH/HLS
    val videoItemBuilder = MediaItem.Builder().setUri(uri)

    // 设置 MIME 类型以帮助 ExoPlayer 正确识别格式
    if (!mimeType.isNullOrBlank()) {
      videoItemBuilder.setMimeType(mimeType)
      Log.d(TAG, "Setting video MIME type: $mimeType")
    }

    val videoItem = videoItemBuilder.build()

    val finalMediaSource = if (audioDataSourceFactory != null && !audioUri.isNullOrBlank()) {
      val videoSource = DefaultMediaSourceFactory(dataSourceFactory).createMediaSource(videoItem)
      val audioItem = MediaItem.Builder().setUri(audioUri).build()
      val audioSource = DefaultMediaSourceFactory(audioDataSourceFactory).createMediaSource(audioItem)
      Log.d(TAG, "Creating MergingMediaSource with video + audio")
      MergingMediaSource(videoSource, audioSource)
    } else {
      Log.d(TAG, "Creating single video MediaSource")
      DefaultMediaSourceFactory(dataSourceFactory).createMediaSource(videoItem)
    }

    // 4. Apply Source and Restore State
    p.playWhenReady = !isPaused // Ensure strictly follows the prop

    // Atomically set source and restore position
    p.setMediaSource(finalMediaSource, savedPosition)

    p.prepare()
    Log.d(TAG, "Player prepared, playWhenReady=${!isPaused}, savedPosition=$savedPosition")

    ensureMediaSession(p)
    ensureNotification(p)

    // Ensure progress updates are running if not paused
    if (!isPaused) {
      startProgressUpdates()
    }
  }

  fun setPaused(paused: Boolean) {
    isPaused = paused
    player?.playWhenReady = !paused
    danmakuView.setPlaying(!paused)
    // 暂停时停止进度回调，避免跨线程通信影响滚动性能
    if (paused) {
      stopProgressUpdates()
    } else {
      startProgressUpdates()
    }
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
    aspectFrame.resizeMode = currentResizeMode
    scheduleRelayoutOnce()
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
  fun setDanmakuDensity(density: Int) { danmakuView.setDensity(density) }
  fun setDanmakuBlockScroll(block: Boolean) { danmakuView.blockScroll = block }
  fun setDanmakuBlockTop(block: Boolean) { danmakuView.blockTop = block }
  fun setDanmakuBlockBottom(block: Boolean) { danmakuView.blockBottom = block }
  fun setDanmakuBlockColor(block: Boolean) { danmakuView.blockColor = block }

  fun setSubtitles(subtitles: List<Map<String, Any>>) = subtitleOverlayView.setSubtitles(subtitles)
  fun setShowSubtitle(show: Boolean) = subtitleOverlayView.setShowSubtitle(show)
  fun setSubtitleScale(scale: Float) = subtitleOverlayView.setScale(scale)
  fun setSubtitleMaxWidth(maxWidthPercent: Int) = subtitleOverlayView.setMaxWidth(maxWidthPercent)
  fun setSubtitlePosition(position: String) = subtitleOverlayView.setPosition(position)
  fun setSubtitleFontWeight(weight: Int) = subtitleOverlayView.setFontWeight(weight)
  fun setSubtitleAnimating(animating: Boolean) = subtitleOverlayView.setAnimating(animating)

  fun setPreferredQuality(qn: Int) {
    if (qn == pendingQualityQn) return
    pendingQualityQn = qn
    applyQualityOverride()
  }

  private fun applyQualityOverride() {
    val p = player ?: return
    val qn = pendingQualityQn ?: return
    val targetId = qn.toString()

    val tracks = p.currentTracks

    for (group in tracks.groups) {
      if (group.type == C.TRACK_TYPE_VIDEO) {
        val trackGroup = group.mediaTrackGroup
        for (i in 0 until trackGroup.length) {
          if (trackGroup.getFormat(i).id == targetId) {
            val override = TrackSelectionOverride(trackGroup, i)
            p.trackSelectionParameters = p.trackSelectionParameters
              .buildUpon()
              .setOverrideForType(override)
              .build()
            return
          }
        }
      }
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (glowEnabled) startGlowCapture()
  }

  override fun onDetachedFromWindow() {
    // Screen popped / view removed: make sure audio does not keep playing in background.
    release()
    super.onDetachedFromWindow()
  }

  fun release() {
    stopProgressUpdates()
    stopGlowCapture()
    playerView.player = null
    player?.release()
    player = null
    notificationManager?.setPlayer(null)
    notificationManager = null
    mediaSession?.release()
    mediaSession = null
    notifScope.cancel()
    currentSource = null
    pendingSource = null
    videoUrls = emptyList()
    audioUrls = emptyList()
    currentVideoUrlIndex = 0
    currentAudioUrlIndex = 0
    videoHeaders = emptyMap()
    audioHeaders = emptyMap()
    isRetrying = false
    currentDashDataHash = null
    mpdTempFile?.delete()
    mpdTempFile = null
  }
}

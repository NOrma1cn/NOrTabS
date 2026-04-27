package expo.modules.media3player

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import expo.modules.media3player.NativeDownloadEvents.MODULE_NAME

class NativeDownloadService : Service() {
  companion object {
    private const val CHANNEL_ID = "bili_downloads"
    private const val NOTIFICATION_ID = 7341

    private const val EXTRA_TASK_ID = "taskId"
    private const val EXTRA_TITLE = "title"
    private const val EXTRA_VIDEO_URL = "videoUrl"
    private const val EXTRA_AUDIO_URL = "audioUrl"
    private const val EXTRA_VIDEO_PATH = "videoPath"
    private const val EXTRA_AUDIO_PATH = "audioPath"
    private const val EXTRA_HEADERS = "headers" // JSON string

    const val ACTION_START = "$MODULE_NAME.action.START"
    const val ACTION_PAUSE = "$MODULE_NAME.action.PAUSE"
    const val ACTION_RESUME = "$MODULE_NAME.action.RESUME"
    const val ACTION_CANCEL = "$MODULE_NAME.action.CANCEL"

    fun start(
      context: Context,
      taskId: String,
      title: String,
      videoUrl: String,
      audioUrl: String?,
      videoPath: String,
      audioPath: String?,
      headersJson: String,
    ) {
      val intent = Intent(context, NativeDownloadService::class.java).apply {
        action = ACTION_START
        putExtra(EXTRA_TASK_ID, taskId)
        putExtra(EXTRA_TITLE, title)
        putExtra(EXTRA_VIDEO_URL, videoUrl)
        putExtra(EXTRA_AUDIO_URL, audioUrl)
        putExtra(EXTRA_VIDEO_PATH, videoPath)
        putExtra(EXTRA_AUDIO_PATH, audioPath)
        putExtra(EXTRA_HEADERS, headersJson)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    fun pause(context: Context, taskId: String) {
      val intent = Intent(context, NativeDownloadService::class.java).apply {
        action = ACTION_PAUSE
        putExtra(EXTRA_TASK_ID, taskId)
      }
      context.startService(intent)
    }

    fun resume(context: Context, taskId: String) {
      val intent = Intent(context, NativeDownloadService::class.java).apply {
        action = ACTION_RESUME
        putExtra(EXTRA_TASK_ID, taskId)
      }
      context.startService(intent)
    }

    fun cancel(context: Context, taskId: String, deleteFiles: Boolean) {
      val intent = Intent(context, NativeDownloadService::class.java).apply {
        action = ACTION_CANCEL
        putExtra(EXTRA_TASK_ID, taskId)
        putExtra("deleteFiles", deleteFiles)
      }
      context.startService(intent)
    }
  }

  override fun onCreate() {
    super.onCreate()
    ensureChannel()
    NativeDownloadServiceBridge.setService(this)
    startForeground(NOTIFICATION_ID, buildNotification("准备下载...", 0, 0))
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action
    when (action) {
      ACTION_START -> {
        val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: return START_NOT_STICKY
        val title = intent.getStringExtra(EXTRA_TITLE) ?: "下载中"
        val videoUrl = intent.getStringExtra(EXTRA_VIDEO_URL) ?: return START_NOT_STICKY
        val audioUrl = intent.getStringExtra(EXTRA_AUDIO_URL)
        val videoPath = intent.getStringExtra(EXTRA_VIDEO_PATH) ?: return START_NOT_STICKY
        val audioPath = intent.getStringExtra(EXTRA_AUDIO_PATH)
        val headersJson = intent.getStringExtra(EXTRA_HEADERS) ?: "{}"

        val headers = NativeDownloadJson.parseHeaders(headersJson)
        val segments = mutableListOf(
          NativeDownloadSegment(kind = "video", url = videoUrl, path = videoPath)
        )
        if (!audioUrl.isNullOrBlank() && !audioPath.isNullOrBlank()) {
          segments.add(NativeDownloadSegment(kind = "audio", url = audioUrl, path = audioPath))
        }

        val job = NativeDownloadJob(
          taskId = taskId,
          title = title,
          segments = segments,
          headers = headers,
        )

        NativeDownloadController.enqueue(job)
        NativeDownloadController.startWorkerIfNeeded(this)
      }

      ACTION_PAUSE -> {
        val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: return START_NOT_STICKY
        NativeDownloadController.pause(taskId)
      }

      ACTION_RESUME -> {
        val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: return START_NOT_STICKY
        NativeDownloadController.resume(taskId)
        NativeDownloadController.startWorkerIfNeeded(this)
      }

      ACTION_CANCEL -> {
        val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: return START_NOT_STICKY
        val deleteFiles = intent.getBooleanExtra("deleteFiles", false)
        NativeDownloadController.cancel(taskId, deleteFiles)
      }
    }

    // Best-effort notification update.
    // Stop if nothing is active (e.g. cancel last task).
    stopIfIdleFromController()

    return START_STICKY
  }

  override fun onDestroy() {
    super.onDestroy()
    NativeDownloadServiceBridge.clearService(this)
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val channel = NotificationChannel(
      CHANNEL_ID,
      "离线下载",
      NotificationManager.IMPORTANCE_LOW
    )
    nm.createNotificationChannel(channel)
  }

  private fun buildNotification(title: String, progress: Int, max: Int): Notification {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val contentIntent: PendingIntent? = try {
      val launch = packageManager.getLaunchIntentForPackage(packageName)
      if (launch != null) {
        PendingIntent.getActivity(
          this,
          0,
          launch,
          PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
        )
      } else null
    } catch (_: Exception) {
      null
    }

    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)

    if (contentIntent != null) builder.setContentIntent(contentIntent)

    if (max > 0) {
      builder.setProgress(max, progress, false)
    } else {
      builder.setProgress(0, 0, true)
    }

    val notif = builder.build()
    nm.notify(NOTIFICATION_ID, notif)
    return notif
  }

  internal fun updateFromController(job: NativeDownloadJob) {
    val title = if (job.title.isNotBlank()) job.title else "下载中..."
    val total = if (job.totalBytes > 0L) job.totalBytes else 0L
    val done = if (job.downloadedBytes > 0L) job.downloadedBytes else 0L
    val pct = if (total > 0L) ((done * 100L) / total).toInt() else 0
    buildNotification(title, pct, 100)
  }

  internal fun stopIfIdleFromController() {
    if (!NativeDownloadController.hasWork()) {
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
    }
  }
}

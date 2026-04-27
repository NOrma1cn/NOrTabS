package expo.modules.media3player

import android.content.Context
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.Call
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.math.min

internal object NativeDownloadController {
  private const val TAG = "NativeDownload"

  private val client = OkHttpClient.Builder()
    .retryOnConnectionFailure(true)
    .build()

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

  private val jobs = ConcurrentHashMap<String, NativeDownloadJob>()
  private val queue = LinkedBlockingQueue<String>()
  private val activeJobs = ConcurrentHashMap<String, Job>()
  private val activeCalls = ConcurrentHashMap<String, Call>()

  @Volatile
  private var workerJob: Job? = null

  @Volatile
  private var maxConcurrent: Int = 1

  @Volatile
  private var wifiOnly: Boolean = false

  @Volatile
  private var defaultMaxRetries: Int = 3

  private class PausedException : RuntimeException("paused")
  private class CancelledException : RuntimeException("cancelled")
  private class BlockedByNetworkException(msg: String) : RuntimeException(msg)
  private class InsufficientStorageException(msg: String) : RuntimeException(msg)

  fun configure(maxConcurrent: Int, wifiOnly: Boolean, maxRetries: Int) {
    this.maxConcurrent = maxConcurrent.coerceIn(1, 6)
    this.wifiOnly = wifiOnly
    this.defaultMaxRetries = maxRetries.coerceIn(0, 10)
  }

  fun enqueue(job: NativeDownloadJob) {
    job.retryCount = 0
    job.maxRetries = defaultMaxRetries
    job.status = "queued"
    job.phase = null
    jobs[job.taskId] = job
    queue.remove(job.taskId)
    queue.offer(job.taskId)
    emit(job) // Show "等待中" immediately
  }

  fun hasWork(): Boolean {
    if (activeJobs.isNotEmpty()) return true
    if (queue.isNotEmpty()) return true
    return jobs.values.any { it.status == "queued" || it.status == "downloading" }
  }

  fun get(taskId: String): NativeDownloadJob? = jobs[taskId]

  fun startWorkerIfNeeded(context: Context) {
    if (workerJob?.isActive == true) return

    workerJob = scope.launch {
      while (isActive) {
        // Fill slots
        while (activeJobs.size < maxConcurrent) {
          val taskId = queue.poll(300, TimeUnit.MILLISECONDS) ?: break
          val job = jobs[taskId] ?: continue
          if (job.status != "queued") continue

          // Start download coroutine
          val taskJob = scope.launch {
            try {
              runJob(context, job)
            } catch (_: PausedException) {
              job.status = "paused"
              job.phase = null
              emit(job)
            } catch (_: CancelledException) {
              job.status = "cancelled"
              job.phase = null
              emit(job)
              jobs.remove(job.taskId)
            } catch (e: BlockedByNetworkException) {
              job.status = "queued"
              job.phase = null
              job.error = e.message ?: "等待网络"
              emit(job)
              scheduleRequeue(context, job.taskId, 2_000L)
            } catch (e: InsufficientStorageException) {
              job.status = "error"
              job.phase = null
              job.error = e.message ?: "存储空间不足"
              emit(job)
            } catch (e: Exception) {
              Log.w(TAG, "runJob failed", e)
              handleFailure(context, job, e)
            } finally {
              activeJobs.remove(taskId)
              activeCalls.remove(taskId)
              // Continue pumping queue.
              startWorkerIfNeeded(context)
              NativeDownloadServiceBridge.stopIfIdle()
            }
          }

          activeJobs[taskId] = taskJob
        }

        if (!hasWork()) break
        delay(250)
      }

      workerJob = null
      NativeDownloadServiceBridge.stopIfIdle()
    }
  }

  fun pause(taskId: String) {
    val job = jobs[taskId] ?: return
    job.status = "paused"
    job.phase = null
    queue.remove(taskId)
    activeCalls[taskId]?.cancel()
    emit(job)
  }

  fun resume(taskId: String) {
    val job = jobs[taskId] ?: return
    if (job.status == "completed") return
    job.status = "queued"
    job.phase = null
    job.error = null
    job.retryCount = 0
    queue.remove(taskId)
    queue.offer(taskId)
    emit(job)
  }

  fun cancel(taskId: String, deleteFiles: Boolean) {
    val job = jobs[taskId]
    if (job != null) {
      job.status = "cancelled"
      job.phase = null
      queue.remove(taskId)
      activeCalls[taskId]?.cancel()
      emit(job)
      jobs.remove(taskId)

      if (deleteFiles) {
        try {
          job.segments.forEach { seg ->
            val f = File(seg.path)
            if (f.exists()) f.delete()
          }
          // Clean up parent dir best-effort
          val parent = job.segments.firstOrNull()?.path?.let { File(it).parentFile }
          parent?.let { p ->
            if (p.exists()) p.deleteRecursively()
          }
        } catch (e: Exception) {
          Log.w(TAG, "delete files failed", e)
        }
      }
    }
  }

  fun shutdown() {
    try {
      activeCalls.values.forEach { it.cancel() }
    } catch (_: Exception) {}
    scope.cancel()
  }

  private fun scheduleRequeue(context: Context, taskId: String, delayMs: Long) {
    scope.launch {
      delay(delayMs)
      val job = jobs[taskId] ?: return@launch
      if (job.status != "queued") return@launch
      queue.offer(taskId)
      startWorkerIfNeeded(context)
    }
  }

  private fun handleFailure(context: Context, job: NativeDownloadJob, e: Exception) {
    // Network lost: wait and auto resume.
    if (!NativeDownloadSystem.isNetworkAvailable(context)) {
      job.status = "queued"
      job.phase = null
      job.error = "等待网络恢复"
      emit(job)
      scheduleRequeue(context, job.taskId, 2_000L)
      return
    }

    // Retryable?
    val retryable = isRetryable(e)
    if (retryable && job.retryCount < job.maxRetries && job.status != "paused" && job.status != "cancelled") {
      job.retryCount += 1
      job.status = "queued"
      job.phase = null
      job.error = "重试中 ${job.retryCount}/${job.maxRetries}"
      emit(job)
      scheduleRequeue(context, job.taskId, computeBackoffMs(job.retryCount))
      return
    }

    job.status = "error"
    job.phase = null
    job.error = e.message ?: "download failed"
    emit(job)
  }

  private fun isRetryable(e: Exception): Boolean {
    if (e is IOException) return true
    val msg = (e.message ?: "").lowercase()
    if (msg.contains("timeout")) return true
    if (msg.contains("connection")) return true
    if (msg.contains("http 5")) return true
    if (msg.contains("http 429")) return true
    return false
  }

  private fun computeBackoffMs(attempt: Int): Long {
    val base = 1_000L
    val max = 30_000L
    val exp = min(10, attempt.coerceAtLeast(1))
    val v = base * (1L shl (exp - 1))
    return min(max, v)
  }

  private fun ensureNetworkAllowed(context: Context) {
    if (!NativeDownloadSystem.isNetworkAvailable(context)) {
      throw BlockedByNetworkException("等待网络恢复")
    }
    if (wifiOnly && !NativeDownloadSystem.isWifiLike(context)) {
      throw BlockedByNetworkException("等待 Wi-Fi")
    }
  }

  private fun emit(job: NativeDownloadJob) {
    NativeDownloadBridge.emitUpdate(
      mapOf(
        "taskId" to job.taskId,
        "status" to job.status,
        "phase" to job.phase,
        "downloadedBytes" to job.downloadedBytes.toDouble(),
        "totalBytes" to job.totalBytes.toDouble(),
        "preallocatedBytes" to job.preallocatedBytes.toDouble(),
        "error" to job.error
      )
    )
    // Avoid queued/paused/cancel updates overwriting the active download notification.
    if (job.status == "downloading") {
      NativeDownloadServiceBridge.onJobUpdate(job)
    }
  }

  /**
   * 预分配文件空间。
   * @return true 预分配成功，false 预分配失败（通常是空间不足），null 异常
   */
  private fun preallocateFile(job: NativeDownloadJob, path: String, expectedSize: Long): Boolean? {
    if (expectedSize <= 0) return true
    return try {
      val file = File(path)
      file.parentFile?.mkdirs()
      RandomAccessFile(path, "rw").use { raf ->
        raf.setLength(expectedSize)
      }
      // 记录预分配的字节数
      job.preallocatedBytes += expectedSize
      true
    } catch (e: Exception) {
      Log.w(TAG, "preallocate failed for $path, size=$expectedSize", e)
      false
    }
  }

  private fun runJob(context: Context, job: NativeDownloadJob) {
    ensureNetworkAllowed(context)

    // Basic storage guard (do not start if extremely low).
    val minBytes = 120L * 1024L * 1024L
    val basePath = job.segments.firstOrNull()?.path ?: ""
    val available = NativeDownloadSystem.getAvailableBytesForPath(basePath)
    if (available in 0 until minBytes) {
      throw InsufficientStorageException("存储空间不足")
    }

    job.status = "downloading"
    job.error = null
    job.currentSegmentIndex = 0
    emit(job)

    // Calculate already-downloaded bytes from existing partial files.
    val segmentTotals = LongArray(job.segments.size) { 0L }
    val segmentDone = LongArray(job.segments.size) { 0L }

    for ((idx, seg) in job.segments.withIndex()) {
      val f = File(seg.path)
      if (f.exists()) segmentDone[idx] = f.length()
    }

    fun recalcTotal() {
      var total = 0L
      for (i in job.segments.indices) total += if (segmentTotals[i] > 0L) segmentTotals[i] else 0L
      job.totalBytes = total
    }

    fun recalcDone() {
      var done = 0L
      for (i in job.segments.indices) done += segmentDone[i]
      job.downloadedBytes = done
    }

    recalcDone()
    emit(job)

    for ((idx, seg) in job.segments.withIndex()) {
      ensureNetworkAllowed(context)

      if (job.status != "downloading") {
        emit(job)
        return
      }

      job.currentSegmentIndex = idx
      job.phase = seg.kind
      emit(job)

      val f = File(seg.path)
      f.parentFile?.mkdirs()

      val existing = if (f.exists()) f.length() else 0L
      segmentDone[idx] = existing

      val requestBuilder = Request.Builder().url(seg.url)
      for ((k, v) in job.headers) {
        try { requestBuilder.header(k, v) } catch (_: Exception) {}
      }
      if (existing > 0L) requestBuilder.header("Range", "bytes=$existing-")

      val call = client.newCall(requestBuilder.build())
      activeCalls[job.taskId] = call

      val resp = try {
        call.execute()
      } catch (e: Exception) {
        if (job.status == "paused") throw PausedException()
        if (job.status == "cancelled") throw CancelledException()
        throw e
      }

      if (job.status != "downloading") {
        resp.close()
        if (job.status == "paused") throw PausedException()
        if (job.status == "cancelled") throw CancelledException()
        return
      }

      handleResponseWrite(context, job, idx, seg, f, existing, resp, segmentTotals, segmentDone, ::recalcTotal, ::recalcDone)
    }

    job.status = "completed"
    job.phase = null
    job.error = null
    emit(job)
  }

  private fun handleResponseWrite(
    context: Context,
    job: NativeDownloadJob,
    idx: Int,
    seg: NativeDownloadSegment,
    file: File,
    existing: Long,
    resp: Response,
    segmentTotals: LongArray,
    segmentDone: LongArray,
    recalcTotal: () -> Unit,
    recalcDone: () -> Unit,
  ) {
    resp.use { r ->
      if (r.code == 416) {
        segmentDone[idx] = file.length()
        recalcDone()
        emit(job)
        return
      }
      if (!r.isSuccessful) throw RuntimeException("HTTP ${r.code} ${seg.kind}")

      val body = r.body ?: throw RuntimeException("empty body")
      val contentLen = body.contentLength()
      val isPartial = r.code == 206

      val startOffset = if (isPartial) existing else 0L
      if (!isPartial && existing > 0L) {
        try { file.delete() } catch (_: Exception) {}
      }

      val totalThis = if (contentLen > 0) startOffset + contentLen else 0L
      segmentTotals[idx] = totalThis
      recalcTotal()

      // 预分配文件空间（在写入前分配，避免下载到一半空间不足）
      val finalSize = if (contentLen > 0) startOffset + contentLen else 0L
      if (finalSize > 0 && !isPartial) {
        val allocResult = preallocateFile(job, file.absolutePath, finalSize)
        when (allocResult) {
          false -> {
            // 预分配明确失败（通常是空间不足），立即报错
            val available = NativeDownloadSystem.getAvailableBytesForPath(file.absolutePath)
            val cushion = 80L * 1024L * 1024L
            if (available < finalSize + cushion) {
              throw InsufficientStorageException("存储空间不足，无法预分配 ${finalSize / 1024 / 1024}MB 文件")
            }
            // 如果空间足够但仍预分配失败，可能是文件系统不支持，继续下载
          }
          null -> {
            // 预分配结果未知，检查空间作为安全网
            val available = NativeDownloadSystem.getAvailableBytesForPath(file.absolutePath)
            val cushion = 80L * 1024L * 1024L
            if (available in 0 until (finalSize + cushion)) {
              throw InsufficientStorageException("存储空间不足（未知预分配结果）")
            }
          }
          true -> {
            // 预分配成功，空间已锁定，无需额外检查
          }
        }
      }

      // Storage guard (best-effort): ensure enough for remaining bytes.
      if (contentLen > 0) {
        val need = contentLen - (if (isPartial) 0L else 0L)
        val available = NativeDownloadSystem.getAvailableBytesForPath(file.absolutePath)
        val cushion = 80L * 1024L * 1024L
        if (available in 0 until (need + cushion)) {
          throw InsufficientStorageException("存储空间不足")
        }
      }

      RandomAccessFile(file, "rw").use { raf ->
        raf.seek(startOffset)
        val buf = ByteArray(256 * 1024)
        val input = body.byteStream()

        var lastEmit = 0L
        while (true) {
          if (job.status == "paused") throw PausedException()
          if (job.status == "cancelled") throw CancelledException()
          if (job.status != "downloading") throw RuntimeException("stopped")

          // Network policy check (Wi-Fi only / network lost)
          if ((System.currentTimeMillis() - lastEmit) > 600) {
            ensureNetworkAllowed(context)
          }

          val read = try {
            input.read(buf)
          } catch (e: Exception) {
            if (job.status == "paused") throw PausedException()
            if (job.status == "cancelled") throw CancelledException()
            throw e
          }
          if (read <= 0) break
          raf.write(buf, 0, read)
          segmentDone[idx] = raf.filePointer
          recalcDone()

          val now = System.currentTimeMillis()
          if (now - lastEmit > 500) {
            lastEmit = now
            emit(job)
          }
        }
      }

      emit(job)
    }
  }
}

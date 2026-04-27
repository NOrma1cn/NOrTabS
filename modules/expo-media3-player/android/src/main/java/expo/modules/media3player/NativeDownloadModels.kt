package expo.modules.media3player

import org.json.JSONObject

internal data class NativeDownloadSegment(
  val kind: String, // "video" | "audio"
  val url: String,
  val path: String
)

internal data class NativeDownloadJob(
  val taskId: String,
  val title: String,
  val segments: List<NativeDownloadSegment>,
  val headers: Map<String, String>,
  var status: String = "queued", // queued/downloading/paused/completed/error/cancelled
  var phase: String? = null,
  var downloadedBytes: Long = 0L,
  var totalBytes: Long = 0L,
  var preallocatedBytes: Long = 0L,  // 已预分配但未下载的空间
  var currentSegmentIndex: Int = 0,
  var error: String? = null,
  var retryCount: Int = 0,
  var maxRetries: Int = 3
)

internal fun Map<String, String>.toJsonObject(): JSONObject {
  val obj = JSONObject()
  forEach { (k, v) -> obj.put(k, v) }
  return obj
}

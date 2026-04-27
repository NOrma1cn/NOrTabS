package expo.modules.media3player

import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File

internal object NativeDownloadExport {
  fun exportToDownloads(context: Context, srcPath: String, displayName: String, mimeType: String?): String {
    val srcFile = File(srcPath)
    if (!srcFile.exists()) throw IllegalArgumentException("source file not found")

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val resolver = context.contentResolver
      val values = ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, displayName)
        put(MediaStore.Downloads.MIME_TYPE, mimeType ?: guessMimeType(displayName))
        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/NOrTabS")
        put(MediaStore.Downloads.IS_PENDING, 1)
      }

      val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        ?: throw IllegalStateException("failed to create download entry")

      resolver.openOutputStream(uri, "w")?.use { out ->
        srcFile.inputStream().use { input ->
          input.copyTo(out)
        }
      } ?: throw IllegalStateException("failed to open output stream")

      values.clear()
      values.put(MediaStore.Downloads.IS_PENDING, 0)
      resolver.update(uri, values, null, null)

      return uri.toString()
    }

    // API < 29: keep it simple (scoped storage not available). We don't request legacy write permissions here.
    throw UnsupportedOperationException("export requires Android 10+")
  }

  private fun guessMimeType(name: String): String {
    val lower = name.lowercase()
    return when {
      lower.endsWith(".mp4") -> "video/mp4"
      lower.endsWith(".m4a") -> "audio/mp4"
      lower.endsWith(".mp3") -> "audio/mpeg"
      else -> "application/octet-stream"
    }
  }
}


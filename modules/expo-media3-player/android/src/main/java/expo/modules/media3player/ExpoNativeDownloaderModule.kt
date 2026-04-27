package expo.modules.media3player

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class ExpoNativeDownloaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name(NativeDownloadEvents.MODULE_NAME)

    Events(NativeDownloadEvents.ON_UPDATE)

    OnCreate {
      NativeDownloadBridge.setModule(this@ExpoNativeDownloaderModule)
    }

    AsyncFunction("start") { taskId: String, title: String, videoUrl: String, videoPath: String, audioUrl: String?, audioPath: String?, headers: Map<String, String> ->
      val ctx = appContext.reactContext ?: throw IllegalStateException("No react context")
      val headersJson = JSONObject(headers).toString()
      NativeDownloadService.start(
        ctx,
        taskId,
        title,
        videoUrl,
        audioUrl,
        videoPath,
        audioPath,
        headersJson
      )
    }

    AsyncFunction("pause") { taskId: String ->
      val ctx = appContext.reactContext ?: throw IllegalStateException("No react context")
      NativeDownloadService.pause(ctx, taskId)
    }

    AsyncFunction("resume") { taskId: String ->
      val ctx = appContext.reactContext ?: throw IllegalStateException("No react context")
      NativeDownloadService.resume(ctx, taskId)
    }

    AsyncFunction("cancel") { taskId: String, deleteFiles: Boolean ->
      val ctx = appContext.reactContext ?: throw IllegalStateException("No react context")
      NativeDownloadService.cancel(ctx, taskId, deleteFiles)
    }

    AsyncFunction("configure") { maxConcurrent: Int, wifiOnly: Boolean, maxRetries: Int ->
      NativeDownloadController.configure(
        maxConcurrent = maxConcurrent,
        wifiOnly = wifiOnly,
        maxRetries = maxRetries
      )
    }

    AsyncFunction("exportToDownloads") { srcPath: String, displayName: String, mimeType: String? ->
      val ctx = appContext.reactContext ?: throw IllegalStateException("No react context")
      NativeDownloadExport.exportToDownloads(ctx, srcPath, displayName, mimeType)
    }
  }
}

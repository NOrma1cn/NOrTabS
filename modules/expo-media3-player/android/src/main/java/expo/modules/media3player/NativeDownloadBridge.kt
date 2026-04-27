package expo.modules.media3player

import java.lang.ref.WeakReference

/**
 * Allows the background Service to emit Expo module events back to JS.
 * The module sets [moduleRef] on create; the Service uses [emitUpdate].
 */
object NativeDownloadBridge {
  @Volatile
  private var moduleRef: WeakReference<ExpoNativeDownloaderModule>? = null

  fun setModule(module: ExpoNativeDownloaderModule) {
    moduleRef = WeakReference(module)
  }

  fun emitUpdate(payload: Map<String, Any?>) {
    moduleRef?.get()?.sendEvent(NativeDownloadEvents.ON_UPDATE, payload)
  }
}

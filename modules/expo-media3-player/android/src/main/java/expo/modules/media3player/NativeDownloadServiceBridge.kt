package expo.modules.media3player

import java.lang.ref.WeakReference

internal object NativeDownloadServiceBridge {
  @Volatile
  private var serviceRef: WeakReference<NativeDownloadService>? = null

  fun setService(service: NativeDownloadService) {
    serviceRef = WeakReference(service)
  }

  fun clearService(service: NativeDownloadService) {
    val current = serviceRef?.get()
    if (current === service) {
      serviceRef = null
    }
  }

  fun onJobUpdate(job: NativeDownloadJob) {
    serviceRef?.get()?.updateFromController(job)
  }

  fun stopIfIdle() {
    serviceRef?.get()?.stopIfIdleFromController()
  }
}

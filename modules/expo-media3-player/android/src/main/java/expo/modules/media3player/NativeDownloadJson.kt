package expo.modules.media3player

import org.json.JSONObject

internal object NativeDownloadJson {
  fun parseHeaders(json: String): Map<String, String> {
    return try {
      val obj = JSONObject(json)
      val out = mutableMapOf<String, String>()
      val it = obj.keys()
      while (it.hasNext()) {
        val k = it.next()
        val v = obj.optString(k, "")
        if (v.isNotEmpty()) out[k] = v
      }
      out
    } catch (_: Exception) {
      emptyMap()
    }
  }
}

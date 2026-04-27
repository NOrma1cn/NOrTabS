package expo.modules.ambientglow

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoAmbientGlowModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ExpoAmbientGlow")

        View(AmbientGlowView::class) {
            Prop("colors") { view: AmbientGlowView, colors: List<List<Int>>? ->
                colors?.let { view.setColors(it) }
            }

            Prop("snapshotData") { view: AmbientGlowView, data: Map<String, Any>? ->
                if (data != null) {
                    val index = (data["index"] as? List<*>)?.map { (it as Number).toLong() * 1000 }?.toLongArray() ?: longArrayOf()
                    val images = (data["image"] as? List<*>)?.map { it as String } ?: emptyList()
                    val xLen = (data["img_x_len"] as? Number)?.toInt() ?: 10
                    val yLen = (data["img_y_len"] as? Number)?.toInt() ?: 10
                    view.setSnapshotData(index, images, xLen, yLen)
                }
            }

            Prop("currentTime") { view: AmbientGlowView, time: Float ->
                view.setCurrentTime(time)
            }

            Prop("predictSeconds") { view: AmbientGlowView, seconds: Float ->
                view.setPredictSeconds(seconds)
            }
        }
    }
}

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
        }
    }
}

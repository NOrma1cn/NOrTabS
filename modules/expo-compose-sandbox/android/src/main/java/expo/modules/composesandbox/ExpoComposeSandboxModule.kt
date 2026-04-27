package expo.modules.composesandbox

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoComposeSandboxModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ExpoComposeSandbox")

        // 这里的 View<ComposeSandboxView> 对应你刚刚创建的类
        View(ComposeSandboxView::class) {
            Name("ExpoComposeSandbox")
            // 如果需要从 JS 传参数（如歌曲名），在这里定义 Prop
            Prop("name") { view: ComposeSandboxView, prop: String ->
                // 处理属性
            }
        }

        View(SubtitleOverlayView::class) {
            Name("ExpoSubtitleOverlay")
            
            Prop("subtitles") { view: SubtitleOverlayView, subtitles: List<Map<String, Any>> ->
                view.setSubtitles(subtitles)
            }
            Prop("currentTime") { view: SubtitleOverlayView, time: Double ->
                view.setCurrentTime((time * 1000).toLong())
            }
            Prop("showSubtitle") { view: SubtitleOverlayView, show: Boolean ->
                view.setShowSubtitle(show)
            }
            Prop("scale") { view: SubtitleOverlayView, scale: Float ->
                view.setScale(scale)
            }
            Prop("maxWidthPercent") { view: SubtitleOverlayView, maxWidth: Int ->
                view.setMaxWidth(maxWidth)
            }
            Prop("position") { view: SubtitleOverlayView, pos: String ->
                view.setPosition(pos)
            }
            Prop("fontWeight") { view: SubtitleOverlayView, weight: Int ->
                view.setFontWeight(weight)
            }
            Prop("isAnimating") { view: SubtitleOverlayView, animating: Boolean ->
                view.setAnimating(animating)
            }
        }
    }
}